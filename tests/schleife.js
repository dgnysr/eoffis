// Nachtest 2 (24.12.2026): keine Seite darf sich in einer Schleife neu aufbauen oder den Server dauernd abfragen.
// Konto mit aktiven, abgelaufenen und gesperrten Freigabe-Links, PC-Ordner mit und ohne Namen.
const { KvStore, newPage, loadApp, chromium } = require('./siteharness');
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log((c ? 'PASS ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch(), day = (n) => new Date(Date.now() + n * 864e5).toISOString();
  for (const [fall, dir] of [['ohne PC-Ordner', null], ['PC-Ordner mit Namen', 'Belege'], ['PC-Ordner mit leerem Namen (Konto A)', ''], ['ganzes Laufwerk, Name „\\“', '\\'], ['ganzes Laufwerk, Name „D:\\“', 'D:\\']]) {
    const { page: p, errors } = await newPage(b, new KvStore(), { uid: '77777777-7777-4777-8777-777777771240' }); p.setDefaultTimeout(12000); await loadApp(p);
    await p.evaluate(async ([dir, d5, dm]) => {
      S.profile = { company_name: 'QA', industry: 'sonstiges', language: 'de', bundesland: 'NW', created_at: nowIso(), acc: { program: 'other', name: 'QA Testprogramm' } }; await store.setProfile(S.profile);
      for (let i = 0; i < 3; i++) upsertLocal('docs', await saveVersioned('docs', { id: 'd' + i, title: 'QA ' + i, sender: 'QA', status: 'reviewed', folder: 'buchhaltung', acc_type: 'rechnung', filed_at: nowIso(), page_count: 1, created_at: nowIso(), document_date: '2026-12-10', version: 0 }));
      window.__rows = [{ id: 'a', filename: 'Notfall-Mappe.zip', count: 2, expires_at: d5 }, { id: 'l', filename: 'Gesperrt.zip', count: 1, expires_at: d5, locked_at: dm }, { id: 'x', filename: 'Alt.zip', count: 1, expires_at: dm }];
      window.__lists = 0; window.APPBUERO_HOST = window.APPBUERO_HOST || {}; window.APPBUERO_HOST.share = { list: async () => { window.__lists++; return window.__rows.slice(); }, revoke: async (id) => { window.__rows = window.__rows.filter((r) => r.id !== id); }, create: async () => ({ id: 'n' }) };
      window.showDirectoryPicker = window.showDirectoryPicker || (async () => null); idbGet = async (k) => (k === 'accDir' && dir !== null ? { name: dir } : null);
      window.__renders = 0; const r = render; render = function () { window.__renders++; return r.apply(this, arguments); };
    }, [dir, day(5), day(-1)]);
    for (const v of ['acc', 'notfall', 'home', 'docs', 'tasks', 'more', 'settings', 'export', 'inv']) {
      if (!(await p.evaluate((x) => !!VIEWS[x], v))) continue;
      const r = await p.evaluate(async (x) => { const w = (ms) => new Promise((f) => setTimeout(f, ms)); go(x); await w(500); window.__renders = 0; window.__lists = 0; const el = document.querySelector('#main button,#main a'); await w(1200); return { n: window.__renders, l: window.__lists, same: !el || el.isConnected }; }, v);
      ok(r.n === 0 && r.l === 0 && r.same, `${fall}: Seite „${v}“ bleibt ruhig (Neuaufbau ${r.n}, Abfragen ${r.l})`);
    }
    const a = await p.evaluate(async () => { shRows = null; window.__lists = 0; go('acc'); await new Promise((f) => setTimeout(f, 400)); for (let i = 0; i < 5; i++) { render(); await new Promise((f) => setTimeout(f, 30)); } return { l: window.__lists, h: document.getElementById('shList').textContent, m: document.getElementById('main').textContent }; });
    ok(a.l === 1 && /Notfall-Mappe/.test(a.h) && /Gesperrt/.test(a.h), `${fall}: Links genau einmal geladen und angezeigt`);
    if (dir !== null) ok((/^[\\/]*$/.test(dir) ? /Hauptordner des Laufwerks/ : dir === 'Belege' ? /Belege/ : /PC-Ordner: D:\\/).test(a.m), `${fall}: Ordner wird angezeigt`);
    await p.click('[data-a=hoAll]'); await p.waitForSelector('#layer .modal'); ok(true, `${fall}: „An Steuerbüro übergeben“ lässt sich anklicken`);
    await p.evaluate(() => { S.accM = null; document.querySelector('#layer').innerHTML = ''; go('acc'); }); await p.waitForSelector('[data-a=shRevoke][data-v=a]'); await p.click('[data-a=shRevoke][data-v=a]'); await p.waitForFunction(() => { const e = document.getElementById('shList'); return e && /Gesperrt/.test(e.textContent) && !/Notfall-Mappe/.test(e.textContent); }); ok(true, `${fall}: gesperrter Link verschwindet sofort`);
    const er = errors.filter((x) => !/favicon|manifest|Service ?Worker|sw\.js/i.test(x)); ok(!er.length, `${fall}: keine Programmfehler ${er.slice(0, 2).join(' | ')}`); await p.context().close();
  }
  await b.close();
})();
