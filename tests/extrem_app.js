// Extremtest der GANZEN App (Wunsch Dogan 30.11.2026): „Kein Kunde darf je einen Fehler oder Hänger sehen.“
// Vorgehen (generisch, damit auch künftige Seiten/Knöpfe automatisch mitgeprüft werden):
//  1. Echte Daten über die echten Abläufe anlegen (Rechnung mit Inventar, Vertrag, Behördenbrief, Pflichten, Aufgaben …).
//  2. Von jedem gespeicherten Datensatz Varianten mit Extremwerten erzeugen (sehr lang, HTML/Script, Arabisch, Emoji,
//     leer, Steuerzeichen, Riesen-/Negativ-Beträge, unmögliche Datumsangaben, 300 Listeneinträge).
//  3. Jede erreichbare Seite öffnen und JEDEN Knopf einzeln drücken (vorher alle Eingabefelder mit Extremwerten füllen),
//     Rückfragen bestätigen bzw. abbrechen – in drei Durchgängen: KI normal, KI liefert Unsinn, KI/Netz fällt aus.
//  Nach jedem Schritt wird geprüft: kein JS-Fehler, kein ausgeführter Fremd-Code, kein „undefined/NaN/Invalid Date/[object …]“
//  auf dem Bildschirm, nichts ragt seitlich aus dem Handy-Bildschirm (360 px), nichts hängt länger als 12 s, Seite < 1,5 s.
const fs = require('fs');
const path = require('path');
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
const assert = (c, m) => { if (!c) throw new Error(m); };
let seed = 4711; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

const STR = {
  lang: 'Ä'.repeat(3000) + ' Ende',
  wort: 'Grundstücksverkehrsgenehmigungszuständigkeitsübertragungsverordnung'.repeat(3),
  html: '<img src=x onerror="window.__xss=1"><b>fett</b>&amp;',
  script: '"><script>window.__xss=1</script>\'',
  rtl: 'شركة الأمل للتجارة والمقاولات العامة ذ.م.م – فاتورة رقم ٤٥٦',
  emoji: '🏠💶📄👨‍👩‍👧‍👦🇹🇷'.repeat(25),
  leer: '',
  space: '   ',
  steuer: 'Zeile1\n\n\nZeile2\t\u0000​‮ umgedreht',
  formel: '=HYPERLINK("http://x","klick")',
  sql: "'; DROP TABLE kv;-- ",
  kyr: 'ООО «Ромашка» Счёт № 77 – Ελληνικά – 中文发票',
};
const KINDS = Object.keys(STR);
const NUMS = [0, -0.01, 1e12, 999999999.99, -5000, 0.004, 123456.789];
const DATES = ['', '1900-01-01', '9999-12-31', '2026-02-30', '2026-13-45', '0001-01-01', '2026-11-30T23:59:59Z'];
const KEEP = /^(id|version|owner|path|created_at|updated_at|document_id|doc_ids|asset_id|duty_id|task_id|reply_id|page_ids|pages|example|template_id|industry|status|folder|kind|type|acc_type|category|state|source|lang|language|cycle|seg|rule|mode)$/;

function fuzz(v, kind, key, depth = 0) {
  if (key && KEEP.test(key)) return v;
  if (v === null || v === undefined) return depth ? v : (rnd() < 0.5 ? STR[kind] : v);
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return pick(NUMS);
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return pick(DATES);
    if (/^[a-z_]{1,24}$/.test(v)) return v; // Auswahlwerte (Ordner, Status …) kommen nie frei vom Kunden
    return STR[kind];
  }
  if (Array.isArray(v)) {
    if (!v.length) return v;
    const one = v.map((x) => fuzz(x, kind, null, depth + 1));
    if (kind === 'lang' && depth === 0) return Array.from({ length: 300 }, (_, i) => one[i % one.length]);
    return one;
  }
  if (typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = fuzz(v[k], kind, k, depth + 1); return o; }
  return v;
}

const SKIP_A = new Set(['logout', 'ktoDelGo', 'ktoDel', 'leaveDemo', 'resetDemo', 'enterDemo', 'ktoOAuth', 'pushOn', 'pushTest', 'langPick', 'setLang', 'setupLang', 'langOpen', 'voiceListen', 'askMic', 'voiceOpen']);

(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB();
  const cfg = { uid: '77777777-7777-4777-8777-777777777777', analysis: null, aiHook: null };
  const { page: p, errors } = await newPage(browser, db, cfg);
  p.setDefaultTimeout(15000);
  await p.setViewportSize({ width: 360, height: 780 });
  await p.route(/^(?!https:\/\/(appbuero\.test|proj\.supabase\.test)\/).*/, (r) => (r.request().url().startsWith('data:') || r.request().url().startsWith('blob:') ? r.continue() : r.abort()));
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  p.on('filechooser', (fc) => fc.setFiles([{ name: 'beleg.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(path.join(__dirname, 'beleg.jpg')) }]).catch(() => {}));
  await p.addInitScript(() => { window.open = () => null; window.__xss = 0; });
  const ev = (fn, a) => p.evaluate(fn, a);
  const settle = async (ms = 12000) => {
    const t0 = Date.now();
    await p.waitForTimeout(60);
    while (Date.now() - t0 < ms) {
      const busy = await ev(() => !!(window.__pending || (S && S.busy) || document.querySelector('#main .spin:not([data-ok])'))).catch(() => false);
      if (!busy) return true;
      await p.waitForTimeout(80);
    }
    return false;
  };

  await loadApp(p);
  if (await ev(() => S.view === 'setup')) { await p.fill('#s_name', 'Kebap & Söhne GmbH 👑 ' + 'Ä'.repeat(80)); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home');

  // ---------- 1. Echte Daten über die echten Abläufe ----------
  const png = await p.screenshot();
  const scan = async (analysis) => {
    cfg.analysis = analysis;
    await ev(() => { document.getElementById('layer').innerHTML = ''; S.scan = null; go('scan'); }); await p.waitForSelector('#fileIn', { state: 'attached' });
    const n0 = await ev(() => S.docs.length);
    await p.setInputFiles('#fileIn', [{ name: 'beleg.png', mimeType: 'image/png', buffer: png }]);
    await p.waitForFunction(() => S.scan && S.scan.items.length === 1 && !S.busy);
    await p.click('[data-a=finishAnalyze]');
    await p.waitForFunction((n) => S.docs.length === n + 1 && S.docs[0].analyzed_at, n0, { timeout: 30000 });
    await settle(); await ev(() => { document.getElementById('layer').innerHTML = ''; });
  };
  await scan({ assets: [{ name: 'Kühltheke Edelstahl 2 m', category: 'kueche', manufacturer: 'Bartscher', quantity: 1, unit_price_net: 3200, unit_price_gross: 3808, warranty_months: 24, electrical: true }] });
  await scan({ title: 'Mietvertrag Gewerbe', doc_type: 'Mietvertrag', folder: 'mietvertraege', is_incoming_invoice: false, payment_required: false, is_contract: true, assets: [] });
  await scan({ title: 'Aufforderung Nebenkosten', doc_type: 'Schreiben', folder: 'behoerden', is_incoming_invoice: false, requested_documents: [{ name: 'Mietvertrag', keywords: ['mietvertrag'] }], assets: [] });
  await scan({ title: 'Kassenbon', doc_type: 'Quittung', acc_type: 'quittung', folder: 'buchhaltung', amount_gross: 12.5, payment_required: false, assets: [] });
  // Pflichten (Friseur) + eigene Aufgaben + Notfall + Antwortschreiben
  await ev(async () => {
    try { go('duties'); } catch (e) {}
  });
  await settle();
  const tap = async (sel) => { await p.click(sel); await settle(); };
  await tap('[data-a=baDwStart]'); await p.waitForFunction(() => S.view === 'dutwiz' && S.baInd);
  await ev(() => { const b = document.querySelector('[data-a=baDwInd][data-v=friseur]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }); await settle();
  await p.fill('#dw_emp', '3'); await tap('[data-a=baDwNext]'); await p.waitForFunction(() => S.dw && S.dw.step === 'list');
  await tap('[data-a=baDwNo]'); await ev(() => { const c = document.getElementById('dw_ack'); c.checked = true; c.dispatchEvent(new Event('change')); }); await tap('#dw_make');
  await p.waitForFunction(() => S.duties.length > 0, null, { timeout: 20000 });
  await ev(async () => {
    for (let i = 0; i < 3; i++) { const t = await saveVersioned('tasks', { id: uid(), title: 'Aufgabe ' + i, kind: 'other', status: i === 2 ? 'done' : 'open', due_date: '2026-12-0' + (i + 1), created_at: nowIso(), version: 0, done: i === 2 }); upsertLocal('tasks', t); }
    for (const d of S.docs.slice(0, 2)) await persistDoc(d, { emergency: true });
  });
  await ev(() => reloadAll()); await p.reload(); await loadApp(p); await settle();
  const counts0 = await ev(() => ({ docs: S.docs.length, tasks: S.tasks.length, inv: S.invoices.length, rep: S.replies.length, assets: (S.assets || []).length, duties: (S.duties || []).length }));
  console.log('Ausgangsdaten', JSON.stringify(counts0));

  // ---------- 2. Extremwert-Varianten jedes Datensatzes ----------
  const rows = [...db.rows.values()].filter((r) => r.owner === cfg.uid && r.data && typeof r.data === 'object' && !Array.isArray(r.data));
  const coll = (r) => (String(r.path).match(/\/(docs|tasks|invoices|replies|assets|duties)\//) || [])[1];
  const variants = [];
  for (const r of rows) {
    const c = coll(r); if (!c) continue;
    for (const k of KINDS) { const d = fuzz(JSON.parse(JSON.stringify(r.data)), k); d.id = String(r.path).split('/').pop().slice(0, 20) + '-x' + k; d.version = 0; variants.push([c, d]); }
  }
  await ev(async (vs) => { for (const [c, d] of vs) { try { await saveVersioned(c, d); } catch (e) { console.warn('save', c, String(e && e.message).slice(0, 80)); } } }, variants);
  await p.reload(); await loadApp(p); await settle();
  const counts1 = await ev(() => ({ docs: S.docs.length, tasks: S.tasks.length, assets: (S.assets || []).length, duties: (S.duties || []).length }));
  console.log('Mit Extremwert-Varianten', JSON.stringify(counts1), 'Varianten', variants.length);

  // ---------- 3. Jede Seite, jeder Knopf ----------
  const findings = new Map();
  const note = (where, what) => { const k = what.replace(/\d+/g, '#').slice(0, 160) + ' @ ' + where.split(' ')[0]; if (!findings.has(k)) { findings.set(k, where + ' → ' + what); console.log('FUND ' + where + ' → ' + what); } };
  let errSeen = 0;
  const inspect = async (where) => {
    if (errors.length > errSeen) { errors.slice(errSeen).forEach((e) => note(where, 'JS-Fehler: ' + e.slice(0, 200))); errSeen = errors.length; }
    const r = await ev(() => {
      const vis = (el) => el && el.offsetParent !== null;
      const txt = [document.querySelector('#main'), document.querySelector('#layer'), ...document.querySelectorAll('.toast')].filter(Boolean).map((e) => e.innerText).join('\n');
      const bad = (txt.match(/[^\n]{0,30}(\bundefined\b|\bNaN\b|Invalid Date|\[object [A-Za-z]+\]|\{\{[a-z]+\}\})[^\n]{0,20}/m) || [])[0];
      const keyLike = (txt.match(/(^|\s)(web|doc|docs|scan|nf|mail|home|tasks|common|ba|acc|kto|dut|inv|set|more|pf)\.[a-z][A-Za-z_]{2,}(\s|$|,)/) || [])[0];
      const W = window.innerWidth;
      let over = null;
      if (document.documentElement.scrollWidth > W + 2) {
        const el = [...document.querySelectorAll('#main *, #layer *')].find((e) => vis(e) && e.getBoundingClientRect().right > W + 2 && getComputedStyle(e).position !== 'fixed');
        over = el ? (el.tagName + '.' + el.className + ' ' + (el.innerText || '').slice(0, 40)) : 'Seite ' + document.documentElement.scrollWidth;
      }
      return { xss: window.__xss, bad, keyLike, over, view: S.view };
    }).catch((e) => ({ dead: String(e.message).slice(0, 120) }));
    if (r.dead) return note(where, 'Seite reagiert nicht: ' + r.dead);
    if (r.xss) { note(where, 'Fremd-Code wurde ausgeführt (XSS)'); await ev(() => { window.__xss = 0; }); }
    if (r.bad) note(where, 'Anzeige „' + r.bad.trim() + '“');
    if (r.keyLike) note(where, 'Übersetzungsschlüssel sichtbar „' + r.keyLike.trim() + '“');
    if (r.over) note(where, 'ragt seitlich heraus: ' + r.over);
  };
  const fill = async () => {
    await ev((vals) => {
      let i = 0;
      for (const el of document.querySelectorAll('#main input, #main textarea, #main select, #layer input, #layer textarea, #layer select')) {
        if (el.type === 'file' || el.type === 'hidden' || el.disabled || el.readOnly) continue;
        const v = vals[(i++) % vals.length];
        if (el.tagName === 'SELECT') { if (el.options.length) el.selectedIndex = el.options.length - 1; }
        else if (el.type === 'checkbox' || el.type === 'radio') el.checked = !el.checked;
        else if (el.type === 'date') el.value = ['1900-01-01', '9999-12-31', ''][i % 3];
        else if (el.type === 'number') el.value = ['-5', '1e12', '0', '999999999.99'][i % 4];
        else if (el.type === 'email') el.value = ['a@b', 'x'.repeat(300) + '@test.de', ''][i % 3];
        else el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }, Object.values(STR)).catch(() => {});
  };
  const open = async (st) => {
    await ev((s) => { document.getElementById('layer').innerHTML = ''; const v = s.view; // wie ein Tipp auf einen Link (data-go) zu dieser Seite
      if (v === 'reply') S.replyUi = null; if (v === 'doc') S.docUi = null; if (v === 'task') S.taskDraft = null; if (v === 'invoice') S.invDraft = null; if (v === 'export') S.exSel = null; if (v === 'scan') { S.scan = null; S.crop = null; } if (v === 'erech') S.erech = null;
      go(v, s.params, { replace: true }); }, st).catch((e) => note(st.view, 'Öffnen fehlgeschlagen ' + e.message));
    const ok = await settle(); if (!ok) note(st.view + ' ' + JSON.stringify(st.params), 'Seite hängt beim Öffnen (>12 s)');
  };

  const mode = process.argv[2] || 'all';
  const runs = mode === 'all' ? ['normal', 'unsinn', 'ausfall', 'arabisch'] : [mode];
  const VIEWS_ALL = await ev(() => Object.keys(VIEWS));
  for (const run of runs) {
    cfg.aiFail = null; cfg.aiHook = null;
    if (run === 'unsinn') cfg.aiHook = () => pick([null, 'Quatsch', 42, [], { title: STR.html, amount_gross: 'viel', dates: 'morgen', assets: 'keine', next_steps: STR.lang, invoice_checks: [null, 1], requested_documents: [{ name: STR.script }], answer: STR.lang, doc_ids: ['x', null], body: null, questions: 'x', transactions: [{}] }]);
    if (run === 'ausfall') { cfg.aiFail = 'overloaded'; db.failNext = 0; }
    await ev((l) => setLang(l), run === 'arabisch' ? 'ar' : 'de');
    // Zustände sammeln: Startseiten + jedes [data-go] mit Parametern, je Seite höchstens 5 verschiedene
    const states = new Map(); const per = {};
    const add = (view, params) => { const k = view + JSON.stringify(params); if (states.has(k)) return; per[view] = (per[view] || 0) + 1; if (per[view] > 5) return; states.set(k, { view, params }); };
    for (const v of VIEWS_ALL) add(v, {});
    const ids = await ev(() => ({ doc: S.docs.map((d) => d.id), task: S.tasks.map((x) => x.id), asset: (S.assets || []).map((x) => x.id), duty: (S.duties || []).map((x) => x.id), invoice: S.invoices.map((x) => x.id), reply: S.replies.map((x) => x.id) }));
    for (const [v, list] of Object.entries(ids)) {
      const sel = list.filter((x) => /-x(lang|html|rtl|emoji|leer|steuer)$/.test(x)).concat(list.filter((x) => !/-x/.test(x))).slice(0, 8);
      for (const id of sel) { add(v, { id }); if (v === 'doc') { add('reply', { id }); add('contract', { id }); add('vdoc', { id }); } }
    }
    let clicks = 0, sn = 0;
    for (const st of states.values()) {
      if (++sn % 10 === 0) console.log(`… ${run}: ${sn}/${states.size} Seiten, ${clicks} Klicks, ${findings.size} Funde`);
      await open(st); await inspect(run + ' ' + st.view + ' öffnen ' + JSON.stringify(st.params));
      const n = await ev(() => document.querySelectorAll('#main [data-a], #main [data-go], #main [data-feat], #main summary').length).catch(() => 0);
      for (let i = 0; i < Math.min(n, 60); i++) {
        await open(st);
        await fill();
        const info = await ev(([i, skip]) => {
          const el = document.querySelectorAll('#main [data-a], #main [data-go], #main [data-feat], #main summary')[i];
          if (!el) return null;
          const a = el.dataset.a || el.dataset.go || (el.dataset.feat ? 'feat' + el.dataset.feat : 'summary');
          if (skip.includes(el.dataset.a)) return { a, skip: true };
          if (el.tagName === 'SELECT' || el.tagName === 'INPUT') { el.dispatchEvent(new Event('change', { bubbles: true })); return { a }; }
          el.scrollIntoView(); el.click(); return { a };
        }, [i, [...SKIP_A]]).catch((e) => ({ a: '?', err: e.message }));
        if (!info || info.skip) continue;
        clicks++;
        const where = run + ' ' + st.view + ' ' + JSON.stringify(st.params).slice(0, 60) + ' ' + info.a;
        const t0 = Date.now(); const ok = await settle();
        if (!ok) note(where, 'hängt (>12 s) nach Klick');
        await inspect(where);
        // Rückfrage/Modal: abwechselnd bestätigen und abbrechen, dann jeden Knopf im Modal einmal
        for (let m = 0; m < 3; m++) {
          const btn = await ev((m) => { const b = [...document.querySelectorAll('#layer button')].filter((x) => x.offsetParent !== null && !['ktoDelGo', 'logout'].includes(x.dataset.a)); if (!b.length) return null; const x = b[m % 2 ? 0 : b.length - 1]; x.click(); return x.dataset.a || x.id || x.textContent.slice(0, 20); }, m + i).catch(() => null);
          if (!btn) break;
          if (!(await settle())) note(where + ' / ' + btn, 'hängt (>12 s) im Fenster');
          await inspect(where + ' / ' + btn);
        }
        if (Date.now() - t0 > 12000) note(where, 'sehr langsam ' + (Date.now() - t0) + ' ms');
      }
      // Zeit für reines Zeichnen der Seite
      const ms = await ev((s) => { const t = performance.now(); go(s.view, s.params, { replace: true }); return performance.now() - t; }, st).catch(() => 0);
      if (ms > 1500) note(run + ' ' + st.view, 'Seite zeichnet langsam ' + Math.round(ms) + ' ms');
    }
    console.log(`Durchgang ${run}: ${states.size} Seiten-Zustände, ${clicks} Klicks`);
    if (![...findings.keys()].some((k) => k.includes(run))) console.log(`PASS Durchgang „${run}“: ${states.size} Seiten, ${clicks} Knöpfe mit Extremwerten – kein Fehler, kein Hänger, nichts ragt heraus`);
  }
  const ownRows = [...db.rows.values()].filter((r) => !String(r.path).includes(r.owner));
  if (ownRows.length) note('Server', 'Datensätze in fremdem Bereich: ' + ownRows.length);
  console.log(`\nFunde: ${findings.size}`);
  for (const v of findings.values()) console.log('FAIL ' + v);
  console.log(`\nErgebnis: ${findings.size ? 'FEHLER ' + findings.size : 'bestanden'}`);
  await browser.close();
  process.exit(findings.size ? 1 : 0);
})().catch((e) => { console.error('Abbruch', e); process.exit(2); });
