// Nachtest 24.12.2026: F-48, F-53, F-57, F-43, F-58, F-06, O-25, Ziel, KI-Hinweis, 429 beim Erneuern der Anmeldung.
const { KvStore, newPage, loadApp, chromium } = require('./siteharness');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const check = async (n, f) => { try { await f(); } catch (e) { ok(false, n + ' – ' + String(e && e.message || e).split('\n')[0]); } };
const UBL = fs.readFileSync(path.join(__dirname, 'einvoice', 'xrechnung_ubl.xml')), ZF = fs.readFileSync(path.join(__dirname, 'einvoice', 'zugferd_en16931.pdf'));
const JSZip = fs.readFileSync(path.join(__dirname, '..', 'vendor', 'jszip.min.js'), 'utf8');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
(async () => {
  const b = await chromium.launch(); const db = new KvStore();
  const { page: p, errors } = await newPage(b, db, { uid: '77777777-7777-4777-8777-777777771230' }); p.setDefaultTimeout(12000);
  for (const [re, f] of [[/vendor\/pdf\.min\.mjs/, 'pdf.min.mjs'], [/vendor\/pdf\.worker\.min\.mjs/, 'pdf.worker.min.mjs']]) await p.route(re, (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '..', 'vendor', f)), contentType: 'text/javascript' }));
  const ev = (f, a) => p.evaluate(f, a), settle = async () => { await p.waitForTimeout(100); await p.waitForFunction(() => !window.__pending).catch(() => {}); };
  const main = async () => (await p.textContent('#main')).replace(/\s+/g, ' '), toast = () => ev(() => [...document.querySelectorAll('.toast,#toast')].map((x) => x.textContent).join(' | '));
  await loadApp(p);
  await ev(async () => { S.profile = { company_name: 'QA Nachtest', industry: 'sonstiges', language: 'de', bundesland: 'NW', created_at: nowIso() }; await store.setProfile(S.profile); go('home'); });

  await check('F-48', async () => {
    const r = await ev(async ([x, z]) => {
      const un = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      const mk = async (id, title, bytes, mime, extra) => { const d = await saveVersioned('docs', Object.assign({ id, title, sender: 'QA', status: 'saved', folder: 'buchhaltung', acc_type: 'rechnung', tax_flag: 'prebook', page_count: 1, sha256: 'falsch', document_date: '2026-12-01', created_at: nowIso(), version: 0 }, extra)); upsertLocal('docs', d); return d; };
      const c = document.createElement('canvas'); c.width = c.height = 60; const pg = canvasToPage(c);
      const pdf = new Blob(['%PDF-erzeugt']); window.__ptp = pagesToPdf; pagesToPdf = () => pdf;
      for (const [id, t0, bytes, mime] of [['zf', 'QA-ZF-0003', un(z), 'application/pdf'], ['xr', 'QA-XR', un(x), 'application/xml'], ['sc', 'Gescannt', null, null]]) {
        const isX = mime === 'application/xml'; const extra = { file_kind: isX ? 'xml' : 'pdf' };
        if (bytes) { let s = ''; for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode(...bytes.subarray(k, k + 8192)); const b64 = btoa(s), name = 'orig.' + extra.file_kind, h = await einSha(bytes); // Original wie in der App ablegen
          await store.put('origs', { id: id + 'o', docId: id, pid: id + 'p', idx: 0, parts: 1, name, mime, size: bytes.length, sha256: h, b64 }); extra.origs = [{ pid: id + 'p', name, mime, size: bytes.length, sha256: h, parts: 1, main: true }]; }
        await mk(id, t0, bytes, mime, extra); await store.put('pages', Object.assign({ id: id + 'p', docId: id, idx: 0 }, isX ? { xml: 'gekürzte Kopie' } : pg));
      }
      const files = {}; const Z = window.JSZip; window.JSZip = function () { return { file: (n, v) => { files[n] = v; }, generateAsync: async () => new Blob(['zip']) }; };
      S.exSel = new Set(['zf', 'xr', 'sc']); S.exTab = 'prebook'; const sv = saveFile; saveFile = async () => {};
      try { await exportZip(); } finally { window.JSZip = Z; saveFile = sv; pagesToPdf = window.__ptp; }
      const out = {}; for (const [n, v] of Object.entries(files)) { const u = new Uint8Array(await new Blob([v]).arrayBuffer()); out[n] = [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map((k) => k.toString(16).padStart(2, '0')).join(''); }
      return { out, csv: files['Uebersicht.csv'] }; }, [UBL.toString('base64'), ZF.toString('base64')]);
    const names = Object.keys(r.out).filter((n) => !/Uebersicht/.test(n)), rows = r.csv.split('\r\n').slice(1);
    ok(names.length === 3 && names.every((n) => rows.some((l) => l.includes(`"${n}"`) && l.includes(r.out[n]))), 'F-48 Prüfsumme in Uebersicht.csv = Datei im ZIP, bei allen Belegen');
    ok(r.out[names.find((n) => /ZF-0003.*\.pdf$/.test(n))] === sha(ZF) && r.out[names.find((n) => /QA-XR.*\.xml$/.test(n))] === sha(UBL), 'F-48 ZUGFeRD-PDF und XRechnung Byte für Byte als Original im ZIP');
  });
  await check('F-53', async () => {
    await ev(() => { S.taskDraft = null; go('task', { id: 'new' }); }); await settle();
    await p.fill('#t_title', 'QA Frist'); await p.fill('#t_due', '20.01.2027'); await p.fill('#t_time', '09:30'); await p.fill('#t_notes', 'Notiz');
    const rd = () => ev(() => ['t_title', 't_due', 't_time', 't_notes'].map((i) => document.getElementById(i).value).join('|'));
    for (const l of ['tr', 'ar', 'de']) { await p.click('[data-a=langOpen],#top [data-a^=lang]').catch(() => {}); if (await p.$(`#layer [data-a=langPick][data-v=${l}]`)) await p.click(`#layer [data-a=langPick][data-v=${l}]`); else await ev((x) => langSave(x), l); await p.waitForTimeout(500); await settle(); const v = await rd(); ok(v === 'QA Frist|20.01.2027|09:30|Notiz' && (await ev(() => lang)) === l, `F-53 Sprache ${l}: Titel, Datum, Uhrzeit, Notiz bleiben (${v})`); }
    await p.click('[data-a=taskSave]'); await p.waitForFunction(() => S.tasks.some((x) => x.title === 'QA Frist')); const t = await ev(() => S.tasks.find((x) => x.title === 'QA Frist')); ok(t.due_date === '2027-01-20', 'F-53 Frist wird mit Datum gespeichert');
    await ev(() => { S.taskDraft = null; go('task', { id: 'new' }); }); await settle(); ok((await rd()) === '|||', 'F-53 neue Frist beginnt leer');
  });
  await check('F-57', async () => {
    await ev(async () => { const h = (name, perm) => ({ name, perm }); window.__db = {}; idbGet = async (k) => window.__db[k] || null; idbSet = async (k, v) => { window.__db[k] = v; };
      window.__mk = (name, perm) => Object.assign(h(name), { queryPermission: async () => (perm === 'granted' ? 'granted' : 'prompt'), requestPermission: async () => perm }); window.__db.accDir = window.__mk('PC_ORDNER_TEST', 'granted'); S.pcName = 'PC_ORDNER_TEST'; window.showDirectoryPicker = async () => window.__mk('', 'denied'); go('acc'); });
    await settle(); await ev(() => document.querySelector('[data-a=accPcPick]').click()); await settle();
    ok(/weiter in „PC_ORDNER_TEST“ gespeichert/.test(await toast()) && (await ev(() => window.__db.accDir.name)) === 'PC_ORDNER_TEST' && /PC_ORDNER_TEST/.test(await main()), 'F-57 „Nicht zulassen“: Meldung, alter Ordner bleibt eingestellt');
    await ev(() => { window.showDirectoryPicker = async () => { throw new DOMException('x', 'AbortError'); }; document.querySelector('[data-a=accPcPick]').click(); }); await settle(); ok((await ev(() => window.__db.accDir.name)) === 'PC_ORDNER_TEST', 'F-57 Abbrechen im Ordner-Fenster: alter Ordner bleibt');
    await ev(() => { window.showDirectoryPicker = async () => window.__mk('NEU', 'granted'); document.querySelector('[data-a=accPcPick]').click(); }); await settle(); ok(/NEU/.test(await main()), 'F-57 „Zulassen“: neuer Ordner gilt');
  });
  await check('F-43', async () => {
    const r = await ev(async () => { const d = await saveVersioned('duties', { id: 'er', template_id: 'alle.erechnung', title: { de: 'E-Rechnungen empfangen und im Original aufbewahren' }, active: true, recur: 'once', next_due: '2027-02-20', proofs: [], updated_flag: false, version: 5 }); S.duties.push(d);
      const own = await saveVersioned('duties', { id: 'ow', template_id: 'x.y', title: { de: 'Neuer Titel' }, active: true, recur: 'once', next_due: '2027-02-21', proofs: [], version: 5 }); S.duties.push(own);
      for (const [id, du, title, due] of [['t1', 'er', 'E-Rechnungen: empfangen und ab 2027/2028 selbst ausstellen', '2027-02-20'], ['t2', 'ow', 'Mein eigener Titel', '2027-02-21']]) upsertLocal('tasks', await saveVersioned('tasks', { id, duty_id: du, title, due_date: due, status: 'open', version: 3 })); await dutySync(); return ['t1', 't2'].map((i) => S.tasks.find((x) => x.id === i).title); });
    ok(r[0] === 'E-Rechnungen empfangen und im Original aufbewahren', 'F-43 alter Titel der offenen Frist wird angeglichen (Fall Konto MIG)'); ok(r[1] === 'Mein eigener Titel', 'F-43 selbst geänderter Titel bleibt');
  });
  await check('F-58', async () => {
    const day = new Date().toISOString().slice(0, 10); db.aiUsage = [{ day, calls: 300, usd: 1 }]; await ev(async () => { await aiQuotaLoad(); go('home'); }); await settle(); const m = await p.textContent('.scanhero');
    ok(!/KI/.test(m) && /sicher ablegen/.test(m), 'F-58 Startkachel bei 0 KI ohne KI-Werbung'); db.aiUsage = [{ day, calls: 0, usd: 0 }]; await ev(async () => { await aiQuotaLoad(); go('home'); }); ok(/KI erkennt/.test(await p.textContent('.scanhero')), 'F-58 sonst wie bisher');
  });
  await check('F-06', async () => {
    const g = (s) => Buffer.from(UBL.toString('utf8').replace('</cbc:IssueDate>', '</cbc:IssueDate><cbc:DueDate>2026-12-31</cbc:DueDate>').replace('TypeCode>380<', `TypeCode>${s}<`)); const read = async (s) => { await ev(() => { S.erech = null; go('erech'); }); await settle(); await p.setInputFiles('#erIn', [{ name: 'g.xml', mimeType: 'application/xml', buffer: g(s) }]); await p.waitForFunction(() => S.erech && S.erech.parsed && !S.erech.busy); await settle(); return main(); };
    const c = await read('381'), r = await read('380'); ok(!/31\.12\.2026|IBAN/.test(c) && /Gutschrift/.test(c), 'F-06 Lesekarte Gutschrift ohne Fälligkeit und IBAN'); ok(/31\.12\.2026/.test(r) && /IBAN/.test(r), 'F-06 normale Rechnung zeigt beides weiter');
  });
  await check('O-25', async () => {
    await ev(async () => { const d = await saveVersioned('docs', { id: 'o25', title: 'QA O25', sender: 'QA', status: 'reviewed', folder: 'buchhaltung', acc_type: 'rechnung', filed_at: nowIso(), is_incoming_invoice: true, page_count: 1, created_at: nowIso(), advisor_sent_at: nowIso(), pc_saved_at: nowIso(), transfers: [{ to: 'QA Testprogramm', via: 'mail', at: nowIso() }], version: 0 }); upsertLocal('docs', d); go('doc', { id: 'o25' }); }); await settle();
    if (!(await p.$('[data-a=accUnmark]'))) await ev(() => { S.docUi.step = 4; render(); });
    ok((await p.$$('[data-a=accUnmark]')).length === 3, 'O-25 „Markierung entfernen“ an allen drei Kennzeichen');
    await p.click('[data-a=accUnmark][data-v=advisor]'); await p.click('#askNo'); ok(!!(await ev(() => getDoc('o25').advisor_sent_at)), 'O-25 Abbrechen ändert nichts');
    for (const v of ['advisor', 'transfer', 'pc']) { await p.click(`[data-a=accUnmark][data-v=${v}]`); await p.click('#askYes'); await p.waitForFunction((k) => !document.querySelector(`[data-a=accUnmark][data-v=${k}]`), v); }
    const d = await ev(() => getDoc('o25')); ok(!d.advisor_sent_at && !d.transfers.length && !d.pc_saved_at && !!(await p.$('[data-a=accTransfer]')), 'O-25 nach Rückfrage entfernt, Beleg wieder übertragbar');
  });
  await check('O-25 mehrfach', async () => {
    await ev(async () => { const d = await saveVersioned('docs', { id: 'o25m', title: 'QA mehrfach', sender: 'QA', status: 'reviewed', folder: 'buchhaltung', acc_type: 'rechnung', filed_at: nowIso(), page_count: 1, created_at: nowIso(), advisor_sent_at: nowIso(), version: 0, transfers: [{ to: 'datev', via: 'mail', at: '2026-12-01T10:00:00Z' }, { to: 'lexware', via: 'mail', at: '2026-12-10T10:00:00Z' }, { to: 'sevdesk', via: 'mail', at: '2026-12-20T10:00:00Z' }] }); upsertLocal('docs', d); go('doc', { id: 'o25m' }); }); await settle();
    if (!(await p.$('[data-a=accUnmark]'))) await ev(() => { S.docUi.step = 4; render(); });
    for (const [name, left] of [['sevdesk', 2], ['lexware', 1], ['datev', 0]]) {
      ok(new RegExp('Übertragen an[^✓]*' + name, 'i').test(await main()), `O-25 mehrere Übertragungen: angezeigt wird die letzte (${name})`);
      await p.click('[data-a=accUnmark][data-v=transfer]'); await p.click('#askYes'); await p.waitForFunction((n) => getDoc('o25m').transfers.length === n, left); await settle();
      const s = await ev(async () => { const x = (await store.all('docs')).find((k) => k.id === 'o25m'); return { to: x.transfers.map((k) => k.to).join(), adv: !!x.advisor_sent_at }; });
      ok(s.to === ['datev', 'lexware', 'sevdesk'].slice(0, left).join() && s.adv, `O-25 nur die letzte entfernt, gespeichert: übrig „${s.to}“, Steuerberater-Kennzeichen bleibt`);
    }
    ok(!(await p.$('[data-a=accUnmark][data-v=transfer]')) && !!(await p.$('[data-a=accTransfer]')), 'O-25 nach der letzten: wieder „nicht übertragen“');
  });
  await check('Ziel', async () => {
    const r = await ev(() => { const o = [], a = S.profile.acc; for (const x of [{ handover: 'lexware', program: 'other', name: 'QA Testprogramm' }, { handover: 'zip', program: 'other' }, { program: 'datev' }, {}]) { S.profile.acc = x; o.push(hoTarget() && hoName(hoTarget())); } S.profile.acc = a; return o; });
    ok(r[0] === 'QA Testprogramm' && /ZIP/.test(r[1]) && /DATEV/.test(r[2]) && !r[3], 'Ziel im Ordner = Ziel im Fenster: ' + r.join(' / '));
  });
  await check('KI-Hinweis Schritt 3', async () => {
    for (const [l, re] of [['de', /Kostet 2 KI-Auswertungen/], ['tr', /2 yapay/], ['pl', /2 analizy/], ['ru', /2 ИИ/], ['ar', /تحليلين/], ['ro', /2 analize/]]) for (const sug of [false, true]) {
      const r = await ev(async ([l, sug]) => { lang = l; S.sample = S.sample || Object.assign(async () => '', { json: async () => ({}) }); const d = getDoc('o25'); d.suggested_action = sug ? { type: 'reply', question: 'Antworten?' } : null; go('doc', { id: 'o25' }); S.docUi = Object.assign(S.docUi || {}, { step: 3 }); render(); const h = document.getElementById('main').innerHTML; const bs = [...document.querySelectorAll('[data-a=replyGo]')]; return { txt: document.getElementById('main').textContent, first: h.indexOf(esc(t('nt.reply2'))), btn: h.indexOf('data-a="replyGo"'), n: bs.length }; }, [l, sug]);
      ok(re.test(r.txt) && r.first >= 0 && r.first < r.btn && r.n === 2, `KI-Hinweis steht vor „Antwort“ und „Stellungnahme“ (${l}${sug ? ', mit Empfehlung' : ''})`);
    }
    await ev(() => { lang = 'de'; });
  });
  await check('Inventar-Doppel', async () => {
    const r = await ev(async () => {
      S.assets = []; const O = {}, L = { name: 'Laptop Lenovo ThinkPad E14', category: 'it', quantity: 1, unit_price_net: 899, electrical: true };
      const mk = async (id, no, extra) => { const d = await saveVersioned('docs', Object.assign({ id, title: id, sender: 'QA Technik', invoice_number: no, document_date: '2026-12-10', acc_type: 'rechnung', status: 'saved', folder: 'buchhaltung', page_count: 1, created_at: nowIso(), version: 0 }, extra)); upsertLocal('docs', d); return d; };
      const run = async (d, list) => { const st = {}; await invApply(d, list || [L], st); return invResult(st); };
      O.a = await run(await mk('mix', 'INV-MIX')); O.b = await run(await mk('lap', 'INV-LAP')); O.n1 = S.assets.length; O.ask1 = S.assets.filter(invDupTwin).length;
      O.c = await run(await mk('lap2', 'INV-LAP')); O.n2 = S.assets.length; // dieselbe Rechnung noch einmal
      O.leer = await run(await mk('nix', 'INV-0'), []);
      O.d = await run(await mk('ohne', null)); O.n3 = S.assets.length; O.ask2 = S.assets.filter(invDupTwin).length;
      const T = { name: 'Drucker', category: 'it', quantity: 1, unit_price_net: null }; await run(await mk('ls', null, { acc_type: 'lieferschein' }), [T]); O.e = await run(await mk('re', 'INV-9'), [Object.assign({}, T, { unit_price_net: 300 })]); O.dr = S.assets.filter((x) => x.name === 'Drucker').length;
      go('doc', { id: 'ohne' }); return O; });
    ok(/übernommen: 1/.test(r.a) && /übernommen: 1/.test(r.b) && r.n1 === 2 && r.ask1 === 0, 'Zwei Rechnungen mit eigener Nummer = zwei Gegenstände: ' + r.b);
    ok(/Schon im Inventar: Laptop/.test(r.c) && !/Keine Anschaffungen/.test(r.c) && r.n2 === 2, 'Dieselbe Rechnung noch einmal: Meldung passt zur Anzeige: ' + r.c); ok(/Keine Anschaffungen/.test(r.leer), 'Nichts gefunden → „Keine Anschaffungen gefunden.“');
    ok(r.n3 === 3 && r.ask2 === 1, 'Rechnungsnummer fehlt: eigener Eintrag und Rückfrage statt stiller Verknüpfung'); ok(r.dr === 1 && /Schon im Inventar/.test(r.e), 'Lieferschein + Rechnung bleibt ein Gegenstand');
    ok(/Möglicherweise doppelt/.test(await main()), 'Rückfrage steht am Beleg'); await ev(() => go('inv')); ok(/Möglicherweise doppelt/.test(await main()), 'Rückfrage steht im Inventar');
    await p.click('[data-a=ntDupSame]'); await p.waitForFunction(() => S.assets.filter((x) => /Laptop/.test(x.name)).length === 2 && !document.querySelector('.invdup')); ok(await ev(() => S.assets.some((x) => x.doc_ids.includes('ohne') && x.doc_ids.length > 1)), '„Derselbe Gegenstand“ führt zusammen, Beleg bleibt verknüpft');
    await ev(async () => { const d = getDoc('ohne'); await saveVersioned('docs', d); upsertLocal('docs', await saveVersioned('docs', Object.assign({}, d, { id: 'ohne2', title: 'ohne2', version: 0 }))); await invApply(getDoc('ohne2'), [{ name: 'Laptop Lenovo ThinkPad E14', unit_price_net: 899, quantity: 1 }]); go('inv'); });
    await p.click('[data-a=ntDupTwo]'); await p.waitForFunction(() => !document.querySelector('.invdup')); ok(await ev(() => S.assets.filter((x) => /Laptop/.test(x.name)).length === 3), '„Zwei Gegenstände“ behält beide');
    ok(await ev(() => { const x = invRules({ lines: [{ name: 'Konferenztisch Eiche', qty: 1, unit: 'C62', price: 480, net: 480 }, { name: 'Wanduhr Messing', qty: 1, unit: 'C62', price: 480, net: 480 }] }, false); return x[0].on && !x[1].on; }), 'Möbel zählen als erkannter Gegenstand (angehakt), andere Stückware ab 250 € ohne Häkchen');
  });
  await check('KI-Hinweis', async () => {
    await ev(() => { S.sample = S.sample || Object.assign(async () => '', { json: async () => ({ questions: [] }) }); S.replyUi = null; go('reply', { id: 'o25' }); }); await settle(); ok(/Kostet 2 KI-Auswertungen/.test(await main()), 'Antwortentwurf: „Kostet 2 KI-Auswertungen“ vor dem Klick');
    const m = await ev(() => { const o = []; for (const l of ['tr', 'pl', 'ru', 'ar', 'ro']) for (const k of Object.keys(I18N.de.nt)) if (!I18N[l].nt[k] || I18N[l].nt[k] === I18N.de.nt[k]) o.push(l + ':' + k); return o; }); ok(!m.length, 'Texte in 6 Sprachen ' + m);
  });
  const er = errors.filter((x) => !/favicon|manifest|Service ?Worker|sw\.js/i.test(x)); ok(!er.length, 'Keine Programmfehler ' + er.slice(0, 2).join(' | ')); await p.context().close();

  // Echte supabase-js-Bibliothek, nachgebaute Server-Antworten
  await check('429', async () => {
    const q = await (await b.newContext()).newPage(); await q.route('**/*', (r) => r.fulfill({ body: '<html></html>', contentType: 'text/html' })); await q.goto('https://appbuero.test/'); await q.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '..', 'vendor', 'supabase.min.js'), 'utf8') });
    const host = fs.readFileSync(path.join(__dirname, '..', 'host.js'), 'utf8'), src = host.match(/const authFetch = async[\s\S]*?\n  \};/)[0]; ok(/global: \{ fetch: authFetch \}/.test(host), '429 Schutz ist eingebunden');
    const r = await q.evaluate(async (src) => {
      const mkJwt = (exp) => ['{"alg":"HS256","typ":"JWT"}', JSON.stringify({ sub: 'u', exp }), 'x'].map((s) => btoa(s).replace(/=+$/, '')).join('.');
      const run = async (fix, mode) => { const real = window.fetch; let n = 0; const now = Math.floor(Date.now() / 1000), srv = now - 7200; // Geräteuhr geht 2 Stunden vor
        window.fetch = async (u) => { n++; return mode === '429' ? new Response('{"code":429,"error_code":"over_request_rate_limit","msg":"Request rate limit reached"}', { status: 429, headers: { 'content-type': 'application/json' } }) : new Response(JSON.stringify({ access_token: mkJwt(srv + 3600), token_type: 'bearer', expires_in: 3600, expires_at: srv + 3600, refresh_token: 'r' + n, user: { id: 'u' } }), { status: 200, headers: { 'content-type': 'application/json' } }); };
        const f = fix ? new Function(src + ';return authFetch;')() : (...a) => window.fetch(...a); const key = 'k' + fix + mode; localStorage.setItem(key, JSON.stringify({ access_token: mkJwt(now - 10), refresh_token: 'r0', expires_in: 3600, expires_at: now - 10, token_type: 'bearer', user: { id: 'u' } }));
        const c = supabase.createClient('https://x.supabase.co', 'k', { auth: { storageKey: key, autoRefreshToken: false, detectSessionInUrl: false, lock: async (_n, _t, fn) => fn() }, global: { fetch: f } }); let out = 0; c.auth.onAuthStateChange((e) => { if (e === 'SIGNED_OUT') out++; });
        const lim = new Promise((res) => setTimeout(res, 4000)); for (let i = 0; i < 6; i++) await Promise.race([c.auth.getSession(), lim]); await new Promise((res) => setTimeout(res, 50)); const kept = !!localStorage.getItem(key); window.fetch = real; return { n, out, kept }; };
      return { alt: await run(false, '429'), neu: await run(true, '429'), uhrAlt: await run(false, 'ok'), uhrNeu: await run(true, 'ok') }; }, src);
    ok(!r.alt.kept && r.alt.out > 0, '429 vorher: Bibliothek löscht die Anmeldung (Fehler nachgestellt) ' + JSON.stringify(r.alt)); ok(r.neu.kept && !r.neu.out, '429 jetzt: Anmeldung bleibt erhalten ' + JSON.stringify(r.neu));
    ok(r.uhrAlt.n >= 6 && r.uhrNeu.n === 1, `Geräteuhr 2 Std. vor: vorher ${r.uhrAlt.n} Erneuerungen bei 6 Zugriffen, jetzt ${r.uhrNeu.n}`);
  });
  await b.close();
})();
