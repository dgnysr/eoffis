// 22.12.2026: Start darf nie ohne Ende bei „Daten werden geladen …“ stehen.
// 1) zweites (eingefrorenes) Fenster hält die Anmelde-Sperre → App startet trotzdem; 2) Server antwortet nie → Hinweis + „Erneut versuchen“.
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const ROOT = path.join(__dirname, '..');
let failed = 0; const ok = (c, m) => { if (c) console.log('PASS ' + m); else { failed++; console.log('FAIL ' + m); } };
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600, uid = '00000000-0000-4000-8000-000000000001';
const ses = { access_token: enc({ alg: 'HS256' }) + '.' + enc({ sub: uid, exp, aal: 'aal1' }) + '.c2lnbmF0dXI', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: { id: uid, email: 'qa@example.com', is_anonymous: false, factors: [] } };
const text = (p) => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
(async () => {
  const b = await chromium.launch();
  const start = async (hang) => {
    const c = await b.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: 'block' }); const calls = [];
    await c.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (/supabase\.co$/.test(u.host)) {
        calls.push(u.pathname); if (hang) return undefined;
        return r.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: /\/(consents|kv)$/.test(u.pathname) ? [] : {} });
      }
      const f = path.join(ROOT, u.pathname.slice(1) || 'index.html');
      if (u.host !== 'l.test') return r.abort();
      return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f }) : r.fulfill({ status: 404 });
    });
    const a = await c.newPage(); await a.goto('https://l.test/rechtliches/agb.html');
    await a.evaluate((s) => localStorage.setItem('appbuero.auth', JSON.stringify(s)), ses);
    return { c, a, calls };
  };
  const t1 = (async () => {
    const { c, a, calls } = await start(false);
    await a.evaluate(() => { navigator.locks.request('lock:appbuero.auth', () => new Promise(() => {})); });
    const p = await c.newPage(); await p.goto('https://l.test/');
    await p.waitForSelector('#eoConsent', { timeout: 14000 }).catch(() => {});
    ok(!!(await p.$('#eoConsent')) && calls.length > 0, 'Sperre durch zweites Fenster: Start geht weiter („Bevor es losgeht“ erscheint)');
    await p.waitForTimeout(800);
    ok(!/Daten werden geladen/.test(await text(p)), 'kein „Daten werden geladen …“ mehr');
    await c.close();
  })();
  const t2 = (async () => {
    const { c } = await start(true);
    const p = await c.newPage(); await p.goto('https://l.test/');
    await p.waitForSelector('[data-a=fxReload]', { timeout: 20000 }).catch(() => {});
    ok(/lassen sich gerade nicht laden/.test(await text(p)) && !!(await p.$('[data-a=fxReload]')), 'Server antwortet nie: nach 15 s Hinweis mit Knopf „Erneut versuchen“');
    const nav = p.waitForNavigation({ timeout: 5000 }).then(() => true, () => false);
    await p.click('[data-a=fxReload]').catch(() => {});
    ok(await nav, '„Erneut versuchen“ lädt die App neu');
    await c.close();
  })();
  await Promise.all([t1, t2]); await b.close(); process.exit(failed ? 1 : 0);
})();
