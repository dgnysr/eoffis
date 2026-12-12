// Umbenennung zu AppBüro (10.12.2026): kein früherer Name in ausgelieferten Dateien (außer befristeten Übergangsstellen),
// Browser-Einstellungen, Anmeldung und PC-Ordner werden ohne Verlust übernommen, Texte in allen 6 Sprachen sauber.
const fs = require('fs'), path = require('path');
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0; const ok = (c, m, x) => { if (c) console.log('PASS ' + m); else { failed++; console.log('FAIL ' + m + (x ? ' – ' + String(x).slice(0, 300) : '')); } };
const ROOT = path.join(__dirname, '..');
const OLD = new RegExp(['e', 'offis'].join(''), 'i');
// Phase 2 (vorbereitet 13.12.2026): Freigabe-Prüfwert, alter Auslöser und alter Tageslauf-Name nicht mehr erlaubt.
// Befristete Übergangsstellen (entfallen mit dem Umzug auf appbuero.de bzw. nach Ablauf der alten Links/Sicherungen)
const O = ['e', 'offis'].join(''), OU = O.toUpperCase();
const ALLOWED = [new RegExp('\\^' + O + '\\\\\\.'), new RegExp(`'${O}-fs'`), new RegExp(`'${OU}BK1'`), new RegExp('/\\^' + O + '-/'),
  new RegExp('^drop function if exists public\\.' + O + '_'), new RegExp('\\(\\?:appbuero\\|' + O + '\\)'),
  new RegExp('dgnysr\\.github\\.io/' + O), new RegExp('dgnysr/' + O)];
const SHIPPED = ['index.html', 'appbuero-app.js', 'host.js', 'host.css', 'sw.js', 'config.js', 'config.example.js', 'manifest.webmanifest', 'freigabe.html', 'freigabe.js',
  'setup.html', 'setup.js', 'icon.svg', 'supabase/schema.sql', 'supabase/duties.sql', 'supabase/functions/ai/index.ts', 'supabase/functions/appbuero-api/index.ts'];
(async () => {
  /* 1) Ausgelieferte Dateien: früherer Name nur an den freigegebenen Übergangsstellen */
  const bad = [];
  for (const f of SHIPPED) {
    fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').forEach((l, i) => {
      if (OLD.test(l) && !ALLOWED.some((r) => r.test(l))) bad.push(`${f}:${i + 1}: ${l.trim().slice(0, 120)}`);
    });
  }
  ok(!bad.length, 'Ausgelieferte Dateien: kein früherer Name (außer befristeten Übergangsstellen)', bad.join(' | '));
  ok(!fs.existsSync(path.join(ROOT, ['e', 'offis-app.js'].join(''))) && fs.existsSync(path.join(ROOT, 'appbuero-app.js')), 'App-Datei heißt appbuero-app.js');
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  ok(man.short_name === 'AppBüro' && /^AppBüro – /.test(man.name), 'Startbildschirm-Name „AppBüro“');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ok(/<title>AppBüro<\/title>/.test(html) && /apple-mobile-web-app-title" content="AppBüro"/.test(html), 'Seitentitel und iPhone-Name „AppBüro“');
  /* 2) Schreibweise: nur „AppBüro“ (keine Varianten, kein ® / ™) in allen ausgelieferten Texten */
  const variants = [];
  for (const f of SHIPPED) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of s.matchAll(/App ?B(?:ü|u|ue)ro[®™]?|APPBÜRO/gi)) if (m[0] !== 'AppBüro' && !/^appbuero$/.test(m[0]) && m[0] !== 'APPBUERO' && m[0] !== 'AppBuero') variants.push(f + ': ' + m[0]);
    if (/AppBüro[®™]/.test(s)) variants.push(f + ': ®/™');
  }
  ok(!variants.length, 'Schreibweise überall „AppBüro“ (kein „Appbüro“, „App Büro“, ®, ™)', [...new Set(variants)].slice(0, 10).join(' | '));
  const appJs = fs.readFileSync(path.join(ROOT, 'appbuero-app.js'), 'utf8');
  ok(!/AppBuero_/.test(appJs.replace(/`AppBuero_[A-Za-z_]*\$\{/g, '').replace(/AppBuero_(Alles|Steuerberater|Fristen|Inventar)_/g, '')) , 'Technische Schreibweise „AppBuero“ nur in Dateinamen');
  /* 3) Türkisch: Endungen passen zu „AppBüro“ (’yu/’ya/’nun statt ’i/’e/’in) */
  const i18n = fs.readFileSync(path.join(ROOT, 'src', 'i18n.json'), 'utf8') + fs.readFileSync(path.join(ROOT, 'appbuero-app.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'supabase/functions/appbuero-api/index.ts'), 'utf8');
  ok(!/AppBüro[’'](i|e|in|ı|a|ın|te|ten|de|den)\b/.test(i18n), 'Türkische Endungen passen zu „AppBüro“');
  ok(/AppBüro’yu/.test(i18n) && /AppBüro’nun/.test(i18n), 'Türkische Endungen vorhanden (’yu, ’nun)');

  /* 4) Übergang im Browser: Einstellungen unter dem früheren Namen werden übernommen */
  const browser = await chromium.launch();
  const db = new FakeDB(2);
  const { page: p, errors } = await newPage(browser, db, { uid: '77777777-7777-4777-8777-7777777777ab' });
  p.setDefaultTimeout(20000);
  await loadApp(p);
  const OLDP = ['e', 'offis.'].join('');
  await p.evaluate((o) => {
    const s = localStorage.getItem('appbuero.auth');
    localStorage.removeItem('appbuero.auth'); localStorage.setItem(o + 'auth', s);
    localStorage.setItem(o + 'askMail', '12345'); localStorage.removeItem('appbuero.askMail');
    localStorage.setItem(o + 'push', '1'); localStorage.setItem('appbuero.push', '0'); // neuere Einstellung gewinnt
    sessionStorage.setItem(o + 'cfgRetry', '99');
  }, OLDP);
  await p.reload();
  await p.waitForFunction(() => document.getElementById('eoAuth') || (typeof S !== 'undefined' && S.loaded), null, { timeout: 30000 });
  ok(!(await p.$('#eoAuth')) && await p.evaluate(() => typeof S !== 'undefined' && S.loaded), 'Übergang: nach der Umbenennung weiter angemeldet (keine neue Anmeldung nötig)');
  const st = await p.evaluate((o) => ({ auth: !!localStorage.getItem('appbuero.auth'), ask: localStorage.getItem('appbuero.askMail'), push: localStorage.getItem('appbuero.push'),
    cfg: sessionStorage.getItem('appbuero.cfgRetry'), left: Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter((k) => k.startsWith(o)) }), OLDP);
  ok(st.auth && st.ask === '12345' && st.cfg === '99', 'Übergang: Anmeldung und Einstellungen übernommen', JSON.stringify(st));
  ok(st.push === '0', 'Übergang: vorhandene neue Einstellung wird nicht überschrieben', st.push);
  ok(!st.left.length, 'Übergang: Einträge unter dem früheren Namen entfernt', st.left.join());
  /* PC-Ordner (IndexedDB) */
  const idb = await p.evaluate(async (oldName) => {
    await new Promise((res) => { const d = indexedDB.deleteDatabase('appbuero-fs'); d.onsuccess = d.onerror = d.onblocked = () => res(); });
    await new Promise((res, rej) => { const r = indexedDB.open(oldName, 1); r.onupgradeneeded = () => r.result.createObjectStore('h');
      r.onsuccess = () => { const tx = r.result.transaction('h', 'readwrite'); tx.objectStore('h').put({ name: 'Belege-Ordner' }, 'accDir'); tx.oncomplete = () => { r.result.close(); res(); }; }; r.onerror = rej; });
    const got = await idbGet('accDir');
    const names = indexedDB.databases ? (await indexedDB.databases()).map((x) => x.name) : [];
    const again = await idbGet('accDir');
    return { got: got && got.name, names, again: again && again.name };
  }, ['e', 'offis-fs'].join(''));
  ok(idb.got === 'Belege-Ordner' && idb.again === 'Belege-Ordner', 'Übergang: gewählter PC-Ordner übernommen', JSON.stringify(idb));
  ok(!idb.names.includes(['e', 'offis-fs'].join('')), 'Übergang: alter Ordner-Speicher entfernt', idb.names.join());
  const idb2 = await p.evaluate(async () => {
    await new Promise((res) => { const d = indexedDB.deleteDatabase('appbuero-fs'); d.onsuccess = d.onerror = d.onblocked = () => res(); });
    return { got: await idbGet('accDir'), names: indexedDB.databases ? (await indexedDB.databases()).map((x) => x.name) : [] };
  });
  ok(idb2.got === null && !idb2.names.some((n) => /offis/.test(n)), 'Ohne alten Speicher: kein Fehler, kein leerer Alt-Speicher angelegt', JSON.stringify(idb2));
  /* 5) Sichtbare Oberfläche in allen 6 Sprachen: kein früherer Name */
  const seen = [];
  for (const lang of ['de', 'tr', 'pl', 'ru', 'ar', 'ro']) {
    const t = await p.evaluate(async (l) => { setLang(l); const out = []; for (const v of ['home', 'docs', 'tasks', 'more', 'account', 'buch']) { try { S.view = v; render(); await new Promise((r) => setTimeout(r, 60)); out.push(document.body.innerText); } catch { /* Ansicht gibt es nicht */ } } return out.join('\n') + JSON.stringify(typeof I18N !== 'undefined' ? I18N[l] : ''); }, lang);
    if (OLD.test(t)) seen.push(lang);
  }
  ok(!seen.length, 'Oberfläche in allen 6 Sprachen ohne früheren Namen', seen.join());
  ok(!errors.length, 'Keine Fehler in der Konsole', errors.join(' | '));
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL Abbruch: ' + e.message); process.exit(1); });
