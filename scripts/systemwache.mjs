// System-Wache (09.12.2026): prüft jeden Tag GEGEN DIE LIVE-UMGEBUNG, ob die Dinge wirklich funktionieren –
// nicht nur, ob Code „gesendet“ hat. Anlass: 07./08.12.2026 lehnte Brevo 1,5 Tage alle Mails ab, alle Tests waren grün.
// Jede Prüfung endet mit PASS, WARN (Hinweis) oder FAIL (→ Workflow rot → GitHub schickt Dogan eine Mail; unabhängig von Brevo).
//
//  1. Supabase-Projekt läuft
//  2. Täglicher Server-Lauf (06:00 UTC) lief in den letzten 26 Std. und meldete keine Fehler
//  3. Mail-Kette echt: Brevo-Versand (wie Tag-28/35-Erinnerung) an eine eigene Adresse @belege.appbuero.de →
//     Internet (MX) → Brevo-Eingang → appbuero-api → Beleg-Postfach-Eintrag inkl. PDF-Anhang
//  4. Anmelde-Mail-Kette echt: Supabase-Anmeldung verschickt eine Mail (Einladung) über Brevo-SMTP an dieselbe Adresse → kommt an
//  5. Nächtliche Sicherung: aktuelle Datei vorhanden, entschlüsselbar, vollständig, UND in eine leere Datenbank wiederherstellbar
//  6. Roboter-Prüfung: an (App + Server), oder höchstens 36 Std. bewusst aus
//  7. Anmelde-Einstellungen: Mailversand über Brevo-SMTP, Absender laut Secret MAIL_FROM (Ziel: info@appbuero.de)
//  8. KI-Kosten im Monat unter der Warnschwelle
//  9. Ablaufdaten (Schlüssel, Domains) aus .github/ablaufdaten.txt – Warnung 45 Tage vorher, rot wenn abgelaufen
// Benötigt: SUPABASE_ACCESS_TOKEN, BREVO_API_KEY, BACKUP_KEY, BUNNY_STORAGE_KEY, BUNNY_STORAGE_ZONE; für die Wiederherstellung PG_URL (leere Postgres).
// Schalter: SKIP_MAIL=1, SKIP_BACKUP=1 (z. B. für Probeläufe).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const env = process.env;
// Absender wie im Secret MAIL_FROM („AppBüro <info@…>“); Anzeigename immer „AppBüro“
const SENDER_MAIL = ((String(env.MAIL_FROM || '').match(/<([^>]+)>/) || [])[1] || String(env.MAIL_FROM || '').trim() || 'info@appbuero.de').toLowerCase();
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const API = env.SUPABASE_API || 'https://api.supabase.com';
const LIVE = env.LIVE_URL || 'https://dgnysr.github.io/eoffis/';
const INBOX_DOMAIN = 'belege.appbuero.de';
const WACHE_MAIL = 'appbuero-wache@example.com'; // Konto, dem die Wache-Postfachadresse gehört (keine echten Daten)
const WACHE_KEY = 'wachepostfach'; // → wachepostfach@belege.appbuero.de
const results = [];
const res = (kind, name, info = '') => { results.push([kind, name, info]); console.log(`${kind} ${name}${info ? ' – ' + String(info).slice(0, 400) : ''}`); };
const pass = (n, i) => res('PASS', n, i), warn = (n, i) => res('WARN', n, i), failc = (n, i) => res('FAIL', n, i);
// Entschlüsseln wie scripts/backup.mjs (dort nicht importieren: das Skript startet beim Laden eine Sicherung)
const MAGIC = Buffer.from('APPBUEROBK1');
// Übergang Umbenennung (10.12.2026): Sicherungen von vor der Umbenennung tragen die frühere Kennung; lesbar, bis die
// letzte davon nach 30 Tagen gelöscht ist (spätestens 10.01.2027), danach entfällt diese Zeile.
const MAGIC_OLD = Buffer.from('EOFFISBK1');
function decrypt(buf, pass) {
  const head = buf.subarray(0, MAGIC.length).equals(MAGIC) ? MAGIC : buf.subarray(0, MAGIC_OLD.length).equals(MAGIC_OLD) ? MAGIC_OLD : null;
  if (!head) throw new Error('Keine AppBüro-Sicherung');
  let o = head.length; const salt = buf.subarray(o, o += 16), iv = buf.subarray(o, o += 12), tag = buf.subarray(o, o += 16);
  const key = crypto.scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  return zlib.gunzipSync(Buffer.concat([d.update(buf.subarray(o)), d.final()]));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";

const cfg = fs.readFileSync(path.join(root, 'config.js'), 'utf8');
const ref = (cfg.match(/supabaseUrl:\s*'https:\/\/([a-z0-9]+)\.supabase\.co/) || [])[1];
const pu = `https://${ref}.supabase.co`;
if (!env.SUPABASE_ACCESS_TOKEN || !ref) { console.log('::error::SUPABASE_ACCESS_TOKEN oder config.js fehlt'); process.exit(1); }

async function api(method, p, body) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + p, { method, headers: { authorization: 'Bearer ' + env.SUPABASE_ACCESS_TOKEN, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text();
    if (r.ok) { try { return JSON.parse(t); } catch { return t; } }
    if ((r.status === 429 || r.status >= 500) && i < 5) { await sleep(3000 * (i + 1)); continue; }
    throw new Error(`${method} ${p.split('?')[0]} → ${r.status} ${t.slice(0, 200)}`);
  }
}
const sql = (query) => api('POST', `/v1/projects/${ref}/database/query`, { query });
const check = async (name, fn) => { try { await fn(); } catch (e) { failc(name, 'Prüfung abgebrochen: ' + e.message); } };

// ---------- 1. Projekt ----------
await check('Supabase-Projekt läuft', async () => {
  const p = await api('GET', `/v1/projects/${ref}`);
  (p.status === 'ACTIVE_HEALTHY' ? pass : failc)('Supabase-Projekt läuft', p.status);
});

// ---------- 2. Täglicher Lauf ----------
await check('Täglicher Server-Lauf', async () => {
  const [j] = await sql(`select r.status, r.start_time, extract(epoch from now() - r.start_time)/3600 as h from cron.job_run_details r where r.command like '%functions/v1/appbuero-api%' order by r.start_time desc limit 1`); // nach Befehl, nicht nach Job-Nummer: „Server einrichten“ legt den Job jedes Mal neu an
  if (!j) return failc('Täglicher Server-Lauf', 'noch nie gelaufen');
  if (j.status !== 'succeeded' || Number(j.h) > 26) return failc('Täglicher Server-Lauf', `letzter Lauf ${j.start_time}: ${j.status}`);
  // pg_net hebt Antworten nur einige Stunden auf – wenn noch da, auch den Inhalt prüfen
  const [a] = await sql(`select status_code, content, error_msg, timed_out from net._http_response where created > now() - interval '26 hours' and content like '%"trial"%' order by created desc limit 1`);
  if (!a) return pass('Täglicher Server-Lauf', `gestartet ${j.start_time} (Antwort nicht mehr gespeichert)`);
  let o = {}; try { o = JSON.parse(a.content || '{}'); } catch { /* */ }
  const errs = Object.keys(o).filter((k) => /Error$/.test(k)).map((k) => `${k}: ${o[k]}`);
  if (a.status_code !== 200 || a.timed_out || errs.length || (o.mailKey && o.mailKey !== 'ok')) failc('Täglicher Server-Lauf', `HTTP ${a.status_code} ${a.error_msg || ''} ${errs.join('; ')} mailKey=${o.mailKey}`);
  else pass('Täglicher Server-Lauf', JSON.stringify(o).slice(0, 300));
});

// ---------- 3./4. Mail-Ketten ----------
let svc = '';
const svcFetch = (p, init = {}) => fetch(pu + p, { ...init, headers: { apikey: svc, authorization: 'Bearer ' + svc, 'content-type': 'application/json', ...(init.headers || {}) } });
if (env.SKIP_MAIL === '1') warn('Mail-Ketten', 'übersprungen (SKIP_MAIL=1)');
else await check('Mail-Kette', async () => {
  const keys = await api('GET', `/v1/projects/${ref}/api-keys?reveal=true`);
  const k = (keys || []).find((x) => x.name === 'service_role') || (keys || []).find((x) => x.type === 'secret');
  svc = k && k.api_key; if (!svc) throw new Error('Server-Schlüssel nicht abrufbar');
  // Wache-Konto + feste Postfachadresse (einmalig anlegen, falls gelöscht)
  let [own] = await sql(`select id from auth.users where email = ${lit(WACHE_MAIL)}`);
  if (!own) {
    const r = await svcFetch('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email: WACHE_MAIL, password: crypto.randomBytes(24).toString('base64url'), email_confirm: true }) });
    if (!r.ok) throw new Error('Wache-Konto anlegen → ' + r.status);
    [own] = await sql(`select id from auth.users where email = ${lit(WACHE_MAIL)}`);
  }
  await sql(`insert into public.inbox_keys (owner, key) values (${lit(own.id)}, ${lit(WACHE_KEY)}) on conflict do nothing`);
  const [kk] = await sql(`select owner from public.inbox_keys where key = ${lit(WACHE_KEY)}`);
  if (!kk || kk.owner !== own.id) throw new Error('Postfachadresse gehört nicht dem Wache-Konto');
  const addr = `${WACHE_KEY}@${INBOX_DOMAIN}`;
  const start = new Date(Date.now() - 5000).toISOString();
  const tag = crypto.randomBytes(4).toString('hex');
  // 3) Brevo-API-Versand wie die Testphase-Erinnerungen, mit kleinem PDF-Anhang
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n').toString('base64');
  const br = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY || '', 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name: 'AppBüro', email: SENDER_MAIL }, to: [{ email: addr }], subject: `AppBüro-Wache ${tag}`, textContent: `Automatische Zustellprüfung ${tag}. Diese Mail prüft, ob AppBüro-Mails wirklich ankommen.`, attachment: [{ name: `wache-${tag}.pdf`, content: pdf }] }) });
  const brT = await br.text();
  if (!br.ok) failc('Mail-Kette Brevo-Versand → Postfach', `Brevo nimmt nicht an: ${br.status} ${brT.slice(0, 200)}`);
  // 4) Anmelde-Mail über Supabase (Einladung an dieselbe Adresse; das eingeladene Konto wird danach gelöscht)
  const old = await sql(`select id from auth.users where lower(email) = ${lit(addr)}`);
  for (const u of old) await svcFetch('/auth/v1/admin/users/' + u.id, { method: 'DELETE' });
  const inv = await svcFetch('/auth/v1/invite', { method: 'POST', body: JSON.stringify({ email: addr }) });
  const invT = await inv.text();
  if (!inv.ok) failc('Anmelde-Mail-Kette (Supabase → Brevo-SMTP → Postfach)', `Supabase verschickt nicht: ${inv.status} ${invT.slice(0, 200)}`);
  // Warten, bis beide angekommen sind (max. 10 Min.)
  let rows = [];
  for (let i = 0; i < 40; i++) {
    rows = await sql(`select id, subject, from_addr, files from public.inbox where owner = ${lit(own.id)} and received_at >= ${lit(start)}`);
    const gotApi = rows.some((r) => (r.subject || '').includes(tag)), gotInv = rows.some((r) => /eingeladen/i.test(r.subject || ''));
    if ((gotApi || !br.ok) && (gotInv || !inv.ok)) break;
    await sleep(15000);
  }
  if (br.ok) {
    const r = rows.find((x) => (x.subject || '').includes(tag));
    const files = r ? (typeof r.files === 'string' ? JSON.parse(r.files) : r.files) : [];
    if (!r) failc('Mail-Kette Brevo-Versand → Postfach', 'Mail nach 10 Min. nicht angekommen (Brevo-Absender, DNS/MX belege.appbuero.de oder Brevo-Eingang prüfen)');
    else if (!files.length) failc('Mail-Kette Brevo-Versand → Postfach', 'Mail kam an, aber ohne PDF-Anhang');
    else pass('Mail-Kette Brevo-Versand → Postfach', `angekommen von ${r.from_addr} mit ${files.length} Anhang`);
  }
  if (inv.ok) {
    const r = rows.find((x) => /eingeladen/i.test(x.subject || ''));
    (r ? pass : failc)('Anmelde-Mail-Kette (Supabase → Brevo-SMTP → Postfach)', r ? `angekommen von ${r.from_addr}` : 'Einladungsmail nach 10 Min. nicht angekommen');
  }
  // Aufräumen: eingeladenes Konto, Postfach-Einträge und Anhänge
  for (const u of await sql(`select id from auth.users where lower(email) = ${lit(addr)}`)) await svcFetch('/auth/v1/admin/users/' + u.id, { method: 'DELETE' });
  const paths = rows.flatMap((r) => (typeof r.files === 'string' ? JSON.parse(r.files) : r.files || []).map((f) => f.path)).filter(Boolean);
  if (paths.length) await svcFetch('/storage/v1/object/inbox', { method: 'DELETE', body: JSON.stringify({ prefixes: paths }) });
  if (rows.length) await sql(`delete from public.inbox where id in (${rows.map((r) => lit(r.id)).join(',')})`);
});

// ---------- 5. Sicherung ----------
if (env.SKIP_BACKUP === '1') warn('Sicherung', 'übersprungen (SKIP_BACKUP=1)');
else await check('Sicherung wiederherstellbar', async () => {
  const host = env.BUNNY_STORAGE_HOST || 'storage.bunnycdn.com', zone = env.BUNNY_STORAGE_ZONE || 'appbuero-sicherung';
  if (!env.BUNNY_STORAGE_KEY || !env.BACKUP_KEY) return failc('Sicherung wiederherstellbar', 'BUNNY_STORAGE_KEY oder BACKUP_KEY fehlt');
  const base = env.BUNNY_BASE || `https://${host}/${encodeURIComponent(zone)}/`; // BUNNY_BASE nur für Tests
  const ls = await fetch(base, { headers: { AccessKey: env.BUNNY_STORAGE_KEY, accept: 'application/json' } });
  if (!ls.ok) return failc('Sicherung wiederherstellbar', 'bunny.net-Liste → ' + ls.status);
  // zweites Präfix: Übergang Umbenennung (Sicherungen von vor dem 10.12.2026); sortiert nach Datum, nicht nach Namen
  const dayOf = (f) => (/(\d{4}-\d{2}-\d{2})\.enc$/.exec(f.ObjectName) || [])[1] || '';
  const files = (await ls.json()).filter((f) => /^(?:appbuero|eoffis)-\d{4}-\d{2}-\d{2}\.enc$/.test(f.ObjectName || '')).sort((a, b) => (dayOf(a) < dayOf(b) ? 1 : -1));
  if (!files.length) return failc('Sicherung wiederherstellbar', 'keine Sicherung gefunden');
  const f = files[0], age = (Date.now() - new Date(f.LastChanged + (/Z$/.test(f.LastChanged) ? '' : 'Z')).getTime()) / 36e5;
  (age <= 36 ? pass : failc)('Sicherung aktuell', `${f.ObjectName}, ${age.toFixed(1)} Std. alt, ${files.length} Sicherungen gespeichert`);
  const dl = await fetch(base + f.ObjectName, { headers: { AccessKey: env.BUNNY_STORAGE_KEY } });
  if (!dl.ok) return failc('Sicherung wiederherstellbar', 'Herunterladen → ' + dl.status);
  const lines = decrypt(Buffer.from(await dl.arrayBuffer()), env.BACKUP_KEY).toString().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const head = lines.shift();
  const byT = {}; for (const l of lines) (byT[l.t] ||= []).push(l.r);
  // Vergleich mit dem heutigen Stand: Konten und Daten dürfen nicht fehlen
  const live = {}; for (const t of head.tables) { const [s, n] = t.split('.'); const [c] = await sql(`select count(*)::int n from "${s}"."${n}"`).catch(() => [{ n: -1 }]); live[t] = c.n; }
  const miss = ['public.kv', 'auth.users', 'public.subscriptions'].filter((t) => (byT[t] || []).length < 0.7 * live[t]);
  (miss.length ? failc : pass)('Sicherung vollständig', head.tables.map((t) => `${t} ${(byT[t] || []).length}/${live[t]}`).join(', '));
  if (!env.PG_URL) return warn('Sicherung wiederherstellbar', 'PG_URL fehlt – Wiederherstellung nicht geprobt');
  // Wiederherstellen in eine leere Datenbank: Tabellen mit den Spaltentypen der Live-Datenbank anlegen, Zeilen einspielen, zählen
  const { default: pg } = await import('pg');
  const db = new pg.Client({ connectionString: env.PG_URL }); await db.connect();
  const cols = await sql(`select n.nspname s, c.relname t, a.attname col, case when tn.nspname = 'pg_catalog' then format_type(a.atttypid, a.atttypmod) else 'text' end typ
    from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace join pg_type ty on ty.oid = a.atttypid join pg_namespace tn on tn.oid = ty.typnamespace
    where a.attnum > 0 and not a.attisdropped and c.relkind = 'r' and (n.nspname = 'public' or (n.nspname = 'auth' and c.relname in ('users','identities'))) order by a.attnum`);
  let bad = [];
  for (const t of head.tables) {
    const [s, n] = t.split('.'); const cs = cols.filter((c) => c.s === s && c.t === n);
    await db.query(`create schema if not exists "${s}"; drop table if exists "${s}"."${n}"; create table "${s}"."${n}" (${cs.map((c) => `"${c.col}" ${c.typ}`).join(', ')})`);
    for (const r of byT[t] || []) await db.query(`insert into "${s}"."${n}" select * from jsonb_populate_record(null::"${s}"."${n}", $1::jsonb)`, [JSON.stringify(r)]);
    const { rows: [c] } = await db.query(`select count(*)::int n from "${s}"."${n}"`);
    if (c.n !== (byT[t] || []).length) bad.push(`${t} ${c.n}/${(byT[t] || []).length}`);
  }
  // Stichprobe: Daten eines Kontos sind nach der Wiederherstellung lesbar
  const { rows: [kv] } = await db.query(`select count(*)::int n, count(distinct owner)::int o from public.kv where data is not null`);
  await db.end();
  (bad.length || !kv.n ? failc : pass)('Sicherung wiederherstellbar', bad.length ? 'abweichend: ' + bad.join(', ') : `${lines.length} Zeilen in leere Datenbank eingespielt, ${kv.n} Datensätze von ${kv.o} Konten lesbar`);
});

// ---------- 6. Roboter-Prüfung ----------
await check('Roboter-Prüfung', async () => {
  const mark = path.join(root, '.github', 'roboter_pruefung_aus.txt');
  const auth = await api('GET', `/v1/projects/${ref}/config/auth`);
  const liveCfg = await (await fetch(LIVE + 'config.js?nc=' + Date.now(), { cache: 'no-store' })).text();
  const keyLive = (liveCfg.match(/turnstileSiteKey:\s*'([^']*)'/) || [])[1] || '';
  if (fs.existsSync(mark)) {
    const h = (Date.now() - new Date(fs.readFileSync(mark, 'utf8').trim()).getTime()) / 36e5;
    (h <= 40 ? warn : failc)('Roboter-Prüfung', `bewusst AUS seit ${h.toFixed(1)} Std. (Testlauf)`);
  } else if (!auth.security_captcha_enabled || !keyLive) failc('Roboter-Prüfung', `AUS ohne Merkzettel: Server ${auth.security_captcha_enabled ? 'an' : 'aus'}, App ${keyLive ? 'an' : 'aus'}`);
  else pass('Roboter-Prüfung', 'Server und App an');
  // 7. Anmelde-Mails
  const smtpOk = /brevo|sendinblue/i.test(auth.smtp_host || '') && String(auth.smtp_admin_email || '').toLowerCase() === SENDER_MAIL;
  (smtpOk ? pass : failc)('Anmelde-Mails über Brevo-SMTP', `${auth.smtp_host || 'kein eigener SMTP'} / ${auth.smtp_admin_email || '?'}`);
  (auth.external_google_enabled ? pass : warn)('Google-Anmeldung in Supabase eingeschaltet', auth.external_google_enabled ? 'an (Google-Seite: Status „Test“ = nur eingetragene Testnutzer)' : 'aus');
});

// ---------- 8. KI-Kosten ----------
await check('KI-Kosten', async () => {
  const [b] = await sql(`select public.ai_budget(1e9, 1e9) as b`);
  const m = Number(b.b.month), warnAt = Number(env.AI_MONTH_WARN_USD || 35);
  (m < warnAt ? pass : warn)('KI-Kosten Monat', `${m.toFixed(2)} USD (Bremse ${env.AI_MONTH_CAP_HINT || '50'} USD, Warnung ab ${warnAt})`);
});

// ---------- 9. Ablaufdaten ----------
await check('Ablaufdaten', async () => {
  const f = path.join(root, '.github', 'ablaufdaten.txt');
  if (!fs.existsSync(f)) return warn('Ablaufdaten', 'Datei .github/ablaufdaten.txt fehlt');
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = /^(\d{4}-\d{2}-\d{2})\s+(.+)$/.exec(l.trim()); if (!m) continue;
    const d = (new Date(m[1] + 'T00:00:00Z') - Date.now()) / 864e5;
    if (d < 0) failc('Abgelaufen: ' + m[2], m[1]); else if (d < 45) warn('Läuft bald ab: ' + m[2], `${m[1]} (in ${Math.ceil(d)} Tagen)`);
  }
  pass('Ablaufdaten geprüft');
});

const nf = results.filter((r) => r[0] === 'FAIL').length, nw = results.filter((r) => r[0] === 'WARN').length;
const icon = { PASS: '✅', WARN: '⚠️', FAIL: '❌' };
if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `### System-Wache ${new Date().toISOString().slice(0, 16)} UTC\n${results.map(([k, n, i]) => `- ${icon[k]} **${n}** ${i ? '– ' + String(i).replace(/\n/g, ' ').slice(0, 300) : ''}`).join('\n')}\n`);
for (const [k, n, i] of results) if (k !== 'PASS') console.log(`::${k === 'FAIL' ? 'error' : 'warning'}::${n}: ${String(i).replace(/\n/g, ' ').slice(0, 300)}`);
console.log(`System-Wache: ${results.length - nf - nw} ok, ${nw} Hinweise, ${nf} Fehler`);
process.exit(nf ? 1 : 0);
