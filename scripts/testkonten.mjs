// Testkonten appbuero-qa-* nach Teil L2 der Testbeschreibung (Fassung 20.12.2026) anlegen oder neu stellen.
// Nur für Tests, keine echten Daten. Läuft nur per Hand (Workflow „Testkonten anlegen“, Dogans Ja).
// 1. Bestand zeigen (eoffis-qa-*, appbuero-qa-*)
// 2. je Konto: alte Fassung löschen, neu anlegen (bestätigt, ohne Mail), in der Live-App anmelden, Zustimmung, Einrichtung
//    (Einzelhandel, NRW), drei Testfristen (überfällig, in 2 Tagen, in 20 Tagen). Konto N: nur angelegt (Zustimmung/Einrichtung offen).
// 3. Zustände per SQL stellen (trial_start, abo_requested_at, paid_until, KI-Verbrauch, Speicher), MFA einschalten
//    Konto MIG: Pflichten-Kalender anlegen und auf den Stand vor dem 20.12.2026 zurückstellen (ER-093)
// Eingabe NUR (Kürzel mit Komma, leer = alle): nur diese Konten neu anlegen, alle anderen bleiben unberührt.
// 4. Zustände prüfen und als Tabelle ausgeben
// Passwörter und der MFA-Schlüssel erscheinen NIE im Klartext im Protokoll: nur verschlüsselt mit dem öffentlichen Schlüssel
// aus PUBKEY (Eingabe des Workflows); entschlüsseln kann nur, wer den privaten Schlüssel hat (Claude-Sitzung, danach Projektordner).
import { chromium } from 'playwright';
import crypto from 'node:crypto';
import fs from 'node:fs';
const BASE = process.env.LIVE_URL || 'https://dgnysr.github.io/eoffis/';
const REF = 'lqohxlxemawzrtdqjnci', TOKEN = process.env.SUPABASE_ACCESS_TOKEN, URL0 = `https://${REF}.supabase.co`;
const PUB = Buffer.from(process.env.PUBKEY || '', 'base64').toString();
if (!TOKEN || !/BEGIN PUBLIC KEY/.test(PUB)) { console.log('SUPABASE_ACCESS_TOKEN oder PUBKEY fehlt'); process.exit(1); }
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; return c; };
const api = async (method, path, body) => {
  const r = await fetch('https://api.supabase.com' + path, { method, headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(path + ' ' + r.status + ' ' + (await r.text()).slice(0, 200)); return r.json();
};
const sql = (q) => api('POST', `/v1/projects/${REF}/database/query`, { query: q });
const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const keys = await api('GET', `/v1/projects/${REF}/api-keys?reveal=true`);
const SERVICE = ((keys || []).find((k) => k.name === 'service_role') || (keys || []).find((k) => k.type === 'secret') || {}).api_key;
const ANON = (fs.readFileSync(new URL('../config.js', import.meta.url), 'utf8').match(/supabaseAnonKey:\s*'([^']+)'/) || [])[1];
if (!SERVICE || !ANON) { console.log('Schlüssel nicht gefunden'); process.exit(1); }
const gotrue = async (path, opt = {}, bearer = SERVICE) => {
  const r = await fetch(URL0 + '/auth/v1' + path, Object.assign({}, opt, { headers: { apikey: bearer === SERVICE ? SERVICE : ANON, authorization: 'Bearer ' + bearer, 'content-type': 'application/json' } }));
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* Text */ }
  if (!r.ok) throw new Error(path + ' ' + r.status + ' ' + t.slice(0, 160)); return j;
};

// Konten aus Teil L2 (ANON, NEU: legt der Tester selbst an; BTR: nur der Betreiber, wird nicht angelegt)
const ALL = ['A', 'B', 'C', 'N', 'T27', 'T28', 'T34', 'T35', 'T36', 'T59', 'T65', 'T66', 'R10', 'R31', 'RL', 'Z',
  'ZE0', 'ZE30', 'ZE76', 'ZE83', 'ZE88', 'ZE90', 'KI80', 'KI0', 'MFA', 'VOLL',
  'KI1', 'KIS', 'VOLL80', 'VOLL95', 'R-KURZ', 'MIG']; // Teil O (O-04, O-10, O-31 bis O-33)
const NUR = (process.env.NUR || '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
const falsch = NUR.filter((k) => !ALL.includes(k));
if (falsch.length) { console.log('Unbekannte Kürzel in NUR: ' + falsch.length); process.exit(1); }
const ACC = NUR.length ? ALL.filter((k) => NUR.includes(k)) : ALL;
console.log('Konten in diesem Lauf: ' + ACC.join(', '));
const mail = (k) => `appbuero-qa-${k.toLowerCase()}@example.com`;
const pw = () => 'Qa-' + crypto.randomBytes(9).toString('base64url') + '7!';
const secret = {};

// 1. Bestand
const before = await sql(`select email, created_at::date d from auth.users where email like 'eoffis-qa-%' or email like 'appbuero-qa-%' or email like 'eoffis-wache%' order by email`);
console.log('Bestand vorher: ' + (before.length ? before.map((u) => u.email + ' (' + u.d + ')').join(', ') : 'keine Testkonten'));

// MIG: Pflichtenliste über den echten Ablauf anlegen, dann E-Rechnung + Versicherungen auf die alte Vorlagen-Version 2
// (Texte vor dem 20.12.2026). Beim nächsten Öffnen aktualisiert die App sie („aktualisiert“).
const migSetup = async (p) => {
  await p.evaluate(() => dwStart(false));
  await p.waitForFunction(() => S.view === 'dutwiz' && S.dw && S.dw.step === 'ind' && S.baInd);
  await p.click('[data-a=baDwNext]');
  await p.waitForFunction(() => S.dw && S.dw.step === 'list');
  const v = p.locator('[data-a=baDwSel][data-v="alle.versicherungen"]'); if (!(await v.isChecked())) await v.check();
  await p.click('[data-a=baDwNo]'); await p.check('#dw_ack'); await p.click('#dw_make');
  await p.waitForFunction(() => S.dw === null && S.view !== 'dutwiz' && S.profile.duty_setup && S.duties.length, null, { timeout: 60000 });
  await p.evaluate(async () => {
    const alt = {
      'alle.erechnung': { template_version: 2, title: { de: 'E-Rechnungen: empfangen und ab 2027/2028 selbst ausstellen' },
        description: { de: 'Seit 2025 muss jeder Betrieb E-Rechnungen (XRechnung, ZUGFeRD) von anderen Betrieben annehmen und im Original aufbewahren können – AppBüro liest sie ein. Selbst ausstellen müssen Sie sie ab 2027 bei mehr als 800.000 € Vorjahresumsatz, ab 2028 alle Betriebe (ausgenommen u. a. Kleinbetragsrechnungen bis 250 € und Kleinunternehmer). Prüfen Sie rechtzeitig, ob Ihr Rechnungsprogramm das kann.' },
        proof: 'Notiz oder Bestätigung des Rechnungsprogramms', legal_ref: '§ 14 UStG, § 27 Abs. 38 UStG' },
      'alle.versicherungen': { template_version: 2, applies: true },
    };
    for (const [id, a] of Object.entries(alt)) {
      const d = S.duties.find((x) => x.template_id === id); if (!d) throw new Error('Pflicht fehlt: ' + id);
      const s = await dutySave(d, a);
      for (const k of S.tasks.filter((x) => x.duty_id === d.id)) await dutTaskPut(Object.assign({}, k, { title: dutTitle(s), notes: s.proof ? t('dut.dProof') + ': ' + s.proof : '' }));
    }
  });
};

const b = await chromium.launch();
const setupAccount = async (k, email, password) => {
  const ctx = await b.newContext({ bypassCSP: true, viewport: { width: 412, height: 915 }, locale: 'de-DE' });
  const p = await ctx.newPage(); p.setDefaultTimeout(45000); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  try {
    await p.goto(BASE + '?nc=' + Date.now(), { waitUntil: 'load' });
    await p.waitForSelector('#eoA-toLogin'); await p.click('#eoA-toLogin');
    await p.fill('#eoA-mail', email); await p.fill('#eoA-pw', password); await p.click('#eoA-login');
    await p.waitForSelector('#eoConsent', { timeout: 60000 });
    for (const c of await p.$$('#eoConsent input[type=checkbox]')) await c.check();
    await p.click('#eoC-go');
    await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && S.view === 'setup', null, { timeout: 60000 });
    await p.click('[data-a=pickInd][data-v=einzelhandel]');
    await p.selectOption('#s_bl', 'NW');
    await p.fill('#s_name', 'QA Testbetrieb ' + k);
    await p.click('[data-a=setupSave]');
    await p.waitForFunction(() => ['home', 'dutwiz', 'postfach'].includes(S.view) && S.profile, null, { timeout: 60000 });
    await ev(async () => {
      const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
      for (const [n, ti] of [[-3, 'Testfrist überfällig'], [2, 'Testfrist in 2 Tagen'], [20, 'Testfrist in 20 Tagen']]) {
        const rec = { id: uid(), title: ti, kind: 'other', due_date: d(n), status: 'open', priority: 'normal', notes: 'Testkonto', created_at: nowIso(), version: 1 };
        await store.put('tasks', rec); S.tasks.push(rec);
      }
    });
    if (k === 'MIG') await migSetup(p);
    await p.waitForTimeout(1500);
    if (errs.length) console.log('  Hinweis ' + k + ': Browser-Meldung ' + errs.slice(0, 2).join(' | '));
    return true;
  } catch (e) {
    console.log('  Abbruch ' + k + ': ' + String(e.message || e).split('\n')[0]);
    try { console.log('  Zustand: ' + (await p.evaluate(() => document.body.innerText.slice(0, 300))).replace(/\s+/g, ' ')); } catch { /* egal */ }
    return false;
  } finally { await ctx.close(); }
};

// 2. Anlegen
const ids = {};
for (const k of ACC) {
  const email = mail(k);
  for (const u of await sql(`select id from auth.users where lower(email) = ${lit(email)}`)) await gotrue('/admin/users/' + u.id, { method: 'DELETE' });
  const password = pw();
  const u = await gotrue('/admin/users', { method: 'POST', body: JSON.stringify({ email, password, email_confirm: true }) });
  ids[k] = u.id; secret[k] = { email, password };
  if (k === 'N') { ok(true, `${k}: angelegt (ohne Zustimmung und Einrichtung)`); continue; }
  let done = await setupAccount(k, email, password);
  if (!done) done = await setupAccount(k, email, password);
  ok(done, `${k}: angelegt, Zustimmung, Einrichtung, 3 Testfristen`);
  await new Promise((r) => setTimeout(r, 4000)); // Anmelde-Grenze je IP schonen
}
await b.close();

// 3. Zustände stellen (Tag N = trial_start vor N-1 Tagen und 1 Stunde)
const tag = (n) => `now() - interval '${n - 1} days' - interval '1 hour'`;
const set = async (k, cols) => {
  if (!ids[k]) return;
  const names = Object.keys(cols), vals = names.map((n) => cols[n]);
  await sql(`insert into public.subscriptions (owner, ${names.join(', ')}) values (${lit(ids[k])}, ${vals.join(', ')})
    on conflict (owner) do update set ${names.map((n) => `${n} = excluded.${n}`).join(', ')}, updated_at = now()`);
};
for (const [k, n] of [['T27', 27], ['T28', 28], ['T34', 34], ['T35', 35], ['T36', 36], ['T59', 59], ['T65', 65], ['T66', 66]]) await set(k, { trial_start: tag(n) });
await set('R10', { trial_start: tag(21), abo_requested_at: "now() - interval '10 days'" });
await set('R31', { trial_start: tag(41), abo_requested_at: "now() - interval '31 days'" });
await set('RL', { trial_start: tag(41), abo_requested_at: "now() - interval '2 days'" });
await set('Z', { trial_start: tag(41), status: "'active'", plan: "'komplett'", paid_until: "now() + interval '60 days'" });
for (const n of [0, 30, 76, 83, 88, 90]) await set('ZE' + n, { trial_start: tag(200), status: "'active'", plan: "'komplett'", paid_until: n ? `now() - interval '${n} days' - interval '1 hour'` : "now() - interval '5 minutes'", contract_notified: "'{}'::jsonb" });
await set('R-KURZ', { trial_start: "now() - interval '10 days'", abo_requested_at: "now() - interval '9 days'" });
await set('KIS', { trial_start: tag(41), status: "'active'", plan: "'start'", paid_until: "now() + interval '60 days'" });
// KI-Verbrauch im Monat (Kontingent 300, KIS mit Paket Start 120)
const KI = { KI80: 241, KI0: 300, KI1: 299, KIS: 97 };
for (const [k, n] of Object.entries(KI)) if (ids[k]) await sql(`delete from public.ai_usage where owner = ${lit(ids[k])};
  insert into public.ai_usage (owner, day, calls) values (${lit(ids[k])}, current_date, ${n})`);
// VOLL…: Speicher in MB von 200 als Zählerstand (ohne echte Datenmenge – die Datenbank bleibt klein). Wird bei „Server einrichten“ neu gezählt → dann neu stellen.
const MB = { VOLL: 195, VOLL80: 160, VOLL95: 190 };
for (const [k, n] of Object.entries(MB)) if (ids[k]) await sql(`update public.kv_usage set bytes = ((public.appbuero_account(${lit(ids[k])})->>'quota_bytes')::bigint * ${n} / 200) where owner = ${lit(ids[k])}`);

// MFA: Authenticator-Faktor (TOTP) einrichten und bestätigen
const b32 = (s) => { const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of s.replace(/=+$/, '').toUpperCase()) bits += a.indexOf(c).toString(2).padStart(5, '0'); const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
const totp = (s) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const h = crypto.createHmac('sha1', b32(s)).update(c).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };
if (ids.MFA) try {
  const tok = await gotrue('/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: secret.MFA.email, password: secret.MFA.password }) }, ANON);
  const f = await gotrue('/factors', { method: 'POST', body: JSON.stringify({ factor_type: 'totp', friendly_name: 'QA Authenticator' }) }, tok.access_token);
  const ch = await gotrue(`/factors/${f.id}/challenge`, { method: 'POST', body: '{}' }, tok.access_token);
  await gotrue(`/factors/${f.id}/verify`, { method: 'POST', body: JSON.stringify({ challenge_id: ch.id, code: totp(f.totp.secret) }) }, tok.access_token);
  secret.MFA.totp_secret = f.totp.secret;
} catch (e) { console.log('  MFA: ' + e.message); }

// 4. Prüfen
const want = { A: 'trial', B: 'trial', C: 'trial', N: 'trial', T27: 'trial', T28: 'trial', T34: 'trial', T35: 'trial', T36: 'readonly', T59: 'readonly', T65: 'readonly', T66: 'expired',
  R10: 'requested', R31: 'readonly', RL: 'requested', Z: 'active', ZE0: 'readonly', ZE30: 'readonly', ZE76: 'readonly', ZE83: 'readonly', ZE88: 'readonly', ZE90: 'expired', KI80: 'trial', KI0: 'trial', MFA: 'trial', VOLL: 'trial',
  KI1: 'trial', KIS: 'active', VOLL80: 'trial', VOLL95: 'trial', 'R-KURZ': 'requested', MIG: 'trial' };
const rows = await sql(`select k, a->>'state' st, to_char((a->>'trial_start')::timestamptz at time zone 'Europe/Berlin', 'DD.MM.') ts,
    to_char((a->>'delete_at')::timestamptz at time zone 'Europe/Berlin', 'DD.MM.YY') del, to_char((a->>'request_until')::timestamptz at time zone 'Europe/Berlin', 'DD.MM.') req,
    to_char((a->>'paid_until')::timestamptz at time zone 'Europe/Berlin', 'DD.MM.YY') paid, round((a->>'used_bytes')::numeric / 1048576, 1) mb, round((a->>'quota_bytes')::numeric / 1048576) qmb,
    (select count(*) from public.kv where owner = x.id and path like '%/tasks/%')::int tasks,
    (select count(*) from public.kv where owner = x.id and path = 'data/users/' || x.id || '/main')::int prof,
    (select count(distinct kind) from public.consents c where c.owner = x.id)::int cons,
    (select coalesce(sum(calls), 0) from public.ai_usage u where u.owner = x.id and u.day >= date_trunc('month', current_date))::int ki,
    (select count(*) from public.kv v join public.duty_templates d on d.id = v.data->>'template_id'
      where v.owner = x.id and v.path like '%/duties/%' and (v.data->>'template_version')::int < d.version)::int alt,
    s.a->>'request_until' ru, s.a->>'trial_end' te,
    (select plan from public.subscriptions sb where sb.owner = x.id) plan,
    (select count(*) from auth.mfa_factors f where f.user_id = x.id and f.status = 'verified')::int mfa
  from (values ${ACC.map((k) => `(${lit(k)}, ${lit(ids[k])}::uuid)`).join(', ')}) as x(k, id), lateral (select public.appbuero_account(x.id) a) s`);
console.log('\nKonto | Zustand | Teststart | Löschung | Anfrage bis | bezahlt bis | Speicher | Fristen | Profil | Zustimmungen | KI Monat | MFA');
for (const r of rows) {
  console.log([r.k, r.st, r.ts, r.del || '–', r.req || '–', r.paid || '–', r.mb + '/' + r.qmb + ' MB', r.tasks, r.prof, r.cons, r.ki, r.mfa].join(' | '));
  const setup = r.k === 'N' ? r.prof === 0 && r.cons === 0 : r.prof === 1 && (r.k === 'MIG' ? r.tasks > 3 : r.tasks === 3) && r.cons >= 1;
  ok(r.st === want[r.k] && setup, `${r.k}: Zustand ${r.st} (Soll ${want[r.k]}), Einrichtung ${setup ? 'wie Soll' : 'ABWEICHUNG'}`);
}
const row = (k) => rows.find((r) => r.k === k);
for (const [k, n] of Object.entries(KI)) if (row(k)) ok(row(k).ki === n, `${k}: ${row(k).ki} Auswertungen im Monat (Soll ${n})`);
for (const [k, n] of Object.entries(MB)) if (row(k)) ok(Math.abs(Number(row(k).mb) - n) < 0.2, `${k}: ${row(k).mb} von ${row(k).qmb} MB (Soll ${n})`);
if (row('KIS')) ok(row('KIS').plan === 'start', 'KIS: Paket Start');
if (row('R-KURZ')) ok(new Date(row('R-KURZ').ru) < new Date(row('R-KURZ').te), 'R-KURZ: Anfrage endet vor dem Testende');
if (row('MIG')) ok(row('MIG').alt === 2, `MIG: ${row('MIG').alt} Pflichten mit alter Vorlagen-Version (Soll 2)`);
if (row('MFA')) ok(row('MFA').mfa === 1, 'MFA: zweiter Faktor eingerichtet');

// Zugangsdaten verschlüsselt ausgeben (AES-256-GCM, Schlüssel mit RSA-OAEP verschlüsselt)
const key = crypto.randomBytes(32), iv = crypto.randomBytes(12);
const c = crypto.createCipheriv('aes-256-gcm', key, iv); const enc = Buffer.concat([c.update(JSON.stringify(secret)), c.final()]);
const ek = crypto.publicEncrypt({ key: PUB, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key);
console.log('\nZUGANG-VERSCHLUESSELT ' + [ek, iv, c.getAuthTag(), enc].map((x) => x.toString('base64')).join('.'));
console.log('Ergebnis: ' + (fails ? fails + ' Fehler' : 'alles in Ordnung'));
process.exit(fails ? 1 : 0);
