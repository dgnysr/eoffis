// Nächtliche Sicherung der AppBüro-Datenbank (Entscheidung Dogan 04.12.2026, bis zum Supabase-Pro-Tarif vor zahlenden Kunden).
// Ablauf: alle Tabellen (public + Konten aus auth) seitenweise über die Supabase-Verwaltungs-API lesen → gzip →
// AES-256-GCM verschlüsseln (Schlüssel aus BACKUP_KEY, nur Dogan kennt ihn) → zu bunny.net Storage (Rechenzentrum Falkenstein, DE) hochladen →
// wieder herunterladen und prüfen → Sicherungen älter als KEEP_DAYS löschen.
// Wiederherstellen (entschlüsseln): node scripts/backup.mjs --decrypt datei.enc > sicherung.ndjson   (BACKUP_KEY als Umgebungsvariable)
// Umgebung: SUPABASE_ACCESS_TOKEN, BACKUP_KEY, BUNNY_STORAGE_KEY (Passwort der Storage-Zone), BUNNY_STORAGE_ZONE,
// optional BUNNY_STORAGE_HOST (Standard storage.bunnycdn.com = Falkenstein), KEEP_DAYS (Standard 30), SUPABASE_API, CONFIG_PATH, BACKUP_DATE.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const env = process.env;
const MAGIC = Buffer.from('APPBUEROBK1');
// Übergang Umbenennung (10.12.2026): Sicherungen von vor der Umbenennung tragen die frühere Kennung; lesbar, bis die
// letzte davon nach 30 Tagen gelöscht ist (spätestens 10.01.2027), danach entfällt diese Zeile.
const MAGIC_OLD = Buffer.from('EOFFISBK1');
const fail = (m) => { console.log('::error::' + m); process.exit(1); };
const keyFrom = (pass, salt) => crypto.scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });

export function encrypt(plain, pass) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyFrom(pass, salt), iv);
  const body = Buffer.concat([c.update(zlib.gzipSync(plain)), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}
export function decrypt(buf, pass) {
  const head = buf.subarray(0, MAGIC.length).equals(MAGIC) ? MAGIC : buf.subarray(0, MAGIC_OLD.length).equals(MAGIC_OLD) ? MAGIC_OLD : null;
  if (!head) throw new Error('Keine AppBüro-Sicherung');
  let o = head.length; const salt = buf.subarray(o, o += 16), iv = buf.subarray(o, o += 12), tag = buf.subarray(o, o += 16);
  const d = crypto.createDecipheriv('aes-256-gcm', keyFrom(pass, salt), iv); d.setAuthTag(tag);
  return zlib.gunzipSync(Buffer.concat([d.update(buf.subarray(o)), d.final()]));
}

if (process.argv[2] === '--decrypt') {
  if (!env.BACKUP_KEY) fail('BACKUP_KEY fehlt');
  let out; try { out = decrypt(fs.readFileSync(process.argv[3]), env.BACKUP_KEY); } catch (e) { fail('Entschlüsseln fehlgeschlagen (falscher BACKUP_KEY oder Datei beschädigt): ' + e.message); }
  for (let o = 0; o < out.length;) o += fs.writeSync(1, out, o); // synchron, damit bei großen Sicherungen nichts abgeschnitten wird
  process.exit(0);
}

const TOKEN = env.SUPABASE_ACCESS_TOKEN, KEY = env.BACKUP_KEY, BKEY = env.BUNNY_STORAGE_KEY, ZONE = env.BUNNY_STORAGE_ZONE;
if (!TOKEN) fail('SUPABASE_ACCESS_TOKEN fehlt');
if (!KEY || KEY.length < 16) fail('BACKUP_KEY fehlt oder ist kürzer als 16 Zeichen (GitHub → Settings → Secrets → Actions)');
if (!BKEY || !ZONE) fail('BUNNY_STORAGE_KEY (Secret) oder BUNNY_STORAGE_ZONE (Variable) fehlt');
const API = env.SUPABASE_API || 'https://api.supabase.com';
const HOST = env.BUNNY_STORAGE_HOST || 'storage.bunnycdn.com';
const KEEP = Number(env.KEEP_DAYS || 30);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cfg = fs.readFileSync(env.CONFIG_PATH || path.join(root, 'config.js'), 'utf8');
const ref = (cfg.match(/supabaseUrl:\s*'https:\/\/([a-z0-9]+)\.supabase\.co/) || [])[1];
if (!ref) fail('config.js: supabaseUrl fehlt');

async function sql(query) {
  for (let i = 0; ; i++) {
    const r = await fetch(`${API}/v1/projects/${ref}/database/query`, { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ query }) });
    const t = await r.text();
    if (r.ok) return JSON.parse(t);
    if ((r.status === 429 || r.status >= 500) && i < 5) { await new Promise((s) => setTimeout(s, 3000 * (i + 1))); continue; }
    fail(`Datenbank-Abfrage → ${r.status} ${t.slice(0, 300)}`);
  }
}
const ident = (s) => '"' + String(s).replace(/"/g, '""') + '"';

// 1) Welche Tabellen? Alles aus public, dazu Konten und Anmeldewege aus auth
const tables = (await sql(`select table_schema as s, table_name as t from information_schema.tables
  where table_type = 'BASE TABLE' and (table_schema = 'public' or (table_schema = 'auth' and table_name in ('users', 'identities')))
  order by 1, 2`)).map((r) => [r.s, r.t]);
if (!tables.some(([s, t]) => s === 'public' && t === 'kv')) fail('Tabelle public.kv nicht gefunden – falsches Projekt?');

// 2) Seitenweise lesen (große Zeilen wie Scans: kleine Seiten)
const lines = [], counts = {};
lines.push(JSON.stringify({ appbuero_backup: 1, project: ref, created_at: new Date().toISOString(), tables: tables.map((x) => x.join('.')) }));
for (const [s, t] of tables) {
  const name = `${s}.${t}`, page = s === 'public' && t === 'kv' ? 5 : 500;
  let n = 0;
  for (let off = 0; ; off += page) {
    const rows = await sql(`select to_jsonb(x) as r from ${ident(s)}.${ident(t)} x order by x.ctid limit ${page} offset ${off}`);
    for (const row of rows) lines.push(JSON.stringify({ t: name, r: row.r }));
    n += rows.length;
    if (rows.length < page) break;
  }
  counts[name] = n;
}
const plain = Buffer.from(lines.join('\n') + '\n');
const enc = encrypt(plain, KEY);
const day = env.BACKUP_DATE || new Date().toISOString().slice(0, 10);
const file = `appbuero-${day}.enc`;
console.log(`Gelesen: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`Sicherung ${file}: ${(plain.length / 1048576).toFixed(2)} MB → verschlüsselt ${(enc.length / 1048576).toFixed(2)} MB`);

// 3) Hochladen, wieder lesen, prüfen
const base = `https://${HOST}/${encodeURIComponent(ZONE)}/`;
const bunny = async (method, p, body) => {
  for (let i = 0; ; i++) {
    const r = await fetch(base + p, { method, headers: { AccessKey: BKEY, ...(body ? { 'content-type': 'application/octet-stream' } : {}), accept: '*/*' }, body });
    if (r.ok || r.status === 404 || i >= 4 || (r.status !== 429 && r.status < 500)) return r;
    await new Promise((s) => setTimeout(s, 3000 * (i + 1)));
  }
};
let r = await bunny('PUT', file, enc);
if (!r.ok) fail(`Hochladen zu bunny.net → ${r.status} ${(await r.text()).slice(0, 200)} (Storage-Passwort oder Zonenname prüfen)`);
r = await bunny('GET', file);
if (!r.ok) fail(`Prüfen: Herunterladen → ${r.status}`);
const back = Buffer.from(await r.arrayBuffer());
if (!back.equals(enc)) fail('Prüfen: hochgeladene Datei weicht ab');
const check = decrypt(back, KEY).toString().split('\n').filter(Boolean);
if (check.length !== lines.length) fail('Prüfen: Entschlüsselung liefert andere Zeilenzahl');
console.log(`Hochgeladen und geprüft: ${HOST}/${ZONE}/${file}`);

// 4) Alte Sicherungen löschen (nur eigene Dateinamen, nie die heutige)
r = await bunny('GET', '');
if (r.ok) {
  const list = await r.json(), limit = new Date(Date.now() - KEEP * 86400000).toISOString().slice(0, 10);
  for (const f of Array.isArray(list) ? list : []) {
    // zweites Präfix: Übergang Umbenennung – Sicherungen von vor dem 10.12.2026 werden nach 30 Tagen ebenso gelöscht
    const m = /^(?:appbuero|eoffis)-(\d{4}-\d{2}-\d{2})\.enc$/.exec(f.ObjectName || '');
    if (m && m[1] < limit && f.ObjectName !== file) { const d = await bunny('DELETE', f.ObjectName); console.log(`Alt gelöscht: ${f.ObjectName} (${d.status})`); }
  }
}
console.log('::notice::Sicherung erfolgreich: ' + file);
