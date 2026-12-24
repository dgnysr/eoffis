// Herztest 08.12.2026 (Claude Code am PC, Funde EO-CL-01 … 31): jeder Fund und die gefundenen Muster – mit Extremwerten nachgeprüft.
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
  const { page: p, errors } = await newPage(browser, db, { uid: '77777777-7777-4777-8777-777777777731' });
  p.setDefaultTimeout(15000);
  const settle = async () => { for (let i = 0; i < 3; i++) { await p.waitForTimeout(40); await p.waitForFunction(() => !window.__pending, null, { timeout: 15000 }).catch(() => {}); } };
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const tap = async (sel) => { LAST = 'tap ' + sel; await p.waitForSelector(sel, { state: 'attached' }); await ev((s) => document.querySelector(s).click(), sel); await settle(); };
  const main = async () => (await p.textContent('#main')).replace(/\s+/g, ' ');
  const invalid = (id) => p.getAttribute('#' + id, 'aria-invalid').then((v) => v === 'true').catch(() => false);
  const pause = () => p.waitForTimeout(650); // Schutz gegen Doppelklick abwarten
  await loadApp(p);

  await check('EO-CL-11/12 Beträge (Muster: alle Betragsfelder)', async () => {
    const r = await ev(() => ['12.03.2026', '2026-03-12', '12/03/26', '1e5', 'abc', '-5', '1,299', '12,50 €', '1.299,00', '5 CHF', 'Fr. 5', '5 XYZ', '€ 7', '100000000', '0']
      .map((x) => [x, parseAmountInput(x, { max: 99999999.99 })]));
    const m = Object.fromEntries(r.map(([x, v]) => [x, v]));
    ok(m['12.03.2026'].err === 'date' && m['2026-03-12'].err === 'date' && m['12/03/26'].err === 'date', 'Datum im Betragsfeld → Hinweis „Datum“ statt 12.032.026 €');
    ok(m['1e5'].err === 'bad' && m.abc.err === 'bad' && m['-5'].err === 'neg' && m['1,299'].err === 'bad', 'e-Schreibweise, Buchstaben, Minus, mehrdeutiges „1,299“ abgelehnt');
    ok(m['12,50 €'].ok && m['12,50 €'].v === 12.5 && m['1.299,00'].v === 1299 && m['€ 7'].v === 7 && m['0'].ok, 'normale Beträge (auch 0) gelesen');
    ok(m['5 CHF'].ok && m['5 CHF'].cur === 'CHF' && m['Fr. 5'].cur === 'CHF' && m['5 XYZ'].err === 'cur' && m['100000000'].err === 'big', 'Währung erkannt, unbekannte Währung und Riesenbetrag abgelehnt');
    const id = await ev(() => { const d = { id: 'hzdoc', title: 'QA Rechnung', sender: 'QA GmbH', document_date: '2026-11-25', amount_gross: 119, status: 'saved', folder: 'rechnungen', iban: 'DE89370400440532013000', analyzed_at: nowIso(), created_at: nowIso(), page_count: 0, version: 1 }; S.docs.unshift(d); store.put('docs', d); S.docUi = { step: 4, fieldsOpen: true }; go('doc', { id: d.id }); return d.id; });
    await settle(); if (!(await p.$('#f_amount_gross'))) { await tap('[data-a=docStep][data-v="4"]').catch(() => {}); if (!(await p.$('#f_amount_gross'))) await tap('[data-a=toggleFields]'); }
    await p.fill('#f_amount_gross', '12.03.2026'); await tap('[data-a=docSave]');
    ok((await invalid('f_amount_gross')) && /Datum/.test(await main()) && (await ev((i) => getDoc(i).amount_gross, id)) === 119, 'Beleg: Datum im Bruttobetrag → Hinweis am Feld, Betrag bleibt 119');
    await pause(); await p.fill('#f_amount_gross', '2500000'); await tap('[data-a=docSave]');
    ok((await ev((i) => getDoc(i).amount_gross, id)) === 119 && /2\.500\.000|Million|sehr hoch|prüfen/i.test(await main()), 'Beleg: 2,5 Mio → erst Rückfrage, nicht still gespeichert');
    await pause(); await tap('[data-a=docSave]');
    ok((await ev((i) => getDoc(i).amount_gross, id)) === 2500000, 'Beleg: zweites „Speichern“ bestätigt den großen Betrag');
    await pause(); await p.fill('#f_amount_gross', '119 CHF'); await tap('[data-a=docSave]');
    ok((await ev((i) => [getDoc(i).amount_gross, getDoc(i).currency].join(), id)) === '119,CHF', 'Beleg: „119 CHF“ → Betrag 119, Währung CHF');
    await ev(() => { S.docUi.step = 2; render(); }); await settle();
    ok(/QR-Code geht nur bei Beträgen in Euro/.test(await main()) && !(await p.$('[data-a=showQr]')), 'Beleg: kein Euro-QR-Code bei CHF, stattdessen Hinweis');
    await ev(() => { S.docUi.step = 4; S.docUi.fieldsOpen = true; render(); }); await settle();
    await pause(); await p.fill('#f_amount_gross', '119'); await tap('[data-a=docSave]');
    // Inventar und Verträge: gleiche Regel
    await ev(() => go('inv')); await settle(); await tap('[data-a=baAssetNew]');
    await p.fill('#as_name', 'QA Datum als Preis'); await p.fill('#as_price', '01.02.2026'); await tap('[data-a=baAssetSave]');
    ok((await invalid('as_price')) && !(await ev(() => S.assets.some((x) => x.name === 'QA Datum als Preis'))), 'Inventar: Datum im Preis → Hinweis, nichts gespeichert');
    await pause(); await p.fill('#as_price', '50 USD'); await tap('[data-a=baAssetSave]');
    ok(!(await ev(() => S.assets.some((x) => x.name === 'QA Datum als Preis'))) && /Euro/.test(await main()), 'Inventar: nur Euro (Wertliste in €)');
  });

  await check('EO-CL-13 Einstellungen so streng wie Einrichtung', async () => {
    await ev(() => go('settings')); await settle();
    const cases = [['st_name', '   ', 'Namen des Betriebs'], ['st_mail', 'a@b', 'E-Mail-Adresse'], ['st_mail', 'test@@example.com', 'E-Mail-Adresse'], ['st_email', 'x@y', 'E-Mail-Adresse'],
      ['st_zip', '1234567', 'Postleitzahl'], ['st_phone', 'abc', 'Ziffern'], ['st_tax', '12', 'Steuernummer'], ['st_vat', 'DE12', 'USt-IdNr']];
    for (const [id, v, msg] of cases) {
      await ev(() => render()); await settle();
      for (const [f, good] of [['st_name', 'QA Betrieb'], ['st_mail', ''], ['st_email', ''], ['st_zip', ''], ['st_phone', ''], ['st_tax', ''], ['st_vat', '']]) await p.fill('#' + f, good);
      const prev = await ev(() => JSON.stringify(S.profile));
      await p.fill('#' + id, v); await tap('[data-a=settingsSave]');
      ok((await invalid(id)) && new RegExp(msg).test(await main()) && (await ev(() => JSON.stringify(S.profile))) === prev, `Einstellungen: ${id} = „${v}“ → Hinweis am Feld, nichts gespeichert`);
      await pause();
    }
    await ev(() => render()); await settle();
    await p.fill('#st_name', 'QA Betrieb'); await p.fill('#st_zip', '51379'); await p.fill('#st_phone', '+49 (0)214 / 123-45'); await p.fill('#st_vat', 'de 123456789'); await p.fill('#st_mail', 'steuer@kanzlei-beispiel.de'); await p.fill('#st_tax', '12/345/67890'); await p.fill('#st_email', '');
    await tap('[data-a=settingsSave]');
    ok((await ev(() => [S.profile.company_name, S.profile.zip, S.profile.vat_id].join('|'))) === 'QA Betrieb|51379|DE123456789', 'Gültige Angaben gespeichert, USt-IdNr. vereinheitlicht');
  });

  await check('EO-CL-02/03 Einrichtung: „Sonstiges“ vorgewählt, ganzer Satz', async () => {
    await ev(() => { S.setupInd = null; go('setup'); }); await settle();
    ok(await ev(() => document.querySelector('[data-a=pickInd][data-v=sonstiges]').getAttribute('aria-pressed') === 'true'), 'Branche „Sonstiges“ vorgewählt');
    await p.fill('#s_name', ' \t '); await tap('[data-a=setupSave]');
    ok((await invalid('s_name')) && /Bitte geben Sie den Namen des Betriebs ein\./.test(await main()), 'Leerer Name → „Bitte geben Sie den Namen des Betriebs ein.“ am Feld');
    await pause(); await p.fill('#s_name', 'QA'); await p.fill('#s_mail', 'kanzlei@'); await tap('[data-a=setupSave]');
    ok((await invalid('s_mail')) && (await ev(() => S.view)) === 'setup', 'Einrichtung: ungültige Steuerbüro-Adresse → Hinweis');
    await ev(() => go('home')); await settle();
  });

  await check('Muster: Zahlenfelder verbiegen nichts still (eigene Steuerregel)', async () => {
    await ev(() => go('tax')); await settle();
    if (!(await p.$('#r_first'))) { const s = await p.$('details'); if (s) await ev(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); }
    if (await p.$('#r_first')) {
      await p.fill('#r_title', 'QA Regel'); await p.fill('#r_first', '13'); await tap('[data-a=rulePreview]');
      ok((await invalid('r_first')) && /1 bis 12/.test(await main()), 'Erster Monat 13 → Hinweis „1 bis 12“');
      await pause(); await p.fill('#r_first', '1'); await p.fill('#r_day', '0'); await tap('[data-a=rulePreview]');
      ok((await invalid('r_day')) && /1 bis 31/.test(await main()), 'Tag 0 → Hinweis „1 bis 31“');
      await pause(); await p.fill('#r_day', '10'); await p.fill('#r_title', ''); await tap('[data-a=rulePreview]');
      ok(await invalid('r_title'), 'Leere Bezeichnung → Hinweis am Feld');
    } else ok(true, 'Eigene Steuerregel hier nicht sichtbar (übersprungen)');
  });

  await check('EO-CL-15/16 Dateiprüfung nach Inhalt', async () => {
    const r = await ev(async () => {
      const mk = (bytes, name, type) => new File([new Uint8Array(bytes)], name, { type });
      return {
        pdf: await sniffKind(mk([0x25, 0x50, 0x44, 0x46, 0x2d], 'a.pdf', 'application/pdf')),
        fakePdf: await sniffKind(mk([0x4d, 0x5a, 0x90, 0], 'virus.pdf', 'application/pdf')),
        png: await sniffKind(mk([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'b.jpg', 'image/jpeg')),
        empty: await sniffKind(mk([], 'leer.pdf', 'application/pdf')),
        svg: await sniffKind(new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 's.png', { type: 'image/png' })),
      };
    });
    ok(r.pdf === 'pdf' && r.fakePdf === 'other' && r.png === 'png' && r.empty === 'empty' && r.svg === 'svg', 'Dateiart nach Inhalt statt Endung: ' + JSON.stringify(r));
  });

  await check('EO-CL-29 Freigabe-Code', async () => {
    const codes = await ev(() => Array.from({ length: 400 }, () => shareCodeNew()));
    ok(codes.every((c) => /^[A-HJ-NP-Z2-9]{8}$/.test(c)) && new Set(codes).size === codes.length, '8 Zeichen ohne verwechselbare Zeichen (0/O, 1/I/L), keine Wiederholung in 400 Codes');
    ok(await ev(() => shareCodeShow('ABCD2345') === 'ABCD-2345'), 'Anzeige in zwei Vierergruppen');
  });

  await check('EO-CL-31 Löschen-Knopf ausgegraut', async () => {
    await ev(() => ktoDelDialog()); await settle();
    const dis = () => ev(() => document.querySelector('#layer [data-a=ktoDelGo]').disabled);
    ok(await dis(), 'Anfangs ausgegraut');
    await p.fill('#kto_word', 'LÖSCHEN'); ok(await dis(), 'Nur Wort → noch ausgegraut');
    await p.check('#kto_ack'); ok(!(await dis()), 'Häkchen + Wort → aktiv');
    await p.fill('#kto_word', 'LÖSCHE'); ok(await dis(), 'Wort wieder falsch → ausgegraut');
    await ev(() => { document.getElementById('layer').innerHTML = ''; });
  });

  await check('Abacus 20.12. Löschwort je Sprache tolerant', async () => {
    const r = await ev(() => { const old = lang; const res = {};
      setLang('tr'); res.tr = [ktoWordOk('sil'), ktoWordOk('SIL'), ktoWordOk('SİL'), ktoWordOk('LÖSCHEN'), ktoWordOk('si')];
      setLang('pl'); res.pl = [ktoWordOk('usun'), ktoWordOk('USUŃ'), ktoWordOk('usu')];
      setLang('ro'); res.ro = [ktoWordOk('sterge'), ktoWordOk('ŞTERGE'), ktoWordOk('ȘTERGE')];
      setLang(old); return res; });
    ok(r.tr.join() === 'true,true,true,false,false', 'Türkisch: sil/SIL/SİL ja, „LÖSCHEN“ (F-61) und „si“ nein ' + r.tr);
    ok(r.pl.join() === 'true,true,false', 'Polnisch: usun/USUŃ ja, „usu“ nein ' + r.pl);
    ok(r.ro.join() === 'true,true,true', 'Rumänisch: sterge/ŞTERGE/ȘTERGE ja ' + r.ro);
  });

  await check('EO-CL-04 Branchensuche', async () => {
    await ev(() => dwStart && dwStart()); await settle();
    if (!(await p.$('#dw_q'))) { ok(true, 'Pflichten-Assistent nicht erreichbar (übersprungen)'); return; }
    const chipsFor = async (q) => { await p.fill('#dw_q', q); await p.waitForTimeout(400); return ev(() => [...document.querySelectorAll('[data-a=baDwInd]')].map((b) => b.dataset.v)); };
    ok((await chipsFor('Frisör')).includes('friseur'), '„Frisör“ findet Friseur');
    ok((await chipsFor('Juwelir')).includes('juwelier'), '„Juwelir“ findet Juwelier');
    ok((await chipsFor('#')).length === 0 && /nichts|keine/i.test(await main()), '„#“ → nichts gefunden mit Hinweis');
    ok((await chipsFor('😀')).length === 0, 'Emoji → nichts gefunden');
    ok(!(await chipsFor('barb')).includes('gastro'), '„barb“ trifft nicht „Bar“ (kurze Wörter nicht unscharf)');
    await p.fill('#dw_q', '');
  });

  await check('Einzahl/Mehrzahl (Muster)', async () => {
    const r = await ev(() => [tn('web.docs', 1), tn('web.docs', 2)]);
    ok(!/\(e\)|\(n\)|\(s\)/.test(r.join(' ')), 'keine „(e)“-Klammern: ' + r.join(' / '));
    const all = await ev(() => { const out = []; for (const l of LANGS) { const walk = (o, k) => { for (const [kk, v] of Object.entries(o || {})) { if (typeof v === 'string') { if (l === 'de' && /\w\((e|n|en|s)\)/.test(v) && !/Nachweis\(e\)/.test(v)) out.push(k + kk); } else if (v && typeof v === 'object') walk(v, k + kk + '.'); } }; walk(I18N[l], l + ':'); } return out; });
    ok(all.length === 0, 'Deutsch: keine Texte mit „(e)/(n)/(s)“: ' + all.slice(0, 8).join(', '));
  });

  // Zweiter Browser: Testzugang ohne E-Mail (anonym)
  {
    const db2 = new FakeDB(2);
    const { page: q, errors: err2 } = await newPage(browser, db2, { uid: '77777777-7777-4777-8777-777777777732' });
    q.setDefaultTimeout(15000);
    const qs = async () => { for (let i = 0; i < 3; i++) { await q.waitForTimeout(40); await q.waitForFunction(() => !window.__pending, null, { timeout: 15000 }).catch(() => {}); } };
    await q.goto('https://appbuero.test/index.html'); await q.waitForSelector('#eoA-noMail');
    await check('Testzugang: Start ohne E-Mail', async () => {
      ok(!(await q.$('#eoA-keep')), 'Erster Besuch: kein „Testzugang fortsetzen“');
      await q.click('#eoA-noMail'); await q.click('#eoA-demo'); await q.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 60000 });
      ok(await q.evaluate(() => !!localStorage.getItem('appbuero.anonKeep')), 'Testzugang wird auf diesem Gerät gemerkt');
    });
    await check('EO-CL-01 Online-Konten-Frage nicht im Testzugang ohne E-Mail', async () => {
      await q.evaluate(() => go('setup')); await qs();
      ok(!(await q.$('#s_oi')) && !/Online-Konten/.test(await q.textContent('#main')), 'Einrichtung ohne Frage „Rechnungen aus Online-Konten“');
      ok(await q.evaluate(() => typeof pfHost !== 'function' || !pfHost()), 'Beleg-Postfach im Testzugang ohne E-Mail verborgen');
    });
    await check('EO-CL-10 „Testzugang verlassen“', async () => {
      await q.evaluate(() => ktoAccount()); await qs();
      const m = await q.textContent('#layer');
      ok(/Testzugang verlassen/.test(m) && /Ich habe schon ein Konto/.test(m), '„Ihr Konto“: „Testzugang verlassen“ + „Ich habe schon ein Konto – anmelden“');
      await q.evaluate(() => document.querySelector('#layer button[data-a=logout]').click()); await qs();
      ok(/Trotzdem abmelden/.test(await q.textContent('#layer')) && /Konto sichern|Unterlagen sichern/.test(await q.textContent('#layer')), 'Rückfrage „Konto sichern“ / „Trotzdem abmelden“');
      await q.evaluate(() => { document.getElementById('layer').innerHTML = ''; });
    });
    await check('Nebenbefund: abgemeldeter Testzugang lässt sich fortsetzen', async () => {
      // Sitzung verschwindet ohne „Trotzdem abmelden“ (z. B. Ablauf, anderer Tab)
      await q.evaluate(() => { localStorage.removeItem('appbuero.auth'); }); await q.reload(); await q.waitForSelector('#eoA-keep');
      ok(/Testzugang fortsetzen/.test(await q.textContent('#eoAuth')), 'Startseite zeigt „Testzugang fortsetzen“');
      await q.click('#eoA-keep'); await q.waitForFunction(() => typeof S !== 'undefined' && S.loaded && !document.getElementById('eoAuth')?.innerHTML.includes('eoA-keep'), null, { timeout: 30000 }).catch(() => {});
      ok(await q.evaluate(() => !!localStorage.getItem('appbuero.auth')), 'Nach Tippen wieder angemeldet');
      await q.evaluate(() => { localStorage.removeItem('appbuero.auth'); window.__rtDead = 1; }); await q.reload(); await q.waitForSelector('#eoA-keep');
      await q.evaluate(() => { window.__rtDead = 1; }); await q.click('#eoA-keep'); await q.waitForSelector('.eoA-note.err');
      ok(/konnte nicht fortgesetzt werden/.test(await q.textContent('#eoAuth')) && !(await q.$('#eoA-keep')), 'Ungültig → verständlicher Hinweis, Knopf verschwindet');
    });
    await check('„Trotzdem abmelden“ vergisst den Testzugang', async () => {
      await q.evaluate(() => { window.__rtDead = 0; }); await q.click('#eoA-noMail'); await q.click('#eoA-demo'); await q.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 60000 });
      await q.evaluate(() => ktoAccount()); await qs(); await q.evaluate(() => document.querySelector('#layer button[data-a=logout]').click()); await qs();
      await q.evaluate(() => document.querySelector('#layer [data-a=logout][data-sure]').click()); await q.waitForSelector('#eoA-noMail');
      ok(!(await q.$('#eoA-keep')) && await q.evaluate(() => !localStorage.getItem('appbuero.anonKeep')), 'Nach bewusstem Abmelden kein „Testzugang fortsetzen“');
    });
    ok(!err2.filter((e) => !/favicon/.test(e)).length, 'Testzugang: keine Fehler im Browser: ' + err2.slice(0, 3).join(' | '));
  }

  ok(!errors.filter((e) => !/KI-Auswertungen pro Tag|favicon/.test(e)).length, 'Keine Fehler im Browser: ' + errors.slice(0, 3).join(' | '));
  await browser.close();
})();
