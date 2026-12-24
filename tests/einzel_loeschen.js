// Pflichtpunkt 2 (11.12.2026): Kunde löscht eine einzelne Unterlage endgültig (Art. 17 DSGVO) –
// Dokument, Seitenbilder, Fristen, Antwortschreiben weg (im Konto = auf allen Geräten), Inventar bleibt ohne Verweis, andere Unterlagen unberührt.
const fs = require('fs'), path = require('path');
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 45000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const JPG = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'beleg.jpg')).toString('base64');

(async () => {
  const browser = await chromium.launch();
  for (const lang of ['de', 'ar']) {
    const db = new FakeDB(2);
    const { page: p, errors, ctx } = await newPage(browser, db, { uid: '66666666-6666-4666-8666-66666666666' + (lang === 'de' ? '1' : '2') });
    p.setDefaultTimeout(9000);
    await loadApp(p);
    if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'Lösch Test'); await p.click('[data-a=setupSave]'); }
    await p.waitForFunction(() => S.view === 'home');
    await p.evaluate(async ({ jpg, lang }) => {
      const now = new Date().toISOString();
      await store.put('docs', { id: 'd1', title: 'Arztrechnung Müller', folder: 'rechnungen', sender: 'Praxis', amount_gross: 80, currency: 'EUR', page_count: 2, status: 'saved', created_at: now, updated_at: now, version: 1 });
      await store.put('pages', { id: 'p1', docId: 'd1', idx: 0, dataUrl: jpg, w: 600, h: 800 });
      await store.put('pages', { id: 'p1b', docId: 'd1', idx: 1, dataUrl: jpg, w: 600, h: 800 });
      await store.put('tasks', { id: 't1', document_id: 'd1', title: 'Rechnung bezahlen', due_date: '2027-01-10', status: 'open', created_at: now });
      await store.put('tasks', { id: 't1done', document_id: 'd1', title: 'Erledigt', due_date: '2026-11-10', status: 'done', created_at: now });
      await store.put('replies', { id: 'r1', docId: 'd1', kind: 'reply', data: { subject: 'Antwort' }, created_at: now, version: 1 });
      await store.put('assets', { id: 'a1', name: 'Laptop', doc_ids: ['d1', 'd2'], quantity: 1, created_at: now, version: 1 });
      await store.put('docs', { id: 'd2', title: 'Andere Rechnung', folder: 'rechnungen', page_count: 1, status: 'saved', created_at: now, updated_at: now, version: 1 });
      await store.put('pages', { id: 'p2', docId: 'd2', idx: 0, dataUrl: jpg, w: 600, h: 800 });
      await store.put('tasks', { id: 't2', document_id: 'd2', title: 'Andere Frist', due_date: '2027-01-11', status: 'open', created_at: now });
      await reloadAll(); if (lang !== 'de') setLang(lang); render();
    }, { jpg: JPG, lang });
    const rowsFor = (id) => [...db.rows.keys()].filter((k) => k.split('/').pop() === id);

    await check(`[${lang}] Knopf „Endgültig löschen“ im Schritt „Ablegen“ der Unterlage`, async () => {
      await p.evaluate(() => { go('doc', { id: 'd1' }); S.docUi = Object.assign({}, S.docUi, { step: 4 }); render(); });
      await p.waitForSelector('[data-a=vrDelDoc]');
      const label = (await p.textContent('[data-a=vrDelDoc]')).trim();
      assert(label === (await p.evaluate(() => t('vr.delForever'))) && label.length > 3, label);
    });
    await check(`[${lang}] Rückfrage mit Hinweis auf Aufbewahrungspflicht; „Abbrechen“ löscht nichts`, async () => {
      await p.click('[data-a=vrDelDoc]');
      await p.waitForSelector('#layer button');
      const tx = await p.textContent('#layer');
      if (lang === 'ar') assert(/حذف هذا المستند نهائيًا/.test(tx) && /8 سنوات/.test(tx), tx.slice(0, 200));
      if (lang === 'de') assert(/nicht rückgängig/.test(tx) && /Aufbewahrungspflicht/.test(tx) && /8 Jahre/.test(tx) && /Aktive Freigabe-Links/.test(tx), tx.slice(0, 300));
      const cancel = await p.$$('#layer button'); await cancel[0].click();
      await p.waitForTimeout(300);
      assert(rowsFor('d1').length === 1 && rowsFor('p1').length === 1 && await p.evaluate(() => !!getDoc('d1')), 'wurde trotz Abbrechen gelöscht');
    });
    await check(`[${lang}] Bestätigt: Dokument, beide Seitenbilder, Fristen (auch erledigte) und Antwortschreiben im Konto gelöscht`, async () => {
      await p.click('[data-a=vrDelDoc]'); await p.waitForSelector('#layer button');
      const btns = await p.$$('#layer button'); await btns[btns.length - 1].click();
      await p.waitForFunction(() => !getDoc('d1') && S.view !== 'doc', null, { timeout: 15000 });
      for (const id of ['d1', 'p1', 'p1b', 't1', 't1done', 'r1']) assert(!rowsFor(id).length, 'noch im Konto: ' + id);
      assert(!(await p.evaluate(() => S.tasks.some((x) => x.document_id === 'd1') || (S.replies || []).some((r) => r.docId === 'd1'))), 'noch in der App');
    });
    await check(`[${lang}] Andere Unterlage, ihre Seiten und Fristen bleiben; Inventar bleibt ohne Verweis`, async () => {
      for (const id of ['d2', 'p2', 't2', 'a1']) assert(rowsFor(id).length === 1, 'fehlt: ' + id);
      const a = db.rows.get(rowsFor('a1')[0]).data; assert(JSON.stringify(a.doc_ids) === '["d2"]', JSON.stringify(a.doc_ids));
    });
    await check(`[${lang}] Nach Neuladen (anderes Gerät): Unterlage bleibt weg`, async () => {
      await p.reload(); await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      assert(await p.evaluate(() => !getDoc('d1') && !!getDoc('d2')), 'Stand nach Neuladen falsch');
    });
    await check(`[${lang}] Archivierte Unterlage: Rückfrage nennt das Aufbewahrungsdatum`, async () => {
      await p.evaluate(async () => { const d = getDoc('d2'); await persistDoc(d, { archived: true, retain_until: '2037-01-01' }); go('doc', { id: 'd2' }); S.docUi = Object.assign({}, S.docUi, { step: 4 }); render(); });
      await p.click('[data-a=vrDelDoc]'); await p.waitForSelector('#layer button');
      const tx = await p.textContent('#layer');
      assert(/2034/.test(tx) /* Rechnung 2026: 8 Jahre ab Jahresende (F-28/F-50) */, tx.slice(0, 200));
      const cancel = await p.$$('#layer button'); await cancel[0].click();
    });
    await check(`[${lang}] keine Fehler im Browser`, async () => assert(!errors.length, errors.join(' | ')));
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? `${failed} Fehler` : 'ALLE GRÜN');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL Abbruch: ' + (e && e.stack || e)); process.exit(1); });
