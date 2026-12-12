// Prüft scripts/supabase_setup.mjs gegen eine nachgebildete Supabase (Management-API, Anmeldung, REST, Funktionen, CLI).
// Aufruf: node tests/setup_test.js – PASS/FAIL-Zeilen, Exit-Code 1 bei Fehlern.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const root = path.resolve(__dirname, '..');
let failed = 0;
const ok = (n, c, info = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' – ' + info}`); if (!c) failed++; };
const UID = 'abcdefab-1234-1234-1234-abcdefabcdef';

function mock(opts) {
  const st = { calls: [], sql: [], secrets: null, status: opts.status || ['ACTIVE_HEALTHY'], restored: false, auth: null };
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
      // P1: Funktionsaufrufe müssen immer mit Frankfurt-Vorgabe kommen; für die Auswertung unten wird sie entfernt
      if (req.url.startsWith('/functions/v1/')) { if (/[?&]forceFunctionRegion=eu-central-1$/.test(req.url)) st.fnRegion = (st.fnRegion || 0) + 1; else (st.fnNoRegion = st.fnNoRegion || []).push(req.url); }
      const u = req.url.replace(/[?&]forceFunctionRegion=eu-central-1$/, ''), send = (s, j) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(j === undefined ? '' : JSON.stringify(j)); };
      st.calls.push(req.method + ' ' + u);
      if (u.startsWith('/v1/') && req.headers.authorization !== 'Bearer good') return send(401, { message: 'bad token' });
      if (u === '/v1/projects/ref' && req.method === 'GET') return send(200, { status: st.status.length > 1 ? st.status.shift() : st.status[0] });
      if (u === '/v1/projects/ref/restore') { st.restored = true; return send(200, {}); }
      if (u === '/v1/projects/ref/database/query') { const q = JSON.parse(b).query; st.sql.push(q); return send(201, /appbuero_invite_only\(\) as v/.test(q) ? [{ v: true }] : /insert into public\.invites/.test(q) ? (st.invHash = (q.match(/'([0-9a-f]{64})'/) || [])[1], []) : /role_table_grants/.test(q) ? [{ n: 5 }] : /count\(\*\)/.test(q) ? [{ n: 1 }] : []); }
      if (u === '/v1/projects/ref/functions' && req.method === 'GET') return send(200, (opts.oldFns || []).map((slug) => ({ slug })));
      if (u.startsWith('/v1/projects/ref/functions/') && req.method === 'DELETE') { (st.fnDeleted = st.fnDeleted || []).push(u.split('/').pop()); return send(200, {}); }
      if (u === '/v1/projects/ref/secrets' && req.method === 'GET') return send(200, (opts.have || []).map((name) => ({ name, value: 'x' })));
      if (u === '/v1/projects/ref/secrets' && req.method === 'DELETE') { st.deleted = JSON.parse(b); return send(200); }
      if (u === '/v1/projects/ref/secrets') { st.secrets = JSON.parse(b); (st.allSecrets = st.allSecrets || []).push(...st.secrets); return send(201); }
      if (u === '/v1/projects/ref/config/auth') { st.auth = Object.assign(st.auth || {}, JSON.parse(b)); (st.authLog = st.authLog || []).push(JSON.parse(b)); return send(200, {}); }
      if (u.startsWith('/v3/smtp/statistics')) return req.headers['api-key'] === 'brevo-ok' ? send(200, {}) : send(401, {});
      if (u === '/v3/smtp/email') { st.mails = (st.mails || []).concat([JSON.parse(b)]); return send(201, { messageId: 'x' }); }
      if (u === '/auth/v1/recover') { st.recover = JSON.parse(b).email; return send(200, {}); }
      if (u === '/auth/v1/signup') { const tk = (JSON.parse(b || '{}').gotrue_meta_security || {}).captcha_token; st.signupCap = { tk, secret: st.auth && st.auth.security_captcha_secret }; if (st.auth && st.auth.security_captcha_enabled && !(tk === 'XXXX.DUMMY.TOKEN.XXXX' && st.auth.security_captcha_secret === '1x0000000000000000000000000000000AA')) return send(400, { msg: 'captcha verification process failed' }); return send(200, { access_token: 'tok', user: { id: UID } }); }
      if (u.startsWith('/functions/v1/appbuero-api?inbound=')) { if (u.endsWith('=falsch')) return send(403, { error: 'Nicht erlaubt' }); const it = (JSON.parse(b).items || [])[0] || {}; const mine = (it.Recipients || []).some((a) => a.startsWith('abcdef2345@')); if (mine) (st.inbox = st.inbox || []).push({ id: 'i1', subject: it.Subject }); return send(200, { stored: mine ? 1 : 0, unknown: (it.Recipients || []).length - (mine ? 1 : 0) }); }
      if (u === '/v3/webhooks?type=inbound') return send(200, { webhooks: opts.hooks || [] });
      if (u === '/v3/webhooks' && req.method === 'POST') { st.hookNew = JSON.parse(b); return send(201, { id: 9 }); }
      if (/^\/v3\/webhooks\/\d+$/.test(u) && req.method === 'DELETE') { (st.hookDel = st.hookDel || []).push(u.split('/').pop()); return send(204); }
      if (/^\/v3\/webhooks\/\d+$/.test(u) && req.method === 'PUT') { st.hookPut = JSON.parse(b); return send(204); }
      // Freigabe-Link (öffentlich, ohne Anmeldung): bekannte ID → Datei, unbekannte/gesperrte → „revoked“
      if (u === '/functions/v1/appbuero-api' && /"share_get"/.test(b)) { const id = JSON.parse(b).id; const sh = (st.shares || {})[id]; return sh && !sh.revoked ? send(200, { url: 'https://x.test/f', filename: 'Selbsttest.zip', count: 1 }) : send(404, { code: 'revoked' }); }
      if (req.headers.authorization !== 'Bearer tok' || req.headers.apikey !== 'ANON') return send(401, {});
      if (u.startsWith('/storage/v1/object/shares')) return send(200, {});
      if (u === '/rest/v1/rpc/inbox_address') return send(200, 'abcdef2345');
      if (u.startsWith('/rest/v1/inbox?select')) return send(200, st.inbox || []);
      if (u.startsWith('/rest/v1/inbox?id=eq.')) { st.inbox = []; return send(204); }
      if (u === '/rest/v1/shares' && req.method === 'POST') { const r = JSON.parse(b); (st.shares = st.shares || {})[r.id] = r; return send(201); }
      if (u.startsWith('/rest/v1/shares?id=eq.') && req.method === 'PATCH') { const sh = (st.shares || {})[u.split('eq.')[1]]; if (sh) sh.revoked = true; return send(204); }
      if (u === '/rest/v1/kv' && req.method === 'POST') { if (!st.redeemed) return send(400, { code: 'P0001', message: 'appbuero_invite_required' }); return send(201); }
      if (u === '/rest/v1/rpc/invite_redeem') { const c = JSON.parse(b).p_code.toUpperCase().replace(/[^A-Z0-9]/g, ''); st.redeemed = require('crypto').createHash('sha256').update(c).digest('hex') === st.invHash; return send(200, { ok: st.redeemed }); }
      if (u.startsWith('/rest/v1/kv?')) return send(200, [{ path: `data/users/${UID}/main/assets/selftest` }]);
      if (u.startsWith('/rest/v1/industries')) return send(200, [{ key: 'alle' }, { key: 'juwelier' }]);
      if (u === '/rest/v1/rpc/duty_list') return send(200, [{ id: 'juwelier.goaml', applies: true }, { id: 'alle.gbu', applies: true }]);
      if (u === '/rest/v1/rpc/industry_list') return send(200, [{ key: 'alle' }, { key: 'immobilienmakler' }]);
      if (u === '/rest/v1/rpc/account_info') return send(200, { state: opts.accState || 'trial' });
      if (u === '/functions/v1/appbuero-backup') return send(opts.env && opts.env.BACKUP_KEY ? 401 : 503, { error: 'x' });
      if (u === '/functions/v1/appbuero-api') return send(200, { set: false });
      if (u === '/functions/v1/smooth-processor') return opts.noAi ? send(503, { code: 'not_configured' }) : (() => { try { const q = JSON.parse(String(b || '{}')); return q.json === true || Array.isArray(q.images); } catch { return false; } })() ? (opts.bedrockFail ? send(200, { text: 'x', value: {}, provider: 'anthropic-fallback', fallback_reason: 'Bedrock 400' }) : send(200, JSON.parse(String(b)).json ? { value: { amount_gross: 411.35 }, provider: 'bedrock' } : { text: 'Schwarz', provider: 'bedrock' })) : /Antworte nur/.test(String(b || '')) ? (opts.bedrockFail ? send(502, { error: 'AccessDenied', code: 'unavailable' }) : send(200, { text: 'OK', provider: 'bedrock' })) : send(400, { error: 'Kein Text' });
      send(404, {});
    });
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ srv, st, url: 'http://127.0.0.1:' + srv.address().port })));
}

async function run(name, opts, check) {
  const m = await mock(opts);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'appbuero-setup-'));
  const cfg = path.join(dir, 'config.js');
  fs.writeFileSync(cfg, fs.readFileSync(path.join(root, 'config.js'), 'utf8')
    .replace(/supabaseUrl:\s*'[^']*'/, "supabaseUrl: 'https://ref.supabase.co'").replace(/supabaseAnonKey:\s*'[^']*'/, "supabaseAnonKey: 'ANON'")
    .replace(/vapidPublicKey:\s*'[^']*'/, `vapidPublicKey: '${opts.vapid || ''}'`).replace(/oauth:\s*\[[^\]]*\]/, 'oauth: []').replace(/turnstileSiteKey:\s*'[^']*'/, `turnstileSiteKey: '${opts.siteKey || ''}'`));
  const cli = path.join(dir, 'cli.sh'), cliLog = path.join(dir, 'cli.log');
  fs.writeFileSync(cli, `#!/bin/sh\n[ "$3" = "--help" ] && { echo "  -y, --yes  confirm"; exit 0; }\necho "$@" >> ${cliLog}\nwd=$(echo "$@" | sed 's/.*--workdir \\([^ ]*\\).*/\\1/')\ncat "$wd/supabase/config.toml" > ${dir}/toml\nls "$wd/supabase/functions/$3/index.ts" >/dev/null || exit 3\n`);
  fs.chmodSync(cli, 0o755);
  const env = { ...process.env, SUPABASE_ACCESS_TOKEN: opts.token || 'good', SUPABASE_API: m.url, PROJECT_URL: m.url, BREVO_API: m.url, CONFIG_PATH: cfg, SUPABASE_CLI: cli, SETUP_WAIT_MS: '10', ...(opts.env || {}) };
  delete env.GITHUB_STEP_SUMMARY;
  for (const k of ['BACKUP_KEY', 'BUNNY_STORAGE_KEY', 'BUNNY_STORAGE_ZONE', 'BUNNY_STORAGE_HOST', 'ANTHROPIC_API_KEY', 'AI_PROVIDER', 'AI_US_FALLBACK', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID', 'BREVO_API_KEY', 'MAIL_FROM', 'OPERATOR_EMAIL', 'BREVO_SMTP_USER', 'BREVO_SMTP_KEY', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'TURNSTILE_SECRET', 'TESTMAIL']) if (!(opts.env || {})[k]) delete env[k];
  const out = await new Promise((r) => { const p = spawn('node', [path.join(root, 'scripts/supabase_setup.mjs')], { env }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('close', (code) => r({ code, o })); });
  m.srv.close();
  const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
  check({ ...out, st: m.st, cfg: read(cfg), cli: read(cliLog), toml: read(path.join(dir, 'toml')) });
}

(async () => {
  await run('erste Einrichtung', { status: ['INACTIVE', 'COMING_UP', 'ACTIVE_HEALTHY'], have: ['APPBUERO_ENC_KEY', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID'], env: { OPERATOR_EMAIL: "o'neil@x.de" } }, (r) => {
    ok('Lauf erfolgreich', r.code === 0, r.o);
    ok('Schlafendes Projekt wird aufgeweckt und abgewartet', r.st.restored && r.st.calls.filter((c) => c === 'GET /v1/projects/ref').length >= 3);
    ok('schema.sql zuerst eingespielt', r.st.sql[0] === fs.readFileSync(path.join(root, 'supabase/schema.sql'), 'utf8'));
    ok('Betreiber-Konto: E-Mail sicher eingesetzt', r.st.sql.some((q) => q.includes("lower('o''neil@x.de')")));
    const names = (r.st.secrets || []).map((s) => s.name);
    ok('Vorhandener Verschlüsselungsschlüssel bleibt unverändert', !names.includes('APPBUERO_ENC_KEY'));
    ok('Vorhandener KI-Schlüssel wird nicht überschrieben', !names.includes('BEDROCK_API_KEY'));
    const pub = (r.st.secrets || []).find((s) => s.name === 'VAPID_PUBLIC_KEY');
    ok('Push-Schlüsselpaar erzeugt (65 Byte, gültig)', pub && Buffer.from(pub.value, 'base64url').length === 65 && Buffer.from((r.st.secrets.find((s) => s.name === 'VAPID_PRIVATE_KEY') || {}).value || '', 'base64url').length === 32);
    ok('config.js: Push-Schlüssel und Freigaben aktiv', pub && r.cfg.includes(`vapidPublicKey: '${pub.value}'`) && /shares:\s*true/.test(r.cfg));
    const cron = (r.st.secrets || []).find((s) => s.name === 'CRON_SECRET');
    const cs = r.st.sql.find((q) => q.startsWith('create extension if not exists pg_cron')) || '';
    ok('P1: alle Funktionsaufrufe des Selbsttests laufen in Frankfurt (eu-central-1)', r.st.fnRegion > 3 && !r.st.fnNoRegion, r.st.fnNoRegion);
    { const cq = r.st.sql.filter((q) => q.includes("cron.schedule('appbuero-morgen'") && !q.includes('AppBüro Web-App')).pop() || ''; ok('P1: täglicher Lauf ruft die Funktion in Frankfurt auf', /appbuero-api\?forceFunctionRegion=eu-central-1/.test(cq), cq.slice(0, 600)); }
    ok('P1: pg_net wird aus dem öffentlichen Schema nach „extensions“ verlegt', r.st.sql.some((q) => /drop extension pg_net;[\s\S]*create extension if not exists pg_net with schema extensions/.test(q)));
    ok('Täglicher Lauf mit passendem Kennwort und Adresse', cron && cs.includes(cron.value) && cs.includes('/functions/v1/appbuero-api') && cs.includes('"action":"daily"'));
    ok('Täglicher Lauf wird ersetzt, nicht verdoppelt', /cron\.unschedule[\s\S]*cron\.schedule/.test(cs));
    ok('Beide Funktionen ohne „Verify JWT“ bereitgestellt (ohne Rückfrage)', /--yes/.test(r.cli) && /deploy smooth-processor --project-ref ref --no-verify-jwt/.test(r.cli) && /deploy appbuero-api --project-ref ref --no-verify-jwt/.test(r.cli) && /deploy appbuero-backup --project-ref ref --no-verify-jwt/.test(r.cli) && /\[functions\.smooth-processor\]\nverify_jwt = false/.test(r.toml));
    ok('Anmeldung: Testen ohne E-Mail, Konto sichern, Rücksprung', r.st.auth && r.st.auth.external_anonymous_users_enabled && r.st.auth.security_manual_linking_enabled && r.st.auth.site_url === 'https://dgnysr.github.io/eoffis/');
    ok('Kundenprüfung bestanden und Testkonto gelöscht', /Prüfung: 22\/22/.test(r.o) && /PASS Ohne Einladungscode wird nichts gespeichert/.test(r.o) && /PASS Einladungscode einlösen/.test(r.o) && r.st.sql.some((q) => /delete from public\.invites where label = 'Selbsttest'/.test(q)) && r.st.sql.some((q) => q.includes(`delete from auth.users where id = '${UID}'`)), r.o);
    ok('Ohne Brevo-/Google-Angaben: Anmeldung unverändert', !('smtp_host' in r.st.auth) && !('mailer_subjects_recovery' in r.st.auth) && !('external_google_enabled' in r.st.auth) && /oauth:\s*\[\]/.test(r.cfg));
    ok('Fehlende optionale Schlüssel werden genannt', /Noch offen.*BREVO_API_KEY/.test(r.o));
  });
  await run('zweiter Lauf', { have: ['APPBUERO_ENC_KEY', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'BREVO_API_KEY', 'MAIL_FROM'], vapid: 'BEreits' }, (r) => {
    ok('Zweiter Lauf: Push-Schlüssel bleiben', r.code === 0 && !(r.st.secrets || []).some((s) => /VAPID_P/.test(s.name)) && r.cfg.includes("vapidPublicKey: 'BEreits'"), r.o);
    ok('Zweiter Lauf: Kennwort des täglichen Laufs erneuert', (r.st.secrets || []).some((s) => s.name === 'CRON_SECRET'));
  });
  await run('mit Brevo und Google', { have: ['APPBUERO_ENC_KEY', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID'], env: { BREVO_API_KEY: 'brevo-ok', TESTMAIL: 'true', OPERATOR_EMAIL: 'chef@x.de', MAIL_FROM: 'AppBüro <info@appbuero.de>', BREVO_SMTP_USER: 'abc@smtp-brevo.com', BREVO_SMTP_KEY: 'xsmtp', GOOGLE_CLIENT_ID: 'gid.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'gsec' } }, (r) => {
    const a = r.st.auth || {};
    ok('Anmelde-Mails über Brevo mit eigener Absender-Adresse', r.code === 0 && a.smtp_host === 'smtp-relay.brevo.com' && a.smtp_admin_email === 'info@appbuero.de' && a.smtp_sender_name === 'AppBüro' && a.smtp_user === 'abc@smtp-brevo.com', r.o);
    ok('Anmeldung mit Google eingeschaltet und in der App sichtbar', a.external_google_enabled === true && a.external_google_client_id === 'gid.apps.googleusercontent.com' && /oauth:\s*\['google'\]/.test(r.cfg));
    ok('Geheimnisse nicht im Protokoll', !/xsmtp|gsec|brevo-ok/.test(r.o));
    const sec = ((r.st.allSecrets || []).find((x) => x.name === 'INBOUND_SECRET') || {}).value || '';
    ok('Beleg-Postfach: Brevo-Weiterleitung mit Kennwort angelegt, Mail kommt beim Kunden an', sec.length >= 32 && r.st.hookNew && r.st.hookNew.type === 'inbound' && r.st.hookNew.domain === 'belege.appbuero.de' && r.st.hookNew.url.endsWith('/functions/v1/appbuero-api?inbound=' + sec + '&forceFunctionRegion=eu-central-1') && /PASS Beleg-Postfach: Mail kommt beim Kunden an/.test(r.o) && !r.o.includes(sec), r.o.slice(-600));
    ok('Brevo-Schlüssel geprüft, Test-E-Mails an den Betreiber (Brevo + Anmelde-Mail)', /PASS E-Mail-Schlüssel/.test(r.o) && r.st.mails && r.st.mails[0].to[0].email === 'chef@x.de' && r.st.mails[0].sender.email === 'info@appbuero.de' && r.st.recover === 'chef@x.de', r.o.slice(-400));
    ok('Anmelde-Mails auf Deutsch mit „Sie“ und Link', ['confirmation','email_change','magic_link','recovery','invite'].every((k) => /^AppBüro: /.test(r.st.auth['mailer_subjects_' + k] || '') && (r.st.auth['mailer_templates_' + k + '_content'] || '').includes('{{ .ConfirmationURL }}') && / Sie /.test(r.st.auth['mailer_templates_' + k + '_content']) && !/\b(du|dein)\b/i.test(r.st.auth['mailer_templates_' + k + '_content'])));
    ok('Test-E-Mail an die Antwort-Adresse info@ (Weiterleitung prüfen)', r.st.mails && r.st.mails.length === 2 && r.st.mails[1].to[0].email === 'info@appbuero.de' && /PASS Test-E-Mail an die Antwort-Adresse/.test(r.o), r.o.slice(-400));
  });
  await run('Phase 2 Umbenennung', { oldFns: ['eoffis-api', 'appbuero-api'], have: ['APPBUERO_ENC_KEY', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID', 'EOFFIS_ENC_KEY'], hooks: [{ id: 5, domain: 'belege.eoffis.de', url: 'https://x/functions/v1/eoffis-api?inbound=x' }], env: { BREVO_API_KEY: 'brevo-ok' } }, (r) => {
    ok('Phase 2: nur alte Server-Funktion eoffis-api entfernt (neue bleibt)', JSON.stringify(r.st.fnDeleted) === '["eoffis-api"]', JSON.stringify(r.st.fnDeleted));
    ok('Phase 2: alter Schlüssel EOFFIS_ENC_KEY entfernt', JSON.stringify(r.st.deleted) === '["EOFFIS_ENC_KEY"]', JSON.stringify(r.st.deleted));
    ok('Phase 2: leeres Wache-Konto unter früherem Namen wird gelöscht (nur genau dieses)', r.st.sql.some((q) => /delete from auth\.users where email = 'eoffis-wache@example\.com'/.test(q)) && !r.st.sql.some((q) => /delete from auth\.users where email like/.test(q)));
    ok('Phase 2: alte Brevo-Weiterleitung belege.eoffis.de entfernt', JSON.stringify(r.st.hookDel) === '["5"]', JSON.stringify(r.st.hookDel));
  });
  { const alt = 'ab'.repeat(24);
    await run('Beleg-Postfach-Kennwort bleibt', { have: ['APPBUERO_ENC_KEY', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID', 'INBOUND_SECRET'], hooks: [{ id: 7, domain: 'belege.appbuero.de', url: 'https://x/functions/v1/appbuero-api?inbound=' + alt + '&forceFunctionRegion=eu-central-1' }], env: { BREVO_API_KEY: 'brevo-ok' } }, (r) => {
      const sec = ((r.st.allSecrets || []).find((x) => x.name === 'INBOUND_SECRET') || {}).value || '';
      ok('Beleg-Postfach: vorhandenes Kennwort wird weiterverwendet (keine verlorenen Mails während der Einrichtung)', sec === alt && r.st.hookPut && r.st.hookPut.url.endsWith('?inbound=' + alt + '&forceFunctionRegion=eu-central-1') && !r.o.includes(alt), r.o.slice(-300));
    }); }
  await run('Brevo-Schlüssel ungültig', { have: ['APPBUERO_ENC_KEY', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID'], env: { BREVO_API_KEY: 'abgelaufen' } }, (r) => ok('Ungültiger Brevo-Schlüssel fällt auf', r.code === 1 && /FAIL E-Mail-Schlüssel/.test(r.o), r.o.slice(-300)));
  await run('Roboter-Prüfung', { have: ['APPBUERO_ENC_KEY', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID'], siteKey: '0x4AAAsite', env: { TURNSTILE_SECRET: 'tsec-geheim' } }, (r) => {
    const a = r.st.auth || {};
    ok('Turnstile: Roboter-Prüfung in Supabase eingeschaltet', r.code === 0 && a.security_captcha_enabled === true && a.security_captcha_provider === 'turnstile' && a.security_captcha_secret === 'tsec-geheim', r.o);
    ok('Turnstile-Secret nicht im Protokoll', !/tsec-geheim/.test(r.o));
    ok('Turnstile: Selbsttest mit Test-Schlüssel und Test-Token, danach wieder echter Schlüssel', r.st.signupCap && r.st.signupCap.tk === 'XXXX.DUMMY.TOKEN.XXXX' && r.st.signupCap.secret === '1x0000000000000000000000000000000AA' && r.st.authLog[r.st.authLog.length - 1].security_captcha_secret === 'tsec-geheim' && /Prüfung: (\d+)\/\1 bestanden/.test(r.o), r.o.slice(-600));
  });
  await run('Roboter-Prüfung ohne Site Key', { have: ['APPBUERO_ENC_KEY', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID'], env: { TURNSTILE_SECRET: 'tsec' } }, (r) => ok('Ohne Site Key in der App bleibt die Prüfung aus (sonst scheitert jede Anmeldung)', r.code === 0 && !('security_captcha_enabled' in (r.st.auth || {})) && /Roboter-Prüfung bleibt aus/.test(r.o), r.o));
  await run('Bedrock ok', { have: ['APPBUERO_ENC_KEY', 'ANTHROPIC_API_KEY', 'AI_PROVIDER', 'AI_US_FALLBACK'], env: { BEDROCK_API_KEY: 'br', BEDROCK_MODEL_ID: 'eu.anthropic.x' } }, (r) => { const names = (r.st.allSecrets || []).map((x) => x.name); ok('Bedrock: Schlüssel und Modell-ID werden gesetzt, Testaufruf besteht', r.code === 0 && names.includes('BEDROCK_API_KEY') && names.includes('BEDROCK_MODEL_ID') && !names.includes('AI_PROVIDER') && /KI über Amazon Bedrock \(EU\) antwortet \(Modell eu\.anthropic\.x\)/.test(r.o), r.o);
    ok('Alte Anthropic-Schlüssel (USA-Weg) werden nach dem Bereitstellen gelöscht', JSON.stringify(r.st.deleted) === JSON.stringify(['ANTHROPIC_API_KEY', 'AI_PROVIDER', 'AI_US_FALLBACK']) && r.o.indexOf('Alte KI-Schlüssel entfernt') > r.o.indexOf('Funktion bereitgestellt'), r.o); });
  { const wf = fs.readFileSync(path.join(root, '.github/workflows/server.yml'), 'utf8');
    ok('Workflow: Modell per Repo-Variable BEDROCK_MODEL_ID einstellbar, Standard Sonnet 4.6 EU', /BEDROCK_MODEL_ID: \$\{\{ vars\.BEDROCK_MODEL_ID \|\| 'eu\.anthropic\.claude-sonnet-4-6' \}\}/.test(wf) && !/secrets\.BEDROCK_MODEL_ID/.test(wf)); }
  await run('Bedrock Fehler', { have: ['APPBUERO_ENC_KEY'], bedrockFail: true, env: { BEDROCK_API_KEY: 'br', BEDROCK_MODEL_ID: 'eu.anthropic.x' } }, (r) => ok('Bedrock: fehlerhafter Testaufruf lässt den Lauf scheitern (kein Ausweichweg, kein Umschalter mehr)', r.code === 1 && /FAIL KI über Amazon Bedrock/.test(r.o) && !(r.st.allSecrets || []).some((x) => x.name === 'AI_PROVIDER'), r.o));
  await run('Sicherung in Frankfurt', { have: ['APPBUERO_ENC_KEY', 'BEDROCK_API_KEY', 'BEDROCK_MODEL_ID'], env: { BACKUP_KEY: 'sicherungs-schluessel-123', BUNNY_STORAGE_KEY: 'bk', BUNNY_STORAGE_ZONE: 'zone-x' } }, (r) => {
    const names = (r.st.allSecrets || []).map((x) => x.name);
    ok('Pflichtpunkt 3: Sicherungs-Schlüssel und bunny-Zugang als Supabase-Secrets hinterlegt, Funktion verschlossen', r.code === 0 && ['BACKUP_KEY', 'BUNNY_STORAGE_KEY', 'BUNNY_STORAGE_ZONE'].every((k) => names.includes(k)) && /PASS Sicherungs-Funktion \(Frankfurt\) bereitgestellt und verschlossen$/m.test(r.o) && !/sicherungs-schluessel-123/.test(r.o), r.o.slice(-500));
  });
  await run('falscher Schlüssel', { token: 'bad' }, (r) => ok('Ungültiger Zugangsschlüssel: klare Meldung', r.code === 1 && /SUPABASE_ACCESS_TOKEN\) ungültig/.test(r.o), r.o));
  await run('ohne KI-Schlüssel', { noAi: true }, (r) => ok('Fehlender KI-Schlüssel lässt die Prüfung scheitern', r.code === 1 && /FAIL KI-Funktion: Bedrock-Schlüssel fehlt/.test(r.o), r.o));
  await run('Datenbank falsch', { accState: 'readonly' }, (r) => ok('Fehlerhafte Prüfung → Lauf scheitert', r.code === 1 && /FAIL Probezeit-Status/.test(r.o), r.o));
  process.exit(failed ? 1 : 0);
})();
