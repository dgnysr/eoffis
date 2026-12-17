// Paket 13 (05.12.2026): geführte Einrichtung, „AppBüro weiter nutzen“ (Preise, nie „Abo“), „An Steuerbüro übergeben“, Lesemodus – mit Extremwerten.
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let LAST = '';
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' @ ' + LAST));
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung 60 s')), 60000))]); }
  catch (e) { ok(false, name + ' – ' + String(e && e.message || e).split('\n')[0]); }
}
(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB(2);
  const { page: p, errors } = await newPage(browser, db, { uid: '77777777-7777-4777-8777-777777777713', onb: true });
  p.setDefaultTimeout(12000);
  const settle = async () => { for (let i = 0; i < 3; i++) { await p.waitForTimeout(40); await p.waitForFunction(() => !window.__pending, null, { timeout: 15000 }).catch(() => {}); } };
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const tap = async (sel) => { LAST = 'tap ' + sel; await p.waitForSelector(sel, { state: 'attached' }); await ev((s) => document.querySelector(s).click(), sel); await settle(); };
  const main = async () => (await p.textContent('#main')).replace(/\s+/g, ' ');
  await loadApp(p);

  await check('Einrichtung', async () => {
    let tx = await main();
    ok(/Schritt 1 von 3/.test(tx) && /Nie wieder Dokumente in Ordnern durchwühlen/.test(tx) && /dank geordneter Ablage/.test(tx), 'Willkommen: Schritt 1 und neuer Vorteil');
    ok(await ev(() => { const h = document.querySelector('.wn-lang'); const c = document.querySelector('[data-a=setupLang]').parentElement; return !!h && c.nextElementSibling === h && /in Ihrer Sprache übersetzt/.test(h.textContent); }), 'Übersetzungs-Hinweis direkt unter der Sprachauswahl');
    await p.fill('#s_name', 'Juwelier „Ü“ & <Söhne>'); await tap('[data-a=pickInd][data-v=juwelier]');
    await tap('[data-a=setupSave]'); await p.waitForFunction(() => S.view === 'dutwiz' && S.dw && S.dw.step === 'ind');
    tx = await main(); ok(/Schritt 2 von 3/.test(tx) && (await ev(() => S.dw.sel.includes('juwelier'))), 'Nach „Los geht’s“: Pflichten mit vorgewählter Branche (Schritt 2)');
    await tap('[data-a=baDwNext]'); await p.waitForFunction(() => S.dw && S.dw.step === 'list');
    await tap('[data-a=baDwNo]'); await ev(() => { const c = document.getElementById('dw_ack'); c.checked = true; c.dispatchEvent(new Event('change')); }); await tap('#dw_make');
    await p.waitForFunction(() => S.view === 'home');
    tx = await main();
    ok(/Schritt 3 von 3/.test(tx) && /\d+ Pflichten eingetragen, nächste Frist am \d\d\.\d\d\.\d{4}/.test(tx) && !!(await p.$('.scanhero.wn-glow')), 'Danach Start: Schritt 3, Pflichten gezählt, Scan-Knopf hervorgehoben');
    ok(!(await p.$('#dutHint')), 'Kein doppelter Hinweis „Welche Pflichten hat Ihr Betrieb?“');
    await ev(() => go('more')); await ev(() => go('home')); ok(!!(await p.$('.wn-step3')), 'Schritt 3 bleibt bis zum ersten Brief');
    await tap('[data-a=wnOnbHide]'); ok(!(await p.$('.wn-step3')) && !(await p.$('.wn-glow')), '„Ausblenden“ entfernt Schritt 3');
  });

  await check('Preise', async () => {
    await ev(() => go('abo')); let tx = await main();
    const intro = await ev(() => todayISO() <= EO_PRICES.introUntil);
    ok(/Ihr digitales Büro – monatlich kündbar/.test(tx) && (await p.textContent('#top')).includes('AppBüro weiter nutzen'), 'Titel „AppBüro weiter nutzen“ + „Ihr digitales Büro – monatlich kündbar“');
    ok(intro ? /14,90 €/.test(tx) && /19,90 €/.test(tx) && /17,73 €/.test(tx) && /29,90 €/.test(tx) && /35,58 €/.test(tx) && /Einführungspreis bis 31\.03\.2027\. Wer bis dahin startet, erhält eine Preisgarantie für 12 Monate ab Vertragsbeginn\./.test(tx) && !/dauerhaft/.test(tx) : /19,90 €/.test(tx), 'Preise netto + brutto, Einführungsangebot ' + tx.slice(0, 300));
    ok(/Nie wieder Dokumente in Ordnern durchwühlen/.test(tx) && /Briefe auf Wunsch übersetzt/.test(tx) && /Beleg-Postfach/.test(tx) && /Alle Leistungen/.test(tx), 'Leistungen Start/Komplett, „Alle Leistungen“');
    ok(await ev(() => { const li = [...document.querySelectorAll('.wn-tier')][0].querySelectorAll('.wn-list > li'); return li.length === 6 && /Pflichten-Kalender/.test(li[2].textContent) && /Nie wieder/.test(li[3].textContent); }), 'Start: neuer Vorteil als Punkt 4 nach „Pflichten-Kalender“');
    ok(!/\bAbo/.test(tx) && !/Gründerpreis/.test(tx), 'Kein „Abo“, kein „Gründerpreis“');
    await tap('[data-a=wnPick][data-v=start]'); ok(await ev(() => document.querySelector('.wn-tier.sel [data-v]') === null && document.querySelector('.wn-tier.sel').dataset.v === 'start'), 'Paket wählbar');
    await tap('[data-a=ktoAbo]'); await p.waitForFunction(() => /Anfrage ist eingegangen/.test(document.getElementById('main').textContent));
    ok(db.aboRequests >= 1 && (await ev(() => S.profile.plan_wish === 'start')), '„Unverbindlich anfragen“ merkt gewähltes Paket');
    // nach dem Einführungsdatum: nur reguläre Preise, kein Angebotshinweis
    tx = await ev(() => { const o = EO_PRICES.introUntil; EO_PRICES.introUntil = '2000-01-01'; const d = document.createElement('div'); d.innerHTML = VIEWS.abo.render(); EO_PRICES.introUntil = o; return d.textContent.replace(/\s+/g, ' '); });
    ok(/19,90 €/.test(tx) && /39,90 €/.test(tx) && /23,68 €/.test(tx) && /47,48 €/.test(tx) && !/14,90/.test(tx) && !/Einführungspreis/.test(tx), 'Nach dem Angebotsdatum: reguläre Preise ' + tx.slice(0, 400));
    for (const l of ['tr', 'pl', 'ru', 'ar', 'ro']) {
      const t2 = await ev((L) => { setLang(L); render(); return document.getElementById('main').textContent + document.getElementById('top').textContent; }, l);
      ok(!/\bAbo|abonament|abone|подписк|اشتراك/i.test(t2) && t2.length > 200, 'Sprache ' + l + ': Seite vollständig, kein Abo-Wort');
    }
    await ev(() => { setLang('de'); render(); });
  });

  await check('Steuerbuero', async () => {
    await ev(async () => { for (let i = 0; i < 3; i++) await saveVersioned('docs', { id: 'acc' + i, title: 'Rechnung ' + i, folder: 'buchhaltung', doc_type: 'Rechnung', acc_type: 'invoice_in', status: 'saved', document_date: todayISO(), archived: false, created_at: nowIso(), version: 0, sha256: 'x' + i, file_path: '' }); await reloadAll(); });
    await ev(() => go('acc')); let tx = await main();
    ok(/3 Belege noch nicht übergeben/.test(tx) && (await p.$$('[data-a=hoAll]')).length === 1 && !(await p.$('[data-a=accTransferAll]')) && !(await p.$('[data-a=accAdvAll]')), 'Ein Knopf „An Steuerbüro übergeben“ statt zwei');
    await tap('[data-a=hoAll]'); await p.waitForSelector('#layer [data-a=hoSet]');
    const opts = await ev(() => [...document.querySelectorAll('#layer [data-a=hoSet]')].map((x) => x.dataset.v).join(','));
    ok(opts === 'datev,lexware,sevdesk,zip,other' && /Wohin sollen Ihre Belege gehen/.test(await p.textContent('#layer')), 'Erstes Mal: Zielwahl DATEV, Lexware, sevDesk, ZIP, anderes');
    await tap('#layer [data-a=hoSet][data-v=zip]'); await p.waitForFunction(() => S.accM && S.accM.mode === 'advisor');
    ok(await ev(() => S.profile.acc.handover === 'zip' && S.accM.ids.length === 3), 'ZIP gewählt → Steuerberater-Weg mit allen offenen Belegen, Wahl gemerkt');
    await ev(() => { S.accM = null; document.getElementById('layer').innerHTML = ''; render(); });
    tx = await main(); ok(/Ziel: ZIP-Datei an Ihr Steuerbüro/.test(tx), 'Ziel wird angezeigt');
    await tap('[data-a=hoAll]'); ok(await ev(() => S.accM && S.accM.mode === 'advisor' && !document.querySelector('#layer [data-a=hoSet]')), 'Zweites Mal: ohne Rückfrage');
    await ev(() => { S.accM = null; document.getElementById('layer').innerHTML = ''; render(); });
    await tap('[data-a=hoChange]'); await tap('#layer [data-a=hoSet][data-v=datev]');
    ok(await ev(() => S.profile.acc.handover === 'datev' && S.profile.acc.program === 'datev' && !S.accM), 'Ziel ändern → DATEV, ohne gleich zu senden');
    await ev(() => go('acc')); await tap('[data-a=hoAll]'); await p.waitForFunction(() => S.accM && S.accM.mode === 'transfer');
    ok(await ev(() => S.accM.step === 'addr'), 'DATEV beim ersten Senden: Upload-Mail-Adresse wird gefragt');
    await ev(() => { S.accM = null; document.getElementById('layer').innerHTML = ''; });
  });

  await check('Lesemodus', async () => {
    db.account = Object.assign({}, db.account, { state: 'readonly', abo_requested: false }); // ohne Anfrage (mit Anfrage gilt seit 07.12.: alles nutzbar)
    await ev(() => kontoRefresh()); await ev(() => go('home')); await settle();
    const b = await ev(() => { const x = document.querySelector('.kto-ro'); return x ? x.innerText : ''; });
    ok(/Ihr Test ist beendet/.test(b) && /AppBüro weiter nutzen/.test(b) && /Alles herunterladen/.test(b) && !/Abo/.test(b), 'Lesemodus: Hinweis mit „AppBüro weiter nutzen“ und „Alles herunterladen“ ' + b);
    await tap('.tab[data-go=scan]');
    const m = await p.textContent('#layer'); ok(/Nur noch lesen/.test(m) && /Scannen und Ändern sind gesperrt/.test(m) && /AppBüro weiter nutzen/.test(m), 'Scannen gesperrt mit verständlicher Erklärung');
    db.account = Object.assign({}, db.account, { state: 'trial' }); await ev(() => { document.getElementById('layer').innerHTML = ''; return kontoRefresh(); });
  });

  ok(errors.length === 0, 'keine Konsolenfehler ' + errors.join(' | '));
  await browser.close();
})().catch((e) => { console.log('FAIL Abbruch ' + e.message); process.exit(1); });
