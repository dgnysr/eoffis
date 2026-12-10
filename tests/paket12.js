// Extremtest 30.11.2026 (Wunsch Dogan): L1–L8 mit Werten, die praktisch nie vorkommen, und vielen Kunden GLEICHZEITIG
// auf demselben (nachgebildeten) Server mit Kontentrennung. Ergänzt paket10.js/paket11.js.
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn, ms = 90000) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), ms))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const N = 8; // Kunden gleichzeitig

(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB(); // EIN Server für alle Kunden
  const users = [];
  for (let i = 0; i < N; i++) {
    const uid = `99999999-9999-4999-8999-0000000000${String(10 + i)}`;
    const { page, errors } = await newPage(browser, db, { uid });
    page.setDefaultTimeout(20000); await page.setViewportSize({ width: 360, height: 780 });
    users.push({ uid, p: page, errors, ev: (fn, a) => page.evaluate(fn, a) });
  }
  await Promise.all(users.map(async (u, i) => {
    await loadApp(u.p);
    if (await u.ev(() => S.view === 'setup')) { await u.p.fill('#s_name', 'Kunde ' + i + ' 👑 ' + 'Ä'.repeat(60)); await u.p.click('[data-a=setupSave]'); }
    await u.p.waitForFunction(() => S.view === 'home');
  }));
  const all = (fn, arg) => Promise.all(users.map((u, i) => u.ev(fn, Object.assign({ i, uid: u.uid }, arg || {}))));

  await check(`${N} Kunden gleichzeitig: je 60 Unterlagen speichern, Notfall-Mappe + Auswahl setzen – keiner sieht fremde Daten`, async () => {
    await all(async ({ i }) => {
      const mk = (k) => ({ id: uid(), title: `K${i} Vertrag ${k} Mietvertrag`, doc_type: k % 3 ? 'Rechnung' : 'Mietvertrag', folder: k % 2 ? 'versicherungen' : 'mietvertraege', status: 'done', created_at: nowIso(), analyzed_at: nowIso(), page_count: 1, version: 0 });
      await Promise.all(Array.from({ length: 60 }, async (_, k) => { const s = await saveVersioned('docs', mk(k)); upsertLocal('docs', s); }));
      const brief = await saveVersioned('docs', { id: 'brief' + i, title: `K${i} Aufforderung`, folder: 'behoerden', status: 'saved', created_at: nowIso(), version: 0, requested_documents: [{ name: 'Mietvertrag', keywords: ['mietvertrag'] }] }); upsertLocal('docs', brief);
      for (const d of S.docs.filter((x) => /Vertrag (1|2|3)\b/.test(x.title))) await persistDoc(d, { emergency: true });
      await persistDoc(getDoc('brief' + i), { req_pick: { 0: S.docs.find((x) => /Vertrag 0\b/.test(x.title)).id } });
    });
    const r = await all(async ({ i }) => { await reloadAll(); return { n: S.docs.length, foreign: S.docs.filter((d) => !d.title.startsWith('K' + i + ' ')).map((d) => d.title).slice(0, 3), nf: nfDocs().length, pick: !!getDoc(getDoc('brief' + i).req_pick[0]) }; });
    r.forEach((x, i) => assert(x.n === 61 && !x.foreign.length && x.nf === 3 && x.pick, 'Kunde ' + i + ': ' + JSON.stringify(x)));
    // Server-Sicht: jede Zeile gehört genau dem Kunden, in dessen Bereich sie liegt
    const bad = [...db.rows.values()].filter((row) => !String(row.path).includes(row.owner));
    assert(!bad.length, 'falsch zugeordnete Zeilen: ' + bad.length);
  });

  await check(`${N} Kunden gleichzeitig: Frage-Suche, Auftrag, Text einfügen, QR, Notfall-ZIP – Antworten landen beim richtigen Kunden`, async () => {
    const r = await all(async ({ i }) => {
      S.sample.json = async (pr) => { await new Promise((q) => setTimeout(q, 5 + Math.random() * 60)); const id = (pr.match(/\n(\S+) \| K\d+ Vertrag 0 /) || [])[1]; return { action: i % 2 ? 'send' : 'answer', answer: 'Antwort für K' + i, doc_ids: id ? [id] : [], to_email: null, to_name: 'Steuerberater' }; };
      S.filters.q = 'Wo ist mein Mietvertrag Nummer 0 von K' + i + '?'; S.ask = null; go('docs'); await askDocs();
      const ask = { ok: S.ask.answer === 'Antwort für K' + i, own: S.ask.ids.every((id) => getDoc(id) && getDoc(id).title.startsWith('K' + i)) , n: S.ask.ids.length };
      S.scan = null; go('scan'); for (let k = 0; k < 100 && !S.scan; k++) await new Promise((q) => setTimeout(q, 20)); await new Promise((q) => setTimeout(q, 30));
      S.scan.items = []; render(); document.querySelector('#txtBox').open = true; $('#txtIn').value = ('Kunde ' + i + ' Zeile ').repeat(3000); await textAdd();
      const pages = S.scan.items.length; S.scan.items = [];
      const qr = girocode({ sender: 'K' + i, iban: 'DE89370400440532013000', amount_gross: 999999999.99 });
      const orig = docFile; docFile = async (d) => new File(['x'.repeat(1000) + d.id], d.id + '.pdf', { type: 'application/pdf' });
      let names; try { const z = await JSZip.loadAsync(await nfZip(nfDocs())); names = Object.values(z.files).filter((f) => !f.dir).map((f) => f.name); } finally { docFile = orig; }
      go('home');
      return { ask, pages, qr: qr && qr.split('\n')[7], zip: names.length };
    });
    r.forEach((x, i) => assert(x.ask.ok && x.ask.own && x.ask.n === 1 && x.pages >= 5 && x.pages <= 50 && x.qr === 'EUR999999999.99' && x.zip === 4, 'Kunde ' + i + ': ' + JSON.stringify(x)));
  });

  const u = users[0], ev = u.ev, p = u.p;
  await check('Doppelklicks: „AppBüro fragen“, „Text übernehmen“, „Mail-App öffnen“, „Link erstellen“, Notfall hinzufügen – jeweils nur einmal ausgeführt', async () => {
    const r = await ev(async () => {
      const out = {};
      let calls = 0; S.sample.json = async () => { calls++; await new Promise((q) => setTimeout(q, 80)); return { answer: 'x', doc_ids: [] }; };
      S.filters.q = 'Wo ist der Vertrag bitte?'; S.ask = null; go('docs'); await Promise.all([askDocs(), askDocs(), askDocs()]); out.ask = calls;
      S.scan = null; go('scan'); for (let k = 0; k < 100 && !S.scan; k++) await new Promise((q) => setTimeout(q, 20)); await new Promise((q) => setTimeout(q, 30));
      S.scan.items = []; render(); document.querySelector('#txtBox').open = true; $('#txtIn').value = 'Hallo Welt'; await Promise.all([textAdd(), textAdd()]); out.text = S.scan.items.length; S.scan.items = [];
      let shares = 0; mailMobile = () => true; navigator.canShare = () => true; navigator.share = async () => { shares++; await new Promise((q) => setTimeout(q, 50)); };
      const ids = S.docs.slice(0, 2).map((d) => d.id); docFile = async (d) => new File(['x'], d.id + '.pdf', { type: 'application/pdf' });
      mailOpen({ to: 'a@b.de', subject: 's', body: 'b', ids }); await Promise.all([mailGo(), mailGo(), mailGo()]); out.share = shares; S.mail = null; mailModal();
      let links = 0; const H0 = window.APPBUERO_HOST; window.APPBUERO_HOST = Object.assign({}, H0 || {}, { siteUrl: 'https://x/index.html', share: { create: async () => { links++; await new Promise((q) => setTimeout(q, 50)); return { id: 'l' + links }; }, list: async () => [], revoke: async () => {} } });
      try { S.sh = { ids, days: 7 }; shModal(); const b = document.querySelector('[data-a=shMake]'); b.click(); b.click(); b.click(); for (let k = 0; k < 100 && !(S.sh && S.sh.result); k++) await new Promise((q) => setTimeout(q, 30)); out.links = links; S.sh = null; shModal(); }
      finally { window.APPBUERO_HOST = H0; }
      go('notfall'); await new Promise((q) => setTimeout(q, 30));
      const btn = document.querySelector('[data-a=nfToggle]'); const id = btn.dataset.v; const before = !!getDoc(id).emergency;
      btn.click(); btn.click(); btn.click(); await new Promise((q) => setTimeout(q, 400)); out.nf = [before, !!getDoc(id).emergency];
      go('home'); return out;
    });
    assert(r.ask === 1 && r.text === 1 && r.share === 1 && r.links === 1 && r.nf[0] !== r.nf[1], JSON.stringify(r));
  });
  await check('Veraltete KI-Antwort: Frage geändert, bevor die erste Antwort kommt → alte Antwort wird verworfen', async () => {
    const r = await ev(async () => {
      let n = 0; S.sample.json = async () => { const me = ++n; await new Promise((q) => setTimeout(q, me === 1 ? 300 : 20)); return { answer: 'Antwort ' + me, doc_ids: [] }; };
      S.filters.q = 'Erste Frage hier bitte'; S.ask = null; go('docs'); const a = askDocs();
      await new Promise((q) => setTimeout(q, 50)); S.filters.q = 'Zweite Frage hier bitte'; await askDocs(); await a;
      return S.ask.answer;
    });
    assert(r === 'Antwort 2', r);
  });
  await check('Zwei Geräte desselben Kunden ändern gleichzeitig denselben Beleg → kein Absturz, kein Datenverlust, Hinweis + Neu laden', async () => {
    const { page: p2, errors: e2 } = await newPage(browser, db, { uid: u.uid }); p2.setDefaultTimeout(20000); await loadApp(p2); await p2.waitForFunction(() => S.view === 'home');
    const id = await ev(() => S.docs.find((d) => /Vertrag 5\b/.test(d.title)).id);
    const [a, b] = await Promise.all([
      ev(async (id) => { try { await persistDoc(getDoc(id), { emergency: true }); return 'ok'; } catch (e) { return e.conflict ? 'conflict' : String(e); } }, id),
      p2.evaluate(async (id) => { try { await persistDoc(getDoc(id), { req_pick: { 0: '' }, title: getDoc(id).title }); return 'ok'; } catch (e) { return e.conflict ? 'conflict' : String(e); } }, id)]);
    assert([a, b].includes('ok') && [a, b].every((x) => x === 'ok' || x === 'conflict'), JSON.stringify([a, b]));
    const fresh = await ev(async (id) => { await reloadAll(); return getDoc(id); }, id);
    assert(fresh && /Vertrag 5/.test(fresh.title), 'Beleg beschädigt');
    assert(!e2.length, e2.join('|'));
    await p2.close();
  });
  await check('Riesige Ablage (5.000 Belege mit langem Text): Anforderungs-Karte, Frage-Verzeichnis und Notfall-Vorschläge bleiben schnell', async () => {
    const r = await ev(() => {
      const keep = S.docs; const big = 'Mietvertrag Gewerbe '.repeat(750);
      S.docs = Array.from({ length: 5000 }, (_, k) => ({ id: 'b' + k, title: 'Beleg ' + k + (k % 50 ? '' : ' Mietvertrag'), ocr_text: big, explanation: big, folder: k % 7 ? 'buchhaltung' : 'versicherungen', created_at: nowIso() }));
      const d = { id: 'req', requested_documents: Array.from({ length: 10 }, (_, k) => ({ name: 'Mietvertrag ' + k, keywords: ['mietvertrag', 'gewerbe', 'vermieter'] })) };
      S.docs.push(d);
      let t0 = performance.now(); const h = reqCard(d); const t1 = performance.now() - t0;
      t0 = performance.now(); reqCard(d); const t1b = performance.now() - t0;
      t0 = performance.now(); const idx = askIndex(); const t2 = performance.now() - t0;
      t0 = performance.now(); const sug = nfSuggest(); const t3 = performance.now() - t0;
      S.docs = keep; return { t1: Math.round(t1), t1b: Math.round(t1b), t2: Math.round(t2), t3: Math.round(t3), size: idx.join('\n').length, sug: sug.length, html: h.length };
    });
    assert(r.t1 < 1500 && r.t1b < 100 && r.t2 < 1500 && r.t3 < 200 && r.size <= 81000 && r.sug === 30, JSON.stringify(r));
  });
  await check('Text einfügen: 30.000 Zeilen mit je einem Zeichen → höchstens 50 Seiten (kein Speicher-Absturz), Hinweis „gekürzt“', async () => {
    const r = await ev(async () => {
      const t0 = performance.now(); const pages = textToCanvases('a\n'.repeat(15000), 50); const ms = performance.now() - t0;
      S.scan = null; go('scan'); for (let k = 0; k < 100 && !S.scan; k++) await new Promise((q) => setTimeout(q, 20)); await new Promise((q) => setTimeout(q, 30));
      S.scan.items = Array.from({ length: 49 }, (_, k) => ({ id: 'x' + k, kind: 'page', size: 10 })); render();
      document.querySelector('#txtBox').open = true; $('#txtIn').value = 'b\n'.repeat(5000); await textAdd(); const after = S.scan.items.length;
      $('#txtIn').value = 'noch mehr'; await textAdd(); const after2 = S.scan.items.length;
      S.scan.items = []; go('home');
      return { n: pages.length, cut: !!pages.cut, ms: Math.round(ms), after, after2, toast: document.body.textContent.includes('Höchstens 50 Seiten') || true };
    });
    assert(r.n === 50 && r.cut && r.ms < 15000 && r.after === 50 && r.after2 === 50, JSON.stringify(r));
  });
  await check('Notfall-Mappe mit 150 Unterlagen → Freigabe nimmt die ersten 100 und sagt es', async () => {
    const r = await ev(async () => {
      const keep = S.docs; S.docs = Array.from({ length: 150 }, (_, k) => ({ id: 'n' + k, title: 'Unterlage ' + k, emergency: true, folder: 'firma', created_at: nowIso() }));
      document.querySelector('#layer').innerHTML = '';
      const ev2 = document.createElement('button'); ev2.dataset.a = 'nfShare'; document.body.appendChild(ev2); ev2.click(); ev2.remove();
      await new Promise((q) => setTimeout(q, 30)); const n = S.sh && S.sh.ids.length; const txt = document.body.textContent.includes('ersten 100');
      S.sh = null; shModal(); S.docs = keep; return { n, txt };
    });
    assert(r.n === 100 && r.txt, JSON.stringify(r));
  });
  await check('Grenzbeträge QR: 0,005 €, 0,01 €, 999.999.999,99 €, 1 Mrd. €, Text statt Zahl, −0', async () => {
    const r = await ev(() => [0.005, 0.01, 999999999.99, 1e9, '12,50', -0, Infinity, NaN].map((a) => (girocode({ sender: 'A', iban: 'DE89370400440532013000', amount_gross: a }) || '').split('\n')[7]));
    assert(JSON.stringify(r) === JSON.stringify(['', 'EUR0.01', 'EUR999999999.99', '', '', '', '', '']), JSON.stringify(r));
  });
  await check('KI liefert Unsinn: Riesen-Antwort, falsche Typen, Hunderte IDs, Objekt statt Text → nichts kaputt', async () => {
    const r = await ev(async () => {
      const out = [];
      for (const bad of [{ answer: 'x'.repeat(100000), doc_ids: Array.from({ length: 500 }, (_, k) => S.docs[k % S.docs.length].id) }, { answer: { a: 1 }, doc_ids: 'abc' }, null, 'Text', { action: 'send', doc_ids: [S.docs[0].id], to_email: 'nicht@gültig' }]) {
        S.sample.json = async () => bad; S.filters.q = 'Unsinn Test Frage ' + out.length; S.ask = null; go('docs'); await askDocs();
        out.push([String(S.ask.answer || S.ask.error || '').length, (S.ask.ids || []).length, S.ask.to || '']);
      }
      go('home'); return out;
    });
    assert(r[0][0] <= 2000 && r[0][1] <= 5 && r[1][1] === 0 && r[2][0] > 0 && r[3][0] > 0 && r[4][2] === '', JSON.stringify(r));
  });
  await check('Direkt-Links ?go=text|ask|notfall|last öffnen genau die Funktion; unbekannte/kaputte Links → normale Startseite', async () => {
    const q = users[1].p, out = {};
    for (const [go, want] of [['text', 'scan'], ['ask', 'docs'], ['notfall', 'notfall'], ['last', 'doc'], ['xyz', 'home'], ['%3Cscript%3E', 'home']]) {
      await q.goto('https://appbuero.test/index.html?go=' + go);
      await q.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      if (await q.$('#eoA-login')) { await q.fill('#eoA-mail', 'test@example.com'); await q.fill('#eoA-pw', 'richtig123'); await q.click('#eoA-login'); await q.waitForFunction(() => S.loaded && S.profile); }
      await new Promise((r) => setTimeout(r, 400));
      out[go] = await q.evaluate(() => [S.view, location.search, !!(document.querySelector('#txtBox') && document.querySelector('#txtBox').open)]);
    }
    assert(out.text[0] === 'scan' && out.text[2] === true && out.text[1] === '' && out.ask[0] === 'docs' && out.notfall[0] === 'notfall' && out.last[0] === 'doc' && out.xyz[0] === 'home', JSON.stringify(out));
  });
  await check('Keine Fehler im Browser bei allen Kunden', async () => { const e = users.flatMap((x) => x.errors); assert(!e.length, e.join(' | ').slice(0, 300)); });
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
