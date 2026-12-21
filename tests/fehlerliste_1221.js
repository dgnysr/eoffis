// Kundentest 21.12.2026 (FEHLER_UND_LOESUNGEN.md): je Fehler der „✔ Abnahmetest“, soweit ohne echtes Gerät prüfbar.
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
const fs = require('fs'), path = require('path');
let LAST = '';
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' @ ' + LAST));
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung 90 s')), 90000))]); }
  catch (e) { ok(false, name + ' – ' + String(e && e.message || e).split('\n')[0]); }
}
(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB(2);
  const opOrig = db.op.bind(db); db.op = (uid, a) => (db.offline && a.kind !== 'c_sel' && a.kind !== 'c_ins' ? { error: { message: 'TypeError: Failed to fetch' } } : opOrig(uid, a));
  const { page: p, errors } = await newPage(browser, db, { uid: '77777777-7777-4777-8777-777777771221' });
  p.setDefaultTimeout(15000);
  const settle = async () => { for (let i = 0; i < 3; i++) { await p.waitForTimeout(40); await p.waitForFunction(() => !window.__pending, null, { timeout: 15000 }).catch(() => {}); } };
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const tap = async (sel) => { LAST = 'tap ' + sel; await p.waitForSelector(sel, { state: 'attached' }); await ev((s) => document.querySelector(s).click(), sel); await settle(); };
  const main = async () => (await p.textContent('#main')).replace(/\s+/g, ' ');
  const toastTxt = () => ev(() => [...document.querySelectorAll('.toast')].map((x) => x.textContent).join(' | '));
  const pause = () => p.waitForTimeout(650);
  await loadApp(p);
  await p.evaluate(async () => { S.profile = { company_name: 'QA Fehlerliste GmbH', industry: 'sonstiges', language: 'de', bundesland: 'NW', created_at: nowIso() }; await store.setProfile(S.profile); go('home'); });

  await check('Sprachen: neue Texte in allen 6 Sprachen', async () => {
    const r = await ev(() => { const miss = []; for (const l of ['de', 'tr', 'pl', 'ru', 'ar', 'ro']) for (const k of Object.keys(I18N.de.fx)) if (!I18N[l].fx || !I18N[l].fx[k] || (l !== 'de' && I18N[l].fx[k] === I18N.de.fx[k])) miss.push(l + ':' + k); return miss; });
    ok(r.length === 0, 'fx-Texte vollständig und übersetzt: ' + r.slice(0, 6).join(', '));
  });

  await check('EO-CL-14 Datenschutz kundengerecht + Link', async () => {
    await ev(() => go('settings')); await settle();
    const r = await ev(() => { const out = {}; for (const l of ['de', 'tr', 'pl', 'ru', 'ar', 'ro']) out[l] = I18N[l].web.privacyText; return out; });
    ok(!/Testphase|prüfen|nur Beispieldaten|Claude|Anthropic|Supabase/.test(r.de), 'Deutsch: keine interne Notiz („Testphase“, „prüfen“, „nur Beispieldaten“)');
    ok(['tr', 'pl', 'ru', 'ar', 'ro'].every((l) => r[l] && r[l] !== r.de && !/Testphase|Beispieldaten/.test(r[l])), 'Text in allen 6 Sprachen, nicht Deutsch');
    ok(!!(await p.$('#main a[href*="datenschutz.html"]')), 'Link zur Datenschutzerklärung auf der Seite Einstellungen');
    await ev(() => setLang('tr')); await ev(() => render()); await settle();
    const m = await main(); ok(/Gizlilik bildirimini okuyun/.test(m) && !/Ihre Unterlagen werden verschlüsselt/.test(m), 'Türkisch gewählt → türkischer Datenschutztext');
    await ev(() => setLang('de')); await ev(() => render()); await settle();
  });

  await check('EO-CL-05 Mitarbeiterzahl 0–999', async () => {
    await ev(() => dwStart && dwStart()); await settle();
    if (!(await p.$('#dw_emp'))) { ok(false, 'Feld Mitarbeiter nicht erreichbar'); return; }
    ok((await p.getAttribute('#dw_emp', 'inputmode')) === 'numeric', 'Feld mit inputmode="numeric"');
    for (const v of ['-3', '2,5', 'abc', '9999']) {
      await p.fill('#dw_emp', v); await tap('[data-a=baDwNext]');
      ok((await p.getAttribute('#dw_emp', 'aria-invalid')) === 'true' && /ganze Zahl von 0 bis 999/.test(await main()) && !!(await p.$('#dw_emp')), `„${v}“ abgewiesen, Hinweis, nicht weiter`);
      await pause();
    }
    await p.fill('#dw_emp', '0'); ok(await ev(() => parseIntInput('0', 0, 999) === 0 && parseIntInput('12', 0, 999) === 12), '0 und 12 gültig');
  });

  await check('EO-CL-06 Pflichten-Assistent übersteht F5', async () => {
    await ev(() => { S.dw = null; }); await ev(() => dwStart()); await settle();
    await p.fill('#dw_emp', '12'); await tap('[data-a=baDwNext]'); await settle();
    await p.waitForFunction(() => S.dw && S.dw.step !== 'loading', null, { timeout: 15000 });
    const before = await ev(() => { S.dw.extra.push({ title: 'QA eigener Punkt F5', recur: 'once', due: addDays(todayISO(), 10) }); const l = S.dw.list || []; const opt = l.find((x) => !S.dw.chosen.has(x.id)) || l[0]; if (opt) S.dw.chosen.add(opt.id); render(); return { step: S.dw.step, chosen: opt ? opt.id : null }; });
    await settle();
    await p.reload(); await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 60000 }); await p.waitForTimeout(800); await settle();
    const after = await ev(() => ({ view: S.view, step: S.dw && S.dw.step, extra: S.dw && S.dw.extra.map((x) => x.title), chosen: S.dw && S.dw.chosen ? [...S.dw.chosen] : [] }));
    ok(after.view === 'dutwiz' && after.step === before.step, 'Nach F5 wieder im Assistenten, gleicher Schritt (' + JSON.stringify([after.view, after.step]) + ')');
    ok((after.extra || []).includes('QA eigener Punkt F5') && (!before.chosen || after.chosen.includes(before.chosen)), 'Eigener Punkt und Häkchen noch da');
    await ev(() => { try { sessionStorage.removeItem('appbuero.dwOpen'); localStorage.removeItem('appbuero.dwDraft'); } catch {} S.dw = null; go('home'); }); await settle();
  });

  await check('EO-CL-35 Spracheingabe: verständliche Sätze', async () => {
    await ev(() => { window.SpeechRecognition = class { start() { setTimeout(() => { this.onerror && this.onerror({ error: window.__srErr }); this.onend && this.onend(); }, 20); } abort() {} stop() {} }; });
    for (const [code, re] of [['audio-capture', /Kein Mikrofon gefunden/], ['network', /braucht Internet/], ['no-speech', /nichts gehört/], ['xyz', /hat nicht geklappt/]]) {
      await ev((c) => { window.__srErr = c; S.voice = { text: '' }; voiceModal(); voiceListen(); }, code); await p.waitForTimeout(150);
      const L = (await p.textContent('#layer')).replace(/\s+/g, ' ');
      ok(re.test(L) && !L.includes(code), `„${code}“ → ganzer Satz, kein Code-Wort`);
      ok(await ev(() => document.activeElement && document.activeElement.id === 'v_text'), `„${code}“ → Cursor im Textfeld`);
    }
    await ev(() => { window.__srErr = 'aborted'; S.voice = { text: '' }; voiceModal(); voiceListen(); }); await p.waitForTimeout(150);
    ok(!/aborted|nicht geklappt|Mikrofon gefunden/.test(await p.textContent('#layer')), '„aborted“ → keine Meldung');
    await ev(() => { setLang('ar'); window.__srErr = 'network'; S.voice = { text: '' }; voiceModal(); voiceListen(); }); await p.waitForTimeout(150);
    ok(/الإنترنت/.test(await p.textContent('#layer')), 'Arabisch: Satz auf Arabisch');
    await ev(() => { S.voice = null; voiceModal(); setLang('de'); delete window.SpeechRecognition; });
    const r = await ev(() => voiceFallback('Morgen 9 Uhr Termin beim Steuerberater'));
    ok(r.date === (await ev(() => addDays(todayISO(), 1))) && r.time === '09:00' && /Termin beim Steuerberater/.test(r.title), 'Unverändert: „Morgen 9 Uhr Termin beim Steuerberater“ → morgen 09:00');
  });

  await check('EO-CL-38 Erinnerung: sichtbares Ergebnis', async () => {
    await ev(() => { const H = window.APPBUERO_HOST; H.push.supported = () => true; H.push.permission = () => 'default'; H.push.enable = async () => { throw new Error('AbortError: push service error'); }; go('settings'); }); await settle();
    await tap('[data-a=pushOn]'); await p.waitForTimeout(100);
    ok(/konnten nicht eingeschaltet werden/.test(await toastTxt()) && !/AbortError/.test(await toastTxt()), 'Fehler → verständliche Meldung (kein technischer Text)');
    await ev(() => { const H = window.APPBUERO_HOST; H.push.enable = async () => { localStorage.setItem('appbuero.push', '1'); }; H.push.enabledHere = () => localStorage.getItem('appbuero.push') === '1'; }); await pause();
    await tap('[data-a=pushOn]'); await p.waitForTimeout(100);
    ok(/Erinnerung ist an – jeden Morgen zwischen 7 und 8 Uhr/.test(await main()) && !!(await p.$('[data-a=pushOff]')), 'Erfolg → Karte zeigt „✓ Erinnerung ist an …“ mit „Ausschalten“');
    await ev(() => go('home')); await settle();
    ok(/Erinnerung ist an/.test(await main()), 'Startseite zeigt ebenfalls „an“');
    await ev(() => { localStorage.removeItem('appbuero.push'); go('settings'); }); await settle(); await pause();
    // Nachtrag 21.12.: hängt das Anmelden, kommt nach höchstens 15 s eine Meldung und der Knopf ist wieder da
    await ev(() => { const H = window.APPBUERO_HOST; H.push.enable = () => new Promise(() => {}); });
    const t0 = Date.now(); await ev(() => document.querySelector('[data-a=pushOn]').click()); await p.waitForTimeout(300);
    ok(/wird eingeschaltet/.test(await main()), 'Während des Einschaltens: „Erinnerung wird eingeschaltet …“');
    await p.waitForFunction(() => !S.pushBusy, null, { timeout: 20000 });
    ok(Date.now() - t0 < 17000 && /konnten nicht eingeschaltet werden/.test(await toastTxt()) && !!(await p.$('[data-a=pushOn]')), 'Hängt der Browser: nach höchstens 15 s Meldung, Knopf wieder da (' + (Date.now() - t0) + ' ms)');
    await ev(() => { window.__realNotif = window.Notification; window.Notification = { permission: 'default', requestPermission: async () => 'denied' }; }); await pause();
    await tap('[data-a=pushOn]'); await p.waitForTimeout(100);
    ok(/blockiert/.test(await toastTxt()), 'Erlaubnis abgelehnt → Hinweis „blockiert“');
    await ev(() => { window.Notification = window.__realNotif; localStorage.removeItem('appbuero.push'); render(); });
    const done = await ev(() => ['de', 'tr', 'pl', 'ru', 'ar', 'ro'].map((l) => I18N[l].wn.done));
    const R3 = await ev(() => ['de', 'tr', 'pl', 'ru', 'ar', 'ro'].map((l) => { const r = I18N[l].fx.reply; return [I18N[l].wn.done, I18N[l].lu.stReq, I18N[l].lu.stReqUntil, I18N[l].wn.reqSoon].every((x) => x.endsWith(' ' + r)) && !/\{\{reply/.test(I18N[l].lu.stReq); }));
    ok(R3.every(Boolean), 'Runde 3: Bestätigung, Kontoübersicht (mit/ohne Datum) und Paketseite enden mit demselben Frist-Satz, 6 Sprachen: ' + R3);
    const deTxt = await ev(() => [t('lu.stReq'), t('lu.stReqUntil', { date: '31.12.2026' })]);
    ok(deTxt[0] === 'Anfrage eingegangen – Sie können AppBüro weiter voll nutzen. Wir melden uns innerhalb von 2 Werktagen.' && /bis 31\.12\.2026 weiter voll nutzen\. Wir melden uns innerhalb von 2 Werktagen\.$/.test(deTxt[1]), 'Kontoübersicht Deutsch: ' + deTxt.join(' | '));
    ok(/innerhalb von 2 Werktagen\.$/.test(done[0]) && /2 iş günü/.test(done[1]) && /2 dni roboczych/.test(done[2]) && /2 рабочих дней/.test(done[3]) && /يومي عمل/.test(done[4]) && /2 zile lucrătoare/.test(done[5]), 'EO-CL-18: „Wir melden uns innerhalb von 2 Werktagen.“ in 6 Sprachen');
  });

  await check('EO-CL-16 PDF über 50 Seiten / kaputte PDF', async () => {
    const r = await ev(async () => {
      await loadDraft(); S.scan.items = [];
      const realGet = window.pdfjsLib.getDocument;
      const fakePdf = (n) => ({ promise: Promise.resolve({ numPages: n, destroy() {}, getPage: async () => ({ getViewport: () => ({ width: 10, height: 10 }), render: () => ({ promise: Promise.resolve() }), getAttachments: async () => null }), getAttachments: async () => null }) });
      const out = {};
      window.pdfjsLib.getDocument = () => fakePdf(51);
      await importFiles([new File(['%PDF-1.4 x'], 'lang.pdf', { type: 'application/pdf' })]);
      out.n51 = S.scan.items.length; out.t51 = [...document.querySelectorAll('.toast')].map((x) => x.textContent).join(' ');
      window.pdfjsLib.getDocument = () => ({ promise: Promise.reject(Object.assign(new Error('Invalid PDF structure.'), { name: 'InvalidPDFException' })) });
      await importFiles([new File(['%PDF-1.4 kaputt'], 'kaputt.pdf', { type: 'application/pdf' })]);
      out.nBad = S.scan.items.length; out.tBad = [...document.querySelectorAll('.toast')].map((x) => x.textContent).join(' ');
      window.pdfjsLib.getDocument = realGet;
      return out;
    });
    ok(r.n51 === 0 && /51 Seiten\. Höchstens 50 Seiten sind möglich – bitte aufteilen/.test(r.t51), '51 Seiten → abgewiesen, keine Seite übernommen: ' + r.t51);
    ok(r.nBad === 0 && /beschädigt und kann nicht gelesen werden/.test(r.tBad), 'Kaputte PDF → Meldung, kein Beleg');
    await ev(() => go('scan')); await settle();
    ok(!/Seite erfasst|Seiten erfasst/.test(await main()) && !(await p.$('[data-a=scanFinish], [data-a=finishAi]')), 'Kein KI-Knopf nach Abweisung');
  });

  await check('EO-CL-15/28 Dateiprüfung (Bestand)', async () => {
    const r = await ev(async () => {
      await loadDraft(); S.scan.items = [];
      const mk = (txt, name, type) => new File([txt], name, { type });
      await importFiles([mk('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'a.svg', 'image/svg+xml')]); const svg = S.scan.items.length;
      await importFiles([new File([new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0])], 'b.gif', { type: 'image/gif' })]); const gif = S.scan.items.length;
      await importFiles([mk('Nur Text, keine PDF', 'c.pdf', 'application/pdf')]); const txt = S.scan.items.length;
      await importFiles([mk('<?xml version="1.0"?><katalog><artikel/></katalog>', 'd.xml', 'text/xml')]); const xml = S.scan.items.length;
      await importFiles([mk('<?xml version="1.0"?><Invoice><kaputt', 'e.xml', 'text/xml')]); const bad = S.scan.items.length;
      return [svg, gif, txt, xml, bad];
    });
    ok(r.every((n) => n === 0), 'SVG, GIF, Text-als-PDF, Nicht-Rechnungs-XML, kaputte XML → kein Beleg: ' + r);
  });

  await check('EO-CL-40 Währung zurück auf Euro', async () => {
    const id = await ev(() => { const d = { id: 'fxcur', title: 'QA Währung', sender: 'QA', document_date: '2026-12-01', amount_gross: 5, currency: 'USD', status: 'saved', folder: 'buchhaltung', analyzed_at: nowIso(), created_at: nowIso(), page_count: 0, version: 1 }; S.docs.unshift(d); store.put('docs', d); S.docUi = { step: 4, fieldsOpen: true }; go('doc', { id: d.id }); return d.id; });
    await settle(); if (!(await p.$('#f_amount_gross'))) await tap('[data-a=toggleFields]').catch(() => {});
    for (const k of ['f_amount_net', 'f_vat_amount']) if (await p.$('#' + k)) await p.fill('#' + k, '');
    await p.fill('#f_amount_gross', '119,00'); await tap('[data-a=docSave]');
    const r = await ev((i) => [getDoc(i).amount_gross, getDoc(i).currency, money(getDoc(i).amount_gross, getDoc(i).currency)], id);
    ok(r[0] === 119 && r[1] === 'EUR' && /119,00\s*€/.test(r[2]), 'Nach „5 $“ und „119,00“ → 119,00 € (' + r.join(' ') + ')');
    await pause(); await p.fill('#f_amount_gross', '5 $'); await tap('[data-a=docSave]');
    ok((await ev((i) => getDoc(i).currency, id)) === 'USD', '„5 $“ → weiterhin USD (EO-CL-12 unverändert)');
    await ev((i) => { S.docs = S.docs.filter((d) => d.id !== i); store.del('docs', i); go('home'); }, id); await settle();
  });

  await check('EO-CL-26 Firma-Checkliste zählt Anforderungen nicht', async () => {
    const r = await ev(() => {
      const req = { id: 'fxreq', title: 'Anforderung Gewerbeanmeldung und Betriebshaftpflicht', doc_type: 'Behördenschreiben', sender: 'Stadt', folder: 'firma', explanation: 'Bitte reichen Sie die Gewerbeanmeldung und den Nachweis der Betriebshaftpflicht ein.' };
      const inv = { id: 'fxinv', title: 'Rechnung Bürobedarf', doc_type: 'Rechnung', sender: 'Fremd GmbH', folder: 'buchhaltung', invoice_number: 'R-1', ocr_text: 'Steuernummer 12/345/67890 USt-IdNr. DE123456789' };
      const own = { id: 'fxown', title: 'Gewerbeanmeldung', doc_type: 'Gewerbeanmeldung', sender: 'Stadt', folder: 'firma' };
      const res = {}; for (const [k, re] of CHECK_FIRMA) res[k] = [ckHit(k, re, req), ckHit(k, re, inv), ckHit(k, re, own)];
      return res;
    });
    ok(!r.gewerbe[0] && !r.haftpflicht[0] && !r.stnr[1] && !r.ustid[1], 'Anforderungsschreiben und fremde Rechnung zählen nicht: ' + JSON.stringify(r));
    ok(r.gewerbe[2], 'Echte Gewerbeanmeldung zählt weiter');
  });

  await check('EO-CL-27 GoBD nur einmal in der Firma-Checkliste', async () => {
    await ev(() => { S.filters = { q: '', f: 'all', folder: 'firma' }; go('doclist', { k: 'f:firma' }); }); await settle();
    const n = ((await main()).match(/Verfahrensdokumentation/g) || []).length;
    ok(n === 1, '„Verfahrensdokumentation“ genau einmal (' + n + ')');
  });

  await check('EO-CL-19 „Zu prüfen“ / „Archiv“ direkt gefiltert', async () => {
    await ev(() => { S.docs.unshift({ id: 'fxa', title: 'QA archiviert', archived: true, status: 'done', folder: 'sonstiges', created_at: nowIso(), analyzed_at: nowIso() }, { id: 'fxs', title: 'QA ungeprüft', status: 'saved', folder: 'sonstiges', created_at: nowIso(), analyzed_at: nowIso() }, { id: 'fxr', title: 'QA geprüft', status: 'reviewed', folder: 'sonstiges', created_at: nowIso(), analyzed_at: nowIso() }); go('more'); }); await settle();
    await tap('[data-a=openList][data-v=review]');
    let m = await main(); const h1 = await p.textContent('header h1').catch(() => '');
    ok(/zu prüfen/i.test(h1) && /QA ungeprüft/.test(m) && !/QA geprüft|QA archiviert/.test(m), '„Zu prüfen“: nur ungeprüfte, Überschrift „zu prüfen“');
    await ev(() => go('more')); await settle(); await tap('[data-a=openList][data-v=archived]');
    m = await main(); ok(/QA archiviert/.test(m) && !/QA ungeprüft/.test(m), '„Archiv“: nur archivierte');
    await ev(() => { S.docs = S.docs.filter((d) => !/^fx[asr]$/.test(d.id)); go('home'); }); await settle();
  });

  await check('EO-CL-22/23 ZIP-Ordner, Umlaute, Währung im Gesamt-Export', async () => {
    const r = await ev(async () => {
      const d = { id: 'fxzip', title: 'Bürobedarf März', sender: 'Bürobedarf Müller', document_date: '2026-03-05', amount_gross: 10, status: 'reviewed', folder: 'buchhaltung', acc_type: 'rechnung', analyzed_at: nowIso(), created_at: nowIso(), page_count: 1 };
      S.docs.unshift(d); await store.put('docs', d); await store.put('pages', { id: 'fxzipp', docId: 'fxzip', idx: 0, data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' });
      const f = await advisorZip([d]); const z = await JSZip.loadAsync(f);
      const names = Object.keys(z.files);
      const n = { one: t('wn.hoOpen', { count: 1 }), two: t('wn.hoOpen', { count: 2 }) };
      S.docs = S.docs.filter((x) => x.id !== 'fxzip'); await store.del('docs', 'fxzip'); await store.del('pages', 'fxzipp');
      return { name: f.name, names, n };
    });
    ok(/\.zip$/.test(r.name) && r.names.includes('Uebersicht.csv'), '1 Beleg → .zip mit Uebersicht.csv');
    ok(r.names.some((x) => /^2026\/03_Maerz\/Rechnungen\/.*Buerobedarf/.test(x)), 'Ordner Jahr/Monat/Belegart, Umlaute umgeschrieben: ' + r.names.join(', '));
    ok(r.n.one === '1 Beleg noch nicht übergeben' && /2 Belege/.test(r.n.two), 'Einzahl/Mehrzahl: ' + r.n.one);
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'konto.js'), 'utf8');
    ok(/normCur\(d\.currency\) \|\| 'EUR' \/\* EO-CL-23/.test(src), 'Gesamt-Export: Spalte „Währung“ immer gefüllt');
  });

  await check('EO-CL-17 „1 Seite“ und Knopf „Branche melden“', async () => {
    const r = await ev(() => [t('web.pagesDone', { count: 1 }), t('web.pagesDone', { count: 2 }), t('dut.send')]);
    ok(r[0] === '1 Seite erfasst' && r[1] === '2 Seiten erfasst', r[0] + ' / ' + r[1]);
    await ev(() => { S.dw = null; dwStart(); }); await settle();
    const lab = await ev(() => { const b = document.querySelector('[data-a=baDwSuggest]'); return b ? b.getAttribute('aria-label') + '|' + b.textContent : ''; });
    ok(/Branche melden\|Branche melden/.test(lab) && !/Vorschlag/.test(lab), 'Senden-Knopf mit Bezeichnung „Branche melden“: ' + lab);
    await ev(() => { try { sessionStorage.removeItem('appbuero.dwOpen'); localStorage.removeItem('appbuero.dwDraft'); } catch {} S.dw = null; go('home'); }); await settle();
  });

  await check('EO-CL-39 Menüleiste deckend', async () => {
    const r = await ev(() => { const tb = document.querySelector('.tabs'); const bg = getComputedStyle(tb).backgroundColor; const m = document.querySelector('main'); return { bg, pad: parseFloat(getComputedStyle(m).paddingBottom), h: tb.getBoundingClientRect().height }; });
    ok(!/rgba\([^)]*,\s*0?\.\d+\)/.test(r.bg) && r.bg !== 'transparent', 'Hintergrund ohne Transparenz: ' + r.bg);
    ok(r.pad >= r.h, 'Inhalt endet oberhalb der Leiste (Abstand ' + r.pad + ' ≥ ' + r.h + ')');
  });

  await check('EO-CL-32 nur ein Produktname', async () => {
    const files = ['index.html', 'host.js', 'appbuero-app.js', 'manifest.webmanifest', 'freigabe.js', 'sw.js', 'rechtliches/datenschutz.html', 'rechtliches/agb.html', 'rechtliches/impressum.html', 'rechtliches/avv.html', 'rechtliches/testvereinbarung.html'];
    const hits = files.filter((f) => /eOffis/.test(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')));
    ok(hits.length === 0, 'Kein „eOffis“ in sichtbaren Dateien: ' + hits.join(', '));
    const man = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.webmanifest'), 'utf8'));
    ok(/AppBüro/.test(man.name) && /AppBüro/.test(man.short_name) && /AppBüro/.test(await p.title()), 'Manifest und Seitentitel: AppBüro');
  });

  await check('Service Worker: neuer Speichername', async () => {
    const s = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
    ok(/const SHELL = 'appbuero-shell-v2'/.test(s) && /appbuero-shell-/.test(s) && /k !== SHELL/.test(s), 'appbuero-shell-v2, alte Fassungen werden gelöscht');
  });

  await check('EO-CL-37 Offline: kein Einrichtungsassistent', async () => {
    const name0 = await ev(() => S.profile && S.profile.company_name);
    db.offline = true;
    await p.reload(); await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 60000 }); await settle();
    const m = await main();
    ok(!/Schritt 1 von 3/.test(m) && !(await p.$('#s_name')) && (await ev(() => S.view)) !== 'setup', 'Offline neu geladen: kein „Schritt 1 von 3“, kein leeres Formular');
    ok(/Keine Internetverbindung|Daten konnten nicht geladen werden/.test(m) && !!(await p.$('[data-a=fxRetry]')), 'Hinweis + „Erneut versuchen“ sichtbar');
    db.offline = false;
    await tap('[data-a=fxRetry]'); await p.waitForFunction(() => S.loaded && S.view !== 'offline', null, { timeout: 15000 }).catch(() => {});
    ok((await ev(() => S.view)) === 'home' && (await ev(() => S.profile && S.profile.company_name)) === name0, 'Wieder online: Start, Betriebsname unverändert (' + name0 + ')');
  });

  // Testzugang ohne E-Mail: Anfrage nur mit Paket, danach „Bestätigung ausstehend“
  {
    const db2 = new FakeDB(2);
    const { page: q, errors: err2 } = await newPage(browser, db2, { uid: '77777777-7777-4777-8777-777777771222' });
    q.setDefaultTimeout(15000);
    const qs = async () => { for (let i = 0; i < 3; i++) { await q.waitForTimeout(40); await q.waitForFunction(() => !window.__pending, null, { timeout: 15000 }).catch(() => {}); } };
    await q.goto('https://appbuero.test/index.html'); await q.waitForSelector('#eoA-noMail');
    ok(!/lassen sich gerade nicht laden/.test(await q.evaluate(() => document.body.textContent)), 'EO-CL-33: Startseite ohne „lassen sich gerade nicht laden“');
    await q.click('#eoA-noMail'); await q.click('#eoA-demo'); await q.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 60000 });
    await check('EO-CL-18 Unverbindlich anfragen', async () => {
      await q.evaluate(() => { S.wnPick = null; go('abo'); }); await qs();
      await q.evaluate(() => document.querySelector('[data-a=ktoAbo]').click()); await qs();
      const t1 = await q.evaluate(() => [...document.querySelectorAll('.toast')].map((x) => x.textContent).join(' '));
      ok(/zuerst „Start“ oder „Komplett“/.test(t1) && !(await q.$('#kto_mail')), 'Ohne Paketwahl: Paket-Hinweis, kein E-Mail-Fenster');
      await q.evaluate(() => document.querySelector('[data-a=wnPick][data-v=start]').click()); await qs(); await q.waitForTimeout(650);
      await q.evaluate(() => document.querySelector('[data-a=ktoAbo]').click()); await qs();
      ok(!!(await q.$('#kto_mail')), 'Mit Paket: E-Mail-Fenster „Unterlagen sichern“');
      await q.fill('#kto_mail', 'qa-anfrage@example.com'); await q.evaluate(() => document.querySelector('[data-a=ktoSend]').click()); await qs();
      await q.evaluate(() => { document.getElementById('layer').innerHTML = ''; go('abo'); }); await qs();
      const btn = await q.$('[data-a=ktoAbo]'); if (btn) { await q.evaluate(() => document.querySelector('[data-a=ktoAbo]').click()); await qs(); }
      const all = (await q.textContent('#main')) + ' ' + (await q.textContent('#layer'));
      ok(/Bestätigung ausstehend/.test(all) && /qa-anfrage@example\.com/.test(all) && !(await q.$('#kto_mail')), 'Zweiter Klick: „Bestätigung ausstehend …“ mit Adresse, kein leeres Feld');
      ok(!!(await q.$('[data-a=fxResend]')), 'Knopf „Erneut senden“');
      await q.evaluate(() => ktoSecure()); await qs();
      ok(/Bestätigung ausstehend/.test(await q.textContent('#layer')) && !!(await q.$('#layer [data-a=fxResend]')), '„Unterlagen sichern“ zeigt ebenfalls „Bestätigung ausstehend“ + „Erneut senden“');
      await q.evaluate(() => { document.getElementById('layer').innerHTML = ''; });
    });
    ok(!err2.filter((e) => !/favicon/.test(e)).length, 'Testzugang: keine Fehler im Browser: ' + err2.slice(0, 3).join(' | '));
  }

  ok(!errors.filter((e) => !/favicon|Failed to fetch/.test(e)).length, 'Keine Fehler im Browser: ' + errors.slice(0, 3).join(' | '));
  await browser.close();
})();
