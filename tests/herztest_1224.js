// Herz-und-Nieren-Test 23.12.2026: Abnahme je Fund (F-01 … F-61), soweit ohne echtes Gerät prüfbar.
const { KvStore, FakeDB, newPage, loadApp, chromium } = require('./siteharness');
const fs = require('fs'), path = require('path');
let LAST = '';
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' @ ' + LAST)); };
let check = async function (name, fn) {
  try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung 60 s')), 60000))]); }
  catch (e) { ok(false, name + ' – ' + String(e && e.message || e).split('\n')[0]); }
}
const LANGS = ['de', 'tr', 'pl', 'ru', 'ar', 'ro'];
const UBL = fs.readFileSync(path.join(__dirname, 'einvoice', 'xrechnung_ubl.xml'), 'utf8');
const creditUbl = UBL.replace('<cbc:InvoiceTypeCode>380<', '<cbc:InvoiceTypeCode>381<').replace('>123456XX<', '>GS-381<');
const manyLines = (n) => { const m = UBL.match(/<cac:InvoiceLine>[\s\S]*?<\/cac:InvoiceLine>/)[0]; return UBL.replace('>123456XX<', '>VIELE-' + n + '<').replace(/<cac:InvoiceLine>[\s\S]*<\/cac:InvoiceLine>/, () => Array.from({ length: n }, (_, i) => m.replace(/<cbc:ID>[^<]*</, `<cbc:ID>${i + 1}<`)).join('\n')); };

(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB(2);
  const { page: p, errors } = await newPage(browser, db, { uid: '77777777-7777-4777-8777-777777771224' });
  p.setDefaultTimeout(12000);
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const settle = async () => { await p.waitForTimeout(60); await p.waitForFunction(() => !window.__pending, null, { timeout: 12000 }).catch(() => {}); };
  const main = async () => (await p.textContent('#main')).replace(/\s+/g, ' ');
  const layer = async () => ((await p.textContent('#layer')) || '').replace(/\s+/g, ' ');
  const toast = () => ev(() => [...document.querySelectorAll('.toast,#toast')].map((x) => x.textContent).join(' | '));
  const importXml = async (name, buf) => {
    await ev(async () => { document.getElementById('layer').innerHTML = ''; S.scan = { items: [], open: true }; await persistDraft(); go('scan'); });
    await p.waitForSelector('#fileIn', { state: 'attached' });
    await p.setInputFiles('#fileIn', [{ name, mimeType: 'application/xml', buffer: Buffer.from(buf) }]);
    await p.waitForFunction(() => S.scan && S.scan.items.length >= 1 && !S.busy, null, { timeout: 40000 });
  };
  const saveScan = async () => {
    const n0 = await ev(() => S.docs.length);
    await ev(() => { document.getElementById('layer').innerHTML = ''; document.querySelector('[data-a=finishScan][data-v=save]').click(); });
    await p.waitForFunction((n) => S.view === 'doc' && S.docs.length === n + 1, n0, { timeout: 30000 });
    return ev(() => getDoc(S.params.id));
  };
  await loadApp(p);
  if (process.env.NUR) { const c0 = check; check = (n, f) => (new RegExp(process.env.NUR).test(n) ? c0(n, f) : null); }
  await ev(async () => { S.profile = { company_name: 'QA Herztest GmbH', industry: 'sonstiges', language: 'de', bundesland: 'NW', created_at: nowIso() }; await store.setProfile(S.profile); go('home'); });

  await check('Texte', async () => {
    const r = await ev((L) => { const miss = [], ph = (s) => (String(s).match(/\{\{\w+\}\}/g) || []).sort().join(); for (const l of L) for (const k of Object.keys(I18N.de.hf)) { const x = I18N[l].hf && I18N[l].hf[k]; if (!x || (l !== 'de' && x === I18N.de.hf[k]) || ph(x) !== ph(I18N.de.hf[k])) miss.push(l + ':' + k); } return miss; }, LANGS);
    ok(!r.length, 'Neue Texte in 6 Sprachen, gleiche Platzhalter: ' + r.join(', '));
    const src = ['app', 'betriebsakte', 'buchhaltung', 'erechnung', 'konto', 'unterlagen', 'anlagen', 'fehler1221', 'heute', 'luecken', 'postfach', 'veroeff', 'herztest1224'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'src', f + '.js'), 'utf8')).join('\n');
    const used = [...new Set([...src.matchAll(/'hf\.(\w+)'/g)].map((m) => m[1]))], un = await ev((u) => u.filter((k) => !I18N.de.hf[k]), used);
    ok(!un.length, 'Alle benutzten Texte vorhanden: ' + un.join(', '));
  });

  /* ---------- S2 ---------- */
  await check('F-56 Teilen', async () => {
    const r = await ev(() => { const f = [new File(['x'], 'a.pdf', { type: 'application/pdf' })];
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true }); Object.defineProperty(navigator, 'share', { value: async () => { throw new DOMException('Permission denied', 'NotAllowedError'); }, configurable: true });
      const a = canShareFiles(f), abort = shareFailed(new DOMException('x', 'AbortError')), b = canShareFiles(f), fail = shareFailed(new DOMException('x', 'NotAllowedError')), c = canShareFiles(f); SHARE_OFF = false; return { a, abort, b, fail, c }; });
    ok(r.a && !r.abort && r.b && r.fail && !r.c, 'F-56 Teilen: Abbruch ändert nichts, echter Fehler schaltet auf Herunterladen um ' + JSON.stringify(r));
  });
  await check('F-56 am Bildschirm', async () => {
    await ev(async () => { const s = await saveVersioned('docs', { id: 'h56', title: 'Rechnung F56', sender: 'Muster', status: 'saved', folder: 'buchhaltung', acc_type: 'rechnung', is_incoming_invoice: true, amount_gross: 10, page_count: 1, created_at: nowIso(), version: 0 }); upsertLocal('docs', s);
      const c = document.createElement('canvas'); c.width = c.height = 40; await store.put('pages', { id: 'h56p', docId: 'h56', idx: 0, dataUrl: c.toDataURL('image/jpeg') }); });
    await ev(() => { S.profile = Object.assign({}, S.profile, { tax_advisor_email: 'kanzlei@example.com' }); window.__dl = []; S.downloads = { save: async (o) => { window.__dl.push(o.filename || o.name); } };
      S.accM = { mode: 'advisor', ids: ['h56'], step: 'send', files: [new File(['x'], 'beleg.pdf', { type: 'application/pdf' })] }; accModal(); });
    ok(!!(await p.$('[data-a=accShare]')) && !!(await p.$('[data-a=accDl]')), 'F-56 Übergabe-Fenster: „Teilen“ und daneben „Datei herunterladen“');
    await p.click('[data-a=accShare]'); await settle(); const l = await layer();
    ok(/Direktes Teilen klappt auf diesem Gerät nicht/.test(l) && !(await p.$('[data-a=accShare]')) && !(await ev(() => getDoc('h56').advisor_sent_at)), 'F-56 Teilen scheitert → klare Meldung, nicht als übergeben markiert');
    await p.click('[data-a=accDl]'); await p.waitForFunction(() => window.__dl.length === 1); ok(true, 'F-56 Datei wird heruntergeladen');
    await p.click('[data-a=accMark]'); await p.waitForFunction(() => !!getDoc('h56').advisor_sent_at); ok(true, 'F-56 danach als übergeben markierbar');
    await ev(() => { SHARE_OFF = false; });
  });
  await check('F-49', async () => {
    await importXml('viele.xml', manyLines(1200)); const d = await saveScan();
    const size = await ev((id) => new TextEncoder().encode(JSON.stringify(getDoc(id))).length, d.id);
    ok(d.einvoice.lines_total === 1200 && d.einvoice.lines.length <= 500 && size < 262144, `F-49 E-Rechnung mit 1.200 Positionen gespeichert (${d.einvoice.lines.length} im Beleg, ${size} Byte)`);
    const orig = await ev(async (id) => { const f = await origFile(getDoc(id)); return f ? (await f.text()).length : 0; }, d.id); ok(orig === manyLines(1200).length, 'F-49 Original vollständig aufbewahrt');
    ok(await ev((e) => /von 1200 Positionen|von 1\.200 Positionen/.test(einvoiceTable(e)), d.einvoice), 'F-49 Hinweis „Gezeigt werden … von 1200 Positionen“');
    ok((await ev(async () => (await store.where('pages', 'docId', 'draft')).length)) === 0, 'F-49 keine Reste im Entwurf');
  });
  await check('F-49 Fehler beim Speichern', async () => {
    await importXml('kaputt.xml', UBL.replace('>123456XX<', '>KAPUTT-1<'));
    const n0 = await ev(() => S.docs.length);
    await ev(() => { window.__sv = saveVersioned; saveVersioned = async (c) => { if (c === 'docs') throw new Error('kv_size'); return window.__sv.apply(null, arguments); }; document.querySelector('[data-a=finishScan][data-v=save]').click(); });
    await p.waitForTimeout(1500); await settle();
    const r = await ev(async () => { saveVersioned = window.__sv; return { n: S.docs.length, items: (S.scan && S.scan.items || []).length, draft: (await store.where('pages', 'docId', 'draft')).length, view: S.view }; });
    ok(r.n === n0 && r.items === 1 && r.draft === 1, 'F-49 Speichern scheitert → kein halber Beleg, Seite bleibt im Entwurf ' + JSON.stringify(r));
    const d = await saveScan(); ok(d.invoice_number === 'KAPUTT-1' && !!d.origs, 'F-49 zweiter Versuch gelingt, Original dabei');
  });
  await check('F-06 Gutschrift', async () => {
    await importXml('gut.xml', creditUbl); const d = await saveScan(); await settle();
    ok(d.acc_type === 'gutschrift' && d.payment_required === false && !d.due_date && !(d.dates || []).length && /Gutschrift GS-381/.test(d.explanation), 'F-06 E-Rechnung Typ 381 = Gutschrift, nichts zu bezahlen, keine Frist');
    ok(!(await ev((id) => S.tasks.some((x) => x.doc_id === id || x.docId === id), d.id)), 'F-06 keine Zahlungsfrist angelegt');
    await ev(() => { S.docUi.step = 2; render(); }); await settle(); ok(/Sie müssen nichts bezahlen/.test(await main()) && !(await p.$('[data-a=showQr]')), 'F-06 Hinweis statt Bezahl-QR-Code');
    const neg = await ev((x) => { const e = parseEInvoice(x); return { c: einvCredit(Object.assign({}, e, { gross: -10, payable: -10 })), n: einvCredit(e) }; }, UBL); ok(neg.c && !neg.n, 'F-06 negativer Betrag = Gutschrift, normale Rechnung nicht');
  });
  await check('F-22 Überlauf', async () => {
    await p.setViewportSize({ width: 320, height: 640 });
    await ev(async () => { const s = await saveVersioned('docs', { id: 'h22', title: 'Donaudampfschifffahrtsgesellschaftskapitaensmuetzenabzeichenverordnung'.repeat(3), sender: 'X'.repeat(200), sources: ['langer_dateiname_ohne_leerzeichen_'.repeat(6) + '.pdf'], status: 'saved', folder: 'sonstiges', page_count: 1, created_at: nowIso(), version: 0 }); upsertLocal('docs', s); });
    for (const [v, q] of [['doc', { id: 'h22' }], ['docs', null], ['home', null], ['settings', null], ['scan', null]]) { await ev(([a, b]) => go(a, b || undefined), [v, q]); await settle(); const o = await ev(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 1, `F-22 320 px: Seite „${v}“ ohne seitliches Scrollen (${o})`); }
    await p.setViewportSize({ width: 390, height: 844 });
  });

  /* ---------- S3 / S4 ---------- */
  await check('F-07 Zeichensatz', async () => {
    const r = await ev((x) => { const u16 = (s, le) => { const b = new Uint8Array(s.length * 2 + 2); b[0] = le ? 255 : 254; b[1] = le ? 254 : 255; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); b[2 + 2 * i + (le ? 0 : 1)] = c & 255; b[2 + 2 * i + (le ? 1 : 0)] = c >> 8; } return b; };
      const l1 = (s) => Uint8Array.from([...s].map((c) => c.charCodeAt(0) & 255)); const y = '<?xml version="1.0" encoding="ISO-8859-1"?><a>Müßig</a>';
      return [xmlDecode(u16(x.replace('UTF-8', 'UTF-16'), true)).includes('Geschäftsbedingungen'), xmlDecode(u16(x, false)).includes('Geschäftsbedingungen'), xmlDecode(l1(y)).includes('Müßig'), xmlDecode(new TextEncoder().encode(x)).includes('Geschäftsbedingungen')]; }, UBL);
    ok(r.every(Boolean), 'F-07 UTF-16 (beide Arten), ISO-8859-1 und UTF-8 richtig gelesen ' + r);
  });
  await check('F-08/F-34 Frist und Sprache', async () => {
    await importXml('fr.xml', UBL.replace('>123456XX<', '>FRIST-1<').replace(/<cbc:IssueDate>[^<]*</, '<cbc:IssueDate>2027-01-04<').replace('</cbc:IssueDate>', '</cbc:IssueDate><cbc:DueDate>2027-02-01</cbc:DueDate>')); const d = await saveScan(); await settle();
    LAST = 'due ' + d.due_date;
    ok(d.due_date === '2027-02-01' && (await ev(() => S.tasks.some((x) => x.due_date === '2027-02-01' || x.due === '2027-02-01'))), 'F-08 Zahlungsfrist automatisch unter „Fristen“');
    const r = await ev((id) => { const d = getDoc(id), out = {}; for (const l of ['de', 'tr', 'ar']) { lang = l; out[l] = [einvExpl(d), einvStep(d, d.next_steps[1])]; } lang = 'de'; const own = einvExpl(Object.assign({}, d, { explanation: 'Eigener Text' })); return { out, own }; }, d.id);
    ok(/Rechnung FRIST-1/.test(r.out.de[0]) && /fatura/.test(r.out.tr[0]) && /ödeyin/.test(r.out.tr[1]) && /فاتورة/.test(r.out.ar[0]) && r.own === 'Eigener Text', 'F-34 Erklärung und Schritte in der App-Sprache, eigene Texte unverändert');
  });
  await check('F-09 keine KI ungefragt', async () => {
    await ev(() => { window.__ai = 0; window.__o = S.sample; S.sample = Object.assign(async () => { window.__ai++; return ''; }, { json: async () => { window.__ai++; return { docs: [] }; } }); render(); });
    await importXml('ki.xml', UBL.replace('>123456XX<', '>OHNEKI-1<')); await saveScan(); await p.waitForTimeout(800); await settle();
    ok((await ev(() => window.__ai)) === 0 && !!(await p.$('[data-a=hfInvCheck]')), 'F-09 „Nur speichern, ohne KI“: kein KI-Aufruf, eigener Knopf vorhanden');
    await ev(() => document.querySelector('[data-a=hfInvCheck]').click()); await p.waitForFunction(() => window.__ai === 1 && !S.invEinBusy); ok(true, 'F-09 Knopf startet genau eine Auswertung');
    await ev(() => { S.sample = window.__o; });
  });
  await check('F-12/F-29 Anzeige', async () => {
    ok(/USD/.test(await ev(() => money(5, 'USD'))), 'F-12 Dollar als „USD“');
    ok(await ev(() => { const d = new Date(2026, 11, 24, 0, 30); return fmtDate(d.toISOString()) === '24.12.2026'; }), 'F-29 Datum in Ortszeit, auch kurz nach Mitternacht');
  });
  await check('F-18 Fehlermeldungen', async () => {
    await ev(async () => { await guard(async () => { throw new TypeError('Failed to fetch'); }); }); ok(/Server ist gerade nicht erreichbar/.test(await toast()), 'F-18 Server weg → verständlich, nicht „kein Internet“');
    ok(!/NotAllowed|denied/i.test(await ev(() => errText(new DOMException('Permission denied by user agent', 'NotAllowedError')))), 'F-18 Browser-Verbot ohne Technik-Englisch');
  });
  await check('F-28/F-50 Aufbewahrung', async () => {
    const r = await ev(() => [retainUntil({ acc_type: 'rechnung', document_date: '2026-01-15' }), retainUntil({ document_date: '2026-12-31' }), retainUntil({ title: 'Jahresabschluss 2025', document_date: '2026-03-01' }), retainUntil({ is_contract: true, document_date: '2020-01-01', contract_end: '2030-06-30' })]);
    ok(r.join() === '2034-12-31,2032-12-31,2036-12-31,2036-12-31', 'F-28/F-50 Aufbewahrung ab Jahresende: ' + r);
  });
  await check('F-31/F-53 Sprache', async () => {
    await ev(() => go('settings')); await settle();
    const id = await ev(() => { const x = [...document.querySelectorAll('#main input[id],#main textarea[id]')].find((e) => /text|^$|textarea/.test(e.type) && !e.readOnly); return x ? x.id : null; });
    LAST = 'Feld ' + id;
    if (id) { await p.fill('#' + id, 'Bleibt stehen'); await ev(() => langSave('tr')); await settle(); ok((await ev((i) => document.getElementById(i).value, id)) === 'Bleibt stehen' && (await ev(() => lang)) === 'tr', 'F-53 Sprachwechsel behält Eingaben'); } else ok(false, 'F-53 kein Feld gefunden');
    const r = await ev(async () => { const a = S.acct; S.acct = Object.assign({}, a, { state: 'readonly' }); let e = ''; try { await langSave('pl'); } catch (x) { e = String(x); } const o = { e, l: lang, loc: langLocal() }; S.acct = a; await langSave('de'); return Object.assign(o, { after: langLocal() }); });
    ok(!r.e && r.l === 'pl' && r.loc === 'pl' && r.after === null, 'F-31 Lesemodus: Sprache wechselbar ohne Fehler ' + JSON.stringify(r));
  });
  await check('F-03/F-04/F-23/F-24/F-25/F-37 Konto', async () => {
    const r = await ev(() => { const a = S.acct, iso = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.toISOString(); }; const ro = (n) => ktoRoText({ state: 'readonly', delete_at: iso(n) });
      const o = { d20: ro(20), d5: ro(5), d1: ro(1), d0: ro(0), days: [ktoDays(iso(0)), ktoDays(iso(1)), ktoDays(iso(2))], plan: ktoPlanLine({ plan: 'start', paid_until: iso(10) }), full: ktoPlanLine({}) };
      S.acct = Object.assign({}, a, { state: 'trial', warn_at: iso(1), trial_end: iso(8), delete_at: iso(38) }); go('docs'); o.warn = !!document.querySelector('.kto-soon');
      const h = document.querySelector('[data-a=hfHide]'); if (h) h.click(); o.hidden = !document.querySelector('.kto-soon'); localStorage.removeItem('appbuero.hide.trial'); S.acct = a; return o; });
    ok(/ab dem/.test(r.d5) && /ab morgen/.test(r.d1) && /ab heute/.test(r.d0) && !/Keine Sorge/.test(r.d5 + r.d1 + r.d0) && !/ab heute|ab morgen/.test(r.d20), 'F-03/F-04 Lesemodus: letzte 7 Tage klar und ohne „Keine Sorge“');
    ok(r.days.join() === '0,1,2', 'F-23 Kalendertage: ' + r.days); ok(r.warn, 'F-24 Hinweis am 28. Kalendertag'); ok(r.hidden, 'F-25 Hinweis für heute ausblendbar');
    ok(/Paket Start/.test(r.plan) && /bis \d\d\.\d\d\.\d{4}/.test(r.plan) && /Paket Komplett/.test(r.full), 'F-37 Paket und Laufzeit: ' + r.plan);
  });
  await check('F-38/F-58 KI-Rest', async () => {
    const day = new Date().toISOString().slice(0, 10);
    const st = (rows) => { db.aiUsage = rows; return ev(async () => { await aiQuotaLoad(); go('docs'); go('scan'); const b = document.querySelector('.kto-ai'); return { b: b ? b.textContent.replace(/\s+/g, ' ') : '', q: localStorage.getItem('appbuero.aiQuota'), demo: ktoAnon() }; }); };
    let r = await st([{ day, calls: 0, usd: 0 }]); ok(!r.b, 'F-38 nichts verbraucht → kein Hinweis');
    if (r.demo) { r = await st([{ day, calls: 5, usd: 0.1 }]); ok(/keine KI|heute/i.test(r.b), 'F-38 Testzugang 5 von 5 → Hinweis: ' + r.b.slice(0, 80)); }
    else { r = await st([{ day, calls: 300, usd: 1 }]); ok(/In diesem Monat keine KI-Auswertung mehr/.test(r.b), 'F-38 Monat verbraucht (neues Gerät) → Hinweis'); r = await st([{ day, calls: 20, usd: 5 }]); ok(/keine KI-Auswertung mehr/.test(r.b), 'F-38 Kostengrenze erreicht → Hinweis'); }
    ok(!(await ev((h) => document.querySelector('#main').textContent.includes(h), await ev(() => t('web.moreHint')))), 'F-58 Scan-Seite wirbt nicht mehr mit KI');
    db.aiUsage = undefined; await ev(() => { localStorage.removeItem('appbuero.aiQuota'); go('home'); });
  });
  await check('F-32/F-51 E-Mail', async () => {
    ok(await ev(() => mailLenOk('a@b.de') && !mailLenOk('a'.repeat(65) + '@b.de') && !mailLenOk('a@' + 'b'.repeat(260) + '.de')), 'F-51 zu lange Adressen abgewiesen');
    const r = await ev(() => { const d = document.createElement('div'); d.innerHTML = '<div><input id="l_email" value=""></div><a id="mailLink" href="#x">Mail</a>'; document.getElementById('main').appendChild(d); const e = new MouseEvent('click', { bubbles: true, cancelable: true }); d.querySelector('#mailLink').dispatchEvent(e); const a = e.defaultPrevented && d.querySelector('#l_email').getAttribute('aria-invalid') === 'true'; d.remove(); return a; });
    ok(r, 'F-32 „Per E-Mail senden“ ohne Adresse → Hinweis am Feld');
  });
  await check('F-61 Löschwort', async () => {
    const r = await ev(() => { const o = {}; for (const l of ['de', 'tr', 'ar']) { lang = l; o[l] = [ktoWordOk(t('kto.delWord')), ktoWordOk('LÖSCHEN'), ktoWordOk('')]; } lang = 'de'; return o; });
    ok(r.de[0] && r.tr[0] && r.ar[0] && !r.tr[1] && !r.ar[1] && !r.de[2], 'F-61 nur das angezeigte Wort gilt ' + JSON.stringify(r));
  });
  await check('F-54 Einzahl', async () => { const r = await ev(() => [bulkDoneText(1, 1), bulkDoneText(2, 0)]); ok(/1 Beleg abgelegt, 1 Gegenstand neu/.test(r[0]) && /2 Belege abgelegt, 0 Gegenstände/.test(r[1]), 'F-54 ' + r[0]); });
  await check('F-48 Prüfsumme', async () => { const h = await ev(() => fileSha(new Blob(['abc']))); ok(h === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'F-48 Prüfsumme = SHA-256 der Datei'); });
  await check('F-10/F-11 Prüfung', async () => {
    const r = await ev((x) => { const c = einvCheck(x.replace(/<cbc:TaxAmount currencyID="EUR">[^<]*</g, '<cbc:TaxAmount currencyID="EUR">1.00<')); return { h: einvCheckCard(c, true).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }; }, UBL);
    ok(/noch nicht gespeichert/.test(r.h) && !/ist abgelegt/.test(r.h), 'F-10/F-11 Leser: Mangel klar, sagt „noch nicht gespeichert“');
  });
  await check('F-35/F-36/F-40 Speicher voll', async () => {
    const r = await ev(() => { const a = S.acct; S.acct = Object.assign({}, a, { used_bytes: 100, quota_bytes: 200 }); let c = ''; try { quotaCheck(500); } catch (e) { c = e.code; } let c2 = ''; try { quotaCheck(50); } catch (e) { c2 = e.code; } S.acct = a; return [c, c2]; });
    ok(r[0] === 'quota' && r[1] === '', 'F-40 Speicher voll wird vor dem Hochladen erkannt');
    const w = await ev(async () => { await store.put('pages', { id: 'waise', docId: 'weg', idx: 0, xml: 'x' }); await scanUndo('weg', [], true); return (await store.where('pages', 'docId', 'weg')).length; }); ok(w === 0, 'F-36 keine verwaisten Seiten nach Fehler');
  });
  await check('F-52 Intervall / F-43', async () => {
    const r = await ev(() => { const y = S.profile.duties; S.profile = Object.assign({}, S.profile, { duty_profile: S.profile.duty_profile }); S.dutNew = 2; const h = dutNews(); S.dutNew = 0; S.duties.push({ id: 'zz', updated_flag: true, title: 'x' }); const h2 = dutNews(); S.duties.pop(); return [h, h2, dutNews(), y === undefined]; });
    ok(/2/.test(r[0]) && /Geänderte Punkte in Ihrer Pflichtenliste: 1/.test(r[1]) && r[2] === '', 'F-43 Hinweis auf neue und geänderte Pflichten');
  });
  await check('F-22 Leiste im Lesemodus', async () => {
    for (const w of [390, 320]) { await p.setViewportSize({ width: w, height: 740 });
      const r = await ev(() => { const a = S.acct; S.acct = Object.assign({}, a, { state: 'readonly', anon: true, trial_end: new Date(Date.now() - 25 * 864e5).toISOString(), delete_at: new Date(Date.now() + 5 * 864e5).toISOString() }); const d = APPBUERO_HOST.isDemo; APPBUERO_HOST.isDemo = () => true; go('home'); go('docs');
        const b = document.querySelector('.kto-ro'), s = b.querySelector('span').getBoundingClientRect(), bt = [...b.querySelectorAll('button')].map((x) => x.getBoundingClientRect()); const o = { n: bt.length, h: b.getBoundingClientRect().height, text: s.width, vis: bt.every((x) => x.left >= 0 && x.right <= innerWidth + 1 && x.height > 20), over: document.documentElement.scrollWidth - innerWidth }; S.acct = a; APPBUERO_HOST.isDemo = d; return o; });
      ok(r.n >= 2 && r.vis && r.text > w * 0.6 && r.h <= 740 / 3 && r.over <= 1, `F-22 ${w} px: Lesemodus-Leiste lesbar, beide Knöpfe sichtbar ` + JSON.stringify(r)); }
    await p.setViewportSize({ width: 390, height: 844 }); await ev(() => go('home'));
  });
  await check('F-49/F-35 große Dateien', async () => {
    const big = (nr, mb) => { const x = UBL.replace('>123456XX<', '>' + nr + '<'), m = x.match(/<\/cbc:InvoiceTypeCode>/)[0]; return x.replace(m, () => m + '<!--' + 'ä'.repeat(Math.round(mb * 524288)) + '-->'); };
    await ev(() => { window.__q = S.acct; S.acct = Object.assign({}, S.acct, { quota_bytes: 2e9 }); });
    const b1 = big('GROSS-9', 9.4); await importXml('g9.xml', b1); let d = await saveScan();
    const o = await ev(async (id) => { const f = await origFile(getDoc(id)); return f ? f.size : 0; }, d.id); ok(d.invoice_number === 'GROSS-9' && o === Buffer.byteLength(b1), 'F-49 gültige E-Rechnung mit 9,4 MB gespeichert, Original vollständig');
    await importXml('g11.xml', big('GROSS-11', 11)); d = await saveScan(); ok(d.invoice_number === 'GROSS-11' && d.einvoice && !!d.einvoice_check && d.amount_gross > 0, 'F-35 E-Rechnung über 10 MB: Angaben, Betrag und Prüfergebnis da');
    await importXml('g11b.xml', big('GROSS-12', 11)); const n = await ev(() => S.docs.length); await saveScan(); ok((await ev(() => S.docs.length)) === n + 1, 'F-35/F-36 zweite, andere große XML ist kein Doppel und wird gespeichert');
    await ev(() => { S.acct = window.__q; });
  });
  await check('F-47/F-52 Pflichten', async () => {
    const r = await ev(() => { const n = (rec, m, done) => dutNextAfterDone({ custom: true, recur: rec, every_months: m, next_due: '2027-01-31', due_rule: {} }, done); return [n('monthly', null, '2027-01-31'), n('yearly', null, '2027-01-10'), n('quarterly', null, '2026-11-30'), n('every_n_months', 5, '2027-01-15')]; });
    ok(r.join() === '2027-02-28,2028-01-10,2027-02-28,2027-06-15', 'F-52 eigene Pflicht: Erledigt-Datum + Intervall ' + r);
    await ev(async () => { const x = await saveVersioned('duties', { id: 'd47', custom: true, title: 'QA Pflicht', recur: 'yearly', next_due: '2027-05-10', active: true, proofs: [], version: 0 }); S.duties.push(x); go('duty', { id: 'd47' }); }); await settle();
    LAST = await ev(() => [...document.querySelectorAll('#main [data-a]')].map((x) => x.dataset.a).join());
    if (!(await p.$('#du_date'))) { const b = await p.$('[data-a=baDuDateOpen],[data-a=baDuEdit]'); if (b) await b.click(); await settle(); }
    await p.fill('#du_date', ''); await ev(() => document.querySelector('[data-a=baDuDate]').click()); await settle();
    ok(/Bitte geben Sie ein Datum ein/.test(await main() + await layer()) && (await ev(() => S.duties.find((d) => d.id === 'd47').next_due)) === '2027-05-10', 'F-47 leeres Datum → Hinweis, Termin bleibt');
  });
  await check('F-14 Wochenende', async () => {
    await ev(() => go('task', { id: 'new' })); await settle(); await p.fill('#t_title', 'QA Wochenende'); await p.click('#t_due'); await p.fill('#t_due', ''); await p.type('#t_due', '30.01.2027');
    ok(/Samstag/.test(await main()), 'F-14 Hinweis schon beim Tippen');
    const n = await ev(() => S.tasks.length); const b = await p.$('#main [data-a=taskSave]'); await b.scrollIntoViewIfNeeded(); const box = await b.boundingBox(); await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(500); await settle();
    ok((await ev(() => S.tasks.length)) === n + 1, 'F-14 ein echter Klick auf „Speichern“ direkt nach der Eingabe wirkt');
  });
  await check('F-60', async () => {
    await ev(() => go('erech')); await settle(); await p.setInputFiles('#erIn', [{ name: 'm.xml', mimeType: 'application/xml', buffer: Buffer.from(UBL.replace('>123456XX<', '>MANGEL-1<').replace(/<cbc:PayableAmount currencyID="EUR">[^<]*</, '<cbc:PayableAmount currencyID="EUR">1.00<')) }]);
    await p.waitForFunction(() => S.erech && S.erech.parsed && !S.erech.busy); await settle(); const m = await main();
    ok(/noch nicht gespeichert/.test(m) && !/trotzdem gespeichert/.test(m), 'F-60 E-Rechnung lesen: sagt „noch nicht gespeichert“, nicht „trotzdem gespeichert“');
  });
  await check('F-21 Suche', async () => {
    await ev(() => go('doclist')); await settle(); const f = await p.$('#dq'); LAST = 'view ' + (await ev(() => S.view));
    await f.fill('VIELE'); await p.waitForTimeout(500); const m = await main(); LAST = m.slice(0, 600); ok(/VIELE-1200/.test(m) && !/GROSS-|GS-381/.test(m), 'F-21 „Alle Dokumente“: Suche filtert');
  });
  await check('Zusatzsicherheit', async () => {
    const r = await ev((L) => L.map((l) => I18N[l].vr.mfaTitle), LANGS); ok(r[0] === 'Zusatzsicherheit beim Anmelden' && new Set(r).size === 6, 'Zusatzsicherheit in 6 Sprachen benannt');
  });
  const errs = errors.filter((e) => !/favicon|manifest|Service ?Worker|sw\.js|Failed to fetch|kv_size|empty|image/i.test(e)); ok(!errs.length, 'Keine Programmfehler im Browser ' + errs.slice(0, 3).join(' | ').slice(0, 300));
  await p.context().close();

  /* ---------- Anmeldung: Bremse (F-44, F-45), Eingabetaste (F-46), Länge (F-51) ---------- */
  await check('F-44/F-46/F-51 Anmeldung', async () => {
    const { page: q } = await newPage(browser, new KvStore(), { uid: '11111111-1111-4111-8111-111111111224' }); q.setDefaultTimeout(8000);
    await loadApp(q, null, { stayOnLogin: true }); await q.click('#eoA-toLogin');
    const note = async () => (await q.textContent('.eoA-note.err').catch(() => '')) || '';
    const tryPw = async (pw) => { await q.fill('#eoA-mail', 'brems@example.com'); await q.fill('#eoA-pw', pw); await q.press('#eoA-pw', 'Enter'); await q.waitForTimeout(120); return note(); };
    const msgs = []; for (let i = 0; i < 5; i++) msgs.push(await tryPw('falsch123' + i));
    ok(/fehlgeschlagen/.test(msgs[0]), 'F-46 Eingabetaste meldet an'); ok(/fehlgeschlagen/.test(msgs[3]) && /Zu viele Versuche/.test(msgs[4]), 'F-44 fünfter Fehlversuch → Wartezeit');
    ok(/Zu viele Versuche/.test(await tryPw('richtig123')), 'F-44 während der Wartezeit kein weiterer Versuch');
    await q.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('appbuero.try.pw.')); const x = JSON.parse(localStorage.getItem(k)); x.until = 0; localStorage.setItem(k, JSON.stringify(x)); });
    ok(/Zu viele/.test(await tryPw('falsch9999')) , 'F-44 danach neuer Fehler → längere Wartezeit');
    const w = await q.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith('appbuero.try.pw.')); const x = JSON.parse(localStorage.getItem(k)); const w = Math.round((x.until - Date.now()) / 1000); x.until = 0; localStorage.setItem(k, JSON.stringify(x)); return w; }); ok(w > 50 && w <= 60, 'F-44 zweite Wartezeit 60 s: ' + w);
    await q.fill('#eoA-mail', 'brems@example.com'); await q.fill('#eoA-pw', 'richtig123'); await q.press('#eoA-pw', 'Enter');
    await q.waitForFunction(() => typeof S !== 'undefined' && S.loaded && !document.getElementById('eoAuth')); ok(!(await q.evaluate(() => Object.keys(localStorage).some((x) => x.startsWith('appbuero.try.')))), 'F-44 richtiges Passwort hebt die Bremse auf');
    const v = await q.evaluate(async () => { const f = await APPBUERO_HOST.account.mfa.enroll().catch(() => null); const id = (f && (f.id || f.factorId)) || 'fx'; const c = []; for (let i = 0; i < 6; i++) { try { await APPBUERO_HOST.account.mfa.verify(id, '000000'); c.push('ok'); } catch (e) { c.push(e.code); } } return { c, tries: window.__mfaTries }; });
    ok(v.c.slice(0, 4).every((x) => x === 'bad_code') && v.c[4] === 'rate' && v.c[5] === 'rate' && v.tries === 5, 'F-45 Zusatzcode: ab dem 5. Fehlversuch Pause ' + JSON.stringify(v));
    await q.context().close();
  });
  await browser.close();
})();
