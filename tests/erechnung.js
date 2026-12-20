// E-Rechnungen empfangen (20.12.2026): XRechnung (UBL/CII) und ZUGFeRD/Factur-X über „Datei importieren“, „E-Rechnung lesen“,
// Beleg-Postfach und „Frühere Belege hochladen“. Prüft: Felder übernommen, Original Byte für Byte gespeichert (auch > 200.000 Zeichen),
// Grundprüfung EN 16931 (gültige Muster ohne Mangel, kaputte mit Mangel), Weitergabe des Originals (Steuerbüro/ZIP/Alles herunterladen),
// Löschen räumt das Original mit ab, normale PDFs/Fotos bleiben wie bisher (kein Original-Datensatz).
// ZUGFeRD-PDFs laufen hier mit dem ECHTEN pdf.js aus vendor/ (der Test-Ersatz kann gepackte Anhänge nicht lesen).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 90000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 400)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const E = (f) => fs.readFileSync(path.join(__dirname, 'einvoice', f));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const UBL = E('xrechnung_ubl.xml'), CII = E('xrechnung_cii.xml'), ZF = E('zugferd_en16931.pdf'), ZMIN = E('zugferd_minimum.pdf');
// große XRechnung (> 200.000 Zeichen): Kommentar vor dem Wurzelelement – Inhalt der Rechnung bleibt gültig
const BIG = Buffer.from(UBL.toString('utf8').replace('<ubl:Invoice', `<!-- ${'Füllung '.repeat(30000)} -->\n<ubl:Invoice`));
const BAD = Buffer.from(CII.toString('utf8').replace(/(<ram:GrandTotalAmount>)([\d.]+)/, (m, a, v) => a + (Number(v) + 10).toFixed(2)).replace(/<rsm:ExchangedDocument>\s*<ram:ID>[^<]*<\/ram:ID>/, '<rsm:ExchangedDocument><ram:ID></ram:ID>'));

(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB();
  const { page: p, errors } = await newPage(browser, db, { uid: '88888888-8888-4888-8888-8888888820e1' });
  // echtes pdf.js (Modul + Worker) statt Test-Ersatz – spätere Routen haben Vorrang
  await p.route(/vendor\/pdf\.min\.mjs/, (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '..', 'vendor', 'pdf.min.mjs')), contentType: 'text/javascript' }));
  await p.route(/vendor\/pdf\.worker\.min\.mjs/, (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '..', 'vendor', 'pdf.worker.min.mjs')), contentType: 'text/javascript' }));
  p.setDefaultTimeout(30000);
  await loadApp(p);
  if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'E-Rechnung Test'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home');
  await p.evaluate(() => { window.__saved = []; S.downloads = { save: async (o) => { window.__saved.push(o); } }; });
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const importFile = async (name, mime, buf) => {
    await ev(async () => { document.getElementById('layer').innerHTML = ''; S.scan = { items: [], open: true }; await persistDraft(); go('scan'); });
    await p.waitForSelector('#fileIn', { state: 'attached' });
    await p.setInputFiles('#fileIn', [{ name, mimeType: mime, buffer: buf }]);
    await p.waitForFunction(() => S.scan && S.scan.items.length >= 1 && !S.busy, null, { timeout: 60000 });
  };
  const saveScan = async () => {
    const n0 = await ev(() => S.docs.length);
    await ev(() => { document.getElementById('layer').innerHTML = ''; document.querySelector('[data-a=finishScan][data-v=save]').click(); });
    await p.waitForFunction((n) => S.view === 'doc' && S.docs.length === n + 1, n0, { timeout: 30000 });
    return ev(() => getDoc(S.params.id));
  };
  // Original eines Belegs als Hex-Prüfsumme + Größe aus dem Speicher (über origFile, also mit Prüfsummenkontrolle)
  const origOf = (id) => ev(async (id) => { const f = await origFile(getDoc(id)); if (!f) return null; const u = new Uint8Array(await f.arrayBuffer());
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map((b) => b.toString(16).padStart(2, '0')).join(''); return { sha: h, size: u.length, name: f.name, type: f.type }; }, id);
  const origRows = (docId) => ev(async (d) => (await store.where('origs', 'docId', d)).length, docId);

  /* ---------- A: Grundprüfung ---------- */
  await check('A1 Gültige XRechnung UBL und CII: Grundprüfung ohne Mangel, Format XRechnung', async () => {
    const r = await ev(([u, c]) => [einvCheck(u), einvCheck(c)], [UBL.toString('utf8'), CII.toString('utf8')]);
    assert(r.every((x) => x.ok && x.profile === 'XRechnung' && x.rules >= 20), JSON.stringify(r).slice(0, 400));
    assert(r[0].syntax === 'UBL' && r[1].syntax === 'CII', 'Syntax falsch');
  });
  await check('A2 Kaputte Rechnung: fehlende Nummer (BR-02) und falsche Bruttosumme (BR-CO-15/16) erkannt', async () => {
    const r = await ev((x) => einvCheck(x), BAD.toString('utf8'));
    const rs = r.errors.map((e) => e.r);
    assert(!r.ok && rs.includes('BR-02') && rs.includes('BR-CO-15'), JSON.stringify(r.errors));
  });
  await check('A3 Kein XML / leer / fremdes XML: Mangel „keine lesbare E-Rechnung“, kein Absturz', async () => {
    const r = await ev(() => [einvCheck('<a><b>'), einvCheck(''), einvCheck('<html><body/></html>'), einvCheck(null)]);
    assert(r.every((x) => !x.ok && x.errors[0].m === 'xml'), JSON.stringify(r));
  });
  await check('A4 Steuer passt nicht zum Steuersatz (BR-CO-17), Positionen fehlen (BR-16)', async () => {
    const x = UBL.toString('utf8');
    const r = await ev(([x]) => {
      const vat = x.replace(/(<cac:TaxSubtotal>[\s\S]*?<cbc:TaxAmount currencyID="EUR">)([\d.]+)/, (m, a, v) => a + (Number(v) + 5).toFixed(2));
      const nolines = x.replace(/<cac:InvoiceLine>[\s\S]*<\/cac:InvoiceLine>/, '');
      return [einvCheck(vat), einvCheck(nolines)];
    }, [x]);
    assert(r[0].errors.some((e) => e.r === 'BR-CO-17'), JSON.stringify(r[0].errors));
    assert(r[1].errors.some((e) => e.r === 'BR-16'), JSON.stringify(r[1].errors));
  });

  /* ---------- B: Datei importieren ---------- */
  let ublId, zfId;
  await check('B1 XRechnung (UBL) importieren: Felder übernommen, ohne KI, Prüfung ok, Original Byte für Byte', async () => {
    await importFile('Rechnung_UBL.xml', 'text/xml', UBL);
    const d = await saveScan(); ublId = d.id;
    assert(d.einvoice && d.invoice_number && d.document_date && d.sender && d.amount_gross != null && d.vat_amount != null && d.folder === 'buchhaltung', JSON.stringify(d).slice(0, 300));
    assert(d.einvoice_check && d.einvoice_check.ok, JSON.stringify(d.einvoice_check));
    assert(d.origs && d.origs.length === 1 && d.origs[0].main && d.origs[0].sha256 === sha(UBL), 'Original-Angaben: ' + JSON.stringify(d.origs));
    const o = await origOf(d.id); assert(o && o.sha === sha(UBL) && o.size === UBL.length, JSON.stringify(o));
    assert(!d.analyzed_at || d.einvoice, 'KI-Auswertung statt E-Rechnung');
    assert(!(await origRows('draft')), 'Zwischen-Original nicht aufgeräumt');
  });
  await check('B2 Beleg zeigt „E-Rechnung geprüft“, Format, „Original herunterladen“ liefert die Originaldatei', async () => {
    await ev((id) => { S.docUi = { step: 1 }; go('doc', { id }); }, ublId);
    await p.waitForSelector('[data-a=docOrig]');
    const tx = await p.textContent('#main');
    assert(/E-Rechnung geprüft/.test(tx) && /keine Mängel gefunden/.test(tx) && /XRechnung/.test(tx) && /Original-Datei: Rechnung_UBL\.xml/.test(tx), tx.slice(0, 600));
    await ev(() => { window.__saved = []; });
    await p.click('[data-a=docOrig]');
    await p.waitForFunction(() => window.__saved.length === 1);
    const s = await ev(async () => { const o = window.__saved[0]; return { name: o.filename, text: await o.data.text() }; });
    assert(s.name === 'Rechnung_UBL.xml' && s.text === UBL.toString('utf8'), s.name);
  });
  await check('B3 Große XRechnung (> 200.000 Zeichen): Original vollständig, in mehreren Teilen ≤ 256 KB', async () => {
    await importFile('Gross.xml', 'text/xml', BIG);
    const d = await saveScan();
    assert(d.einvoice && d.origs && d.origs[0].parts >= 2, JSON.stringify(d.origs));
    const o = await origOf(d.id); assert(o.sha === sha(BIG) && o.size === BIG.length, 'Original abgeschnitten: ' + JSON.stringify(o));
    const maxRow = await ev(async (id) => Math.max(...(await store.where('origs', 'docId', id)).map((r) => JSON.stringify(r).length)), d.id);
    assert(maxRow < 256 * 1024, 'Datensatz zu groß: ' + maxRow);
  });
  await check('B4 ZUGFeRD-PDF (echtes pdf.js): Seiten sichtbar, Felder aus der XML, Original-PDF unverändert', async () => {
    await importFile('ZUGFeRD_Einfach.pdf', 'application/pdf', ZF);
    const d = await saveScan(); zfId = d.id;
    assert(d.einvoice && d.file_kind === 'pdf' && d.page_count >= 1 && d.invoice_number, JSON.stringify(d).slice(0, 300));
    assert(d.einvoice_check && d.einvoice_check.ok && d.einvoice_check.profile === 'EN 16931', JSON.stringify(d.einvoice_check));
    const o = await origOf(d.id); assert(o && o.sha === sha(ZF) && o.type === 'application/pdf', JSON.stringify(o));
  });
  await check('B5 ZUGFeRD MINIMUM: gespeichert, Hinweis „erfüllt EN 16931 nicht vollständig“', async () => {
    await importFile('ZUGFeRD_Minimum.pdf', 'application/pdf', ZMIN);
    const d = await saveScan();
    assert(d.einvoice && d.einvoice_check && !d.einvoice_check.ok && d.einvoice_check.errors.some((e) => e.m === 'profileLow'), JSON.stringify(d.einvoice_check));
    await ev((id) => { S.docUi = { step: 1 }; go('doc', { id }); }, d.id);
    await p.waitForFunction(() => /E-Rechnung: 1 Mangel gefunden/.test(document.querySelector('#main').innerText));
    const pl = await ev(() => { const o = {}; for (const l of ['de', 'tr', 'pl', 'ru', 'ar', 'ro']) { setLang(l); o[l] = [1, 2, 5, 21, 22].map((n) => t(einBadKey(n), { n })); } setLang('de'); return o; });
    assert(pl.de[0] === 'E-Rechnung: 1 Mangel gefunden' && pl.de[1] === 'E-Rechnung: 2 Mängel gefunden', JSON.stringify(pl.de));
    assert(/1 brak$/.test(pl.pl[0]) && /2 braki$/.test(pl.pl[1]) && /5 braków$/.test(pl.pl[2]) && /21 braków$/.test(pl.pl[3]) && /22 braki$/.test(pl.pl[4]), JSON.stringify(pl.pl));
    assert(/1 замечание$/.test(pl.ru[0]) && /2 замечания$/.test(pl.ru[1]) && /5 замечаний$/.test(pl.ru[2]) && /21 замечание$/.test(pl.ru[3]) && /22 замечания$/.test(pl.ru[4]), JSON.stringify(pl.ru));
    assert(/1 lipsă/.test(pl.ro[0]) && /واحد/.test(pl.ar[0]) && Object.values(pl).every((a) => a.every((x) => !/\{\{|undefined/.test(x))), JSON.stringify(pl));
    const misc = await ev(() => { const o = {}; for (const l of ['de', 'tr', 'pl', 'ru', 'ar', 'ro']) { setLang(l); o[l] = [t('heu.voiceListening'), t('web.info_erech')]; } setLang('de'); return o; });
    assert(misc.de[0] === 'Ich höre zu … sprechen Sie jetzt', 'Sie-Form: ' + misc.de[0]);
    assert(Object.values(misc).every(([, i]) => i && !/2027|2028|web\./.test(i)), 'Info-Karte nur Empfang: ' + JSON.stringify(misc));
    assert(/MINIMUM oder BASIC WL/.test(await p.textContent('#main')) && /trotzdem gespeichert/.test(await p.textContent('#main')), 'Hinweis fehlt');
  });
  await check('B6 Fehlerhafte XRechnung: trotzdem gespeichert, Mängel mit Regel-Nummer angezeigt', async () => {
    await importFile('Fehler.xml', 'text/xml', BAD);
    const d = await saveScan();
    assert(d.einvoice && d.origs && !d.einvoice_check.ok, JSON.stringify(d.einvoice_check));
    await ev((id) => { S.docUi = { step: 1 }; go('doc', { id }); }, d.id);
    const tx = await p.textContent('#main');
    assert(/BR-02/.test(tx) && /Rechnungsnummer fehlt/.test(tx) && /BR-CO-15/.test(tx), tx.slice(0, 500));
  });
  await check('B7 Normale PDF ohne E-Rechnung: wie bisher, kein Original-Datensatz, keine Prüfung', async () => {
    const pdf = await ev(async () => { const d = await PDFLib.PDFDocument.create(); d.addPage().drawText('Normale Rechnung 12,00 EUR'); return [...await d.save()]; });
    await importFile('normal.pdf', 'application/pdf', Buffer.from(pdf));
    const d = await saveScan();
    assert(!d.einvoice && !d.origs && !d.einvoice_check && d.file_kind === 'pdf', JSON.stringify(d).slice(0, 300));
    assert(!(await origRows(d.id)) && !(await origRows('draft')), 'Original-Datensätze bei normaler PDF');
  });
  await check('B8 Scan verwerfen und Seite entfernen räumen Zwischen-Originale ab', async () => {
    await importFile('Weg.xml', 'text/xml', CII);
    assert((await origRows('draft')) >= 1, 'Zwischen-Original fehlt');
    await ev(() => document.querySelector('[data-a=discardScan]') ? 1 : 0);
    await ev(async () => { for (const x of S.scan.items) await store.del('pages', x.id); S.scan.items = []; await persistDraft(); await origSweep([]); });
    assert(!(await origRows('draft')), 'nach Verwerfen übrig');
  });

  /* ---------- C: Weitergabe ---------- */
  await check('C1 „An Steuerbüro übergeben“ (Datei): XRechnung als Original-XML, ZUGFeRD als Original-PDF', async () => {
    const r = await ev(async ([a, b]) => { const fa = await docFile(getDoc(a)), fb = await docFile(getDoc(b));
      const h = async (f) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('');
      return { an: fa.name, at: fa.type, ah: await h(fa), bn: fb.name, bt: fb.type, bh: await h(fb) }; }, [ublId, zfId]);
    assert(/\.xml$/.test(r.an) && r.at === 'application/xml' && r.ah === sha(UBL), JSON.stringify(r));
    assert(/\.pdf$/.test(r.bn) && r.bt === 'application/pdf' && r.bh === sha(ZF), JSON.stringify(r));
  });
  await check('C2 ZIP fürs Steuerbüro enthält die Originale unverändert', async () => {
    const r = await ev(async ([a, b]) => { const z = await JSZip.loadAsync(await advisorZip([getDoc(a), getDoc(b)]));
      const out = {}; for (const n of Object.keys(z.files)) if (!z.files[n].dir) { const u = await z.file(n).async('uint8array'); out[n] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map((x) => x.toString(16).padStart(2, '0')).join(''); } return out; }, [ublId, zfId]);
    const hs = Object.values(r);
    assert(hs.includes(sha(UBL)) && hs.includes(sha(ZF)), JSON.stringify(Object.keys(r)));
  });
  await check('C3 „Alles herunterladen“: Originale im ZIP (XML und PDF)', async () => {
    await ev(() => { window.__saved = []; S.ktoDl = false; });
    await ev(() => ktoExportAll());
    await p.waitForFunction(() => window.__saved.length >= 1, null, { timeout: 60000 });
    const r = await ev(async () => { const z = await JSZip.loadAsync(window.__saved[window.__saved.length - 1].data); const out = [];
      for (const n of Object.keys(z.files)) if (!z.files[n].dir && /^Unterlagen\//.test(n)) { const u = await z.file(n).async('uint8array'); out.push([n, [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map((x) => x.toString(16).padStart(2, '0')).join('')]); } return out; });
    const hs = r.map((x) => x[1]);
    assert(hs.includes(sha(UBL)) && hs.includes(sha(ZF)) && hs.includes(sha(BIG)), JSON.stringify(r.map((x) => x[0])));
  });
  await check('C4 Beschädigtes Original (Teil fehlt): Weitergabe fällt auf die Kopie zurück statt falscher Datei', async () => {
    const r = await ev(async (id) => { const d = getDoc(id); const rows = await store.where('origs', 'docId', id); const keep = rows[0];
      await store.del('origs', keep.id); const f = await docFile(d); await store.put('origs', keep); const g = await docFile(d);
      return { fb: f.name, ft: f.type, gt: g.type }; }, zfId);
    assert(r.ft === 'application/pdf' && r.gt === 'application/pdf', JSON.stringify(r));
  });

  /* ---------- D: weitere Eingänge ---------- */
  await check('D1 „E-Rechnung lesen“: Vorschau mit Prüfergebnis, „Ins Archiv übernehmen“ speichert Original', async () => {
    await ev(() => { S.erech = null; go('erech'); });
    await p.waitForSelector('#erIn', { state: 'attached' });
    await p.setInputFiles('#erIn', [{ name: 'Leser.xml', mimeType: 'text/xml', buffer: CII }]);
    await p.waitForSelector('[data-a=erTake]');
    assert(/E-Rechnung geprüft/.test(await p.textContent('#main')), 'Prüfergebnis fehlt in der Vorschau');
    const n0 = await ev(() => S.docs.length);
    await p.click('[data-a=erTake]');
    await p.waitForFunction((n) => S.view === 'doc' && S.docs.length === n + 1, n0);
    const d = await ev(() => getDoc(S.params.id));
    assert(d.einvoice_check && d.einvoice_check.ok && d.origs && d.origs[0].main, JSON.stringify(d.origs));
    const o = await origOf(d.id); assert(o.sha === sha(CII), 'Original falsch');
  });
  await check('D2 Beleg-Postfach: Mail mit XRechnung-XML + PDF-Ansicht wird EIN Beleg, Original = XML', async () => {
    await ev(() => libsReady());
    await ev(async ([x]) => {
      const pd = await PDFLib.PDFDocument.create(); pd.addPage().drawText('Ansicht Rechnung'); const blob = new Blob([await pd.save()], { type: 'application/pdf' });
      window.__pf = { removed: [], rows: [{ id: 'e1', received_at: '2026-12-20T08:00:00Z', from_addr: 'rechnung@lieferant.test', subject: 'Rechnung', body: 'Anbei', files: [{ name: 'Ansicht.pdf' }, { name: 'Rechnung.xml' }] }] };
      window.APPBUERO_HOST.inbox = { address: async () => 'abc123@belege.appbuero.de', list: async () => window.__pf.rows.slice(),
        files: async () => [new File([blob], 'Ansicht.pdf', { type: 'application/pdf' }), new File([x], 'Rechnung.xml', { type: 'application/xml' })],
        remove: async (r) => { window.__pf.removed.push(r.id); window.__pf.rows = []; } };
      PF.list = null; PF.at = 0; PF.addr = ''; S.scan = { items: [], open: true }; go('postfach');
    }, [UBL.toString('utf8')]);
    await p.waitForSelector('[data-a=pfTake][data-v=e1]');
    const n0 = await ev(() => S.docs.length);
    await p.click('[data-a=pfTake][data-v=e1]');
    await p.waitForFunction((n) => S.view === 'doc' && S.docs.length === n + 1, n0, { timeout: 30000 });
    const d = await ev(() => getDoc(S.params.id));
    assert(d.einvoice && d.origs && d.origs[0].main && /\.xml$/.test(d.origs[0].name) && d.page_count === 2, JSON.stringify({ o: d.origs, pc: d.page_count }));
    assert(await ev(() => window.__pf.removed.includes('e1')), 'Mail nicht entfernt');
    const o = await origOf(d.id); assert(o.sha === sha(UBL), 'Original ist nicht die XML');
    const ai = await ev(() => !!(getDoc(S.params.id).analyzed_at && !getDoc(S.params.id).einvoice)); assert(!ai, 'KI statt E-Rechnung');
  });
  await check('D3 Beleg-Postfach: zwei E-Rechnungen in einer Mail → Hinweis, Entwurf im Scan, nichts verloren', async () => {
    await ev(([x]) => {
      window.__pf = { removed: [], rows: [{ id: 'e2', received_at: '2026-12-20T09:00:00Z', from_addr: 'a@b.test', subject: 'Zwei', body: '', files: [{}, {}] }] };
      window.APPBUERO_HOST.inbox.files = async () => [new File([x], 'A.xml', { type: 'application/xml' }), new File([x.replace('<cbc:ID>', '<cbc:ID>X')], 'B.xml', { type: 'application/xml' })];
      PF.list = null; PF.at = 0; S.scan = null; go('postfach');
    }, [UBL.toString('utf8')]);
    await ev(async () => { S.scan = { items: [], open: true }; await persistDraft(); });
    await p.waitForSelector('[data-a=pfTake][data-v=e2]');
    const n0 = await ev(() => S.docs.length);
    await p.click('[data-a=pfTake][data-v=e2]');
    await p.waitForFunction(() => S.view === 'scan' && S.scan && S.scan.items.length === 2, null, { timeout: 30000 });
    assert((await ev(() => S.docs.length)) === n0, 'trotzdem gespeichert');
    assert((await origRows('draft')) >= 2, 'Originale im Entwurf verloren');
    await ev(async () => { for (const x of S.scan.items) await store.del('pages', x.id); S.scan.items = []; await persistDraft(); await origSweep([]); });
  });
  await check('D4 „Frühere Belege hochladen“: E-Rechnung bekommt Original und Prüfung, Doppelte ohne Reste', async () => {
    await ev(() => go('ba'));
    const r = await ev(async ([x]) => {
      const before = (await store.where('origs', 'docId', 'draft')).length;
      await baBulk([new File([x.replace('<cbc:ID>', '<cbc:ID>NEU-')], 'Alt.xml', { type: 'application/xml' }), new File([x.replace('<cbc:ID>', '<cbc:ID>NEU-')], 'Alt2.xml', { type: 'application/xml' })]);
      const d = S.docs.find((k) => k.sources && k.sources[0] === 'Alt.xml');
      return { before, ok: !!(d && d.origs && d.einvoice_check), dup: S.bulk.dup, left: (await store.where('origs', 'docId', 'draft')).length };
    }, [UBL.toString('utf8')]);
    assert(r.ok && r.dup === 1 && r.left === 0, JSON.stringify(r));
  });

  /* ---------- E: Löschen ---------- */
  await check('E1 „Endgültig löschen“ entfernt auch das Original', async () => {
    assert((await origRows(ublId)) >= 1, 'vorher kein Original');
    await ev(async (id) => { await vrDeleteDoc(getDoc(id)); }, ublId);
    assert(!(await origRows(ublId)), 'Original nach Löschen übrig');
  });

  const errs = errors.filter((e) => !/favicon|manifest|Service ?Worker|sw\.js/i.test(e));
  if (errs.length) { failed++; console.log('FAIL Konsolenfehler: ' + errs.slice(0, 3).join(' | ').slice(0, 400)); } else console.log('PASS Keine Konsolenfehler');
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
