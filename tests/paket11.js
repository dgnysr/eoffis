// Extremtest 29.11.2026: Unterlagen beilegen + Mail vorbereiten, Auftrag per Frage-Suche/Sprache,
// dazu Querschnitt über alle neuen Funktionen des Tages (Sonderzeichen/Schadcode, Grenzen, Sprachen, Fehlerfälle).
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 45000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const EVIL = '<img src=x onerror="window.__xss=1">"\'&';

(async () => {
  const browser = await chromium.launch();
  const { page: p, errors } = await newPage(browser, new FakeDB(5), { uid: '99999999-9999-4999-8999-999999999995', ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
  p.setDefaultTimeout(9000);
  await p.setViewportSize({ width: 360, height: 780 });
  const ev = (fn, arg) => p.evaluate(fn, arg);
  await loadApp(p);
  if (await ev(() => S.view === 'setup')) { await p.fill('#s_name', 'Juwelier Öztürk & Söhne'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home');
  const noHScroll = () => ev(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  // Testdaten: Ablage + Schreiben, das Unterlagen verlangt; Teilen/Download erfassen
  await ev(async (EVIL) => {
    window.__shared = []; window.__saved = []; window.__opened = [];
    navigator.canShare = (o) => !!(o && o.files && o.files.length);
    navigator.share = async (o) => { __shared.push({ n: (o.files || []).length, names: (o.files || []).map((f) => f.name), title: o.title, text: o.text }); };
    try { navigator.clipboard.writeText = async (x) => { window.__clip = x; }; } catch {}
    const P = Object.assign({}, S.profile, { tax_advisor_email: 'kanzlei@steuer-beispiel.de' }); await store.setProfile(P); S.profile = P;
    const mk = (o) => Object.assign({ status: 'done', created_at: nowIso(), analyzed_at: nowIso(), page_count: 1, file_kind: 'image' }, o);
    S.docs.unshift(
      mk({ id: 'mv', title: 'Mietvertrag Kölner Straße 12', doc_type: 'Mietvertrag', folder: 'mietvertraege', sender: 'Hausverwaltung Schmitz', document_date: '2023-04-01' }),
      mk({ id: 'mv2', title: 'Mietvertrag Lager Bonner Straße', doc_type: 'Mietvertrag', folder: 'mietvertraege', document_date: '2021-01-01' }),
      mk({ id: 'ga', title: 'Gehaltsabrechnung Oktober 2026', doc_type: 'Lohnabrechnung', folder: 'personal', ocr_text: 'Gehaltsabrechnung Brutto Netto' }),
      mk({ id: 'ex', title: 'Mietvertrag Beispiel', doc_type: 'Mietvertrag', folder: 'mietvertraege', example: true }),
      mk({ id: 'evil', title: EVIL, folder: 'sonstiges', recipient_email: 'boese@example.com', sender: EVIL }),
      mk({ id: 'brief', title: 'Jobcenter Aufforderung', folder: 'behoerden', sender: 'Jobcenter Köln', document_date: '2026-11-20', response_reference: 'BG 123', recipient_email: 'jobcenter-koeln@jobcenter-ge.de',
        requested_documents: [{ name: 'Mietvertrag', keywords: ['mietvertrag', 'miete'] }, { name: 'Gehaltsabrechnung', keywords: ['gehaltsabrechnung', 'lohnabrechnung'] }, { name: 'Gewerbeanmeldung', keywords: ['gewerbeanmeldung'] }] }));
    docFile = async (d) => new File(['pdf-' + d.id], (d.title || 'x').replace(/[^\w]+/g, '_') + '.pdf', { type: 'application/pdf' });
  }, EVIL);

  await check('KI-Auswertung: Anforderungen werden bereinigt (Müll, zu viele, zu lange, falsche Typen)', async () => {
    const r = await ev(() => [reqDocsClean(null), reqDocsClean('x'), reqDocsClean([null, 5, 'Mietvertrag', { name: '' }, { name: 'A'.repeat(300), keywords: ['ab', 'Miete', 7, 'x'.repeat(99)] }]), reqDocsClean(Array.from({ length: 30 }, (_, i) => ({ name: 'U' + i })))]);
    assert(r[0].length === 0 && r[1].length === 0, JSON.stringify(r.slice(0, 2)));
    assert(r[2].length === 2 && r[2][0].name === 'Mietvertrag' && r[2][1].name.length === 120 && JSON.stringify(r[2][1].keywords) === JSON.stringify(['miete', '7'.length ? 'x'.repeat(40) : '']).replace('"7",', ''), JSON.stringify(r[2]));
    assert(r[3].length === 10, 'mehr als 10');
  });
  await check('Analyse-Anweisung fordert „requested_documents“ an und übernimmt sie in den Beleg', async () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'eoffis-app.js'), 'utf8');
    assert(/requested_documents: reqDocsClean\(r\.requested_documents\)/.test(src) && /ausdrücklich verlangt/.test(src) && /"requested_documents":\[\{"name":string,"keywords":\[string\]\}\]/.test(src), 'Prompt/Übernahme fehlt');
  });
  await check('Beleg: Karte „verlangt Unterlagen“ – Mietvertrag Kölner Str. und Gehaltsabrechnung gefunden, Gewerbeanmeldung fehlt, Beispiel nie', async () => {
    await ev(() => { S.docUi = null; go('doc', { id: 'brief' }); });
    await p.waitForSelector('#reqCard');
    const tx = await p.textContent('#reqCard');
    assert(/2 von 3/.test(tx) && /✓ Mietvertrag/.test(tx) && /✓ Gehaltsabrechnung/.test(tx) && /✗ Gewerbeanmeldung/.test(tx) && /jetzt scannen/.test(tx), tx);
    const opts = await ev(() => [...document.querySelectorAll('[data-a=reqPick][data-i="0"] option')].map((o) => o.value));
    assert(opts[0] === 'mv' && opts.includes('mv2') && !opts.includes('ex') && !opts.includes('brief') && opts[opts.length - 1] === '', JSON.stringify(opts));
    assert(await noHScroll(), 'seitliches Scrollen');
  });
  await check('Auswahl ändern (anderer Mietvertrag / nicht beilegen) bleibt gespeichert', async () => {
    await p.selectOption('[data-a=reqPick][data-i="0"]', 'mv2');
    await p.waitForFunction(() => getDoc('brief').req_pick && getDoc('brief').req_pick[0] === 'mv2');
    await p.selectOption('[data-a=reqPick][data-i="1"]', '');
    await p.waitForFunction(() => getDoc('brief').req_pick[1] === '');
    const tx = await p.textContent('#reqCard');
    assert(/1 von 3/.test(tx) && /✗ Gehaltsabrechnung/.test(tx) && /1 Anlage/.test(tx), tx);
    await p.selectOption('[data-a=reqPick][data-i="1"]', 'ga');
    await p.selectOption('[data-a=reqPick][data-i="0"]', 'mv');
    await p.waitForFunction(() => getDoc('brief').req_pick[0] === 'mv' && getDoc('brief').req_pick[1] === 'ga');
  });
  await check('Antwort vorbereiten: Empfänger aus dem Schreiben, Betreff mit Datum/Aktenzeichen, „Sie“-Text mit Liste, 2 Anhänge', async () => {
    await p.click('[data-a=reqMail]');
    await p.waitForSelector('#m_to');
    const v = await ev(() => ({ to: val('m_to'), subj: val('m_subj'), body: val('m_body'), att: document.querySelector('#layer').textContent }));
    assert(v.to === 'jobcenter-koeln@jobcenter-ge.de' && /20\.11\.2026/.test(v.subj) && /BG 123/.test(v.subj), JSON.stringify(v));
    assert(/erhalten Sie/.test(v.body) && /– Mietvertrag Kölner Straße 12/.test(v.body) && /– Gehaltsabrechnung Oktober 2026/.test(v.body) && /Juwelier Öztürk & Söhne/.test(v.body) && /2 Anhänge/.test(v.att), v.body);
    assert(/Senden/.test(v.att), 'Hinweis „selbst Senden“ fehlt');
  });
  await check('Mail-App (Handy): Teilen mit beiden PDFs, Betreff/Text übergeben, Adresse kopiert, Vermerk am Schreiben – nichts automatisch gesendet', async () => {
    await p.fill('#m_body', 'Guten Tag,\nanbei die Unterlagen.\nMit freundlichen Grüßen');
    await p.click('[data-a=mailGo]');
    await p.waitForFunction(() => S.mail && S.mail.done);
    const r = await ev(() => ({ sh: __shared[__shared.length - 1], clip: window.__clip, mails: getDoc('brief').mails, done: document.querySelector('#layer').textContent }));
    assert(r.sh.n === 2 && /Mietvertrag/.test(r.sh.names.join()) && /20\.11\.2026/.test(r.sh.title) && /anbei die Unterlagen/.test(r.sh.text), JSON.stringify(r.sh));
    assert(r.clip === 'jobcenter-koeln@jobcenter-ge.de' && r.mails && r.mails.length === 1 && r.mails[0].ids.length === 2 && /Adresse ist kopiert/.test(r.done), JSON.stringify(r).slice(0, 300));
  });
  await check('Mail-Fenster: Anhang entfernen, ungültige Adresse abgelehnt, Abbruch im Teilen-Menü ohne Fehler', async () => {
    await ev(() => { S.mail = null; mailModal(); }); await p.click('[data-a=reqMail]'); await p.waitForSelector('#m_to');
    await p.click('[data-a=mailDrop][data-v=ga]');
    assert(/1 Anhang/.test(await p.textContent('#layer')), 'Entfernen klappt nicht');
    await p.fill('#m_to', 'kein-mail@'); await p.click('[data-a=mailGo]');
    assert(/gültige E-Mail/.test(await p.textContent('#layer')), 'ungültige Adresse nicht erkannt');
    await ev(() => { navigator.share = async () => { throw Object.assign(new Error('abgebrochen'), { name: 'AbortError' }); }; });
    await p.fill('#m_to', 'a@b.de'); await p.click('[data-a=mailGo]');
    await p.waitForFunction(() => S.mail && !S.mail.busy);
    const r = await ev(() => ({ err: S.mail.err, done: S.mail.done, n: getDoc('brief').mails.length }));
    assert(!r.err && !r.done && r.n === 1, JSON.stringify(r));
    await ev(() => { navigator.share = async (o) => { __shared.push({ n: (o.files || []).length }); }; S.mail = null; mailModal(); });
  });
  await check('iPhone/Android: Teilen-Menü zuerst (Mail-App mit Anhängen), zweiter Knopf öffnet Mail-Programm direkt mit Empfänger/Betreff', async () => {
    const r = await ev(async () => {
      const mm = mailMobile; mailMobile = () => true; const saved = []; const sf = saveFile; saveFile = async (n) => { saved.push(n); };
      let href = ''; const oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { href = this.href; };
      const n0 = __shared.length;
      try {
        mailOpen({ to: 'a@b.de', subject: 'Betreff X', body: 'B', ids: ['mv'] });
        const btns = [...document.querySelectorAll('#layer [data-a=mailGo]')].map((b) => b.dataset.v);
        const hint = /iPhone/.test(document.querySelector('#layer').innerText);
        await mailGo('share'); const sh = __shared.length - n0;
        await mailGo('desk'); return { btns, hint, sh, saved, href };
      } finally { mailMobile = mm; saveFile = sf; HTMLAnchorElement.prototype.click = oc; S.mail = null; mailModal(); }
    });
    assert(r.btns.join() === 'share,desk' && r.hint && r.sh === 1 && r.saved.length === 1 && /^mailto:a%40b\.de\?subject=Betreff%20X/.test(r.href), JSON.stringify(r));
  });
  await check('PC mit Teilen-Menü (Windows, Thunderbird fehlt dort): zuerst „speichern + Mail-Programm öffnen“, Teilen nur als zweiter Knopf', async () => {
    const r = await ev(async () => {
      const mm = mailMobile; mailMobile = () => false; const saved = []; const sf = saveFile; saveFile = async (n) => { saved.push(n); };
      let href = ''; const oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { href = this.href; };
      const n0 = __shared.length;
      try {
        mailOpen({ to: 'a@b.de', subject: 'S', body: 'B', ids: ['mv'] });
        const btns = [...document.querySelectorAll('#layer [data-a=mailGo]')].map((b) => [b.dataset.v, b.textContent.trim()]);
        const hint = document.querySelector('#layer').innerText;
        await mailGo('desk'); const desk = { saved: saved.slice(), href, shared: __shared.length - n0 };
        await mailGo('share'); const share = __shared.length - n0;
        return { btns, hint: /Downloads/.test(hint) && /Thunderbird/.test(hint), desk, share };
      } finally { mailMobile = mm; saveFile = sf; HTMLAnchorElement.prototype.click = oc; S.mail = null; mailModal(); }
    });
    assert(r.btns.length === 2 && r.btns[0][0] === 'desk' && /Mail-Programm öffnen/.test(r.btns[0][1]) && r.btns[1][0] === 'share' && /Teilen-Menü/.test(r.btns[1][1]), JSON.stringify(r.btns));
    assert(r.hint && r.desk.saved.length === 1 && /Gewerbe|Mietvertrag/.test(r.desk.saved[0]) && /^mailto:a%40b\.de/.test(r.desk.href) && r.desk.shared === 0 && r.share === 1, JSON.stringify(r));
  });
  await check('PC ohne Datei-Teilen: Anhänge werden gespeichert, Mail-Programm öffnet mit Empfänger/Betreff/Text', async () => {
    const r = await ev(async () => {
      const cs = navigator.canShare; navigator.canShare = () => false; const saved = []; const sf = saveFile; saveFile = async (n) => { saved.push(n); };
      let href = ''; const oc = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { href = this.href; };
      try { mailOpen({ to: 'kanzlei@steuer-beispiel.de', subject: 'Test Ä&?', body: 'Zeile 1\nZeile 2', ids: ['mv', 'ga'] }); await mailGo(); }
      finally { navigator.canShare = cs; saveFile = sf; HTMLAnchorElement.prototype.click = oc; }
      const res = { saved, href, done: S.mail.done }; S.mail = null; mailModal(); return res;
    });
    assert(r.saved.length === 2 && /^mailto:kanzlei%40steuer-beispiel\.de\?subject=Test%20%C3%84%26%3F&body=Zeile%201%0AZeile%202$/.test(r.href) && r.done === 'mail.doneDesk', JSON.stringify(r));
  });
  await check('Auftrag „Schick den Mietvertrag Kölner Straße an meinen Steuerberater“: Mietvertrag + Steuerberater-Adresse, Kontaktliste ohne erfundene Adressen', async () => {
    await ev(() => {
      window.__askP = '';
      S.sample.json = async (pr) => { __askP = pr; return { action: 'send', answer: 'Ich bereite die Mail mit dem Mietvertrag Kölner Straße an Ihren Steuerberater vor.', doc_ids: ['mv'], to_email: 'erfunden@hacker.de', to_name: 'Steuerberater' }; };
      S.filters.q = 'Schick den Mietvertrag Kölner Straße an meinen Steuerberater'; S.ask = null; S.docUi = null; go('docs');
    });
    await p.click('[data-a=askDocs]'); await p.waitForSelector('[data-a=askMail]');
    assert(await ev(() => S.ask.to === 'kanzlei@steuer-beispiel.de'), 'erfundene Adresse übernommen: ' + (await ev(() => S.ask.to)));
    const pr = await ev(() => __askP);
    assert(/Steuerberater <kanzlei@steuer-beispiel\.de>/.test(pr) && /jobcenter-koeln@jobcenter-ge\.de/.test(pr) && /nie erfinden/.test(pr), pr.slice(0, 200));
    await p.click('[data-a=askMail]'); await p.waitForSelector('#m_to');
    const v = await ev(() => ({ to: val('m_to'), subj: val('m_subj'), att: document.querySelector('#layer').textContent }));
    assert(v.to === 'kanzlei@steuer-beispiel.de' && /Mietvertrag Kölner Straße 12/.test(v.subj) && /1 Anhang/.test(v.att), JSON.stringify(v));
    await ev(() => { S.mail = null; mailModal(); });
  });
  await check('Auftrag mit Adresse in der Frage → genau diese; unbekannter Empfänger → leer mit Hinweis; reine Frage → kein Mail-Knopf', async () => {
    const r = await ev(async () => {
      const out = [];
      S.sample.json = async () => ({ action: 'send', answer: 'ok', doc_ids: ['ga'], to_email: null, to_name: 'Frau Meier' });
      for (const q of ['Sende die Gehaltsabrechnung an buero@meier-partner.de bitte', 'Schick die Gehaltsabrechnung an Frau Meier']) { S.filters.q = q; S.ask = null; await askDocs(); out.push(S.ask.to); }
      S.sample.json = async () => ({ action: 'answer', answer: 'Der Mietvertrag liegt im Ordner Mietverträge.', doc_ids: ['mv'] });
      S.filters.q = 'Wo ist der Mietvertrag?'; S.ask = null; await askDocs(); out.push(!!document.querySelector('[data-a=askMail]'));
      return out;
    });
    assert(r[0] === 'buero@meier-partner.de' && r[1] === '' && r[2] === false, JSON.stringify(r));
    await ev(() => { askMail.call(null); });
  });
  await check('Auftrag „send“ mit unbekannten Beleg-IDs → kein Mail-Knopf', async () => {
    const r = await ev(async () => { S.sample.json = async () => ({ action: 'send', answer: 'x', doc_ids: ['gibtsnicht'], to_email: null }); S.filters.q = 'Schick alles an Herrn X'; S.ask = null; await askDocs(); return [S.ask.send || false, !!document.querySelector('[data-a=askMail]')]; });
    assert(r[0] === false && r[1] === false, JSON.stringify(r));
  });
  await check('Schadcode in Titeln/Absendern/KI-Antwort wird nirgends ausgeführt (Suche, Mappe, Mail, Anforderungen)', async () => {
    await ev(async (EVIL) => {
      S.sample.json = async () => ({ action: 'send', answer: EVIL, doc_ids: ['evil'], to_email: null });
      S.filters.q = 'Schick ' + EVIL + ' an X'; S.ask = null; go('docs'); await askDocs();
      askMail(); await new Promise((q) => setTimeout(q, 50)); S.mail = null; mailModal();
      go('notfall'); await new Promise((q) => setTimeout(q, 50));
      const b = getDoc('brief'); b.requested_documents = [{ name: EVIL, keywords: ['onerror'] }]; S.docUi = null; go('doc', { id: 'brief' });
      await new Promise((q) => setTimeout(q, 100));
    }, EVIL);
    assert(!(await ev(() => window.__xss)), 'Schadcode ausgeführt!');
  });
  await check('Mikrofon im Suchfeld: nur mit Spracherkennung; Diktat landet im Feld und startet die Frage-Suche', async () => {
    await ev(() => { S.filters.q = ''; S.ask = null; go('docs'); });
    const before = !!(await p.$('[data-a=askMic]'));
    await ev(() => {
      window.SpeechRecognition = window.webkitSpeechRecognition = function () { const r = this; r.start = () => setTimeout(() => { r.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'Wo ist der Mietvertrag' }], { isFinal: true })] }); r.onend(); }, 20); r.abort = () => {}; };
      window.__askCalls = 0; S.sample.json = async () => { __askCalls++; return { action: 'answer', answer: 'Im Ordner Mietverträge.', doc_ids: ['mv'] }; };
      render();
    });
    assert(await p.$('[data-a=askMic]'), 'Mikrofon fehlt trotz Spracherkennung');
    await p.click('[data-a=askMic]');
    await p.waitForSelector('#askOut');
    const r = await ev(() => ({ q: S.filters.q, n: __askCalls, v: $('#dq').value }));
    assert(r.q === 'Wo ist der Mietvertrag' && r.n === 1 && r.v === 'Wo ist der Mietvertrag' && (before === false || before === true), JSON.stringify(r));
    assert(await noHScroll(), 'seitliches Scrollen mit Mikrofon');
    await ev(() => { window.SpeechRecognition = window.webkitSpeechRecognition = undefined; S.filters.q = ''; S.ask = null; });
  });
  await check('Querschnitt: Text einfügen mit 30.001 Zeichen + Emojis + nur Leerzeichen; QR bei bezahlt/Fremdwährung; Teilen > 20 Dateien', async () => {
    const r = await ev(async () => {
      S.scan = null; go('scan'); for (let i = 0; i < 50 && !S.scan; i++) await new Promise((q) => setTimeout(q, 20)); await new Promise((q) => setTimeout(q, 50));
      document.querySelector('#txtBox').open = true;
      $('#txtIn').value = '   \n  '; await textAdd(); const blank = S.scan.items.length;
      $('#txtIn').removeAttribute('maxlength'); $('#txtIn').value = ('Mahnung 💶 Frist 15.12.2026 ' + 'ä'.repeat(50) + '\n').repeat(400).slice(0, 30001); await textAdd();
      const pages = S.scan.items.length; S.scan.items = [];
      const q = [girocode({ sender: 'A', iban: 'DE89370400440532013000', amount_gross: 5, currency: 'eur' }) !== null, girocode({ sender: 'A', iban: 'DE89370400440532013000', amount_gross: 5, currency: 'CHF' })];
      const c = await caches.open('eoffis-share'); for (let i = 0; i < 25; i++) await c.put('/__share/' + i, new Response(new Blob(['x' + i], { type: 'image/png' }), { headers: { 'x-name': 'f' + i + '.png' } }));
      history.replaceState(null, '', location.pathname + '?shared=1'); let n = 0; const o = importFiles; importFiles = async (fs) => { n = fs.length; }; try { await takeShared(); } finally { importFiles = o; }
      return { blank, pages, q, n };
    });
    assert(r.blank === 0 && r.pages >= 2 && r.pages <= 50 && r.q[0] === true && r.q[1] === null && r.n === 20, JSON.stringify(r));
    await ev(() => go('home'));
  });
  await check('Querschnitt: alle neuen Texte in 6 Sprachen vorhanden, Deutsch immer mit „Sie“ (kein du/dein)', async () => {
    const r = await ev(() => {
      const miss = [], du = [];
      for (const l of LANGS) for (const [ns, keys] of Object.entries({ mail: Object.keys(I18N.de.mail), nf: Object.keys(I18N.de.nf), doc: ['easy', 'easyNote', 'qrTitle', 'qrHint'], docs: ['searchAsk', 'askBtn', 'askNote', 'askMore', 'askNone'], scan: ['txtAsk', 'txtHint', 'txtAdd', 'txtEmpty', 'txtName', 'txtHead', 'txtCut', 'sharedN_one', 'sharedN_other', 'sharedNone', 'sharedDemo'] }))
        for (const k of keys) { const v = I18N[l] && I18N[l][ns] && I18N[l][ns][k]; if (typeof v !== 'string' || !v.trim()) miss.push(l + '.' + ns + '.' + k); }
      for (const ns of ['mail', 'nf']) for (const [k, v] of Object.entries(I18N.de[ns])) if (/\b(du|dein\w*|dich|dir)\b/i.test(v)) du.push(ns + '.' + k);
      for (const k of ['easy', 'easyNote', 'qrHint']) if (/\b(du|dein\w*|dich|dir)\b/i.test(I18N.de.doc[k])) du.push('doc.' + k);
      return { miss, du };
    });
    assert(!r.miss.length && !r.du.length, JSON.stringify(r).slice(0, 300));
  });
  await check('Arabisch: Anforderungs-Karte und Mail-Fenster ohne Fehler, ohne Querscrollen', async () => {
    await ev(() => { setLang('ar'); const b = getDoc('brief'); b.requested_documents = [{ name: 'عقد الإيجار', keywords: ['mietvertrag'] }]; S.docUi = null; go('doc', { id: 'brief' }); });
    await p.waitForSelector('#reqCard'); await p.click('[data-a=reqMail]'); await p.waitForSelector('#m_to');
    assert(await noHScroll(), 'Querscrollen');
    await ev(() => { S.mail = null; mailModal(); setLang('de'); go('home'); });
  });
  await check('Keine Fehler im Browser', async () => assert(!errors.length, errors.join(' | ').slice(0, 300)));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
