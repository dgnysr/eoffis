// Nächtliche Sicherung der AppBüro-Datenbank – seit 11.12.2026 (Pflichtpunkt 3, Dogans Ja) ganz in Frankfurt.
// Dieses Skript läuft auf einem GitHub-Rechner, stößt aber nur an: Die Server-Funktion „appbuero-backup“ (Frankfurt, eu-central-1)
// liest die Datenbank, verschlüsselt (AES-256-GCM, Schlüssel aus BACKUP_KEY), legt die Teile bei bunny.net (Frankfurt) ab, prüft sie
// und spielt jeden Teil probeweise in eine leere Probe-Tabelle ein (zurückgerollt). Hier kommen nur Zahlen an, nie Inhalte.
//
// Wiederherstellen (auf einem eigenen Rechner, nicht auf GitHub): Teile des gewünschten Tages bei bunny.net herunterladen, dann
//   node scripts/backup.mjs --decrypt part-0001.enc part-0002.enc … > sicherung.ndjson   (BACKUP_KEY als Umgebungsvariable)
// Ältere Einzeldateien (appbuero-/eoffis-<Tag>.enc, bis 10.12.2026) lassen sich genauso entschlüsseln.
// Umgebung: BACKUP_KEY, optional PROJECT_URL (sonst aus config.js), BACKUP_DATE, BACKUP_MAX_PARTS (Standard 2000).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const env = process.env;
const MAGIC = Buffer.from('APPBUEROBK1');
// Übergang Umbenennung (10.12.2026): Sicherungen von vor der Umbenennung tragen die frühere Kennung; lesbar bis spätestens 10.01.2027.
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
export const triggerToken = (key) => crypto.createHash('sha256').update('appbuero-backup-trigger:' + key).digest('hex');

if (process.argv[2] === '--decrypt') {
  if (!env.BACKUP_KEY) fail('BACKUP_KEY fehlt');
  const files = process.argv.slice(3);
  if (!files.length) fail('Dateien fehlen: node scripts/backup.mjs --decrypt part-0001.enc part-0002.enc …');
  for (const f of files) {
    let out; try { out = decrypt(fs.readFileSync(f), env.BACKUP_KEY); } catch (e) { fail(`Entschlüsseln von ${f} fehlgeschlagen (falscher BACKUP_KEY oder Datei beschädigt): ` + e.message); }
    for (let o = 0; o < out.length;) o += fs.writeSync(1, out, o); // synchron, damit nichts abgeschnitten wird
  }
  process.exit(0);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const KEY = env.BACKUP_KEY;
  if (!KEY || KEY.length < 16) fail('BACKUP_KEY fehlt oder ist kürzer als 16 Zeichen (GitHub → Settings → Secrets → Actions)');
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const projUrl = env.PROJECT_URL || (fs.readFileSync(env.CONFIG_PATH || path.join(root, 'config.js'), 'utf8').match(/supabaseUrl:\s*'([^']+)'/) || [])[1];
  if (!projUrl) fail('config.js: supabaseUrl fehlt');
  const url = projUrl.replace(/\/$/, '') + '/functions/v1/appbuero-backup?forceFunctionRegion=eu-central-1';
  const day = env.BACKUP_DATE || new Date().toISOString().slice(0, 10);
  const MAX = Number(env.BACKUP_MAX_PARTS || 2000);
  async function call(body) {
    for (let i = 0; ; i++) {
      let r, t = '';
      try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-backup-auth': triggerToken(KEY) }, body: JSON.stringify(body) }); t = await r.text(); } catch (e) { t = e.message; }
      let j = null; try { j = JSON.parse(t); } catch { /* leer */ }
      if (r && r.ok && j) return j;
      if (r && r.status === 401) fail('Server-Funktion lehnt ab (401): BACKUP_KEY bei GitHub und in Supabase verschieden? „Server einrichten“ starten.');
      if (r && r.status === 503) fail('Server-Funktion: ' + ((j && j.error) || 'nicht eingerichtet') + ' – „Server einrichten“ starten.');
      if (i >= 3) fail(`Server-Funktion (${body.action}) → ${r ? r.status : 'keine Verbindung'} ${String((j && j.error) || t).slice(0, 300)}`);
      await new Promise((s) => setTimeout(s, 4000 * (i + 1)));
    }
  }
  // 1) Teile schreiben (jeder Teil wird in Frankfurt verschlüsselt, hochgeladen, wieder gelesen und geprüft)
  const counts = {}; let n = 0, cursor = null, bytes = 0;
  do {
    n++; if (n > MAX) fail(`Mehr als ${MAX} Teile – Abbruch (BACKUP_MAX_PARTS erhöhen?)`);
    const r = await call({ action: 'part', day, n, cursor });
    for (const [k, v] of Object.entries(r.counts || {})) counts[k] = (counts[k] || 0) + v;
    bytes += r.bytes || 0; cursor = r.next;
  } while (cursor);
  console.log(`Gesichert (${n} Teil(e), verschlüsselt ${(bytes / 1048576).toFixed(2)} MB): ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  if (!counts['public.kv'] && counts['public.kv'] !== 0) fail('Tabelle public.kv fehlt in der Sicherung');
  // 2) Wiederherstellungs-Probe in Frankfurt: jeder Teil wird entschlüsselt und in Probe-Tabellen eingespielt (zurückgerollt)
  const restored = {};
  for (let i = 1; i <= n; i++) {
    const v = await call({ action: 'verify_part', day, n: i });
    if (!v.ok) fail(`Wiederherstellungs-Probe Teil ${i}: ${JSON.stringify(v.restored)} statt ${JSON.stringify(v.counts)}`);
    for (const [k, c] of Object.entries(v.restored || {})) restored[k] = (restored[k] || 0) + c;
  }
  const diff = Object.keys(counts).filter((k) => (restored[k] || 0) !== counts[k]);
  if (diff.length) fail('Wiederherstellungs-Probe: abweichend ' + diff.map((k) => `${k} ${restored[k] || 0}/${counts[k]}`).join(', '));
  // 3) Übersicht ablegen (erst jetzt gilt die Sicherung als vollständig), alte Sicherungen löschen
  const f = await call({ action: 'finish', day, parts: n, counts });
  for (const x of f.removed || []) console.log('Alt gelöscht: ' + x);
  console.log(`::notice::Sicherung erfolgreich: appbuero-${day} (${n} Teil(e), Wiederherstellungs-Probe in Frankfurt bestanden)`);
}
