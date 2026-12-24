// Inventar-Vorschlag bei E-Rechnungen ohne KI (Dogan 24.12.2026): Regeln, Karte mit Häkchen, KI nur auf Knopfdruck.
const { KvStore, newPage, loadApp, chromium } = require('./siteharness');
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const UBL = fs.readFileSync(path.join(__dirname, 'einvoice', 'xrechnung_ubl.xml'), 'utf8');
const line = (n, qty, unit, net, i) => `<cac:InvoiceLine><cbc:ID>${i + 1}</cbc:ID><cbc:InvoicedQuantity unitCode="${unit}">${qty}</cbc:InvoicedQuantity><cbc:LineExtensionAmount currencyID="EUR">${net}</cbc:LineExtensionAmount><cac:Item><cbc:Name>${n}</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item><cac:Price><cbc:PriceAmount currencyID="EUR">${net / qty}</cbc:PriceAmount></cac:Price></cac:InvoiceLine>`;
const bill = (nr, L) => UBL.replace('>123456XX<', `>${nr}<`).replace(/<cac:InvoiceLine>[\s\S]*<\/cac:InvoiceLine>/, () => L.map((x, i) => line(...x, i)).join(''));
// [Name, Menge, Einheit, Netto gesamt, erwartet: 1 = angehakt, 0 = Vorschlag ohne Häkchen, null = kein Vorschlag]
const CASES = [
  ['Laptop Lenovo ThinkPad E16', 1, 'C62', 899, 1], ['HP LaserJet Drucker', 1, 'H87', 189, 1], ['Bürostuhl ergonomisch', 2, 'C62', 200, 1], ['Kaffeevollautomat', 1, 'EA', 1200, 1], ['Bohrmaschine Bosch', 1, 'C62', 99, 1],
  ['Kühlschränke', 2, 'C62', 900, 1], ['Mini-PC Intel NUC', 1, 'C62', 450, 1], ['E-Bike Cargo', 1, 'C62', 3500, 1], ['Laptop mit Netzteil', 1, 'C62', 700, 1], ['Registrierkasse', 1, 'C62', 800, 1], ['Steckregal', 1, '', 60, 1],
  ['Art. 48213 Pro X', 1, 'C62', 780, 0], ['Laptop Klassensatz', 25, 'C62', 20000, 0],
  ['Druckerpatrone schwarz', 5, 'C62', 100, null], ['Toner für HP Drucker', 1, 'C62', 260, null], ['Laptoptasche', 1, 'C62', 40, null], ['Tasche für Laptop', 1, 'C62', 300, null], ['Kopierpapier A4', 10, 'XPK', 60, null], ['Miete Kaffeemaschine', 1, 'C62', 300, null],
  ['Wartung Klimaanlage', 1, 'C62', 400, null], ['Reparatur Laptop', 1, 'C62', 350, null], ['Beratung', 8, 'HUR', 960, null], ['Strom', 3200, 'KWH', 1100, null], ['Softwarelizenz Jahr', 1, 'C62', 600, null], ['Versandkosten', 1, 'C62', 300, null], ['Leasingrate PKW', 1, 'MON', 399, null],
  ['Mehl 25 kg', 4, 'C62', 80, null], ['Automatisch sortierte Schrauben', 100, 'C62', 20, null], ['USB-Maus', 1, 'C62', 19, null], ['Laptop Rückgabe', 1, 'C62', -500, null], ['Bildschirmreiniger', 1, 'C62', 25, null], ['Spülmaschinensalz', 2, 'C62', 50, null], ['Handyvertrag', 1, 'C62', 480, null], ['Smartphone gratis', 1, 'C62', 0, null],
];
(async () => {
  const b = await chromium.launch(); const { page: p, errors } = await newPage(b, new KvStore(), { uid: '77777777-7777-4777-8777-777777771225' }); p.setDefaultTimeout(12000);
  const ev = (f, a) => p.evaluate(f, a), settle = async () => { await p.waitForTimeout(80); await p.waitForFunction(() => !window.__pending).catch(() => {}); };
  const check = async (n, f) => { try { await f(); } catch (e) { ok(false, n + ' – ' + String(e.message).split('\n')[0]); } };
  await loadApp(p);
  await ev(async () => { S.profile = { company_name: 'QA Inventar', industry: 'friseur', language: 'de', bundesland: 'NW', created_at: nowIso() }; await store.setProfile(S.profile); window.__ai = 0; S.sample = Object.assign(async () => { window.__ai++; return ''; }, { json: async () => { window.__ai++; return { docs: [] }; } }); go('home'); });
  const save = async (nr, L) => {
    await ev(async () => { document.getElementById('layer').innerHTML = ''; S.scan = { items: [], open: true }; await persistDraft(); go('scan'); }); await p.waitForSelector('#fileIn', { state: 'attached' });
    await p.setInputFiles('#fileIn', [{ name: nr + '.xml', mimeType: 'application/xml', buffer: Buffer.from(bill(nr, L)) }]); await p.waitForFunction(() => S.scan && S.scan.items.length === 1 && !S.busy);
    const n = await ev(() => S.docs.length); await ev(() => { document.getElementById('layer').innerHTML = ''; document.querySelector('[data-a=finishScan][data-v=save]').click(); }); await p.waitForFunction((k) => S.view === 'doc' && S.docs.length === k + 1, n); await settle(); return ev(() => S.params.id); };
  await check('Regeln', async () => {
    const r = await ev(([C, x]) => C.map((c, i) => { const g = invRules({ lines: [parseEInvoice(x[i]).lines[0]] }, false)[0]; return g ? (g.on ? 1 : 0) : null; }), [CASES, CASES.map((c, i) => bill('R' + i, [c.slice(0, 4)]))]);
    CASES.forEach((c, i) => ok(r[i] === c[4], `Regel „${c[0]}“ → ${c[4] === null ? 'kein Vorschlag' : c[4] ? 'Vorschlag mit Häkchen' : 'Vorschlag ohne Häkchen'}${r[i] === c[4] ? '' : ' (ist ' + r[i] + ')'}`));
    ok(await ev(() => invRules({ lines: [{ name: 'Goldring 585', qty: 1, net: 900, unit: 'C62' }] }, true).length === 0 && invRules({ lines: [{ name: 'Goldring 585', qty: 1, net: 900, unit: 'C62' }] }, false).length === 1 && invRules({ lines: [{ name: 'Laptop', qty: 1, net: 900 }] }, true).length === 1), 'Handelsbetrieb: teure Ware ohne Gerätewort wird nicht vorgeschlagen, Laptop schon');
    ok(await ev(() => { const r = invRules({ lines: [{ name: 'Stuhl', qty: 2, net: 200 }, { name: 'Stuhl', qty: 1, net: 100 }, { name: 'Stuhl', qty: 1, net: 150 }] }, false); return r.length === 2 && r[0].quantity === 3 && r[1].name === 'Stuhl (2)'; }), 'Gleiche Positionen zusammengefasst, anderer Preis bleibt getrennt');
    const lost = await ev(() => IR_WORDS.flatMap(([, , re]) => [...re.source.matchAll(/[a-z]{2,}/g)].map((m) => m[0])).filter((w) => !['en', 'er', 'es', 'tische'].includes(w) && !invRules({ lines: [{ name: w, qty: 1, net: 500 }] }, true).length));
    ok(!lost.length, 'Jedes Gerätewort wird auch wirklich vorgeschlagen ' + lost.join(', '));
    ok(await ev(() => invRules(null, false).length === 0 && invRules({ lines: [{}] }, false).length === 0 && invRules({ lines: [{ name: 'Laptop', qty: 0, net: 5 }] }, false).length === 0), 'Leere und unsinnige Positionen → nichts, kein Fehler');
  });
  await check('Karte', async () => {
    const id = await save('INV-1', [['Laptop Lenovo', 1, 'C62', 899], ['Art. 48213 Pro X', 2, 'C62', 600], ['Kopierpapier', 5, 'C62', 25]]);
    const tx = await p.textContent('#invEin'); const box = await ev(() => [...document.querySelectorAll('#invEin input')].map((x) => x.checked));
    ok(/Das könnte in Ihr Inventar gehören/.test(tx) && /Laptop Lenovo/.test(tx) && /2 × Art\. 48213/.test(tx) && !/Kopierpapier/.test(tx) && box.join() === 'true,false', 'Karte nach dem Speichern: Laptop angehakt, unklarer Artikel nicht, Papier fehlt');
    ok(/Mit KI prüfen/.test(tx) && (await ev(() => window.__ai)) === 0 && (await ev(() => S.assets.length)) === 0, 'Kein KI-Aufruf, nichts ungefragt eingetragen');
    await p.click('#invEin input >> nth=1'); await ev(() => render()); await settle(); ok((await ev(() => [...document.querySelectorAll('#invEin input')].map((x) => x.checked).join())) === 'true,true', 'Häkchen bleiben beim Neuzeichnen');
    await p.click('[data-a=irTake]'); await p.waitForFunction(() => S.assets.length === 2); await settle();
    const as = await ev((i) => S.assets.map((x) => [x.name, x.category, x.quantity, x.unit_price_net, x.purchase_date === getDoc(i).document_date, x.doc_ids[0] === i, x.electrical].join('|')).sort(), id);
    ok(as[0] === 'Art. 48213 Pro X|sonstiges|2|300|true|true|false' && as[1] === 'Laptop Lenovo|it|1|899|true|true|true', 'Name, Art, Menge, Preis, Kaufdatum und Beleg eingetragen: ' + as.join(' ; '));
    ok(!(await p.$('#invEin')) && /Ins Inventar übernommen/.test(await p.textContent('#main')) && (await ev(() => window.__ai)) === 0, 'Danach keine Nachfrage mehr, 0 KI-Aufrufe');
  });
  await check('Ablehnen', async () => {
    await save('INV-2', [['Drucker Brother', 1, 'C62', 150]]); await p.click('#invEin input'); await p.click('[data-a=irTake]'); await settle(); ok((await ev(() => S.assets.length)) === 2 && !!(await p.$('#invEin')), 'Nichts angehakt → Hinweis, nichts übernommen');
    await p.click('[data-a=irNo]'); await p.waitForFunction(() => !document.querySelector('#invEin')); await p.reload(); await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded); const id = await ev(() => S.docs.find((d) => d.invoice_number === 'INV-2').id); await ev((i) => go('doc', { id: i }), id); await settle();
    ok(!(await p.$('[data-a=irTake]')) && (await ev(() => S.assets.length)) === 2, '„Nicht übernehmen“ gilt auch nach dem Neuladen');
  });
  await check('Nichts gefunden + KI', async () => {
    await ev(() => { window.__ai = 0; S.sample = Object.assign(async () => { window.__ai++; return ''; }, { json: async () => { window.__ai++; return { docs: [] }; } }); });
    await save('INV-3', [['Strom', 900, 'KWH', 300]]); ok(!(await p.$('[data-a=irTake]')) && !!(await p.$('#invEin [data-a=hfInvCheck]')), 'Stromrechnung: keine Frage, nur kleiner Knopf „Mit KI … prüfen“');
    await p.click('[data-a=hfInvCheck]'); await p.waitForFunction(() => window.__ai === 1 && !S.invEinBusy); ok(true, 'KI erst nach Knopfdruck, genau 1 Aufruf');
    await ev(() => { S.sample = null; }); await save('INV-4', [['Monitor Dell', 1, 'C62', 220]]); ok(!!(await p.$('[data-a=irTake]')) && !(await p.$('[data-a=hfInvCheck]')), 'Ohne KI verfügbar: Vorschlag klappt trotzdem');
  });
  await check('Sprachen', async () => {
    const m = await ev(() => { const o = []; for (const l of ['tr', 'pl', 'ru', 'ar', 'ro']) for (const k of Object.keys(I18N.de.ir)) if (!I18N[l].ir[k] || I18N[l].ir[k] === I18N.de.ir[k]) o.push(l + ':' + k); return o; }); ok(!m.length, 'Texte in 6 Sprachen ' + m);
    await p.setViewportSize({ width: 320, height: 640 }); for (const l of ['de', 'ar']) { await ev((x) => { setLang(x); render(); }, l); await settle(); ok((await ev(() => document.documentElement.scrollWidth - innerWidth)) <= 1, l + ': 320 px ohne seitliches Scrollen'); if (l === 'de' && process.env.SHOT) { await ev(() => document.querySelector('#invEin').scrollIntoView()); await p.screenshot({ path: process.env.SHOT }); } }
  });
  const er = errors.filter((x) => !/favicon|manifest|Service ?Worker|sw\.js/i.test(x)); ok(!er.length, 'Keine Programmfehler ' + er.slice(0, 2).join(' | '));
  await b.close();
})();
