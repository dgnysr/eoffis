// Neue Funktionen (29.11.2026): Briefe einfach erklärt (Beleg-Seite, neben „Übersetzen“), Überweisungs-QR-Code (GiroCode), Frage-Suche, Teilen an AppBüro, Notfall-Mappe, Text einfügen.
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 45000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const browser = await chromium.launch();
  const { page: p, errors } = await newPage(browser, new FakeDB(4), { uid: '99999999-9999-4999-8999-999999999994' });
  p.setDefaultTimeout(9000);
  await p.setViewportSize({ width: 360, height: 780 });
  const ev = (fn, arg) => p.evaluate(fn, arg);
  await loadApp(p);
  if (await ev(() => S.view === 'setup')) { await p.fill('#s_name', 'Friseur Yılmaz'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home');
  await ev(() => {
    window.__prompts = [];
    const orig = S.sample;
    const fake = async (prompt, opts = {}) => { __prompts.push(prompt); const text = 'Wer schreibt?\nDas Finanzamt.\nBis wann?\n15.12.2026'; if (opts.onText) opts.onText({ text }); return { text }; };
    fake.json = orig.json; fake.limits = orig.limits; S.sample = fake;
    S.docs.unshift({ id: 'easy1', title: 'Finanzamt Bescheid', sender: 'Finanzamt Köln', page_count: 1, file_kind: 'image', status: 'saved', folder: 'behoerden', analyzed_at: nowIso(), created_at: nowIso() });
    S.docUi = null; go('doc', { id: 'easy1' });
  });

  await check('Beleg: „Einfach erklärt“ und „Übersetzen“ nebeneinander, Sprachen erst nach Tipp, ohne App-Sprache', async () => {
    const before = await ev(() => [...document.querySelectorAll('[data-a=translate]')].map((b) => b.dataset.v + '=' + b.textContent));
    assert(before.length === 1 && before[0] === 'easy=Einfach erklärt', JSON.stringify(before));
    assert((await p.textContent('[data-a=trMenu]')).trim() === 'Übersetzen' && (await p.getAttribute('[data-a=trMenu]', 'aria-expanded')) === 'false', 'Knopf Übersetzen fehlt');
    await p.click('[data-a=trMenu]');
    const langs = await ev(() => [...document.querySelectorAll('.tr-menu [data-a=translate]')].map((b) => b.dataset.v + '=' + b.textContent));
    assert(JSON.stringify(langs) === JSON.stringify(['tr=Türkçe', 'pl=Polski', 'ru=Русский', 'ar=العربية', 'ro=Română']), JSON.stringify(langs));
    assert((await p.getAttribute('[data-a=trMenu]', 'aria-expanded')) === 'true', 'aria-expanded');
    await p.click('[data-a=trMenu]'); assert(!(await p.$('.tr-menu')), 'Liste klappt nicht zu');
    await ev(() => { setLang('tr'); render(); }); await p.click('[data-a=trMenu]');
    const tr = await ev(() => [...document.querySelectorAll('.tr-menu [data-a=translate]')].map((b) => b.dataset.v));
    assert(tr.includes('de') && !tr.includes('tr') && tr.length === 5, JSON.stringify(tr));
    await ev(() => { setLang('de'); S.docUi = null; render(); });
  });
  await check('Handy 320 px: Knöpfe passen ohne Abschneiden', async () => {
    const vp = p.viewportSize(); await p.setViewportSize({ width: 320, height: 640 });
    const ok = await ev(() => { const b = document.querySelector('[data-a=trMenu]'); return b.scrollWidth <= b.clientWidth + 1 && document.documentElement.scrollWidth <= 321; });
    await p.setViewportSize(vp); assert(ok, 'zu breit');
  });
  await check('Einfach erklärt (Deutsch): Gliederung, „Sie“, Hinweis „keine Rechtsberatung“', async () => {
    await p.click('[data-a=translate][data-v=easy]');
    await p.waitForSelector('#easyNote');
    const pr = await ev(() => __prompts[__prompts.length - 1]);
    assert(/einfacher Sprache auf Deutsch/.test(pr) && /Was müssen Sie tun\?/.test(pr) && /„Sie“/.test(pr) && /Nichts erfinden/.test(pr), pr.slice(-400));
    const tx = await p.textContent('#main');
    assert(/Das Finanzamt/.test(tx) && /Keine Rechtsberatung/.test(tx), tx.slice(-300));
  });
  await check('Übersetzen zeigt keinen Erklär-Hinweis', async () => {
    await p.click('[data-a=trMenu]'); await p.click('.tr-menu [data-a=translate][data-v=tr]');
    await p.waitForFunction(() => !S.docUi.translating);
    assert(!(await p.$('.tr-menu')) && /Türkçe/.test(await p.textContent('#main')), 'Liste nicht zu oder Überschrift fehlt');
    assert(!(await p.$('#easyNote')) && /Türkisch/.test(await ev(() => __prompts[__prompts.length - 1])), 'Hinweis oder Sprache falsch');
  });
  await check('Arabische Oberfläche: Erklärung auf Arabisch, von rechts nach links', async () => {
    await ev(() => { setLang('ar'); S.docUi = null; render(); });
    await p.click('[data-a=translate][data-v=easy]');
    await p.waitForSelector('#easyNote');
    assert(/auf Arabisch/.test(await ev(() => __prompts[__prompts.length - 1])) && (await p.getAttribute('#trOut', 'dir')) === 'rtl', 'Sprache/Richtung falsch');
    await ev(() => setLang('de'));
  });
  await check('KI-Fehler: Meldung statt Absturz', async () => {
    await ev(() => { const f = S.sample; S.sample = async () => { throw { code: 'busy', message: '' }; }; S.sample.json = f.json; S.docUi = null; render(); });
    await p.click('[data-a=translate][data-v=easy]');
    await p.waitForFunction(() => S.docUi && !S.docUi.translating && S.docUi.aiNote);
  });
  await check('Überweisungs-QR: richtiger GiroCode-Inhalt (EPC 002, UTF-8, Betrag, Verwendungszweck)', async () => {
    const r = await ev(() => girocode({ sender: 'Stadtwerke Köln\nGmbH', iban: 'de89 3704 0044 0532 0130 00', bic: 'COBADEFFXXX', amount_gross: 119.5, currency: 'EUR', invoice_number: 'RE-2026-77' }));
    assert(r === 'BCD\n002\n1\nSCT\nCOBADEFFXXX\nStadtwerke Köln GmbH\nDE89370400440532013000\nEUR119.50\n\n\nRE-2026-77', JSON.stringify(r));
  });
  await check('Überweisungs-QR: kein Code bei falscher IBAN, fremder Währung, ohne Empfänger, außerhalb SEPA; ohne Betrag nur leer', async () => {
    const r = await ev(() => [
      girocode({ sender: 'A', iban: 'DE89370400440532013001', amount_gross: 5 }),
      girocode({ sender: 'A', iban: 'DE89370400440532013000', amount_gross: 5, currency: 'USD' }),
      girocode({ sender: '', iban: 'DE89370400440532013000', amount_gross: 5 }),
      girocode({ sender: 'A', iban: 'BR1500000000000010932840814P2', amount_gross: 5 }),
      girocode({ sender: 'A', iban: 'DE89370400440532013000', amount_gross: 0 }),
      girocode({ sender: 'A', iban: 'DE89370400440532013000', amount_gross: -20, bic: 'kaputt' }),
      girocode({ sender: 'X'.repeat(200), iban: 'CH9300762011623852957', amount_gross: 1e12, payment_reference: 'Y'.repeat(300) })]);
    assert(r[0] === null && r[1] === null && r[2] === null && r[3] === null, JSON.stringify(r.slice(0, 4)));
    assert(r[4].split('\n')[7] === '' && r[5].split('\n')[7] === '' && r[5].split('\n')[4] === '', JSON.stringify(r.slice(4, 6)));
    const l = r[6].split('\n'); assert(l[5].length === 70 && l[7] === '' && l[10].length === 140 && new TextEncoder().encode(r[6]).length <= 331, JSON.stringify(l.map((x) => x.length)));
  });
  await check('Beleg: Knopf „Mit Banking-App bezahlen“ zeigt QR-Code; bezahlt → kein Knopf', async () => {
    await ev(() => { S.sample = S.sample || (() => {}); S.docs.unshift({ id: 'qr1', title: 'Stromrechnung', sender: 'Stadtwerke Köln', iban: 'DE89370400440532013000', amount_gross: 89.9, currency: 'EUR', payment_required: true, invoice_number: 'SW-1', status: 'saved', folder: 'buchhaltung', analyzed_at: nowIso(), created_at: nowIso() }); S.docUi = null; go('doc', { id: 'qr1' }); });
    if (!(await p.$('[data-a=showQr]'))) { await ev(() => { const b = [...document.querySelectorAll('[data-a=docStep]')]; b[b.length - 1].click(); }); }
    const steps = await ev(() => [...document.querySelectorAll('[data-a=docStep]')].map((b) => b.dataset.v));
    for (const v of steps) { if (await p.$('[data-a=showQr]')) break; await ev((v) => { S.docUi.step = Number(v); render(); }, v); }
    await p.click('[data-a=showQr]');
    await p.waitForSelector('#giro svg path');
    const n = await ev(() => document.querySelector('#giro svg path').getAttribute('d').length);
    assert(n > 500 && /Banking-App/.test(await p.textContent('#giro')), 'QR leer: ' + n);
    assert(await ev(() => qrcode.stringToBytes === qrcode.stringToBytesFuncs['UTF-8']), 'QR nicht in UTF-8 (Umlaute wären kaputt)');
    const big = await ev(() => girocode({ sender: 'Ö'.repeat(70), iban: 'DE89370400440532013000', amount_gross: 1, payment_reference: 'ü'.repeat(140) }));
    assert(new TextEncoder().encode(big).length <= 331 && big.startsWith('BCD'), 'über 331 Byte');
    await ev(() => { getDoc('qr1').paid = true; render(); });
    assert(!(await p.$('[data-a=showQr]')) && !(await p.$('#giro')), 'bezahlt: QR noch sichtbar');
  });
  await check('Frage-Suche: Frage → Knopf „AppBüro fragen“, Antwort mit passendem Beleg; einzelnes Wort → kein Knopf', async () => {
    await ev(() => {
      S.docs.unshift({ id: 'miet1', title: 'Mietvertrag Ladenlokal', sender: 'Hausverwaltung Schmitz', doc_type: 'Mietvertrag', folder: 'mietvertraege', contract_end: '2028-03-31', status: 'done', analyzed_at: nowIso(), created_at: nowIso() });
      window.__askPrompt = '';
      S.sample.json = async (prompt) => { __askPrompt = prompt; return { answer: 'Ihr Mietvertrag liegt im Ordner Mietverträge und endet am 31.03.2028.', doc_ids: ['miet1', 'gibtsnicht', 'miet1'] }; };
      S.filters.q = 'Rechnung'; S.ask = null; go('docs');
    });
    assert(!(await p.$('[data-a=askDocs]')), 'Knopf bei einzelnem Wort');
    assert(/Suchen, fragen/.test(await p.getAttribute('#dq', 'placeholder')), 'Platzhalter');
    await ev(() => { S.filters.q = 'Wo ist der Mietvertrag?'; render(); });
    await p.click('[data-a=askDocs]');
    await p.waitForSelector('#askOut');
    const tx = await p.textContent('#askOut');
    assert(/31\.03\.2028/.test(tx) && /Mietvertrag Ladenlokal/.test(tx) && /bitte im Beleg prüfen/.test(tx), tx);
    assert(await ev(() => S.ask.ids.length === 1), 'unbekannte/doppelte IDs nicht gefiltert');
    const pr = await ev(() => __askPrompt);
    assert(/miet1 \| Mietvertrag Ladenlokal/.test(pr) && /Vertragsende 2028-03-31/.test(pr) && /Erfinde nichts/.test(pr) && /„Sie“/.test(pr) && !/easy1 \|.*Beispiel/.test(pr), pr.slice(0, 300));
  });
  await check('Frage-Suche: sehr viele Unterlagen → Anfrage bleibt unter der Größengrenze', async () => {
    const n = await ev(() => { const keep = S.docs; S.docs = Array.from({ length: 3000 }, (_, i) => ({ id: 'x' + i, title: 'Beleg ' + i, ocr_text: 'Text '.repeat(200), explanation: 'E '.repeat(200), folder: 'sonstiges' })); const l = askIndex(); S.docs = keep; return [l.length, l.join('\n').length]; });
    assert(n[0] > 50 && n[0] < 3000 && n[1] <= 81000, JSON.stringify(n));
  });
  await check('Frage-Suche: KI-Fehler → Hinweis statt Absturz, Trefferliste bleibt', async () => {
    await ev(() => { S.sample.json = async () => { throw { code: 'rate_limited', message: '' }; }; S.filters.q = 'Wann endet die Versicherung?'; S.ask = null; render(); });
    await p.click('[data-a=askDocs]');
    await p.waitForFunction(() => S.ask && S.ask.error);
    assert(await p.$('#dlist'), 'Trefferliste fehlt');
    await ev(() => { S.filters.q = ''; S.ask = null; });
  });
  await check('Teilen an AppBüro: geteilte Bilder/PDF aus dem Zwischenspeicher werden importiert, Speicher danach leer', async () => {
    const r = await ev(async () => {
      const c = await caches.open('appbuero-share');
      const png = await (await fetch('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')).blob();
      await c.put('/__share/0', new Response(png, { headers: { 'content-type': 'image/png', 'x-name': encodeURIComponent('WhatsApp Bild Größe.png') } }));
      await c.put('/__share/1', new Response(new Blob([]), { headers: { 'content-type': 'image/png', 'x-name': 'leer.png' } }));
      history.replaceState(null, '', location.pathname + '?shared=1');
      const names = []; const orig = importFiles; importFiles = async (fs) => { fs.forEach((f) => names.push(f.name + '|' + f.type + '|' + f.size)); };
      try { await takeShared(); } finally { importFiles = orig; }
      return { names, view: S.view, url: location.search, left: await caches.has('appbuero-share') };
    });
    assert(r.names.length === 1 && /^WhatsApp Bild Größe\.png\|image\/png\|\d+$/.test(r.names[0]) && r.view === 'scan' && r.url === '' && !r.left, JSON.stringify(r));
  });
  await check('Teilen an AppBüro: ohne Dateien → Hinweis, ohne ?shared=1 → nichts', async () => {
    const r = await ev(async () => {
      let called = 0; const orig = importFiles; importFiles = async () => { called++; };
      try { await takeShared(); history.replaceState(null, '', location.pathname + '?shared=1'); await takeShared(); } finally { importFiles = orig; }
      return { called, toast: document.body.textContent.includes('keine Datei') };
    });
    assert(r.called === 0 && r.toast, JSON.stringify(r));
    await ev(() => go('home'));
  });
  await check('Notfall-Mappe: unter „Mehr“ erreichbar, Vorschläge (Vertrag, Versicherung) statt Rechnung, Hinzufügen/Entfernen', async () => {
    await ev(() => {
      S.docs = S.docs.filter((d) => !/^nf/.test(d.id));
      S.docs.unshift({ id: 'nfV', title: 'Betriebshaftpflicht Allianz', folder: 'versicherungen', status: 'done', created_at: nowIso() },
        { id: 'nfR', title: 'Rechnung Büromaterial', folder: 'buchhaltung', status: 'done', created_at: nowIso() },
        { id: 'nfA', title: 'Alter Vertrag', folder: 'versicherungen', archived: true, created_at: nowIso() });
      S.hubQ = ''; go('more');
    });
    assert(/Notfall-Mappe/.test(await p.textContent('#main')), 'Eintrag unter Mehr fehlt');
    await p.click('[data-go=notfall]');
    let tx = await p.textContent('#main');
    assert(/Betriebshaftpflicht/.test(tx) && /Mietvertrag Ladenlokal/.test(tx) && !/Büromaterial/.test(tx) && !/Alter Vertrag/.test(tx) && !(await p.$('[data-a=nfShare]')), tx.slice(0, 400));
    await p.click('[data-a=nfToggle][data-v=nfV]');
    await p.waitForFunction(() => /1 Unterlage in der Mappe/.test(document.querySelector('#main').textContent));
    tx = await p.textContent('#main');
    assert(/noch nicht eingerichtet/.test(tx) || (await p.$('[data-a=nfShare]')), 'ohne Server weder Knopf noch Hinweis');
    await p.click('[data-a=nfToggle][data-v=nfV]');
    await p.waitForFunction(() => !getDoc('nfV').emergency);
    await p.click('[data-a=nfToggle][data-v=nfV]'); await p.waitForFunction(() => getDoc('nfV').emergency === true);
  });
  await check('Notfall-Mappe: Freigabe verschlüsselt mit eigenem Text, ZIP nach Ordnern, Steuerberater-Vermerk bleibt unberührt', async () => {
    const r = await ev(async () => {
      let up = null; const H0 = window.APPBUERO_HOST;
      window.APPBUERO_HOST = Object.assign({}, H0 || {}, { siteUrl: 'https://x/index.html', share: { create: async (o) => { up = o; return { id: 'abc' }; }, list: async () => [], revoke: async () => {} } });
      const origFile = docFile; docFile = async (d) => new File(['inhalt-' + d.id], d.id + '.pdf', { type: 'application/pdf' });
      try {
        render(); await new Promise((q) => setTimeout(q, 30));
        document.querySelector('[data-a=nfShare]').click(); await new Promise((q) => setTimeout(q, 30));
        const title = document.querySelector('#shT').textContent;
        document.querySelector('[data-a=shMake]').click();
        for (let i = 0; i < 100 && !(S.sh && S.sh.result); i++) await new Promise((q) => setTimeout(q, 50));
        const z = await JSZip.loadAsync(await nfZip(nfDocs()));
        const res = { title, result: S.sh.result, upName: up && up.filename, enc: up && up.blob.size, names: Object.keys(z.files), csv: await z.file('Uebersicht.csv').async('string'), sent: getDoc('nfV').advisor_sent_at || null, text: document.querySelector('#layer').textContent };
        S.sh = null; shModal(); return res;
      } finally { docFile = origFile; window.APPBUERO_HOST = H0; }
    });
    assert(r.title === 'Notfall-Mappe freigeben' && /^Notfall-Mappe_/.test(r.upName) && r.enc > 30 && /^[A-HJ-NP-Z2-9]{8}$/.test(r.result.code) && /freigabe\.html#abc\./.test(r.result.link), JSON.stringify(r).slice(0, 300));
    assert(r.names.includes('Versicherungen/nfV.pdf') || r.names.some((n) => /\/nfV\.pdf$/.test(n)), JSON.stringify(r.names));
    assert(/Betriebshaftpflicht/.test(r.csv) && r.sent === null, 'CSV oder Steuerberater-Vermerk falsch');
  });
  await check('Text einfügen: Frage auf der Scan-Seite, Text wird zur Seite, danach „Mit KI auswerten“', async () => {
    await ev(async () => { S.scan = null; go('scan'); });
    await p.waitForSelector('#txtBox');
    assert(/als E-Mail-Text bekommen/.test(await p.textContent('#txtBox summary')), 'Frage fehlt');
    await p.click('#txtBox summary');
    await p.click('[data-a=textAdd]');
    assert(await ev(() => S.scan.items.length === 0), 'leerer Text wurde übernommen');
    await p.fill('#txtIn', 'Sehr geehrte Damen und Herren,\n\nbitte zahlen Sie bis 15.12.2026 den Betrag von 120,00 € auf IBAN DE89370400440532013000.\n\nMit freundlichen Grüßen\nFinanzamt Köln');
    await p.click('[data-a=textAdd]');
    await p.waitForFunction(() => S.scan.items.length === 1 && !S.busy);
    const it = await ev(() => S.scan.items[0]);
    assert(it.kind === 'page' && it.name === 'Eingefügter Text' && /^data:image\/jpeg/.test(it.thumb), JSON.stringify(it).slice(0, 200));
    assert(await p.$('[data-a=finishAnalyze]'), 'Weiter-Knopf fehlt');
  });
  await check('Text einfügen: langer Text → mehrere Seiten, lange Wörter umbrochen, Arabisch von rechts', async () => {
    const r = await ev(() => {
      const long = Array.from({ length: 200 }, (_, i) => 'Zeile ' + i + ' mit etwas Text, damit umgebrochen wird. ').join('\n');
      const a = textToCanvases(long).length, b = textToCanvases('https://' + 'x'.repeat(500)).length, c = textToCanvases('مرحبا بكم في المكتب').length;
      return [a, b, c];
    });
    assert(r[0] >= 4 && r[1] === 1 && r[2] === 1, JSON.stringify(r));
    await ev(() => { S.scan.items = []; go('home'); });
  });
  await check('Keine Fehler im Browser', async () => assert(!errors.length, errors.join(' | ').slice(0, 300)));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
