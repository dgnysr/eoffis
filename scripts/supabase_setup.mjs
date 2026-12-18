// Richtet das Supabase-Projekt von AppBüro vollständig ein bzw. bringt es auf den Stand dieses Repos (beliebig oft ausführbar):
// Projekt aufwecken → Datenbank (schema.sql) → Geheimschlüssel → KI-Funktion + appbuero-api → Anmeldung → täglicher Lauf → Prüfung.
// Läuft im GitHub-Workflow „Server einrichten“. Benötigt nur SUPABASE_ACCESS_TOKEN (Supabase → Account → Access Tokens).
// Optional: OPERATOR_EMAIL (eigenes Konto dauerhaft freischalten), BEDROCK_API_KEY, BEDROCK_MODEL_ID, BREVO_API_KEY, MAIL_FROM (werden nur gesetzt, wenn übergeben),
// BREVO_SMTP_USER + BREVO_SMTP_KEY (Anmelde-Mails über Brevo), GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET (Anmeldung mit Google), TURNSTILE_SECRET (Roboter-Prüfung).
// Für Tests überschreibbar: SUPABASE_API, PROJECT_URL, CONFIG_PATH, SUPABASE_CLI, SETUP_WAIT_MS.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const env = process.env;
const TOKEN = env.SUPABASE_ACCESS_TOKEN;
const API = env.SUPABASE_API || 'https://api.supabase.com';
const CONFIG = env.CONFIG_PATH || path.join(root, 'config.js');
const WAIT = Number(env.SETUP_WAIT_MS || 10000);
const SITE = 'https://dgnysr.github.io/eoffis/';
const log = (...a) => console.log(...a);
const fail = (m) => { console.log('FEHLER: ' + m); process.exit(1); };
if (!TOKEN) fail('SUPABASE_ACCESS_TOKEN fehlt (GitHub → Settings → Secrets → Actions).');

let cfg = fs.readFileSync(CONFIG, 'utf8');
const cfgVal = (k) => (cfg.match(new RegExp(k + ":\\s*'([^']*)'")) || [])[1] || '';
const projUrl = env.PROJECT_URL || cfgVal('supabaseUrl');
const ref = (cfgVal('supabaseUrl').match(/^https:\/\/([a-z0-9]+)\.supabase\.co/) || [])[1];
const aiName = cfgVal('aiFunction') || 'ai';
const anonKey = cfgVal('supabaseAnonKey');
if (!ref || !anonKey) fail('config.js: supabaseUrl/supabaseAnonKey fehlen.');

async function api(method, p, body, okStatus = [200, 201, 204]) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + p, { method, headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    if (okStatus.includes(r.status)) { try { return JSON.parse(text); } catch { return text; } }
    if ((r.status === 429 || r.status >= 500) && i < 4) { await new Promise((s) => setTimeout(s, WAIT / 5 * (i + 1))); continue; }
    if (r.status === 401) fail('Zugangsschlüssel (SUPABASE_ACCESS_TOKEN) ungültig oder abgelaufen.');
    fail(`${method} ${p} → ${r.status} ${text.slice(0, 400)}`);
  }
}
const sql = (query) => api('POST', `/v1/projects/${ref}/database/query`, { query });
const b64u = (buf) => Buffer.from(buf).toString('base64url');

// 1) Projekt erreichbar? Gratis-Projekte schlafen nach 7 Tagen ohne Nutzung ein → aufwecken und warten
let proj = await api('GET', `/v1/projects/${ref}`);
log(`Projekt ${ref}: ${proj.status}`);
if (/PAUSED|INACTIVE/.test(proj.status)) { await api('POST', `/v1/projects/${ref}/restore`); log('Projekt wird aufgeweckt …'); }
for (let i = 0; proj.status !== 'ACTIVE_HEALTHY'; i++) {
  if (i > 90) fail('Projekt wurde nicht rechtzeitig bereit (Status ' + proj.status + ').');
  await new Promise((s) => setTimeout(s, WAIT));
  proj = await api('GET', `/v1/projects/${ref}`);
}

// 2) Datenbank
await sql(fs.readFileSync(path.join(root, 'supabase/schema.sql'), 'utf8'));
log('Datenbank: schema.sql eingespielt');
if (fs.existsSync(path.join(root, 'supabase/duties.sql'))) { await sql(fs.readFileSync(path.join(root, 'supabase/duties.sql'), 'utf8')); log('Datenbank: Pflichtenlisten (duties.sql) eingespielt'); }
if (env.OPERATOR_EMAIL) {
  await sql(`insert into public.operators (email) values (lower(${lit(env.OPERATOR_EMAIL)})) on conflict do nothing`);
  const r = await sql(`insert into public.subscriptions (owner, status) select id, 'active' from auth.users where public.appbuero_mailkey(email) = public.appbuero_mailkey(${lit(env.OPERATOR_EMAIL)})
    on conflict (owner) do update set status = 'active' returning owner`);
  log(Array.isArray(r) && r.length ? 'Betreiber-Konto dauerhaft freigeschaltet' : 'Betreiber-Adresse vorgemerkt: wird beim Anlegen des Kontos automatisch freigeschaltet');
}
// Anmelde-Mails auf Deutsch, Anrede „Sie“ (27.11.2026). Nur mit eigener SMTP-Adresse änderbar.
function authMailTexts() {
  const box = (title, text, btn) => `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#1f2933">
<h2 style="color:#0b5d4b">${title}</h2><p>${text}</p>
<p><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b5d4b;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">${btn}</a></p>
<p style="font-size:13px;color:#555">Falls der Knopf nicht funktioniert, kopieren Sie diesen Link in Ihren Browser:<br>{{ .ConfirmationURL }}</p>
<p style="font-size:13px;color:#555">Sie haben das nicht angefordert? Dann können Sie diese E-Mail einfach ignorieren.</p>
<p style="font-size:13px;color:#555">Ihr AppBüro-Team</p></div>`;
  return {
    mailer_subjects_confirmation: 'AppBüro: Bitte bestätigen Sie Ihre E-Mail-Adresse',
    mailer_templates_confirmation_content: box('Willkommen bei AppBüro', 'Bitte bestätigen Sie Ihre E-Mail-Adresse. Danach ist Ihr Konto gesichert.', 'E-Mail-Adresse bestätigen'),
    mailer_subjects_email_change: 'AppBüro: Bitte bestätigen Sie Ihre E-Mail-Adresse',
    mailer_templates_email_change_content: box('Konto sichern', 'Bitte bestätigen Sie, dass Sie AppBüro mit der Adresse {{ .NewEmail }} nutzen möchten. Danach ist Ihr Konto gesichert und Ihre Unterlagen bleiben erhalten.', 'Jetzt bestätigen'),
    mailer_subjects_magic_link: 'AppBüro: Ihr Anmelde-Link',
    mailer_templates_magic_link_content: box('Anmelden bei AppBüro', 'Tippen Sie auf den Knopf, um sich bei AppBüro anzumelden. Der Link gilt nur kurze Zeit.', 'Jetzt anmelden'),
    mailer_subjects_recovery: 'AppBüro: Kennwort zurücksetzen',
    mailer_templates_recovery_content: box('Kennwort zurücksetzen', 'Sie haben angefordert, Ihr Kennwort zurückzusetzen. Tippen Sie auf den Knopf, um ein neues Kennwort festzulegen.', 'Neues Kennwort festlegen'),
    mailer_subjects_invite: 'AppBüro: Sie wurden eingeladen',
    mailer_templates_invite_content: box('Einladung zu AppBüro', 'Sie wurden zu AppBüro eingeladen. Tippen Sie auf den Knopf, um Ihr Konto zu aktivieren.', 'Einladung annehmen'),
  };
}
function lit(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }

// 3) Geheimschlüssel: vorhandene bleiben (APPBUERO_ENC_KEY darf sich nie ändern), fehlende werden erzeugt
const have = new Set((await api('GET', `/v1/projects/${ref}/secrets`)).map((s) => s.name));
const put = [];
if (!have.has('APPBUERO_ENC_KEY')) put.push({ name: 'APPBUERO_ENC_KEY', value: b64u(crypto.randomBytes(32)) });
let vapidPub = cfgVal('vapidPublicKey');
if (!have.has('VAPID_PRIVATE_KEY') || !have.has('VAPID_PUBLIC_KEY') || !vapidPub) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const pj = publicKey.export({ format: 'jwk' }), sj = privateKey.export({ format: 'jwk' });
  vapidPub = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(pj.x, 'base64url'), Buffer.from(pj.y, 'base64url')]));
  put.push({ name: 'VAPID_PUBLIC_KEY', value: vapidPub }, { name: 'VAPID_PRIVATE_KEY', value: sj.d });
}
// Beleg-Postfach: Kennwort in der Brevo-Webhook-Adresse. Prüfung 09.12.2026: NICHT mehr bei jedem Lauf erneuern –
// zwischen neuem Server-Kennwort und Webhook-Umstellung lehnte der Server eingehende Mails ab (403, Mail verloren).
// Vorhandenes Kennwort aus der Brevo-Webhook-Adresse weiterverwenden; neu nur, wenn es keins gibt.
const INBOX_DOMAIN = (env.INBOX_DOMAIN || 'belege.appbuero.de').toLowerCase();
let inboundSecret = '';
if (env.BREVO_API_KEY) {
  const brevoBase = (env.BREVO_API || 'https://api.brevo.com').replace(/\/$/, '');
  const lst = await fetch(brevoBase + '/v3/webhooks?type=inbound', { headers: { 'api-key': env.BREVO_API_KEY.trim(), accept: 'application/json' } }).then((r) => r.json()).catch(() => ({}));
  const cur = ((lst && lst.webhooks) || []).find((w) => String(w.domain || '').toLowerCase() === INBOX_DOMAIN);
  const old = cur && (String(cur.url || '').match(/[?&]inbound=([0-9a-f]{32,})/) || [])[1];
  inboundSecret = old && have.has('INBOUND_SECRET') ? old : crypto.randomBytes(24).toString('hex');
}
if (inboundSecret) put.push({ name: 'INBOUND_SECRET', value: inboundSecret });
const cronSecret = b64u(crypto.randomBytes(24)); // wird bei jedem Lauf erneuert und gleichzeitig im Zeitplan eingetragen
put.push({ name: 'CRON_SECRET', value: cronSecret }, { name: 'SITE_URL', value: SITE }, { name: 'VAPID_SUBJECT', value: SITE });
for (const k of ['BEDROCK_API_KEY', 'BEDROCK_MODEL_ID', 'BREVO_API_KEY', 'MAIL_FROM', 'BACKUP_KEY', 'BUNNY_STORAGE_KEY', 'BUNNY_STORAGE_ZONE', 'BUNNY_STORAGE_HOST']) if (env[k]) put.push({ name: k, value: env[k] }); // BACKUP_/BUNNY_: Sicherung in Frankfurt (Pflichtpunkt 3)
await api('POST', `/v1/projects/${ref}/secrets`, put);
log('Geheimschlüssel gesetzt: ' + put.map((s) => s.name).join(', '));
const aiOk = (have.has('BEDROCK_API_KEY') || env.BEDROCK_API_KEY) && (have.has('BEDROCK_MODEL_ID') || env.BEDROCK_MODEL_ID);
const missing = [...(aiOk ? [] : ['BEDROCK_API_KEY + BEDROCK_MODEL_ID']), ...['BREVO_API_KEY', 'MAIL_FROM'].filter((k) => !have.has(k) && !env[k])];

// 4) Funktionen (Verify JWT aus – beide prüfen die Anmeldung selbst)
const wd = fs.mkdtempSync(path.join(os.tmpdir(), 'appbuero-fn-'));
const fns = { [aiName]: 'ai', 'appbuero-api': 'appbuero-api', 'appbuero-backup': 'backup' }; // appbuero-backup: Sicherung in Frankfurt (11.12.2026)
fs.mkdirSync(path.join(wd, 'supabase'), { recursive: true });
fs.writeFileSync(path.join(wd, 'supabase/config.toml'), `project_id = "appbuero"\n` + Object.keys(fns).map((n) => `[functions.${n}]\nverify_jwt = false\n`).join(''));
const cliBin = env.SUPABASE_CLI || 'supabase';
let cliHelp = ''; try { cliHelp = execFileSync(cliBin, ['functions', 'deploy', '--help'], { encoding: 'utf8' }); } catch (e) { cliHelp = String(e.stdout || ''); }
const yes = /--yes\b/.test(cliHelp) ? ['--yes'] : []; // neuere CLI-Versionen fragen sonst nach und brechen ab
for (const [name, src] of Object.entries(fns)) {
  fs.mkdirSync(path.join(wd, 'supabase/functions', name), { recursive: true });
  fs.copyFileSync(path.join(root, 'supabase/functions', src, 'index.ts'), path.join(wd, 'supabase/functions', name, 'index.ts'));
  execFileSync(cliBin, ['functions', 'deploy', name, '--project-ref', ref, '--no-verify-jwt', '--use-api', '--workdir', wd, ...yes], { stdio: 'inherit', env: { ...env, SUPABASE_ACCESS_TOKEN: TOKEN } });
  log('Funktion bereitgestellt: ' + name);
}
// P1 Sicherheit (11.12.2026): KI nur über Bedrock EU. Reste des früheren Anthropic-Wegs (USA) werden entfernt (erst nach dem Bereitstellen der neuen KI-Funktion), damit kein Ausweichweg mehr möglich ist.
const OLD_AI = ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'AI_PROVIDER', 'AI_US_FALLBACK'].filter((k) => have.has(k));
if (OLD_AI.length) { await api('DELETE', `/v1/projects/${ref}/secrets`, OLD_AI); log('Alte KI-Schlüssel entfernt: ' + OLD_AI.join(', ')); }
// Phase 2 Umbenennung (Dogans Ja nötig, frühestens 16.12.2026): Reste unter dem früheren Namen entfernen.
// Server-Funktion eoffis-api (seit 10.12. ungenutzt, alter Code ohne Einladungs- und Zwei-Faktor-Prüfung), Schlüssel EOFFIS_ENC_KEY, leeres Wache-Konto, Brevo-Weiterleitung der alten Beleg-Adressen.
{
  const fnList = await api('GET', `/v1/projects/${ref}/functions`);
  if ((fnList || []).some((f) => f.slug === 'eoffis-api')) { await api('DELETE', `/v1/projects/${ref}/functions/eoffis-api`); log('Alte Server-Funktion eoffis-api entfernt'); }
  if (have.has('EOFFIS_ENC_KEY')) { await api('DELETE', `/v1/projects/${ref}/secrets`, ['EOFFIS_ENC_KEY']); log('Alter Schlüssel EOFFIS_ENC_KEY entfernt'); }
  const gone = await sql(`delete from auth.users where email = 'eoffis-wache@example.com' returning id`);
  if (Array.isArray(gone) && gone.length) log('Altes Wache-Konto entfernt');
  if (env.BREVO_API_KEY) {
    const bb = (env.BREVO_API || 'https://api.brevo.com').replace(/\/$/, ''), hh = { 'api-key': env.BREVO_API_KEY.trim(), accept: 'application/json' };
    const wl = await fetch(bb + '/v3/webhooks?type=inbound', { headers: hh }).then((r) => r.json()).catch(() => ({}));
    for (const w of ((wl && wl.webhooks) || []).filter((x) => String(x.domain || '').toLowerCase() === 'belege.eoffis.de')) {
      const dr = await fetch(bb + '/v3/webhooks/' + w.id, { method: 'DELETE', headers: hh });
      const why = dr.ok ? '' : String(await dr.text().catch(() => '')).replace(/[^\x20-\x7e]/g, ' ').slice(0, 200);
      log(dr.ok ? 'Alte Brevo-Weiterleitung belege.eoffis.de entfernt' : 'WARNUNG: alte Brevo-Weiterleitung nicht entfernt (' + dr.status + ') ' + why);
    }
  }
}

// 5) Anmeldung: Testen ohne E-Mail, Konto später sichern, Rücksprung zur App
const authCfg = { site_url: SITE, uri_allow_list: SITE + '**', external_anonymous_users_enabled: true, security_manual_linking_enabled: true };
// Anmelde-Mails (Bestätigen, Passwort vergessen) über Brevo mit eigener Absender-Adresse – nur wenn die Brevo-SMTP-Angaben übergeben wurden
if (env.BREVO_SMTP_USER && env.BREVO_SMTP_KEY && env.MAIL_FROM) {
  const m = env.MAIL_FROM.match(/^(.*)<(.+)>$/);
  Object.assign(authCfg, { smtp_host: 'smtp-relay.brevo.com', smtp_port: '587', smtp_user: env.BREVO_SMTP_USER, smtp_pass: env.BREVO_SMTP_KEY,
    smtp_admin_email: (m ? m[2] : env.MAIL_FROM).trim(), smtp_sender_name: 'AppBüro', rate_limit_email_sent: 100 });
  Object.assign(authCfg, authMailTexts());
  log('Anmelde-Mails laufen über Brevo (' + authCfg.smtp_admin_email + '), Texte auf Deutsch');
}
// Anmeldung mit Google – nur wenn Client-ID und Secret übergeben wurden
const google = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
if (google) { Object.assign(authCfg, { external_google_enabled: true, external_google_client_id: env.GOOGLE_CLIENT_ID, external_google_secret: env.GOOGLE_CLIENT_SECRET }); log('Anmeldung mit Google eingeschaltet'); }
// Roboter-Prüfung (Cloudflare Turnstile) – nur wenn der Secret Key übergeben wurde UND die App den Site Key kennt (sonst würde jede Anmeldung scheitern)
{
  let siteKey = '';
  try { siteKey = (fs.readFileSync(CONFIG, 'utf8').match(/turnstileSiteKey:\s*'([^']*)'/) || [])[1] || ''; } catch { /* keine config.js */ }
  if (env.TURNSTILE_SECRET && siteKey) { Object.assign(authCfg, { security_captcha_enabled: true, security_captcha_provider: 'turnstile', security_captcha_secret: env.TURNSTILE_SECRET }); log('Roboter-Prüfung (Turnstile) eingeschaltet'); }
  else if (env.TURNSTILE_SECRET) log('Hinweis: TURNSTILE_SECRET gesetzt, aber turnstileSiteKey in config.js leer – Roboter-Prüfung bleibt aus');
}
// P7 (12.12.2026): Zwei-Faktor mit Authenticator-App (TOTP) für Kunden einschaltbar
Object.assign(authCfg, { mfa_totp_enroll_enabled: true, mfa_totp_verify_enabled: true });
await api('PATCH', `/v1/projects/${ref}/config/auth`, authCfg);
log('Anmeldung eingestellt');

// P1 (11.12.2026): Server-Funktionen immer in Frankfurt ausführen (sonst wählt Supabase das nächstgelegene Rechenzentrum, z. B. USA).
const FN_REGION = 'eu-central-1';
const withRegion = (u) => u + (u.includes('?') ? '&' : '?') + 'forceFunctionRegion=' + FN_REGION;
// 6) Täglicher Lauf 06:00 UTC (Morgen-Erinnerung, Probezeit-Nachrichten, Löschung abgelaufener Konten)
// P1 (11.12.2026): pg_net gehört nicht ins öffentliche Schema (Supabase-Sicherheitsprüfung). pg_net lässt sich nicht verschieben,
// daher einmalig entfernen und im Schema „extensions“ neu anlegen; die Funktionen (net.http_post) bleiben gleich, der Zeitplan ruft sie per Namen auf.
await sql(`create extension if not exists pg_cron;
do $$ begin if exists (select 1 from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_net' and n.nspname = 'public') then drop extension pg_net; end if; end $$;
create extension if not exists pg_net with schema extensions;
select cron.unschedule(jobname) from cron.job where jobname in ('appbuero-morgen');
select cron.schedule('appbuero-morgen', '0 6 * * *', ${lit(`select net.http_post(url := ${lit(withRegion(projUrl.replace(/\/$/, '') + '/functions/v1/appbuero-api'))},
  headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', ${lit(cronSecret)}),
  body := '{"action":"daily"}'::jsonb, timeout_milliseconds := 300000)`)});`);
log('Täglicher Lauf eingeplant (06:00 UTC)');

// 7) App-Einstellungen: Push-Schlüssel und Freigabe-Links aktivieren
cfg = cfg.replace(/vapidPublicKey:\s*'[^']*'/, `vapidPublicKey: '${vapidPub}'`).replace(/shares:\s*false/, 'shares: true');
if (google && !/oauth:\s*\[[^\]]*'google'/.test(cfg)) cfg = cfg.replace(/oauth:\s*\[([^\]]*)\]/, (_, a) => `oauth: [${[a.trim(), "'google'"].filter(Boolean).join(', ')}]`);
fs.writeFileSync(CONFIG, cfg);

// 8) Prüfung wie ein echter Kunde: anonym anmelden, Daten speichern, Pflichtenliste, Server-Funktionen; danach Testkonto löschen
// Reste abgebrochener Selbsttests entfernen (nur Konten, deren einzige Kennung der Selbsttest-Eintrag ist)
await sql(`delete from auth.users u where coalesce(u.is_anonymous, false) and exists (select 1 from public.kv where owner = u.id and path like '%/main/assets/selftest')`);
const pu = projUrl.replace(/\/$/, '');
const call = async (p, init = {}, tok) => { const r = await fetch(pu + (p.startsWith('/functions/v1/') ? withRegion(p) : p), { ...init, headers: { apikey: anonKey, 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}), ...(init.headers || {}) } }); let b = null; try { b = await r.json(); } catch { /* leer */ } return { s: r.status, b }; };
const checks = [];
const ok = (name, cond, info = '') => { checks.push([name, !!cond]); log(`${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' – ' + JSON.stringify(info).slice(0, 300)}`); };
// Mit Roboter-Prüfung: für die Dauer der Prüfung den offiziellen Test-Schlüssel von Cloudflare setzen (lässt nur den Test-Token durch),
// danach in jedem Fall wieder den echten Schlüssel – so prüft der Selbsttest den echten Weg mit Prüf-Token, ohne die Prüfung auszuschalten.
const capOn = !!authCfg.security_captcha_enabled;
const CAP_TEST_SECRET = '1x0000000000000000000000000000000AA', CAP_TEST_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
const cap = (o = {}) => JSON.stringify(capOn ? { ...o, gotrue_meta_security: { captcha_token: CAP_TEST_TOKEN } } : o);
if (capOn) { await api('PATCH', `/v1/projects/${ref}/config/auth`, { security_captcha_secret: CAP_TEST_SECRET }); log('Roboter-Prüfung: Selbsttest mit Test-Token'); }
let su = { s: 0, b: null };
try {
for (let i = 0; i < (capOn ? 18 : 1); i++) { su = await call('/auth/v1/signup', { method: 'POST', body: cap() }); if (su.b?.access_token) break; await new Promise((r) => setTimeout(r, WAIT / 2)); }
const tok = su.b?.access_token, uidv = su.b?.user?.id;
ok('Kostenlos testen (anonyme Anmeldung' + (capOn ? ' mit Roboter-Prüfung' : '') + ')', tok, su);
if (tok) {
  // P3: Testphase nur mit Einladungscode – erst prüfen, dass ein neues Konto ohne Code NICHTS speichern kann, dann einen Einmal-Code einlösen (echter Weg)
  const inviteOn = ((await sql(`select public.appbuero_invite_only() as v`)) || [])[0]?.v === true;
  if (inviteOn) {
    const w0 = await call('/rest/v1/kv', { method: 'POST', body: JSON.stringify({ path: `data/users/${uidv}/main/assets/selftest0`, data: { name: 'ohne Code' } }) }, tok);
    ok('Ohne Einladungscode wird nichts gespeichert', w0.s >= 400 && /appbuero_invite_required/.test(JSON.stringify(w0.b)), w0);
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = [...crypto.randomBytes(10)].map((b) => abc[b % 32]).join('');
    const hash = crypto.createHash('sha256').update(code).digest('hex');
    await sql(`insert into public.invites (code_hash, label, max_uses, expires_at, created_by) values ('${hash}', 'Selbsttest', 1, now() + interval '1 hour', 'server-einrichten')`);
    const rd = await call('/rest/v1/rpc/invite_redeem', { method: 'POST', body: JSON.stringify({ p_code: code.slice(0, 5).toLowerCase() + '-' + code.slice(5) }) }, tok);
    await sql(`delete from public.invites where label = 'Selbsttest'`);
    ok('Einladungscode einlösen', rd.s === 200 && rd.b?.ok === true, rd);
  }
  const w = await call('/rest/v1/kv', { method: 'POST', body: JSON.stringify({ path: `data/users/${uidv}/main/assets/selftest`, data: { name: 'Selbsttest' } }) }, tok);
  ok('Daten speichern', w.s === 201, w);
  const ind = await call('/rest/v1/industries?select=key', {}, tok);
  ok('Branchenliste', Array.isArray(ind.b) && ind.b.some((x) => x.key === 'juwelier'), ind);
  const dl = await call('/rest/v1/rpc/duty_list', { method: 'POST', body: JSON.stringify({ p_industries: ['juwelier'], p_facts: { employees: 2 } }) }, tok);
  ok('Pflichtenliste abrufen', dl.s === 200 && Array.isArray(dl.b) && dl.b.some((x) => x.id === 'juwelier.goaml') && dl.b.some((x) => x.id === 'alle.gbu' && x.applies), dl);
  const il = await call('/rest/v1/rpc/industry_list', { method: 'POST', body: '{}' }, tok);
  ok('Branchen für die App', il.s === 200 && Array.isArray(il.b) && il.b.some((x) => x.key === 'immobilienmakler'), il);
  const ac = await call('/rest/v1/rpc/account_info', { method: 'POST', body: '{}' }, tok);
  ok('Probezeit-Status', ac.b?.state === 'trial', ac);
  const ea = await call('/functions/v1/appbuero-api', { method: 'POST', body: JSON.stringify({ action: 'lexware_key_status' }) }, tok);
  ok('Server-Funktion appbuero-api', ea.s === 200, ea);
  // Sicherung in Frankfurt (Pflichtpunkt 3): Funktion da und ohne Anstoß-Kennwort verschlossen; mit Schlüsseln eingerichtet (sonst 503)
  const bkf = await call('/functions/v1/appbuero-backup', { method: 'POST', body: '{"action":"status"}' });
  ok('Sicherungs-Funktion (Frankfurt) bereitgestellt und verschlossen' + (env.BACKUP_KEY && env.BUNNY_STORAGE_KEY ? '' : ' – BACKUP_KEY/BUNNY_STORAGE_KEY fehlen'), env.BACKUP_KEY && env.BUNNY_STORAGE_KEY ? bkf.s === 401 : bkf.s === 503 || bkf.s === 401, bkf);
  // Freigabe-Link wie die Vertrauensperson (01.12.2026: Server durfte „shares“ nicht lesen → jeder Link „gesperrt“)
  const shId = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''), shPath = `${uidv}/${shId}.bin`;
  const up = await fetch(`${pu}/storage/v1/object/shares/${shPath}`, { method: 'POST', headers: { apikey: anonKey, authorization: 'Bearer ' + tok, 'content-type': 'application/octet-stream' }, body: new Uint8Array([1, 2, 3]) });
  const ins = await call('/rest/v1/shares', { method: 'POST', body: JSON.stringify({ id: shId, owner: uidv, path: shPath, filename: 'Selbsttest.zip', size: 3, count: 1, days: 7, expires_at: new Date(Date.now() + 86400000).toISOString() }) }, tok);
  const sg = await call('/functions/v1/appbuero-api', { method: 'POST', body: JSON.stringify({ action: 'share_get', id: shId }) });
  ok('Freigabe-Link öffnen (ohne Konto)', up.ok && ins.s === 201 && sg.s === 200 && /^https:/.test(sg.b?.url || ''), { up: up.status, ins: ins.s, sg });
  const sg0 = await call('/functions/v1/appbuero-api', { method: 'POST', body: JSON.stringify({ action: 'share_get', id: '0'.repeat(32) }) });
  ok('Unbekannter Freigabe-Link → „gesperrt oder existiert nicht“', sg0.s === 404 && sg0.b?.code === 'revoked', sg0);
  await call(`/rest/v1/shares?id=eq.${shId}`, { method: 'PATCH', body: JSON.stringify({ revoked_at: new Date().toISOString() }) }, tok);
  const sg1 = await call('/functions/v1/appbuero-api', { method: 'POST', body: JSON.stringify({ action: 'share_get', id: shId }) });
  ok('Gesperrter Freigabe-Link wird abgewiesen', sg1.s === 404 && sg1.b?.code === 'revoked', sg1);
  await fetch(`${pu}/storage/v1/object/shares`, { method: 'DELETE', headers: { apikey: anonKey, authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: [shPath] }) });
  const gr = await sql(`select count(*)::int n from information_schema.role_table_grants where table_schema='public' and grantee='service_role' and privilege_type='SELECT' and table_name in ('shares','push_subs','kv','subscriptions','secrets')`);
  ok('Server-Rechte für Freigaben, Erinnerungen, Probezeit', JSON.stringify(gr).includes('"n":5'), gr);
  // Beleg-Postfach wie Brevo: Mail an die eigene Adresse kommt an, fremdes Kennwort wird abgewiesen
  const ia = await call('/rest/v1/rpc/inbox_address', { method: 'POST', body: '{}' }, tok);
  const ikey = typeof ia.b === 'string' ? ia.b : '';
  ok('Beleg-Postfach: eigene Adresse', /^[a-z0-9]{6,16}$/.test(ikey), ia);
  const iw = await call('/functions/v1/appbuero-api?inbound=falsch', { method: 'POST', body: '{"items":[]}' });
  ok('Beleg-Postfach: falsches Kennwort abgewiesen', iw.s === 403, iw);
  if (inboundSecret && ikey) {
    const im = await call('/functions/v1/appbuero-api?inbound=' + inboundSecret, { method: 'POST', body: JSON.stringify({ items: [{ Recipients: [ikey + '@' + INBOX_DOMAIN, 'zzzzzzzz@' + INBOX_DOMAIN], From: { Address: 'test@example.com' }, Subject: 'Selbsttest Rechnung', RawTextBody: 'Rechnung Nr. 1, Betrag 10,00 EUR, bitte überweisen.', Attachments: [] }] }) });
    const rows = await call('/rest/v1/inbox?select=id,subject', {}, tok);
    ok('Beleg-Postfach: Mail kommt beim Kunden an', im.s === 200 && im.b?.stored === 1 && im.b?.unknown === 1 && Array.isArray(rows.b) && rows.b.some((r) => r.subject === 'Selbsttest Rechnung'), { im, rows: rows.s });
    if (Array.isArray(rows.b)) for (const r of rows.b) await call('/rest/v1/inbox?id=eq.' + r.id, { method: 'DELETE' }, tok);
  }
  const ai = await call('/functions/v1/' + aiName, { method: 'POST', body: '{}' }, tok);
  ok(ai.b?.code === 'not_configured' ? 'KI-Funktion: Bedrock-Schlüssel fehlt' : 'KI-Funktion erreichbar', ai.s === 400, ai);
  if (aiOk) {
    // KI läuft nur über Bedrock (EU). Echte Prüfaufrufe wie im Betrieb; scheitern sie, ist der Lauf rot (es gibt keinen Ausweichweg).
    let br = null;
    for (let i = 0; i < 4; i++) {
      br = await call('/functions/v1/' + aiName, { method: 'POST', body: JSON.stringify({ prompt: 'Antworte nur mit dem Wort OK.', max_tokens: 256 }) }, tok);
      if (br.s === 200 && br.b?.provider === 'bedrock' && br.b?.text) break;
      if (i < 3) await new Promise((r) => setTimeout(r, 6000));
    }
    const brOk = br.s === 200 && br.b?.provider === 'bedrock' && !!br.b?.text;
    if (brOk) {
      // Wie im echten Betrieb: Dokument-Auswertung als JSON (Text einfügen) und mit Seitenbild (Scan) – beides muss direkt über Bedrock laufen.
      const brief = 'Stadtwerke Musterstadt GmbH, Hauptstr. 1, 12345 Musterstadt\nRechnung Nr. 2026-4711 vom 25.11.2026\nKundennummer 998877\nStrom November 2026: 1.234 kWh, netto 345,67 EUR, USt 19 % 65,68 EUR, brutto 411,35 EUR.\nBitte zahlen Sie bis 10.12.2026 auf IBAN DE02 1203 0000 0000 2020 51.\n'.repeat(12);
      const jr = await call('/functions/v1/' + aiName, { method: 'POST', body: JSON.stringify({ json: true, prompt: 'Du bist der Dokumentassistent von AppBüro. Lies das Dokument genau, erfinde nichts. Text des Dokuments:\n' + brief + '\nSchreibe "explanation" (2–5 Sätze, Sie-Form), "next_steps", "invoice_checks" (Pflichtangaben § 14 UStG, je {"label","status","detail"}), "ocr_text" (vollständiger Originaltext). Antworte nur mit einem JSON-Objekt: {"title":string,"sender":string|null,"invoice_number":string|null,"amount_gross":number|null,"payment_due_date":string|null,"iban":string|null,"explanation":string,"next_steps":[string],"invoice_checks":[{"label":string,"status":string,"detail":string}],"ocr_text":string}' }) }, tok);
      const jOk = jr.s === 200 && jr.b?.provider === 'bedrock' && jr.b?.value && Math.abs(Number(jr.b.value.amount_gross) - 411.35) < 0.01;
      if (!jOk) console.log(`::warning::Bedrock Dokument-Auswertung (JSON): status ${jr.s}, provider ${jr.b?.provider}, Grund: ${String(jr.b?.fallback_reason || jr.b?.error || '').slice(0, 250)}`);
      ok('KI über Bedrock: Dokument-Auswertung als JSON (wie „Text einfügen“)', jOk, { status: jr.s, provider: jr.b?.provider, reason: jr.b?.fallback_reason || jr.b?.error });
      const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
      const ir = await call('/functions/v1/' + aiName, { method: 'POST', body: JSON.stringify({ prompt: 'Welche Farbe hat das Bild ungefähr? Antworte mit einem Wort.', images: [{ type: 'image/png', data: png }] }) }, tok);
      const iOk = ir.s === 200 && ir.b?.provider === 'bedrock' && !!ir.b?.text;
      if (!iOk) console.log(`::warning::Bedrock Bild-Auswertung: status ${ir.s}, provider ${ir.b?.provider}, Grund: ${String(ir.b?.fallback_reason || ir.b?.error || '').slice(0, 250)}`);
      ok('KI über Bedrock: Auswertung mit Seitenbild (wie Scan)', iOk, { status: ir.s, provider: ir.b?.provider, reason: ir.b?.fallback_reason || ir.b?.error });
    }
    ok('KI über Amazon Bedrock (EU) antwortet' + (env.BEDROCK_MODEL_ID ? ` (Modell ${env.BEDROCK_MODEL_ID})` : ''), brOk, { status: br.s, code: br.b?.code, error: String(br.b?.error || '').slice(0, 300) });
  }
  const fremd = await call('/rest/v1/kv?select=path&limit=5', {}, tok);
  ok('Nur eigene Daten sichtbar', Array.isArray(fremd.b) && fremd.b.every((x) => x.path.startsWith(`data/users/${uidv}/`)), fremd);
  await sql(`delete from auth.users where id = ${lit(uidv)}`);
}
// E-Mail: Brevo-Schlüssel gültig? Auf Wunsch (Knopf „Run workflow“ → Test-E-Mail) je eine Test-E-Mail an das Betreiber-Konto:
// über die Brevo-Schnittstelle (Erinnerungen) und über SMTP (Anmelde-Mails, als „Passwort zurücksetzen“-Mail)
const brevo = (env.BREVO_API || 'https://api.brevo.com').replace(/\/$/, '');
if (env.BREVO_API_KEY) {
  const bkey = env.BREVO_API_KEY.trim();
  const bk = await fetch(brevo + '/v3/smtp/statistics/aggregatedReport?days=1', { headers: { 'api-key': bkey, accept: 'application/json' } }).catch((e) => ({ ok: false, status: e.message, text: async () => '' }));
  // Brevo nennt den Grund (z. B. „unrecognised IP address“ oder „Key not found“) – ohne den Schlüssel selbst
  ok('E-Mail-Schlüssel (Brevo) gültig', bk.ok, bk.ok ? '' : `${bk.status} ${(await bk.text().catch(() => '')).slice(0, 200)}`);
  // Beleg-Postfach: Brevo leitet Mails an <key>@belege.appbuero.de an appbuero-api weiter (MX-Einträge bei INWX: inbound1/2.sendinblue.com)
  if (inboundSecret) {
    const hook = withRegion(pu + '/functions/v1/appbuero-api?inbound=' + inboundSecret);
    const bh = { 'api-key': bkey, 'content-type': 'application/json', accept: 'application/json' };
    const lst = await fetch(brevo + '/v3/webhooks?type=inbound', { headers: bh }).then((r) => r.json()).catch(() => ({}));
    const mine = ((lst && lst.webhooks) || []).filter((w) => String(w.domain || '').toLowerCase() === INBOX_DOMAIN);
    let wr;
    if (mine.length) wr = await fetch(brevo + '/v3/webhooks/' + mine[0].id, { method: 'PUT', headers: bh, body: JSON.stringify({ url: hook, events: ['inboundEmailProcessed'], domain: INBOX_DOMAIN, description: 'AppBüro Beleg-Postfach' }) }).catch((e) => ({ ok: false, status: e.message, text: async () => '' }));
    else wr = await fetch(brevo + '/v3/webhooks', { method: 'POST', headers: bh, body: JSON.stringify({ type: 'inbound', url: hook, events: ['inboundEmailProcessed'], domain: INBOX_DOMAIN, description: 'AppBüro Beleg-Postfach' }) }).catch((e) => ({ ok: false, status: e.message, text: async () => '' }));
    const wInfo = `${wr.status} ${(await wr.text().catch(() => '')).slice(0, 200)}`;
    // Solange das Beleg-Postfach für Kunden aus ist (config.js inbox: false), nur Hinweis statt Fehler (keine Fehlermail)
    if (wr.ok || /inbox:\s*true/.test(cfg)) ok('Beleg-Postfach: Brevo-Weiterleitung für ' + INBOX_DOMAIN, wr.ok, wInfo);
    else { log('HINWEIS Beleg-Postfach: Brevo-Weiterleitung noch nicht möglich – ' + wInfo); console.log('::warning::Beleg-Postfach: Brevo-Weiterleitung noch nicht möglich – ' + wInfo.replace(/\n/g, ' ')); }
  }
  if (env.TESTMAIL === 'true' && env.OPERATOR_EMAIL && env.MAIL_FROM) {
    const m = env.MAIL_FROM.match(/^(.*)<(.+)>$/), sender = { name: 'AppBüro', email: (m ? m[2] : env.MAIL_FROM).trim() };
    const r = await fetch(brevo + '/v3/smtp/email', { method: 'POST', headers: { 'api-key': bkey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender, to: [{ email: env.OPERATOR_EMAIL }], subject: 'AppBüro: Test-E-Mail (Erinnerungen)', textContent: 'Diese Test-E-Mail kommt über Brevo von ' + sender.email + '. Erinnerungen und Hinweise an Kunden werden genauso verschickt.' }) }).catch((e) => ({ ok: false, status: e.message }));
    ok('Test-E-Mail über Brevo verschickt', r.ok, r.status);
    // Antwort-Adresse (Absender) muss erreichbar sein: Test-Mail an den Absender selbst, z. B. info@… → Weiterleitung ins eigene Postfach
    if (sender.email.toLowerCase() !== env.OPERATOR_EMAIL.trim().toLowerCase()) {
      const ra = await fetch(brevo + '/v3/smtp/email', { method: 'POST', headers: { 'api-key': bkey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender, to: [{ email: sender.email }], subject: 'AppBüro: Test der Antwort-Adresse ' + sender.email, textContent: 'Wenn Sie diese E-Mail lesen, kommen Antworten von Kunden an ' + sender.email + ' bei Ihnen an.' }) }).catch((e) => ({ ok: false, status: e.message }));
      ok('Test-E-Mail an die Antwort-Adresse verschickt', ra.ok, ra.status);
    }
    const rc = await call('/auth/v1/recover', { method: 'POST', body: cap({ email: env.OPERATOR_EMAIL }) });
    ok('Test-Anmelde-Mail (Passwort zurücksetzen) über eigene Domain verschickt', rc.s === 200, rc);
  }
}
} finally {
  if (capOn) { await api('PATCH', `/v1/projects/${ref}/config/auth`, { security_captcha_secret: env.TURNSTILE_SECRET }); log('Roboter-Prüfung: echter Schlüssel wieder aktiv'); }
}
const job = await sql(`select count(*)::int as n from cron.job where jobname = 'appbuero-morgen'`);
ok('Täglicher Lauf vorhanden', Array.isArray(job) && job[0]?.n === 1, job);
if (missing.length) log('Noch offen (optional bzw. für KI nötig): ' + missing.join(', '));
const bad = checks.filter((c) => !c[1]).length;
log(`Prüfung: ${checks.length - bad}/${checks.length} bestanden`);
if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `### Server-Einrichtung\n${checks.map(([n, o]) => `- ${o ? '✅' : '❌'} ${n}`).join('\n')}\n${missing.length ? `\nNoch offen: ${missing.join(', ')}\n` : ''}`);
process.exit(bad ? 1 : 0);
