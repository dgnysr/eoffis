// AppBüro – nächtliche Sicherung in Frankfurt (Pflichtpunkt 3, Dogans Ja 11.12.2026).
// Bisher las ein GitHub-Rechner (USA) die Datenbank unverschlüsselt und verschlüsselte erst dort. Jetzt liest, verschlüsselt,
// prüft und speichert diese Server-Funktion alles selbst – sie läuft fest in Frankfurt (forceFunctionRegion=eu-central-1).
// GitHub stößt nur an und erhält ausschließlich Zahlen (Zeilen, Bytes), nie Inhalte.
//
// Format unverändert zur bisherigen Sicherung (scripts/backup.mjs): NDJSON-Zeilen {t:"schema.tabelle", r:{…}}, gzip,
// AES-256-GCM, Schlüssel per scrypt aus BACKUP_KEY. Neu: aufgeteilt in Teile appbuero-<Tag>/part-0001.enc …, die erste Zeile
// von Teil 1 ist der Kopf; aneinandergehängt ergeben die entschlüsselten Teile genau eine Sicherung im bisherigen Format.
//
// Anstoß nur mit Kopfzeile x-backup-auth = sha256('appbuero-backup-trigger:' + BACKUP_KEY) (hex) – wer anstoßen darf, kennt
// also den Sicherungsschlüssel ohnehin; es braucht kein weiteres Geheimnis.
// Aktionen (POST):
//   {action:'part', day, n, cursor}   – nächsten Teil schreiben (höchstens ~3 MB Rohdaten), Antwort {next, rows, bytes}
//   {action:'finish', day, parts, counts} – Übersicht manifest.json (nur Zahlen) ablegen, alte Sicherungen (> KEEP_DAYS) löschen
//   {action:'verify_part', day, n}    – Teil laden, entschlüsseln, in eine Probe-Tabelle (Transaktion, danach zurückgerollt)
//                                       einspielen und zählen – Wiederherstellungs-Probe ebenfalls in Frankfurt
//   {action:'status'}                 – neueste Sicherung: Tag, Alter, Teile, Zeilen je Tabelle, Live-Zeilen je Tabelle
import postgres from 'npm:postgres@3.4.11';
import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const env = (k: string) => Deno.env.get(k) ?? '';
const MAGIC = Buffer.from('APPBUEROBK1');
const PART_BYTES = Number(env('BACKUP_PART_BYTES') || 3_000_000);
const KEEP = Number(env('BACKUP_KEEP_DAYS') || 30);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });

let keyCache: { salt: Buffer; key: Buffer } | null = null;
const keyFrom = (pass: string, salt: Buffer) => crypto.scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }) as Buffer;
function encKey() { // ein Schlüssel je Aufruf (scrypt ist absichtlich langsam)
  if (!keyCache) { const salt = crypto.randomBytes(16); keyCache = { salt, key: keyFrom(env('BACKUP_KEY'), salt) }; }
  return keyCache;
}
export function encrypt(plain: Buffer) {
  const { salt, key } = encKey(), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(zlib.gzipSync(plain)), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}
export function decrypt(buf: Buffer) {
  if (!buf.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('Keine AppBüro-Sicherung');
  let o = MAGIC.length; const salt = buf.subarray(o, o += 16), iv = buf.subarray(o, o += 12), tag = buf.subarray(o, o += 16);
  const key = keyCache && keyCache.salt.equals(salt) ? keyCache.key : keyFrom(env('BACKUP_KEY'), Buffer.from(salt));
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  return zlib.gunzipSync(Buffer.concat([d.update(buf.subarray(o)), d.final()]));
}

const bunnyBase = () => `https://${env('BUNNY_STORAGE_HOST') || 'storage.bunnycdn.com'}/${encodeURIComponent(env('BUNNY_STORAGE_ZONE') || 'appbuero-sicherung')}/`;
async function bunny(method: string, p: string, body?: Uint8Array | string) {
  for (let i = 0; ; i++) {
    const r = await fetch(bunnyBase() + p, { method, headers: { AccessKey: env('BUNNY_STORAGE_KEY'), accept: '*/*', ...(body ? { 'content-type': 'application/octet-stream' } : {}) }, body });
    if (r.ok || r.status === 404 || i >= 4 || (r.status !== 429 && r.status < 500)) return r;
    await new Promise((s) => setTimeout(s, 2000 * (i + 1)));
  }
}

let sqlConn: ReturnType<typeof postgres> | null = null;
const db = () => (sqlConn ||= postgres(env('SUPABASE_DB_URL'), { prepare: false, max: 1, idle_timeout: 5, connect_timeout: 15 }));
const ident = (s: string) => '"' + String(s).replace(/"/g, '""') + '"';
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(4, '0');

async function tables(): Promise<string[]> {
  const rows = await db().unsafe(`select table_schema || '.' || table_name as n from information_schema.tables
    where table_type = 'BASE TABLE' and (table_schema = 'public' or (table_schema = 'auth' and table_name in ('users', 'identities'))) order by table_schema, table_name`);
  return rows.map((r: { n: string }) => r.n);
}

/** Nächsten Teil schreiben. cursor = {i: Tabellen-Index, off: Zeilen-Versatz}; Reihenfolge stabil über ctid wie bisher. */
async function part(day: string, n: number, cursor: { i: number; off: number } | null) {
  const list = await tables();
  if (!list.includes('public.kv')) throw new Error('Tabelle public.kv nicht gefunden – falsches Projekt?');
  const lines: string[] = [];
  if (n === 1) lines.push(JSON.stringify({ appbuero_backup: 1, project: new URL(env('SUPABASE_URL')).hostname.split('.')[0], created_at: new Date().toISOString(), tables: list, region: env('SB_REGION') || null }));
  let i = cursor ? cursor.i : 0, off = cursor ? cursor.off : 0, bytes = 0, rows = 0;
  const counts: Record<string, number> = {};
  while (i < list.length && bytes < PART_BYTES) {
    const [s, t] = list[i].split('.');
    const page = list[i] === 'public.kv' ? 5 : 500;
    const got = await db().unsafe(`select to_jsonb(x) as r from ${ident(s)}.${ident(t)} x order by x.ctid limit ${page} offset ${off}`);
    for (const g of got) { const l = JSON.stringify({ t: list[i], r: g.r }); lines.push(l); bytes += l.length; }
    counts[list[i]] = (counts[list[i]] || 0) + got.length; rows += got.length;
    if (got.length < page) { i++; off = 0; } else off += got.length;
  }
  const plain = Buffer.from(lines.join('\n') + (lines.length ? '\n' : ''));
  const enc = encrypt(plain);
  const file = `appbuero-${day}/part-${pad(n)}.enc`;
  let r = await bunny('PUT', file, enc);
  if (!r.ok) throw new Error(`Hochladen ${file} → ${r.status}`);
  r = await bunny('GET', file);
  if (!r.ok) throw new Error(`Prüfen ${file} → ${r.status}`);
  const back = Buffer.from(await r.arrayBuffer());
  if (!back.equals(enc)) throw new Error(`Prüfen ${file}: hochgeladene Datei weicht ab`);
  if (decrypt(back).length !== plain.length) throw new Error(`Prüfen ${file}: Entschlüsselung weicht ab`);
  return { file, rows, bytes: enc.length, counts, next: i < list.length ? { i, off } : null };
}

async function finish(day: string, parts: number, counts: Record<string, number>) {
  const manifest = { appbuero_backup: 2, day, parts, counts, created_at: new Date().toISOString(), region: env('SB_REGION') || null };
  const r = await bunny('PUT', `appbuero-${day}/manifest.json`, JSON.stringify(manifest));
  if (!r.ok) throw new Error('Übersicht hochladen → ' + r.status);
  // Alte Sicherungen löschen: Ordner appbuero-<Tag>/ und frühere Einzeldateien (appbuero-/eoffis-<Tag>.enc), nie die heutige
  const limit = new Date(Date.now() - KEEP * 864e5).toISOString().slice(0, 10), removed: string[] = [];
  const ls = await bunny('GET', '');
  if (ls.ok) for (const f of (await ls.json()) as { ObjectName: string; IsDirectory: boolean }[]) {
    const m = /^(?:appbuero|eoffis)-(\d{4}-\d{2}-\d{2})(\.enc)?$/.exec(f.ObjectName || '');
    if (!m || m[1] >= limit || m[1] === day) continue;
    if (f.IsDirectory) {
      const inner = await bunny('GET', f.ObjectName + '/');
      if (inner.ok) for (const x of (await inner.json()) as { ObjectName: string }[]) await bunny('DELETE', `${f.ObjectName}/${x.ObjectName}`);
      await bunny('DELETE', f.ObjectName + '/');
    } else await bunny('DELETE', f.ObjectName);
    removed.push(f.ObjectName);
  }
  return { manifest, removed };
}

/** Wiederherstellungs-Probe in Frankfurt: Teil entschlüsseln, Zeilen in Probe-Tabellen (gleiche Spalten wie live) einspielen, zählen, zurückrollen. */
async function verifyPart(day: string, n: number) {
  const r = await bunny('GET', `appbuero-${day}/part-${pad(n)}.enc`);
  if (!r.ok) throw new Error(`Teil ${n} herunterladen → ${r.status}`);
  const lines = decrypt(Buffer.from(await r.arrayBuffer())).toString().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  if (n === 1 && !(lines[0] && lines[0].appbuero_backup)) throw new Error('Kopfzeile fehlt');
  const byT: Record<string, unknown[]> = {};
  for (const l of lines) if (l.t) (byT[l.t] ||= []).push(l.r);
  const restored: Record<string, number> = {};
  try {
    await db().begin(async (tx) => {
      for (const [name, rows] of Object.entries(byT)) {
        const [s, t] = name.split('.'), probe = 'probe_' + s + '_' + t;
        // 12.12.2026: Sicherungen von vor einer Schema-Erweiterung (z. B. neue Spalte contract_notified, Pflichtpunkt 12) haben die neue
        // Spalte noch nicht → nur die Spalten der Sicherung einspielen, fehlende bekommen ihren Standardwert (wie bei einer echten Wiederherstellung)
        await tx.unsafe(`create temp table ${ident(probe)} (like ${ident(s)}.${ident(t)} including defaults) on commit drop`);
        const live = new Set(((await tx.unsafe(`select column_name from information_schema.columns where table_schema = $1 and table_name = $2`, [s, t])) as { column_name: string }[]).map((c) => c.column_name));
        const cols = [...new Set(rows.flatMap((x) => Object.keys(x as Record<string, unknown>)))].filter((c) => live.has(c)).map(ident).join(', ');
        await tx.unsafe(`insert into ${ident(probe)} (${cols}) select ${cols} from jsonb_populate_recordset(null::${ident(probe)}, $1::text::jsonb)`, [JSON.stringify(rows)]);
        const [c] = await tx.unsafe(`select count(*)::int as n from ${ident(probe)}`);
        restored[name] = c.n;
      }
      throw new Error('__rollback__'); // nichts bleibt zurück
    });
  } catch (e) { if ((e as Error).message !== '__rollback__') throw e; }
  const ok = Object.entries(byT).every(([k, v]) => restored[k] === v.length);
  return { n, ok, counts: Object.fromEntries(Object.entries(byT).map(([k, v]) => [k, v.length])), restored };
}

async function status() {
  const ls = await bunny('GET', '');
  if (!ls.ok) throw new Error('bunny.net-Liste → ' + ls.status);
  const dirs = ((await ls.json()) as { ObjectName: string; IsDirectory: boolean }[]).filter((f) => f.IsDirectory && /^appbuero-\d{4}-\d{2}-\d{2}$/.test(f.ObjectName)).map((f) => f.ObjectName).sort().reverse();
  for (const d of dirs) {
    const m = await bunny('GET', d + '/manifest.json');
    if (!m.ok) continue; // Sicherung dieses Tages unvollständig → ältere nehmen
    const man = await m.json();
    const live: Record<string, number> = {};
    for (const t of Object.keys(man.counts || {})) { const [s, n] = t.split('.'); const [c] = await db().unsafe(`select count(*)::int as n from ${ident(s)}.${ident(n)}`); live[t] = c.n; }
    return { day: man.day, parts: man.parts, counts: man.counts, live, age_hours: (Date.now() - new Date(man.created_at).getTime()) / 36e5, backups: dirs.length, region: env('SB_REGION') || null };
  }
  return { day: null, backups: 0 };
}

Deno.serve(async (req) => {
  if (!env('BACKUP_KEY') || env('BACKUP_KEY').length < 16 || !env('BUNNY_STORAGE_KEY')) return json({ error: 'BACKUP_KEY oder BUNNY_STORAGE_KEY fehlt', code: 'not_configured' }, 503);
  const want = Buffer.from(crypto.createHash('sha256').update('appbuero-backup-trigger:' + env('BACKUP_KEY')).digest('hex'));
  const got = Buffer.from(String(req.headers.get('x-backup-auth') || ''));
  if (req.method !== 'POST' || got.length !== want.length || !crypto.timingSafeEqual(got, want)) return json({ error: 'Nicht erlaubt' }, 401);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { /* leer */ }
  const day = String(b.day || new Date().toISOString().slice(0, 10)), n = Number(b.n || 1);
  if (!DAY_RE.test(day) || !(n >= 1 && n <= 9999)) return json({ error: 'Ungültige Angabe' }, 400);
  try {
    if (b.action === 'part') return json(await part(day, n, (b.cursor as { i: number; off: number }) || null));
    if (b.action === 'finish') return json(await finish(day, Number(b.parts) || 0, (b.counts as Record<string, number>) || {}));
    if (b.action === 'verify_part') return json(await verifyPart(day, n));
    if (b.action === 'status') return json(await status());
    return json({ error: 'Unbekannte Aktion' }, 400);
  } catch (e) {
    console.error('Sicherung:', (e as Error).message);
    return json({ error: String((e as Error).message).slice(0, 300) }, 500); // nur Fehlertext, keine Inhalte
  }
});
