// Tolerante Suche in der Ablage (Wunsch Dogan 30.11.2026): Anführungszeichen, Groß/klein, Umlaute, Reihenfolge, Tippfehler, Extremfälle, Tempo.
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 60000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 400)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const browser = await chromium.launch();
  const { page: p, errors } = await newPage(browser, new FakeDB(), { uid: '88888888-8888-4888-8888-888888888881' });
  p.setDefaultTimeout(15000);
  await loadApp(p);
  if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'Suche Test'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home');
  await p.evaluate(() => {
    const mk = (id, o) => Object.assign({ id, status: 'saved', created_at: '2026-11-30T10:00:00Z', version: 0, folder: 'behoerden' }, o);
    S.docs = [
      mk('hv', { title: 'Schreiben der Hausverwaltung 30.11.2026', sender: 'Hausverwaltung Sonnenhof GmbH', document_date: '2026-11-30', explanation: 'Nachzahlung Nebenkosten 238,40 €' }),
      mk('mv', { title: 'Gewerbemietvertrag 01.01.2024', sender: 'Hausverwaltung Sonnenhof GmbH', folder: 'mietvertraege', ocr_text: 'Ladenlokal Kölner Straße 12 Leverkusen' }),
      mk('fa', { title: 'Bescheid über Einkommensteuer 2025', sender: 'Finanzamt Düsseldorf-Süd', ocr_text: 'Steuerbescheid Gebühren Grundstück' }),
      mk('ar', { title: 'فاتورة الكهرباء', sender: 'شركة الأمل', ocr_text: 'فاتورة رقم ٤٥٦' }),
      mk('re', { title: 'Rechnung R-4711', sender: 'Müller & Söhne KG', invoice_number: 'R-4711', folder: 'buchhaltung' }),
    ];
  });
  const find = (q) => p.evaluate((q) => { const m = docSearch(q, S.docs); return S.docs.filter(m).map((d) => d.id).join(','); }, q);

  await check('Mit Anführungszeichen „…“, "…", »…« und Satzzeichen wird der Brief gefunden', async () => {
    for (const q of ['„Schreiben der Hausverwaltung 30.11.2026“', '"Schreiben der Hausverwaltung 30.11.2026"', '»Schreiben der Hausverwaltung«', "'Hausverwaltung'!!!", 'Hausverwaltung, 30.11.2026.']) {
      const r = await find(q); assert(r.split(',').includes('hv'), q + ' → ' + r);
    }
  });
  await check('Groß/klein, Wörter in anderer Reihenfolge, Umlaute als ae/oe/ue/ss, Akzente egal', async () => {
    const cases = [['HAUSVERWALTUNG schreiben', 'hv'], ['2026 hausverwaltung schreiben', 'hv'], ['Koelner Strasse', 'mv'], ['kölner straße', 'mv'], ['Duesseldorf', 'fa'], ['Mueller Soehne', 're'], ['muller', 're'], ['gebuhren', 'fa']];
    for (const [q, id] of cases) { const r = await find(q); assert(r.split(',').includes(id), q + ' → ' + r); }
  });
  await check('Tippfehler: ein Fehler ab 4 Buchstaben, zwei ab 8 – findet trotzdem; Unpassendes wird nicht gefunden', async () => {
    const cases = [['Hausverwlatung', 'hv'], ['Hausverwaltnug', 'hv'], ['Hausferwaltung', 'hv'], ['Gewerbemitvertrag', 'mv'], ['Rechnug', 're'], ['Finanzam', 'fa'], ['Einkomensteuer', 'fa'], ['Leverkusn', 'mv']];
    for (const [q, id] of cases) { const r = await find(q); assert(r.split(',').includes(id), q + ' → ' + r); }
    for (const q of ['Hausverwaltung Rechnung', 'Zahnarzt', 'xyz123']) { const r = await find(q); assert(!r || !r.includes('hv') || q === 'Hausverwaltung Rechnung' && false, q + ' → ' + r); }
    assert(!(await find('Zahnarzt')), 'Zahnarzt gefunden');
    assert((await find('R-4711')) === 're' && (await find('4711')) === 're', 'Rechnungsnummer');
  });
  await check('Extremfälle: leer, nur Zeichen, 500 Zeichen, Arabisch, Emoji, Schadcode – kein Fehler, sinnvolles Ergebnis', async () => {
    assert((await find('')).split(',').length === 5 && (await find('"„“!?.,;')) === '', 'leer → alles; nur Satzzeichen → nichts gefunden (Blindtest 07.12.)');
    assert((await find('فاتورة')) === 'ar', 'Arabisch');
    await find('Haus'.repeat(125)); await find('😀🏠'); await find('<img src=x onerror=window.__xss=1>');
    assert(!(await p.evaluate(() => window.__xss)), 'XSS');
  });
  await check('Über die Oberfläche: Suchfeld „Schreiben der Hausverwaltung 30.11.2026“ mit Gänsefüßchen zeigt den Brief', async () => {
    await p.evaluate(() => { S.filters.q = ''; go('docs'); });
    await p.fill('#dq', '„Schreiben der Hausverwaltung 30.11.2026“'); await p.waitForTimeout(500);
    assert(/Schreiben der Hausverwaltung 30\.11\.2026/.test(await p.textContent('#dlist')), 'nicht in der Liste');
  });
  await check('5.000 Belege mit langem Text: erste Suche (Aufbau) unter 1,5 s, danach unter 200 ms', async () => {
    const r = await p.evaluate(() => {
      const big = 'Mietvertrag Gewerbe Versicherung Rechnung Lieferschein Steuer '.repeat(120);
      const keep = S.docs;
      S.docs = Array.from({ length: 5000 }, (_, k) => ({ id: 'b' + k, title: 'Beleg ' + k + (k % 97 ? '' : ' Hausverwaltung Sonnenhof'), sender: 'Firma ' + (k % 300), ocr_text: big + ' Wort' + k, created_at: '2026-01-01T00:00:00Z' }));
      const t0 = performance.now(); const n1 = S.docs.filter(docSearch('Hausverwlatung Sonenhof', S.docs)).length; const t1 = performance.now() - t0;
      const t2s = performance.now(); const n2 = S.docs.filter(docSearch('Hausverwaltung', S.docs)).length; const t2 = performance.now() - t2s;
      S.docs = keep; return { n1, t1: Math.round(t1), n2, t2: Math.round(t2) };
    });
    assert(r.n1 === 52 && r.n2 === 52 && r.t1 < 1500 && r.t2 < 200, JSON.stringify(r));
  });
  await check('Kein Treffer: Hinweis „Nichts gefunden …“ statt Scan-Knopf; Enter/Tippen daneben führt nicht zum Scannen', async () => {
    await p.evaluate(() => { S.filters.q = ''; go('docs'); });
    await p.fill('#dq', 'Zahnarztpraxis'); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ tx: document.querySelector('#dlist').innerText, scanBtn: !!document.querySelector('#dlist [data-go=scan]') }));
    assert(/Nichts gefunden für „Zahnarztpraxis“/.test(r.tx) && !r.scanBtn, JSON.stringify(r));
    await p.press('#dq', 'Enter'); await p.mouse.click(200, 400); await p.waitForTimeout(300);
    assert(await p.evaluate(() => S.view === 'docs'), 'Seite gewechselt zu ' + await p.evaluate(() => S.view));
  });
  await check('Lupe oben / Suchfeld auf „Mehr“: findet Unterlagen (auch mit Tippfehler) UND Funktionen; nichts gefunden → klarer Hinweis statt „–“', async () => {
    await p.evaluate(() => { go('home'); }); await p.click('[data-a=openSearch]'); await p.waitForFunction(() => S.view === 'more');
    await p.fill('#hubq', 'Hausverwaltung'); await p.waitForTimeout(450);
    let tx = await p.textContent('#main');
    assert(/Unterlagen/.test(tx) && /Schreiben der Hausverwaltung 30\.11\.2026/.test(tx) && /Gewerbemietvertrag/.test(tx), 'Hausverwaltung: ' + tx.slice(0, 300));
    await p.fill('#hubq', 'hausverwlatung'); await p.waitForTimeout(450);
    assert(/Schreiben der Hausverwaltung/.test(await p.textContent('#main')), 'Tippfehler auf Mehr');
    await p.click('#main [data-go=doc]'); assert(await p.evaluate(() => S.view === 'doc'), 'Treffer öffnet Beleg nicht');
    await p.evaluate(() => go('more')); await p.fill('#hubq', 'steuerberater'); await p.waitForTimeout(450);
    assert(/Funktionen/.test(await p.textContent('#main')), 'Funktionen fehlen');
    await p.fill('#hubq', 'Zahnarztpraxis'); await p.waitForTimeout(450); tx = await p.textContent('#main');
    assert(/Nichts gefunden für „Zahnarztpraxis“/.test(tx) && !/\n\s*–\s*\n/.test(await p.evaluate(() => document.querySelector('#main').innerText)), 'kein Hinweis');
    await p.fill('#hubq', '');
  });
  await check('Keine Fehler im Browser', async () => assert(!errors.length, errors.join(' | ')));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
