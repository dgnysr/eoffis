// Link „Passwort zurücksetzen“ mit dem ECHTEN supabase-js (vendor/supabase.min.js), Auth-Server simuliert.
// Fehler 30.11.2026: abgelaufener/schon benutzter Link → supabase-js meldet ab → App lädt neu → Fehler wieder in der Adresse → endlos.
const fs = require('fs'); const path = require('path');
const { KvStore, newPage, chromium } = require('./siteharness');
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
const REAL = fs.readFileSync(path.join(__dirname, '..', 'vendor', 'supabase.min.js'));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const UID = '44444444-4444-4444-8444-444444444444';
const jwt = () => b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: UID, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600, email: 'kunde@example.com' }) + '.sig';
const USER = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'kunde@example.com', is_anonymous: false, app_metadata: { provider: 'email' }, user_metadata: {} };

async function open(b, url, opts = {}) {
  const store = new KvStore();
  const { page: p, errors } = await newPage(b, store, { uid: UID }); p.setDefaultTimeout(10000);
  await p.route(/vendor\/supabase\.min\.js/, (r) => r.fulfill({ body: REAL, contentType: 'text/javascript' }));
  const auth = { puts: [], loads: 0 };
  await p.route('https://proj.supabase.test/auth/v1/**', async (r) => {
    const u = new URL(r.request().url()), m = r.request().method();
    const json = (body, status = 200) => r.fulfill({ status, body: JSON.stringify(body), contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } });
    if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (u.pathname.endsWith('/user') && m === 'GET') return json(USER);
    if (u.pathname.endsWith('/user') && m === 'PUT') { const d = JSON.parse(r.request().postData() || '{}'); auth.puts.push(d);
      if (opts.samePw) return json({ code: 422, error_code: 'same_password', msg: 'New password should be different from the old password.' }, 422);
      return json(USER); }
    if (u.pathname.endsWith('/logout')) return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    return json({ msg: 'nicht simuliert' }, 404);
  });
  // Alle Datenbank-/Server-Aufrufe der App nach Anmeldung beantworten (leeres Konto)
  await p.route(/proj\.supabase\.test\/(rest|functions)\//, (r) => r.fulfill({ status: 200, body: r.request().method() === 'GET' ? '[]' : 'null', contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } }));
  p.on('request', (q) => { if (q.isNavigationRequest() && q.frame() === p.mainFrame()) auth.loads++; });
  await p.goto(url);
  return { p, errors, auth };
}

(async () => {
  const b = await chromium.launch();
  // 1. Abgelaufener / schon benutzter Link (so leitet Supabase bei „One-time token not found“ weiter)
  let { p, auth } = await open(b, 'https://eoffis.test/index.html#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  await p.waitForSelector('#eoA-login'); await p.waitForTimeout(2500);
  ok(auth.loads === 1, 'Abgelaufener Link: Seite lädt genau einmal (keine Endlosschleife), geladen: ' + auth.loads);
  ok(/abgelaufen oder wurde schon benutzt/.test(await p.textContent('.eoA-note.err')), 'Abgelaufener Link: verständlicher Hinweis „neue Mail anfordern“');
  ok(await p.evaluate(() => !/error/.test(location.href)), 'Fehler aus der Adresse entfernt');
  ok(await p.isVisible('#eoA-forgot'), '„Passwort vergessen?“ direkt wieder nutzbar');
  await p.context().close();
  // 1b. Fehler als ?error=… (PKCE-Form) und unbekannter Code → allgemeiner Hinweis, auch keine Schleife; andere Parameter bleiben
  ({ p, auth } = await open(b, 'https://eoffis.test/index.html?shared=1&error=server_error&error_description=x#error=server_error'));
  await p.waitForSelector('#eoA-login'); await p.waitForTimeout(2500);
  ok(auth.loads === 1 && /nicht funktioniert/.test(await p.textContent('.eoA-note.err')) && await p.evaluate(() => location.search === '?shared=1' && !location.hash),
    'Anderer Link-Fehler: einmal laden, allgemeiner Hinweis, fremde Parameter bleiben');
  await p.context().close();
  // 1c. Schadcode im Fehlercode wird nicht angezeigt
  ({ p, auth } = await open(b, 'https://eoffis.test/index.html#error_code=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E'));
  await p.waitForSelector('#eoA-login'); await p.waitForTimeout(1000);
  ok(auth.loads === 1 && !(await p.$('#eoAuth img[src=x]')) && /nicht funktioniert/.test(await p.textContent('.eoA-note.err')), 'Schadcode im Link: kein Einschleusen, allgemeiner Hinweis');
  await p.context().close();
  // 2. Gültiger Link → Formular „Neues Passwort festlegen“ bleibt stehen, Speichern → App
  const hash = `#access_token=${jwt()}&expires_at=${Math.floor(Date.now() / 1000) + 3600}&expires_in=3600&refresh_token=rt1&token_type=bearer&type=recovery`;
  ({ p, auth } = await open(b, 'https://eoffis.test/index.html' + hash));
  await p.waitForSelector('#eoA-save'); await p.waitForTimeout(2500);
  ok(auth.loads === 1 && await p.isVisible('#eoA-save') && /Neues Passwort festlegen/.test(await p.textContent('#eoAuth')), 'Gültiger Link: Formular „Neues Passwort festlegen“ bleibt stehen, kein Neuladen');
  ok(await p.evaluate(() => !/access_token/.test(location.href)), 'Gültiger Link: Schlüssel aus der Adresse entfernt');
  await p.fill('#eoA-pw', 'kurz'); await p.click('#eoA-save'); ok(/mindestens 8/.test(await p.textContent('.eoA-note.err')) && await p.isVisible('#eoA-save'), 'Zu kurzes neues Passwort abgelehnt, Formular bleibt');
  await p.fill('#eoA-pw', 'NeuesPasswort2026'); await p.click('#eoA-save');
  await p.waitForFunction(() => !document.getElementById('eoAuth'));
  ok(auth.puts.length === 1 && auth.puts[0].password === 'NeuesPasswort2026' && auth.loads === 1, 'Neues Passwort gespeichert, Formular schließt, App öffnet');
  await p.context().close();
  // 3. Neues Passwort gleich dem alten → deutscher Hinweis
  ({ p, auth } = await open(b, 'https://eoffis.test/index.html' + hash, { samePw: true }));
  await p.waitForSelector('#eoA-save'); await p.fill('#eoA-pw', 'AltesPasswort1'); await p.click('#eoA-save');
  await p.waitForSelector('.eoA-note.err'); ok(/anderes Passwort als das bisherige/.test(await p.textContent('.eoA-note.err')), 'Gleiches Passwort wie bisher → deutscher Hinweis');
  await p.context().close();
  await b.close();
})();
