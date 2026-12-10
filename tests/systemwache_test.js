// Test für scripts/systemwache.mjs gegen nachgebaute Dienste (Supabase-Verwaltung, bunny.net, Live-Seite).
// Wiederherstellung wird nur geprüft, wenn PG_URL auf eine leere Test-Datenbank zeigt (sonst Hinweis).
const http = require('http');
const crypto = require('crypto');
const zlib = require('zlib');
const path = require('path');
const { spawnSync } = require('child_process');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

function encrypt(plain, pass) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(zlib.gzipSync(plain)), c.final()]);
  return Buffer.concat([Buffer.from('APPBUEROBK1'), salt, iv, c.getAuthTag(), body]);
}
const COLS = [
  ['auth', 'users', 'id', 'uuid'], ['auth', 'users', 'email', 'character varying(255)'], ['auth', 'users', 'created_at', 'timestamp with time zone'], ['auth', 'users', 'raw_app_meta_data', 'jsonb'], ['auth', 'users', 'is_anonymous', 'boolean'], ['auth', 'users', 'email_change_confirm_status', 'smallint'],
  ['public', 'kv', 'path', 'text'], ['public', 'kv', 'owner', 'uuid'], ['public', 'kv', 'data', 'jsonb'], ['public', 'kv', 'updated_at', 'timestamp with time zone'],
  ['public', 'industries', 'key', 'text'], ['public', 'industries', 'aliases', 'text[]'],
  ['public', 'subscriptions', 'owner', 'uuid'], ['public', 'subscriptions', 'status', 'text'], ['public', 'subscriptions', 'extra_bytes', 'bigint'],
  ['public', 'ai_spend', 'day', 'date'], ['public', 'ai_spend', 'usd', 'numeric(12,4)'],
].map(([s, t, col, typ]) => ({ s, t, col, typ }));
const u1 = crypto.randomUUID(), u2 = crypto.randomUUID();
const ROWS = {
  'auth.users': [{ id: u1, email: 'a@x.de', created_at: '2026-12-01T10:00:00+00:00', raw_app_meta_data: { provider: 'email' }, is_anonymous: false, email_change_confirm_status: 0 }, { id: u2, email: null, created_at: '2026-12-02T10:00:00.123+00:00', raw_app_meta_data: {}, is_anonymous: true, email_change_confirm_status: 0 }],
  'public.kv': [{ path: `data/users/${u1}/main`, owner: u1, data: { language: 'de', name: 'Ä"ö\'\\n' }, updated_at: '2026-12-08T10:00:00+00:00' }, { path: `data/users/${u2}/main/docs/x`, owner: u2, data: { big: 'x'.repeat(200000) }, updated_at: '2026-12-08T10:00:00+00:00' }],
  'public.industries': [{ key: 'juwelier', aliases: ['Gold', 'Uhr "x"'] }],
  'public.subscriptions': [{ owner: u1, status: 'active', extra_bytes: 9007199254740991 }],
  'public.ai_spend': [{ day: '2026-12-08', usd: 0.0965 }],
};
const tables = Object.keys(ROWS);
function backup(drop) {
  const lines = [JSON.stringify({ appbuero_backup: 1, tables })];
  for (const t of tables) for (const r of ROWS[t]) if (!(drop && t === 'public.kv')) lines.push(JSON.stringify({ t, r }));
  return encrypt(Buffer.from(lines.join('\n') + '\n'), 'test-schluessel-1234567890');
}
let state = {};
const srv = http.createServer((req, res) => {
  let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => {
    const send = (code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
    const u = req.url;
    if (u.startsWith('/live/config.js')) return send(200, `window.APPBUERO_CONFIG = { turnstileSiteKey: '${state.liveKey}' };`, 'text/javascript');
    if (u === '/bunny/') return send(200, [{ ObjectName: 'appbuero-2026-12-07.enc', LastChanged: new Date(Date.now() - 50 * 36e5).toISOString().replace('Z', '') }, { ObjectName: 'appbuero-2026-12-08.enc', LastChanged: new Date(Date.now() - state.ageH * 36e5).toISOString().replace('Z', '') }]);
    if (u === '/bunny/appbuero-2026-12-08.enc') return send(200, state.file, 'application/octet-stream');
    if (u === '/v1/projects/abc123') return send(200, { status: state.status });
    if (u === '/v1/projects/abc123/config/auth') return send(200, { security_captcha_enabled: state.capOn, smtp_host: 'smtp-relay.brevo.com', smtp_admin_email: 'info@appbuero.de', external_google_enabled: true });
    if (u === '/v1/projects/abc123/database/query') {
      const q = JSON.parse(b).query;
      if (/cron\.job_run_details/.test(q)) return send(201, [{ status: 'succeeded', start_time: '2026-12-08 06:00:00+00', h: state.cronH }]);
      if (/net\._http_response/.test(q)) return send(201, state.daily ? [{ status_code: 200, content: JSON.stringify(state.daily), error_msg: null, timed_out: false }] : []);
      if (/pg_attribute/.test(q)) return send(201, COLS);
      if (/ai_budget/.test(q)) return send(201, [{ b: { day: 1, month: state.month } }]);
      const m = /from "(\w+)"\."(\w+)"/.exec(q); if (m) return send(201, [{ n: ROWS[m[1] + '.' + m[2]].length }]);
      return send(400, { message: 'unbekannt: ' + q.slice(0, 80) });
    }
    send(404, 'nf', 'text/plain');
  });
});
srv.listen(0, async () => {
  const port = srv.address().port, root = path.join(__dirname, '..');
  const fs = require('fs'), os = require('os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wache-'));
  fs.mkdirSync(path.join(dir, '.github'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'config.js'), "supabaseUrl: 'https://abc123.supabase.co',");
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.copyFileSync(path.join(root, 'scripts', 'systemwache.mjs'), path.join(dir, 'scripts', 'systemwache.mjs'));
  if (fs.existsSync(path.join(root, 'node_modules'))) fs.symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'));
  const soon = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
  const run = (s, env = {}) => {
    state = { status: 'ACTIVE_HEALTHY', cronH: 2, daily: { trial: { warn: 0 }, mailKey: 'ok' }, liveKey: '0x4AAA', capOn: true, month: 3, ageH: 5, file: backup(false), ...s };
    fs.writeFileSync(path.join(dir, '.github', 'ablaufdaten.txt'), `# Test\n${soon} Testschlüssel\n2099-01-01 fern\n`);
    // spawnSync blockiert die Ereignisschleife → Prüfung in eigenem Prozess, Server antwortet über asynchrones Kind
    return new Promise((resolve) => {
      const { spawn } = require('child_process');
      const p = spawn(process.execPath, [path.join(dir, 'scripts', 'systemwache.mjs')], { env: { PATH: process.env.PATH, SUPABASE_ACCESS_TOKEN: 't', SUPABASE_API: `http://127.0.0.1:${port}`, LIVE_URL: `http://127.0.0.1:${port}/live/`, BUNNY_BASE: `http://127.0.0.1:${port}/bunny/`, BUNNY_STORAGE_KEY: 'b', BACKUP_KEY: 'test-schluessel-1234567890', SKIP_MAIL: '1', PG_URL: process.env.PG_URL || '', ...env } });
      let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
      p.on('close', (code) => resolve({ code, out }));
    });
  };
  let r = await run({}); if (process.env.SHOW) console.log(r.out);
  ok(r.code === 0 && /PASS Supabase-Projekt läuft/.test(r.out) && /PASS Täglicher Server-Lauf/.test(r.out) && /PASS Roboter-Prüfung/.test(r.out) && /PASS Sicherung aktuell/.test(r.out) && /PASS Sicherung vollständig/.test(r.out), 'Alles in Ordnung → grün');
  ok(/WARN Läuft bald ab: Testschlüssel/.test(r.out) && !/fern/.test(r.out), 'Ablaufdatum in 20 Tagen → Hinweis, ferne Daten still');
  if (process.env.PG_URL) ok(/PASS Sicherung wiederherstellbar – 7 Zeilen in leere Datenbank eingespielt, 2 Datensätze von 2 Konten lesbar/.test(r.out), 'Sicherung wird in leere Datenbank wiederhergestellt (uuid, jsonb, text[], große Zeilen, Sonderzeichen)');
  else console.log('HINWEIS Wiederherstellung nicht geprüft (PG_URL fehlt)');
  r = await run({ daily: { trialError: 'rpc kaputt', mailKey: 'ok' } }); ok(r.code === 1 && /FAIL Täglicher Server-Lauf.*trialError/.test(r.out), 'Fehler im täglichen Lauf → rot');
  r = await run({ cronH: 30 }); ok(r.code === 1 && /FAIL Täglicher Server-Lauf/.test(r.out), 'Täglicher Lauf ausgefallen (30 Std.) → rot');
  r = await run({ liveKey: '' }); ok(r.code === 1 && /FAIL Roboter-Prüfung/.test(r.out), 'Roboter-Prüfung ohne Merkzettel aus → rot');
  r = await run({ ageH: 40 }); ok(r.code === 1 && /FAIL Sicherung aktuell/.test(r.out), 'Sicherung älter als 36 Std. → rot');
  r = await run({ file: backup(true) }); ok(r.code === 1 && /FAIL Sicherung vollständig/.test(r.out), 'Sicherung ohne Kundendaten → rot');
  r = await run({}, { BACKUP_KEY: 'falscher-schluessel-123456' }); ok(r.code === 1 && /FAIL Sicherung wiederherstellbar.*abgebrochen/.test(r.out), 'Sicherung mit dem hinterlegten Schlüssel nicht lesbar → rot');
  r = await run({ status: 'INACTIVE' }); ok(r.code === 1 && /FAIL Supabase-Projekt läuft – INACTIVE/.test(r.out), 'Supabase pausiert → rot');
  r = await run({ month: 40 }); if (process.env.SHOW) console.log(r.out); ok(/WARN KI-Kosten Monat/.test(r.out), 'KI-Kosten über Warnschwelle → Hinweis');
  srv.close();
  console.log(fails ? `${fails} Fehler` : 'System-Wache: alle Prüfungen bestanden');
  process.exit(fails ? 1 : 0);
});
