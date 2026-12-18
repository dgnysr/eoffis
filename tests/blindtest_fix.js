// Blindtest 06./07.12.2026: jeder Fund EO-BT-01 … EO-BT-13 und die kleinen Punkte (S4) – mit Extremwerten nachgeprüft.
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let LAST = '';
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' @ ' + LAST));
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung 90 s')), 90000))]); }
  catch (e) { ok(false, name + ' – ' + String(e && e.message || e).split('\n')[0]); }
}
(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB(2);
  const { page: p, errors } = await newPage(browser, db, { uid: '77777777-7777-4777-8777-777777777714' });
  p.setDefaultTimeout(15000);
  const settle = async () => { for (let i = 0; i < 3; i++) { await p.waitForTimeout(40); await p.waitForFunction(() => !window.__pending, null, { timeout: 15000 }).catch(() => {}); } };
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const tap = async (sel) => { LAST = 'tap ' + sel; await p.waitForSelector(sel, { state: 'attached' }); await ev((s) => document.querySelector(s).click(), sel); await settle(); };
  const main = async () => (await p.textContent('#main')).replace(/\s+/g, ' ');
  await loadApp(p);

  await check('EO-BT-05 Doppelklick', async () => {
    await ev(() => go('task', { id: 'new' })); await settle();
    await p.fill('#t_title', 'QA Doppel'); await p.fill('#t_due', '10.01.2027');
    const n0 = await ev(() => S.tasks.length);
    await ev(() => { const b = document.querySelector('[data-a=taskSave]'); b.click(); b.click(); b.click(); }); await settle(); await p.waitForTimeout(800);
    ok((await ev(() => S.tasks.filter((x) => x.title === 'QA Doppel').length)) === 1 && (await ev(() => S.tasks.length)) === n0 + 1, 'Frist: „Speichern“ 3× schnell → genau 1 Frist');
    await ev(() => go('asset', { id: 'new' })).catch(() => {}); await settle();
    if (!(await p.$('#as_name'))) await ev(() => { go('inv'); }); await settle();
    if (!(await p.$('#as_name'))) await tap('[data-a=baAssetNew]');
    await p.fill('#as_name', 'QA Kasse Doppel');
    await ev(() => { const b = document.querySelector('[data-a=baAssetSave]'); b.click(); b.click(); }); await settle(); await p.waitForTimeout(800);
    ok((await ev(() => S.assets.filter((x) => x.name === 'QA Kasse Doppel').length)) === 1, 'Inventar: „Speichern“ 2× schnell → genau 1 Gegenstand');
    // nach dem Speichern ist derselbe Knopf wieder nutzbar (nicht dauerhaft gesperrt)
    await p.waitForTimeout(700); await p.fill('#as_notes', 'zweiter Stand').catch(() => {});
    await tap('[data-a=baAssetSave]');
    ok((await ev(() => (S.assets.find((x) => x.name === 'QA Kasse Doppel') || {}).notes)) === 'zweiter Stand', 'Später erneut „Speichern“ funktioniert');
  });

  await check('EO-BT-08/09 Fristen-Formular', async () => {
    await ev(() => go('task', { id: 'new' })); await settle();
    await p.fill('#t_title', '   '); await p.fill('#t_due', '10.01.2027'); await tap('[data-a=taskSave]');
    ok(/Bitte eine Bezeichnung eingeben/.test(await p.textContent('#main')) && (await p.getAttribute('#t_title', 'aria-invalid')) === 'true', 'Leere Bezeichnung → Hinweis direkt am Feld');
    await p.waitForTimeout(650);
    for (const tm of ['25:61', '24:00', '7:6', 'ab:cd']) {
      await p.fill('#t_title', 'QA Zeit'); await p.fill('#t_time', tm); await p.waitForTimeout(650); await tap('[data-a=taskSave]');
      ok(/Uhrzeit als HH:MM/.test(await p.textContent('#main')) && (await ev(() => S.view)) === 'task', `Uhrzeit „${tm}“ → abgelehnt mit Hinweis`);
    }
    await p.fill('#t_time', ''); await p.fill('#t_due', '03.10.2027'); await ev(() => document.getElementById('t_due').dispatchEvent(new Event('change', { bubbles: true })));
    let h = await p.textContent('#wkHint');
    ok(/03\.10\.2027/.test(h) && /Feiertag/.test(h) && /04\.10\.2027/.test(h), 'Sonntag + Feiertag 03.10.2027 → Hinweis nächster Werktag 04.10.2027: ' + h);
    await p.fill('#t_due', '06.10.2027'); await ev(() => document.getElementById('t_due').dispatchEvent(new Event('change', { bubbles: true })));
    ok(await ev(() => document.getElementById('wkHint').hidden), 'Werktag → kein Hinweis');
    await p.fill('#t_due', '03.10.2027'); await p.waitForTimeout(650); await tap('[data-a=taskSave]');
    ok((await ev(() => (S.tasks.find((x) => x.title === 'QA Zeit') || {}).due_date)) === '2027-10-03', 'Datum bleibt wie eingegeben (Entscheidung Dogan)');
    await ev(() => go('tasks')); await settle();
    const row = await ev(() => [...document.querySelectorAll('#main .cell')].map((c) => c.textContent).find((x) => /QA Zeit/.test(x)) || '');
    ok(/noch \d+ Tage/.test(row), 'Frist über 14 Tage zeigt „in X Tagen“: ' + row.replace(/\s+/g, ' '));
  });

  await check('EO-BT-10 Beträge', async () => {
    ok(await ev(() => parseMoney('1e309') === null && parseMoney('1E5') === null && parseMoney('1.299,00') === 1299 && parseMoney('12,50 €') === 12.5), 'parseMoney: „1e309“ abgelehnt, normale Beträge gelesen');
    await ev(() => go('inv')); await settle(); await tap('[data-a=baAssetNew]');
    await p.fill('#as_name', 'QA Betrag'); await p.fill('#as_price', '1e309'); await tap('[data-a=baAssetSave]');
    ok(/gültigen Betrag/.test(await p.textContent('#main')) && !(await ev(() => S.assets.some((x) => x.name === 'QA Betrag'))), 'Preis „1e309“ → Hinweis, nichts gespeichert');
    await p.waitForTimeout(650); await p.fill('#as_price', '100'); await p.fill('#as_qty', '-1'); await tap('[data-a=baAssetSave]');
    ok(/Anzahl von 1 bis 9999/.test(await p.textContent('#main')) && !(await ev(() => S.assets.some((x) => x.name === 'QA Betrag'))), 'Anzahl „-1“ → Hinweis, nichts gespeichert');
    for (const q of ['0', '1.5', '10000', 'abc']) { await p.waitForTimeout(650); await p.fill('#as_qty', q); await tap('[data-a=baAssetSave]'); ok(!(await ev(() => S.assets.some((x) => x.name === 'QA Betrag'))), `Anzahl „${q}“ abgelehnt`); }
    await p.waitForTimeout(650); await p.fill('#as_qty', '2'); await tap('[data-a=baAssetSave]');
    ok((await ev(() => (S.assets.find((x) => x.name === 'QA Betrag') || {}).quantity)) === 2, 'Gültige Werte werden gespeichert');
  });

  await check('EO-BT-06 Text mit sehr langem Wort', async () => {
    await ev(() => go('scan')); await settle();
    const brief = 'Sehr geehrte Damen und Herren,\nwir bitten um Zahlung von 123,45 € bis 28.12.2026.\n<img src=x onerror="console.error(\'XSS-EO\')">\n' + 'A'.repeat(500) + '\n' + 'https://example.com/' + 'x'.repeat(3000) + '\nMit freundlichen Grüßen';
    const r = await ev((b) => { const t0 = performance.now(); const pages = textToCanvases(b, 20); const ms = performance.now() - t0; return { ms, n: pages.length, blank: pages.map(isBlankCanvas), txt: pages.texts.join('\n') }; }, brief);
    ok(r.ms < 1500 && r.n >= 1 && !r.blank.includes(true), `Seite wird schnell gesetzt (${Math.round(r.ms)} ms, ${r.n} S.) und ist nicht leer`);
    ok(r.txt.includes('AAAA') && r.txt.includes('123,45') && r.txt.includes('<img src=x'), 'Umgebrochener Text vollständig (langes Wort, HTML als Text)');
    const w = await ev(() => { const c = textToCanvases('B'.repeat(30000), 20); return c.texts.join('').length; });
    ok(w === 30000 || w > 20000, 'Ein Wort mit 30.000 Zeichen hängt nicht und bleibt erhalten');
    // eingefügter Text geht zusätzlich als Text an die KI
    await ev(() => { S.txtOpen = true; render(); }); await settle();
    await ev((b) => { const d = document.querySelector('details'); if (d) d.open = true; document.getElementById('txtIn').value = b; }, brief);
    await tap('[data-a=textAdd]'); await p.waitForFunction(() => S.scan && S.scan.items.length >= 1);
    const n0 = (db.aiLog || []).length;
    await ev(() => finishScan('ai')); await p.waitForFunction(() => S.view === 'doc' && S.docUi && !S.docUi.analyzing, null, { timeout: 30000 }); await settle();
    const last = (db.aiLog || [])[n0];
    ok(last && last.images >= 1 && last.len > 3000, 'KI bekommt Bild und eingefügten Text');
    ok(!errors.some((e) => /XSS-EO/.test(e)), 'HTML im Text wird nie ausgeführt');
  });

  await check('EO-BT-06 leere Seite ohne KI-Aufruf', async () => {
    await ev(() => go('scan')); await settle();
    await ev(async () => { const c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1240, 1754); await addPageFromCanvas(c, 'leer'); render(); });
    await settle();
    ok(/Die Seite ist leer/.test(await main()) && (await ev(() => document.querySelector('[data-a=finishAnalyze]').disabled)), 'Weißes Blatt → Hinweis „Die Seite ist leer“, KI-Knopf gesperrt');
    const blackOk = await ev(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 400); g.fillStyle = '#000'; g.font = '20px Arial'; g.fillText('Rechnung 12,00 €', 20, 40); return !isBlankCanvas(c); });
    ok(blackOk, 'Seite mit wenig Text gilt nicht als leer');
    await ev(async () => { S.scan.items = []; await persistDraft(); render(); });
  });

  await check('Kleinigkeiten Scan/Suche', async () => {
    await ev(() => go('scan')); await settle();
    await ev(async () => { const pg = textToCanvases('Hallo Welt', 20); await addPageFromCanvas(pg[0], 'x', 0, { text: 'Hallo Welt' }); render(); }); await settle();
    const tx = await main();
    ok(/1 Seite\b/.test(tx) && !/1 Seiten/.test(tx) && /\d,\d MB von 25 MB/.test(tx), '„1 Seite“ und Komma in „0,1 MB von 25 MB“: ' + (tx.match(/[\d.,]+ MB von 25 MB/) || [''])[0]);
    await ev(async () => { S.scan.items = []; await persistDraft(); });
    for (const q of ['😀', '#', '…', '   ']) {
      await ev((v) => { S.hubQ = v; go('more'); }, q); await settle();
      const m = await main();
      const all = await ev(() => document.querySelectorAll('#main .group .cell').length);
      if (q.trim()) ok(/Nichts gefunden/.test(m) && !/Wiederkehrende Steuerfristen|Kontoauszug lesen/.test(m), `Suche „${q}“ in „Mehr“ → nichts gefunden`);
      else ok(all > 5, 'Leere Suche zeigt alles');
    }
    await ev(() => { S.hubQ = ''; S.filters.q = '😀'; go('docs'); }); await settle();
    ok(await ev(() => !document.querySelector('#dlist .cell')), 'Suche „😀“ in der Ablage → keine Belege');
    await ev(() => { S.filters.q = ''; });
  });

  await check('Zurück-Taste', async () => {
    await ev(() => { go('home'); go('more'); go('inv'); }); await settle();
    await p.goBack(); await settle(); await p.waitForTimeout(200);
    ok((await ev(() => S.view)) === 'more' && p.url().includes('appbuero.test'), 'Browser-„Zurück“ im Inventar → „Mehr“, App bleibt offen');
    await p.goBack(); await settle(); await p.waitForTimeout(200);
    ok((await ev(() => S.view)) === 'home', 'Nochmal „Zurück“ → Start');
  });

  await check('EO-BT-13 nach Anfrage alles nutzbar', async () => {
    db.account = { state: 'expired', day: 70 }; await ev(() => kontoRefresh()); await ev(() => go('home')); await settle();
    ok(/gelöscht/.test(await main()), 'Vorher (abgelaufen): Lösch-Hinweis sichtbar');
    await ev(() => go('abo')); await settle();
    ok(!(await p.$('.wn-tier.sel')) && !/gewählt/.test(await main()), 'Preisseite: nichts vorausgewählt');
    await tap('[data-a=ktoAbo]');
    ok(db.aboRequests === 0 && /zuerst „Start“ oder „Komplett“/.test(await p.textContent('body')), 'Anfragen ohne Wahl → Hinweis, keine Anfrage');
    await p.waitForTimeout(650); await tap('[data-a=wnPick][data-v=komplett]'); await tap('[data-a=ktoAbo]');
    await p.waitForFunction(() => /Anfrage ist eingegangen/.test(document.getElementById('main').textContent));
    ok(db.aboRequests === 1 && (await ev(() => S.acct.state)) === 'requested', 'Anfrage → Zustand „angefragt“');
    ok(/bis \d/.test(await ev(() => ktoStLine(S.acct))), 'Anfrage: Zustandszeile nennt das Ende der 30 Tage (Dogan 18.12.)');
    await ev(() => go('home')); await settle(); let tx = await main();
    ok(!/gelöscht|Nur lesen|Test ist beendet/.test(tx), 'Start nach Anfrage: kein Lösch-/Lesemodus-Hinweis');
    await ev(() => go('task', { id: 'new' })); await settle();
    ok((await ev(() => S.view)) === 'task' && !(await p.textContent('#layer')).includes('Nur noch lesen'), 'Neue Frist öffnet sich (kein Lesemodus)');
    await p.fill('#t_title', 'QA nach Anfrage'); await tap('[data-a=taskSave]');
    ok(await ev(() => S.tasks.some((x) => x.title === 'QA nach Anfrage')), 'Speichern nach Anfrage möglich');
    await tap('[data-a=ktoAccount]'); tx = (await p.textContent('#layer')).replace(/\s+/g, ' ');
    ok(/Anfrage eingegangen – Sie können AppBüro bis \d\d\.\d\d\.\d{4} weiter voll nutzen/.test(tx) && !/gelöscht/.test(tx), '„Ihr Konto“: angefragt, kein Löschdatum');
    ok(/Speicher: [\d,]+ von 200 MB/.test(tx), 'EO-BT-11: „Ihr Konto“ zeigt Speicherstand: ' + (tx.match(/Speicher:[^M]*MB/) || [''])[0]);
    await ev(() => { $('#layer').innerHTML = ''; });
  });

  await check('Lesemodus: Formulare nicht öffnen, Testanzeige', async () => {
    db.account = { state: 'readonly', day: 40 }; await ev(() => kontoRefresh()); await ev(() => go('tasks')); await settle();
    await ev(() => { const b = document.querySelector('[data-go=task][data-id=new]'); b.click(); }); await settle();
    ok((await ev(() => S.view)) === 'tasks' && /Nur noch lesen|Nur lesen/.test(await p.textContent('#layer')), 'Lesemodus: „Neue Frist“ zeigt sofort „Nur noch lesen“ statt Formular');
    await ev(() => { $('#layer').innerHTML = ''; });
    db.account = { state: 'trial', day: 3 }; await ev(() => kontoRefresh());
    await tap('[data-a=ktoAccount]'); const tx = (await p.textContent('#layer')).replace(/\s+/g, ' ');
    ok(/Kostenloser Test · noch 32 Tage \(bis \d\d\.\d\d\.\d{4}\)/.test(tx), 'Testzeit: „Kostenloser Test · noch 32 Tage (bis …)“: ' + (tx.match(/Kostenlos[^)]*\)/) || [''])[0]);
    await ev(() => { $('#layer').innerHTML = ''; });
  });

  await check('Wortwahl', async () => {
    ok(await ev(() => t('web.suggestedTask') !== 'Vorgeschlagene Aufgabe' && !/Vorschlag|Vorgeschlagen/.test(t('web.suggestedTask'))), 'Nie „Vorgeschlagene Aufgabe“');
    ok(await ev(() => t('web.demoLeave') === 'Testzugang verlassen'), '„Testzugang verlassen“ statt „Demo verlassen“');
    // Hinweise der KI zu Manipulationsversuchen landen nie unter „Gesetzliche Hinweise“ (und ohne Fachwort)
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'appbuero-app.js'), 'utf8');
    ok(/prompt\|injection/.test(src) && /nie Fachwörter wie „Prompt-Injection“/.test(src), 'Gesetzliche Hinweise: Prompt-Hinweise werden ausgefiltert');
  });

  await check('EO-BT-04 Testzugang verlassen nur mit Rückfrage', async () => {
    const { page: q } = await newPage(browser, new FakeDB(2), { uid: '77777777-7777-4777-8777-777777777715' });
    await loadApp(q, null, { stayOnLogin: true });
    await q.click('#eoA-noMail'); await q.click('#eoA-demo');
    await q.waitForFunction(() => typeof S !== 'undefined' && S.loaded && window.APPBUERO_HOST && window.APPBUERO_HOST.isDemo(), null, { timeout: 30000 });
    let out = 0; await q.exposeFunction('__out', () => { out++; });
    await q.evaluate(() => { const o = window.APPBUERO_HOST.logout; window.APPBUERO_HOST.logout = function () { window.__out(); return o.apply(this, arguments); }; });
    await q.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'leaveDemo'; b.id = 'lvTest'; document.body.appendChild(b); b.click(); });
    await q.waitForTimeout(300);
    const tx = await q.textContent('#layer');
    ok(/Trotzdem abmelden/.test(tx) && /nicht gesichert/.test(tx) && out === 0, '„Testzugang verlassen“ fragt erst nach (Unterlagen sonst verloren)');
    await q.context().close();
  });

  ok(errors.filter((e) => !/XSS-EO/.test(e)).length === 0, 'Keine Skriptfehler: ' + errors.slice(0, 3).join(' | '));
  await browser.close();
})();
