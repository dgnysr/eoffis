// Prüft nach jeder Veröffentlichung die LIVE-Seite wie ein Kunde (ohne KI-Aufrufe, ohne Konto):
// 1. Live-Seite hat die neue Version (Warten bis GitHub Pages fertig ist), 2. jede eingebundene Datei lädt (200),
// 3. config.js liefert die Supabase-Verbindung, 4. Anmeldeseite erscheint ohne Fehlermeldung, 5. keine Fehler im Browser.
// Anlass: 01.12.2026 meldete die App nach F5 „config.js fehlt“.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const BASE = process.env.LIVE_URL || 'https://dgnysr.github.io/eoffis/';
const want = (readFileSync('index.html', 'utf8').match(/appbuero-app\.js\?v=([a-f0-9]+)/) || [])[1];
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const get = async (u) => { try { const r = await fetch(u, { cache: 'no-store' }); return { s: r.status, t: await r.text() }; } catch (e) { return { s: 0, t: String(e) }; } };
let html = '';
for (let i = 0; i < 40; i++) { html = (await get(BASE + '?nc=' + Date.now())).t; if (!want || html.includes('appbuero-app.js?v=' + want)) break; await new Promise((r) => setTimeout(r, 15000)); }
ok(!want || html.includes('appbuero-app.js?v=' + want), 'Live-Seite hat die neue Version ' + want);
const refs = [...html.matchAll(/<script src="([^"]+)"/g), ...html.matchAll(/<link rel="prefetch" href="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^https?:/.test(u)); // auch nachgeladene Bibliotheken (13.12.2026)
for (const u of refs) { const r = await get(BASE + u); ok(r.s === 200 && r.t.length > 20, 'lädt: ' + u.split('?')[0] + ' (' + r.s + ')'); }
const cfg = (await get(BASE + 'config.js?nc=' + Date.now())).t;
ok(/supabaseUrl:\s*'https:\/\/[a-z0-9]+\.supabase\.co'/.test(cfg) && /supabaseAnonKey:\s*'sb_publishable_/.test(cfg), 'config.js enthält die Datenbank-Verbindung');
const b = await chromium.launch(); const errs = [];
for (const [name, dev] of [['PC', {}], ['Handy', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }]]) {
  const ctx = await b.newContext(dev); const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); p.on('console', (m) => { const u = (m.location() || {}).url || ''; if (m.type() === 'error' && u.startsWith(BASE) && !/turnstile|challenges\.cloudflare|favicon|^%c/i.test(m.text())) errs.push(name + ': ' + m.text() + ' @' + u.slice(BASE.length, BASE.length + 60)); }); // nur eigene Seite (Cloudflare-Roboterprüfung meldet eigene Konsolenzeilen)
  for (let k = 0; k < 3; k++) { // auch nach mehrfachem Neuladen (F5)
    await p.goto(BASE + (k ? '' : '?nc=' + Date.now()), { waitUntil: 'load' }); await p.waitForTimeout(2500);
    const r = await p.evaluate(() => ({ cfg: !!(window.APPBUERO_CONFIG && window.APPBUERO_CONFIG.supabaseUrl), sb: !!window.supabase, tx: (document.querySelector('#eoAuth') || document.body).innerText.slice(0, 400) }));
    ok(r.cfg && r.sb && !/Verbindung zur Datenbank|config\.js|nicht mit der Datenbank/.test(r.tx) && /Anmelden|E-Mail/.test(r.tx), name + ' Laden ' + (k + 1) + ': Anmeldeseite ohne Fehler' + (r.cfg && r.sb ? '' : ' – cfg ' + r.cfg + ' sb ' + r.sb) + ' – ' + r.tx.replace(/\s+/g, ' ').slice(0, 160));
  }
  await ctx.close();
}
await b.close();
ok(!errs.length, 'keine Fehler im Browser ' + errs.slice(0, 5).join(' | '));
console.log('Live-Prüfung: ' + (fails ? fails + ' Fehler' : 'alles in Ordnung'));
process.exit(fails ? 1 : 0);
