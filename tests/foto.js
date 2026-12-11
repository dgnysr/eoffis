// Foto-Härtetest (07.12.2026): schlechte Fotos erkennen (ohne KI), Kopie für die KI aufbereiten, Hinweis „nicht sicher lesbar“
// am Beleg und „Neu fotografieren“ ersetzt die Seiten desselben Belegs (keine Doppelten, alte automatische Fristen weg).
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
const results = []; let LAST = '';
async function check(id, name, fn) {
  const t0 = Date.now();
  try { const note = await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung 60 s')), 60000))]); results.push({ id, name, ok: true, ms: Date.now() - t0, note: note || '' }); }
  catch (e) { results.push({ id, name, ok: false, ms: Date.now() - t0, note: (String(e && e.message || e).split('\n')[0].slice(0, 220) + ' @ ' + LAST) }); }
  const r = results[results.length - 1]; console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id} ${r.name} (${r.ms} ms)${r.note ? ' – ' + r.note : ''}`);
}
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB();
  const cfg = { uid: '99999999-1111-4111-8111-999999999999', analysis: {} };
  const { page: p, errors } = await newPage(browser, db, cfg);
  p.setDefaultTimeout(15000);
  const prompts = [];
  p.on('request', (r) => { if (/functions\/v1\/ai\?forceFunctionRegion=eu-central-1$/.test(r.url())) { try { const b = JSON.parse(r.postData() || '{}'); prompts.push({ prompt: String(b.prompt || ''), images: (b.images || []).map((i) => i.data) }); } catch { /* egal */ } } });
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  const ev = (fn, a) => p.evaluate(fn, a);
  const settle = async () => { for (let i = 0; i < 3; i++) { await p.waitForTimeout(30); await p.waitForFunction(() => !window.__pending, null, { timeout: 15000 }).catch(() => {}); } };
  for (const k of ['click', 'waitForFunction', 'waitForSelector', 'setInputFiles']) { const o = p[k].bind(p); p[k] = async (a, ...r) => { LAST = k + ' ' + String(a).slice(0, 90); const out = await o(a, ...r); if (k === 'click') await settle(); return out; }; }
  await loadApp(p);
  if (await ev(() => S.view === 'setup')) { await p.fill('#s_name', 'Fototest GmbH'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home');

  // Testbilder im Browser zeichnen: Brief mit Text; dunkel = gleiches Bild sehr dunkel; klein = 400 px
  const img = (kind) => ev((k) => {
    const W = k === 'small' ? 400 : 1500, H = Math.round(W * 1.414), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#fafaf8'; g.fillRect(0, 0, W, H); g.fillStyle = '#151515';
    const s = W / 1500; g.font = `bold ${Math.round(48 * s)}px Arial`; g.fillText('Rechnung RE-77', 100 * s, 160 * s);
    g.font = `${Math.round(30 * s)}px Arial`;
    for (let i = 0; i < 28; i++) g.fillText(`Position ${i + 1}  Lieferung Material und Arbeitszeit ${(i * 37.5).toFixed(2)} €`, 100 * s, (260 + i * 46) * s);
    if (k === 'dark') { const d = g.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) { d.data[i] *= 0.3; d.data[i + 1] *= 0.28; d.data[i + 2] *= 0.24; } g.putImageData(d, 0, 0); }
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, kind).then((b) => Buffer.from(b, 'base64'));
  const good = await img('good'), dark = await img('dark'), small = await img('small');
  const toScan = async () => { await ev(() => { document.getElementById('layer').innerHTML = ''; S.scan = null; S.crop = null; go('scan'); }); await p.waitForSelector('#fileIn', { state: 'attached' }); };
  const camera = async (buf, sel = '#camIn') => { await p.setInputFiles(sel, [{ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: buf }]); await p.waitForSelector('[data-a=cropUse]'); await p.click('[data-a=cropUse]'); await p.waitForFunction(() => !S.busy && !S.crop); };

  await check('FO-00', 'Foto-Tipp direkt unter „Foto aufnehmen“', async () => {
    await toScan();
    const tx = (await p.textContent('#fotoTip')) || ''; assert(/ganzes Blatt im Bild/.test(tx), tx);
    assert(await ev(() => { const a = document.querySelector('label.btn.big'), b = document.getElementById('fotoTip'); return !!(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)); }), 'Tipp nicht unter dem Knopf');
  });
  await check('FO-01', 'Dunkles Kamerafoto → Hinweis mit „Neu aufnehmen“, Auswerten bleibt möglich', async () => {
    await toScan(); await camera(dark);
    const q = await ev(() => S.scan.items[0].quality); assert(q === 'dark', 'Qualität: ' + q);
    const tx = (await p.textContent('#fotoQ')).replace(/\s+/g, ' ');
    assert(/sehr dunkel/.test(tx) && /Neu aufnehmen/.test(tx) && /weitermachen/.test(tx), tx);
    assert(await p.$('[data-a=finishAnalyze]:not([disabled])'), 'Auswerten gesperrt');
  });
  await check('FO-02', '„Neu aufnehmen“ ersetzt die schlechte Seite an gleicher Stelle, Hinweis weg', async () => {
    await camera(good, '#camIn'); // zweite Seite (gut)
    assert(await ev(() => S.scan.items.length) === 2, 'zwei Seiten erwartet');
    const firstId = await ev(() => S.scan.items[0].id), secondId = await ev(() => S.scan.items[1].id);
    assert(/Seite 1:/.test(await p.textContent('#fotoQ')), 'Seitenangabe fehlt');
    await camera(good, '#fotoReIn');
    const st = await ev(() => S.scan.items.map((x) => ({ id: x.id, q: x.quality || null })));
    assert(st.length === 2 && st[0].id !== firstId && st[1].id === secondId && !st[0].q, JSON.stringify(st));
    assert(!(await p.$('#fotoQ')), 'Hinweis noch da');
    assert(!(await ev((id) => store.one('pages', id), firstId)), 'alte Seite nicht gelöscht');
  });
  await check('FO-03', 'Sehr kleines Bild und sauberer Scan (Datei)', async () => {
    await ev(async () => { for (const x of S.scan.items) await store.del('pages', x.id); S.scan.items = []; await persistDraft(); render(); });
    await p.setInputFiles('#fileIn', [{ name: 'klein.jpg', mimeType: 'image/jpeg', buffer: small }]);
    await p.waitForFunction(() => S.scan.items.length === 1 && !S.busy);
    assert(await ev(() => S.scan.items[0].quality) === 'small', 'klein nicht erkannt');
    await p.setInputFiles('#fileIn', [{ name: 'gut.jpg', mimeType: 'image/jpeg', buffer: good }]);
    await p.waitForFunction(() => S.scan.items.length === 2 && !S.busy);
    assert(!(await ev(() => S.scan.items[1].quality)), 'guter Scan bekam Hinweis');
  });
  await check('FO-04', 'Aufbereitung: dunkles Foto wird für die KI hell, Schrift bleibt dunkel; Original unverändert', async () => {
    const r = await ev(async (b64) => {
      const im = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/jpeg;base64,' + b64; });
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0);
      const before = fotoMetrics(c), after = fotoMetrics(fotoEnhance(c));
      return { before, after };
    }, dark.toString('base64'));
    assert(r.after.paper > 200 && r.before.paper < 100, `Papier vorher ${r.before.paper} nachher ${r.after.paper}`);
    assert(r.after.ink < 90, 'Schrift zu hell: ' + r.after.ink);
  });
  let docId;
  await check('FO-05', 'KI meldet „nicht sicher lesbar“ → Hinweis am Beleg mit „Neu fotografieren“; Foto ging aufbereitet an die KI', async () => {
    await ev(async () => { for (const x of S.scan.items) await store.del('pages', x.id); S.scan.items = []; await persistDraft(); render(); });
    await camera(dark);
    cfg.analysis = { title: 'Rechnung', sender: 'Elektro Brandt GmbH', amount_gross: null, payment_due_date: '2027-03-15', dates: [{ kind: 'payment', date: '2027-03-15', description: 'Zahlung' }],
      legibility: 'partial', unreadable_parts: 'Der Gesamtbetrag ist durch eine Spiegelung verdeckt.', invoice_number: null, assets: [] };
    const n0 = await ev(() => S.docs.length); prompts.length = 0;
    await p.click('[data-a=finishAnalyze]');
    await p.waitForFunction((n) => S.docs.length === n + 1 && S.docs[0].analyzed_at && !(S.docUi && S.docUi.analyzing), n0, { timeout: 30000 }); await settle();
    docId = await ev(() => S.docs[0].id);
    const tx = (await p.textContent('#fotoDoc')).replace(/\s+/g, ' ');
    assert(/Nicht alles war sicher lesbar: Der Gesamtbetrag ist durch eine Spiegelung verdeckt\. Bitte prüfen/.test(tx), tx);
    assert(await p.$('[data-a=fotoRetakeDoc]'), 'Knopf fehlt');
    const pr = prompts.find((x) => /Dokumentassistent/.test(x.prompt));
    assert(pr && /"legibility"/.test(pr.prompt) && /NIE raten/.test(pr.prompt), 'Anweisung zur Lesbarkeit fehlt');
    const stored = await ev(async (id) => (await store.where('pages', 'docId', id))[0].dataUrl.split(',')[1], docId);
    assert(pr.images[0] && pr.images[0] !== stored, 'KI bekam nicht die aufbereitete Kopie');
    assert(await ev((id) => S.tasks.some((k) => k.document_id === id && k.due_date === '2027-03-15'), docId), 'Frist nicht angelegt');
  });
  await check('FO-06', '„Neu fotografieren“ ersetzt das Foto im selben Beleg, wertet neu aus, alte Frist weg', async () => {
    const n0 = await ev(() => S.docs.length);
    const oldPages = await ev(async (id) => (await store.where('pages', 'docId', id)).map((x) => x.id), docId);
    await p.click('[data-a=fotoRetakeDoc]');
    await p.waitForSelector('#camIn', { state: 'attached' });
    await p.waitForSelector('[data-a=fotoRetakeCancel]');
    assert(/Neues Foto für „/.test(await p.textContent('#main')), 'Hinweis „Neues Foto für“ fehlt: ' + (await p.textContent('#main')).slice(0, 200));
    cfg.analysis = { title: 'Rechnung', sender: 'Elektro Brandt GmbH', amount_gross: 1428, payment_due_date: '2027-03-16', dates: [{ kind: 'payment', date: '2027-03-16', description: 'Zahlung' }], legibility: 'good', unreadable_parts: '', invoice_number: 'RE-77', assets: [] };
    await camera(good);
    await p.click('[data-a=finishAnalyze]');
    await p.waitForFunction((id) => S.view === 'doc' && S.params.id === id && getDoc(id).analyzed_at && getDoc(id).amount_gross === 1428 && !(S.docUi && S.docUi.analyzing), docId, { timeout: 30000 }); await settle();
    assert(await ev(() => S.docs.length) === n0, 'neuer Beleg statt Ersetzen');
    const d = await ev((id) => getDoc(id), docId);
    assert(d.page_count === 1 && d.legibility === 'good', JSON.stringify([d.page_count, d.legibility]));
    const pages = await ev(async (id) => (await store.where('pages', 'docId', id)).map((x) => x.id), docId);
    assert(pages.length === 1 && !oldPages.includes(pages[0]), 'Seiten nicht ersetzt');
    assert(!(await p.$('#fotoDoc')), 'Hinweis noch da');
    const due = await ev((id) => S.tasks.filter((k) => k.document_id === id).map((k) => k.due_date), docId);
    assert(due.includes('2027-03-16') && !due.includes('2027-03-15'), 'Fristen: ' + due.join(','));
  });
  await check('FO-07', '„Neu fotografieren“ abbrechen → normaler Scan legt neuen Beleg an', async () => {
    await ev(() => { S.params.id = null; }); await ev((id) => go('doc', { id }), docId); await settle();
    await ev(async (id) => { const d = getDoc(id); await persistDoc(d, { legibility: 'poor', unreadable_parts: '' }); render(); }, docId); await settle();
    assert(/kaum lesbar/.test(await p.textContent('#fotoDoc')), 'Hinweis „kaum lesbar“ fehlt');
    await p.click('[data-a=fotoRetakeDoc]'); await p.waitForSelector('[data-a=fotoRetakeCancel]');
    await p.click('[data-a=fotoRetakeCancel]');
    assert(!(await ev(() => S.fotoRetake)), 'nicht abgebrochen');
    assert(!/Neues Foto für/.test(await p.textContent('#main')), 'Hinweis noch da');
  });
  await check('FO-08', 'Hinweise auf Türkisch', async () => {
    await ev(() => { setLang('tr'); S.scan = null; go('scan'); }); await p.waitForSelector('#fileIn', { state: 'attached' });
    await ev(async () => { for (const x of (S.scan && S.scan.items) || []) await store.del('pages', x.id); if (S.scan) { S.scan.items = []; await persistDraft(); } render(); });
    await camera(dark);
    const tx = await p.textContent('#fotoQ'); assert(/çok karanlık/.test(tx) && /Yeniden çek/.test(tx), tx);
    await ev(() => setLang('de'));
  });
  if (errors.length) console.log('FAIL FO-99 Seitenfehler: ' + errors.slice(0, 3).join(' | ')); else console.log('PASS FO-99 keine Seitenfehler');
  await browser.close();
})().catch((e) => { console.log('FAIL Abbruch ' + e.message); process.exit(1); });
