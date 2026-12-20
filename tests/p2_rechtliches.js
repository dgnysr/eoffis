// P2 (11.12.2026): technische Plätze für die Rechtstexte – Betreiber zentral (config.js → legal), Seiten rechtliches/*.html,
// Zustimmung zu Testvereinbarung + AVV mit Fassung und Zeitpunkt (Tabelle consents), Links auf jeder Anmeldeseite,
// „Mehr“ → Rechtliches, KI-Fristen-Hinweis an jeder von der KI erkannten Frist.
const fs = require('fs'), path = require('path');
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 45000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const ROOT = path.join(__dirname, '..');
// Echte Betreiberdaten (Straße, Ort, Nachname, Firmenname) stehen hier nur als Prüfwert (sha256, erste 16 Zeichen),
// damit sie im öffentlichen Code nicht lesbar sind. Geprüft werden einzelne Wörter und Wortpaare, ohne Akzente und Groß/klein.
const SPERR = new Set(['ae8415cb838bae6a', '85b0c4208e2528ea', '840c2dce747a8189', '8c100c1c08a0f6cc']);
const h16 = (w) => require('crypto').createHash('sha256').update(w).digest('hex').slice(0, 16);
function privatTreffer(text) {
  const w = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return w.some((x, i) => SPERR.has(h16(x)) || (i + 1 < w.length && SPERR.has(h16(x + ' ' + w[i + 1]))));
}
const LEGAL = (v1, v2) => ({
  operator: { name: 'Muster Betrieb GmbH', address: 'Musterweg 1, 12345 Musterstadt', email: 'kontakt@muster.test' },
  pages: { impressum: 'rechtliches/impressum.html', datenschutz: 'rechtliches/datenschutz.html', agb: 'rechtliches/agb.html', avv: 'rechtliches/avv.html', test: 'rechtliches/testvereinbarung.html' },
  require: [{ kind: 'test', page: 'test', version: v1, label: 'Ich stimme der Testvereinbarung zu.' }, { kind: 'avv', page: 'avv', version: v2, label: 'Ich schließe den AVV ab.' }],
});
async function login(p) {
  await p.goto('https://appbuero.test/index.html');
  await p.waitForSelector('#eoAuth');
  if (await p.$('#eoA-toLogin')) await p.click('#eoA-toLogin');
  await p.fill('#eoA-mail', 'test@example.com'); await p.fill('#eoA-pw', 'richtig123'); await p.click('#eoA-login');
}

(async () => {
  const browser = await chromium.launch();
  const uid = '77777777-7777-4777-8777-777777777771';

  // ---------- Konfiguration und Seiten ----------
  await check('config.js (Rechts-Chat 17.12.): Betreiber Platzhalter, zwei getrennte Häkchen (gewerblich; AGB + Datenschutz) + Art. 9, Satz bestätigt AVV und Testvereinbarung', async () => {
    const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8'))(w);
    const L = w.APPBUERO_CONFIG.legal; assert(L && L.operator.name === '{{BETREIBER}}', 'Betreiber nicht Platzhalter');
    assert(L.consentText === undefined, 'altes „ein Häkchen für alles“ noch aktiv');
    assert(L.consentNote === 'Mit „Zustimmen und weiter“ stimme ich der {test} zu: Mit dem Testzugang erhalte ich 35 Tage vollen Zugang zu AppBüro. Danach stehen mir 30 Tage Lesezugriff zum Herunterladen meiner Daten zur Verfügung. Danach werden die Daten gelöscht. Es gelten die {agb} und der {avv:Auftragsverarbeitungsvertrag}.' && !/zahlende/.test(L.consentNote), 'consentNote (Rechts-Chat 20.12. Punkt 1: nur Testkunden, keine Fristen zahlender Kunden)');
    assert(L.require.find((r) => r.kind === 'test').version === 'ENTWURF-2026-12-20', 'Fassung Testvereinbarung 20.12.');
    assert(L.require.map((r) => r.kind + (r.box ? '+' : '')).join() === 'agb+,b2b,art9+,avv,test' && L.require.every((r) => r.version && r.label && L.pages[r.page]), 'require');
    const b2b = L.require.find((r) => r.kind === 'b2b'); assert(!b2b.box && b2b.version === 'ENTWURF-2026-12-19B', 'Unternehmer im gemeinsamen Häkchen');
    const agb = L.require.find((r) => r.kind === 'agb'); assert(agb.label === 'Ich handle als Unternehmer und habe die {agb}, die {datenschutz} und den {avv:Auftragsverarbeitungsvertrag} gelesen. Ich akzeptiere sie.' && agb.version === 'ENTWURF-2026-12-19B', 'Häkchen AGB + DSE + AVV');
    const a9 = L.require.find((r) => r.kind === 'art9'); assert(a9 && a9.page === 'avv' && a9.label === 'Ich gebe in AppBüro möglicherweise Gesundheitsdaten (Art. 9 DSGVO) ein, zum Beispiel durch Scannen oder Hochladen. Für deren Verarbeitung gilt der {avv:Auftragsverarbeitungsvertrag}. Ich bin als Verantwortlicher für die Rechtmäßigkeit dieser Daten verantwortlich.' && a9.version === 'ENTWURF-2026-12-19B', 'Häkchen Art. 9');
    assert(L.require.find((r) => r.kind === 'avv').version === 'ENTWURF-2026-12-19B', 'AVV-Fassung nicht erhöht (19.12. AVV im Häkchen)');
    for (const k of Object.keys(L.pages)) assert(fs.existsSync(path.join(ROOT, L.pages[k])), 'Seite fehlt: ' + L.pages[k]);
    const ex = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'config.example.js'), 'utf8'))(ex);
    assert(JSON.stringify(ex.APPBUERO_CONFIG.legal) === JSON.stringify(L), 'config.example.js weicht ab');
  });
  await check('AVV Anlage 2 (Rechts-Chat 17.12.): je Dienst Name, Sitz, Zweck, Art der Daten; Drittland-Absatz; Änderungshinweis 30 Tage', async () => {
    const h = fs.readFileSync(path.join(ROOT, 'rechtliches', 'avv.html'), 'utf8');
    const a2 = h.slice(h.indexOf('<h2>Anlage 2'));
    for (const n of ['Supabase', 'Amazon Bedrock', 'Brevo', 'bunny.net', 'Turnstile', 'GitHub Pages', 'INWX', 'IONOS', 'Google-Anmeldung', 'Push-Dienste']) assert(a2.includes(n), 'fehlt: ' + n);
    const li = a2.split('<li>').slice(1); assert(li.length === 10 && li.every((x) => /Sitz:/.test(x) && /Zweck:/.test(x) && /Art der Daten:/.test(x) && /Drittland:/.test(x)), 'Angaben je Dienst');
    assert(/Frankfurt \(eu-central-1\)/.test(a2) && /Standardvertragsklauseln/.test(a2) && /Art\. 44 ff\. DSGVO/.test(a2), 'Drittland');
    assert(/Amazon Web Services \(Amazon Bedrock\)/.test(a2) && /eu-north-1, EU-Inferenzprofil/.test(a2) && /etwa durch den Support, sind nicht auszuschließen/.test(a2) && /\[Prüfung: Standardvertragsklauseln im AWS-DPA\]/.test(a2) && !/Anthropic/i.test(h), 'AWS-Zeile (Rechts-Chat 18.12.)');
    assert(/mindestens 30 Tage vorher per Hinweis in der App und per E-Mail/.test(a2) && /kann widersprechen/.test(a2), 'Änderungshinweis');
  });
  await check('Einführungspreis (Dogan 17.12.): 3 Monate ab Online-Gang, Preisgarantie 12 Monate, nirgends „dauerhaft“ in 6 Sprachen', async () => {
    const w = fs.readFileSync(path.join(ROOT, 'src', 'weiter.js'), 'utf8');
    const intros = w.match(/^\s+intro: '.*',?$/gm) || []; assert(intros.length === 6, 'nicht 6 Sprachen: ' + intros.length);
    assert(/intro: 'Einführungspreis bis \{\{date\}\}\. Wer bis dahin startet, erhält eine Preisgarantie für \{\{m\}\} Monate ab Vertragsbeginn\.'/.test(w), 'Text DE');
    assert(/goLive: '2027-01-01', introMonths: 3, guaranteeMonths: 12/.test(w), 'Online-Gang/3 Monate/12 Monate');
    const end = new Function(w.match(/const eoIntroEnd = [^\n]+/)[0] + ' return eoIntroEnd;')();
    const r = [end('2027-01-01', 3), end('2027-02-15', 3), end('2027-11-30', 3), end('2027-12-01', 3)];
    assert(r.join() === '2027-03-31,2027-05-14,2028-02-29,2028-02-29', 'Enddatum 3 Monate ab Online-Gang: ' + r.join());
    assert(intros.every((x) => /\{\{m\}\}/.test(x)), 'Garantie-Monate fehlen');
        assert(!/behält diesen Preis|dauerhaft|kalıcı|na stałe|навсегда|دائمًا|permanent/.test(intros.join('\n')), intros.join(' | '));
  });
  await check('Testvereinbarung (Rechts-Chat 20.12. Punkt 1): ein Satz, 35 + 30 Tage, Verweis AGB + AVV, keine Fristen zahlender Kunden, Betreiber nur Platzhalter', async () => {
    const h = fs.readFileSync(path.join(ROOT, 'rechtliches', 'testvereinbarung.html'), 'utf8');
    assert(h.includes('Mit dem Testzugang erhalte ich 35 Tage vollen Zugang zu AppBüro. Danach stehen mir 30 Tage Lesezugriff zum Herunterladen meiner Daten zur Verfügung. Danach werden die Daten gelöscht. Es gelten die <a href="agb.html">AGB</a> und der <a href="avv.html">Auftragsverarbeitungsvertrag</a>.') && !/90 Tage/.test(h) && /AGB § 11 und AVV § 9/.test(h), 'Inhalt');
    assert(/<span data-op="name">/.test(h) && !/DY Knowledge|Kolibri|eOffis/i.test(h), 'Betreiber/alter Name');
  });
  await check('Rechts-Chat 20.12.: Info-Karte E-Rechnung (nur Empfang, kein Ausstellen, 6 Sprachen), KI-Bausteine AGB + DSE, Platzhalter Anlage 2 und Impressum', async () => {
    const app = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8'), spr = fs.readFileSync(path.join(ROOT, 'src', 'sprachen.js'), 'utf8');
    assert(/info_erech: 'Seit 01\.01\.2025 [^']*AppBüro empfängt E-Rechnungen \(XRechnung, ZUGFeRD\)[^']*Original unverändert\. AppBüro stellt derzeit keine E-Rechnungen aus\.[^']*Steuerberater/.test(app), 'Info-Karte Deutsch');
    const vals = [...spr.matchAll(/"info_erech": ?"([^"]*)"/g)].map((m) => m[1]);
    assert(vals.length === 5 && vals.every((v) => /AppBüro/.test(v) && /EN 16931/.test(v) && /2027/.test(v) && !/800/.test(v)), 'Info-Karte 5 weitere Sprachen');
    const agb = fs.readFileSync(path.join(ROOT, 'rechtliches', 'agb.html'), 'utf8'), dse = fs.readFileSync(path.join(ROOT, 'rechtliches', 'datenschutz.html'), 'utf8');
    assert(agb.includes('Die KI-Auswertung unterstützt die Ordnung Ihrer Unterlagen. Die Ergebnisse sind vom Kunden zu prüfen. Die monatlichen Auswertungsgrenzen richten sich nach dem gewählten Tarif.') && /Entwurf 20\.12\.2026/.test(agb), 'AGB KI-Baustein');
    assert(/nicht automatisch in einen kostenpflichtigen Vertrag/.test(agb) && /nur bei Vorsatz und grober Fahrlässigkeit/.test(agb) && /Gerichtsstand ist Köln, soweit der Kunde Kaufmann ist/.test(agb), 'AGB: Nicht-Automatik, Haftung, Gerichtsstand aus Testvereinbarung');
    assert(dse.includes('Für die KI-Auswertung werden Ihre Unterlagen über Amazon Web Services (Amazon Bedrock) innerhalb der EU verarbeitet.') && /Entwurf 20\.12\.2026/.test(dse), 'DSE KI-Baustein');
    const avv = fs.readFileSync(path.join(ROOT, 'rechtliches', 'avv.html'), 'utf8'), imp = fs.readFileSync(path.join(ROOT, 'rechtliches', 'impressum.html'), 'utf8');
    assert(/Apple-Anmeldung ist in AppBüro NICHT eingeschaltet/.test(avv) && /Nachweis offen/.test(avv) && /Platzhalter Rechts-Chat 20\.12\./.test(imp) && !/\d{5} \d{6}|Keupstr|Fuchskuhl/.test(imp), 'Platzhalter, keine Anschrift/Telefon im Repo');
  });
  await check('AVV-Entwurf 13.12.2026: Köln, 90 Tage Lesemodus, fünf Hinweise, Betreiber nur als Platzhalter, kein alter Name', async () => {
    const h = fs.readFileSync(path.join(ROOT, 'rechtliches', 'avv.html'), 'utf8');
    assert(/Gerichtsstand: Köln/.test(h) && /90 Tage im Lesemodus/.test(h) && /14, 7 und 2 Tage vor der Löschung/.test(h), 'Inhalt');
    assert(/mit Sitz in Köln und Geschäftsanschrift <span data-op="address">/.test(h) && /Für Testkonten gilt: 35 Tage voller Zugang, danach 30 Tage Lesezugriff, danach Löschung\./.test(h), 'Sitz/Testkonten (Rechts-Chat 15.12.)');
    assert(/Auftragnehmer ist die <span data-op="name">/.test(h) && !/DY Knowledge|Kolibri|eOffis/i.test(h), 'Betreiber/alter Name');
  });
  await check('Rechtliche Seiten: Platzhalter-Bereich, keine fremden Quellen, keine echten Betreiberdaten im Code', async () => {
    for (const f of ['impressum', 'datenschutz', 'agb', 'avv', 'testvereinbarung']) {
      const h = fs.readFileSync(path.join(ROOT, 'rechtliches', f + '.html'), 'utf8');
      assert(/RECHTSTEXT: ab hier/.test(h) && /class="platzhalter"/.test(h), f + ': Platzhalter fehlt');
      assert(!/https?:\/\//.test(h.replace(/<!--[\s\S]*?-->/g, '')), f + ': fremde Adresse');
      assert(/Content-Security-Policy/.test(h) && /seite\.js/.test(h), f + ': CSP/Skript');
      assert(!privatTreffer(h), f + ': echte Betreiberdaten');
    }
  });
  {
    const db = new FakeDB(2);
    const { page: p, errors } = await newPage(browser, db, { uid, legal: LEGAL('T1', 'A1') });
    p.setDefaultTimeout(9000);
    await check('Impressum-Seite füllt Betreiber aus config.js und verlinkt alle Rechtstexte', async () => {
      await p.goto('https://appbuero.test/rechtliches/impressum.html');
      await p.waitForFunction(() => document.querySelectorAll('nav.recht a').length === 5);
      const name = await p.textContent('[data-op=name]'), adr = await p.textContent('[data-op=address]');
      assert(name === 'Muster Betrieb GmbH' && /Musterstadt/.test(adr), name + ' / ' + adr);
    });
    await check('AVV-Seite zeigt die verlangte Fassung', async () => {
      await p.goto('https://appbuero.test/rechtliches/avv.html');
      await p.waitForFunction(() => document.querySelector('[data-version]').textContent === 'A1');
    });

    // ---------- Anmeldeseiten ----------
    await check('Start- und Anmeldeseite: Links Impressum · Datenschutz · AGB', async () => {
      await p.goto('https://appbuero.test/index.html'); await p.waitForSelector('#eoAuth');
      const a = await p.$$eval('#eoAuth .eoA-legal a', (x) => x.map((e) => e.textContent + '>' + e.getAttribute('href')));
      assert(a.join('|') === 'Impressum>rechtliches/impressum.html|Datenschutz>rechtliches/datenschutz.html|AGB>rechtliches/agb.html', a.join('|'));
      await p.click('#eoA-toLogin'); await p.waitForSelector('#eoA-login');
      assert((await p.$$('#eoAuth .eoA-legal a')).length === 3, 'Anmeldeseite ohne Links');
    });

    // ---------- Zustimmung ----------
    await check('Nach der Anmeldung: Zustimmung vor der App (App lädt noch keine Daten)', async () => {
      await login(p);
      await p.waitForSelector('#eoConsent input[type=checkbox]');
      assert((await p.$$('#eoConsent input[type=checkbox]')).length === 2, 'nicht 2 Häkchen');
      const links = await p.$$eval('#eoConsent label a', (x) => x.map((e) => e.getAttribute('href')));
      assert(links.join() === 'rechtliches/testvereinbarung.html,rechtliches/avv.html', links.join());
      await p.waitForTimeout(400);
      assert(!(await p.evaluate(() => typeof S !== 'undefined' && S.loaded)), 'App lief schon');
    });
    await check('Ohne alle Häkchen: Hinweis, nichts gespeichert', async () => {
      await p.check('#eoC-0'); await p.click('#eoC-go');
      await p.waitForFunction(() => /alle Häkchen/.test(document.querySelector('#eoConsent').textContent));
      assert(!(db.consents || []).length, 'gespeichert');
    });
    await check('Speichern scheitert (kein Netz): Fehlermeldung, Zustimmung bleibt offen', async () => {
      db.consentFail = true;
      await p.check('#eoC-0'); await p.check('#eoC-1'); await p.click('#eoC-go');
      await p.waitForFunction(() => /nicht gespeichert/.test(document.querySelector('#eoConsent').textContent));
      db.consentFail = false;
    });
    await check('Beide bestätigt: Art, Fassung, Weg und Server-Zeit gespeichert, App startet', async () => {
      await p.check('#eoC-0'); await p.check('#eoC-1'); await p.click('#eoC-go');
      await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      assert(!(await p.$('#eoConsent')), 'Fenster noch da');
      const c = db.consents.map((x) => [x.owner === uid, x.kind, x.version, x.via, !!x.accepted_at].join(':'));
      assert(c.join('|') === 'true:test:T1:app:true|true:avv:A1:app:true', c.join('|'));
    });
    await check('Neu laden: keine erneute Frage', async () => {
      await p.reload(); await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      assert(!(await p.$('#eoConsent')), 'erneut gefragt');
    });
    await check('„Alles herunterladen“ enthält die Zustimmungen (Konto-Schnittstelle)', async () => {
      const c = await p.evaluate(() => window.APPBUERO_HOST.account.consents());
      assert(c.length === 2 && c[0].accepted_at, JSON.stringify(c));
      assert(/data\.consents = await H\.account\.consents\(\)/.test(fs.readFileSync(path.join(ROOT, 'src', 'konto.js'), 'utf8')), 'Export ohne Zustimmungen');
    });
    await check('Nur keine Fehler im Browser', async () => { assert(!errors.filter((e) => !/favicon|Failed to load resource/.test(e)).length, errors.join(' | ')); });
  }
  {
    // 17.12.2026 (Rechts-Chat): getrennte Häkchen (box) + Satz für AVV/Testvereinbarung; jede Vereinbarung einzeln gespeichert
    const db = new FakeDB(2);
    const L1 = Object.assign(LEGAL('T1', 'A1'), { consentNote: 'Mit der Registrierung bestätige ich: {agb}, {datenschutz}, {avv} <b>x</b>.' });
    L1.require = [{ kind: 'b2b', page: 'agb', version: 'B1', box: true, label: 'Ich nutze AppBüro gewerblich.' }, { kind: 'agb', page: 'agb', version: 'G1', box: true, label: 'Ich habe die {agb}, die {datenschutz} und den {avv:Auftragsverarbeitungsvertrag} gelesen.' }].concat(L1.require);
    L1.pages.datenschutz = 'rechtliches/datenschutz.html';
    const { page: p, errors } = await newPage(browser, db, { uid, legal: L1 });
    p.setDefaultTimeout(9000);
    await check('Zwei Häkchen, nicht vorausgewählt; AGB/Datenschutz verlinkt; Satz mit Links darunter; kein HTML aus dem Text', async () => {
      await login(p);
      await p.waitForSelector('#eoConsent input[type=checkbox]');
      const boxes = await p.$$eval('#eoConsent input[type=checkbox]', (x) => x.map((e) => e.dataset.kind + ':' + e.checked));
      assert(boxes.join() === 'b2b:false,agb:false', boxes.join());
      const l2 = await p.$$eval('#eoConsent label', (x) => x[1].querySelectorAll('a').length && [...x[1].querySelectorAll('a')].map((e) => e.textContent + '>' + e.getAttribute('href')).join('|'));
      assert(l2 === 'AGB>rechtliches/agb.html|Datenschutzerklärung>rechtliches/datenschutz.html|Auftragsverarbeitungsvertrag>rechtliches/avv.html', l2);
      const n = await p.$$eval('#eoC-note a', (x) => x.map((e) => e.textContent).join('|'));
      assert(n === 'AGB|Datenschutzerklärung|Auftragsverarbeitungsvereinbarung', n);
      assert(!(await p.$('#eoC-note b')) && /<b>x<\/b>/.test(await p.textContent('#eoC-note')), 'HTML im Text nicht maskiert');
      assert(/Testvereinbarung/.test(await p.textContent('#eoConsent')), 'Link Testvereinbarung fehlt');
    });
    await check('Nur ein Häkchen gesetzt: Hinweis, nichts gespeichert, App lädt nicht', async () => {
      await p.check('#eoC-0'); await p.click('#eoC-go');
      await p.waitForFunction(() => /alle Häkchen/.test(document.querySelector('#eoConsent').textContent));
      assert(!(db.consents || []).length, 'gespeichert');
      assert(!(await p.evaluate(() => typeof S !== 'undefined' && S.loaded)), 'App lief schon');
    });
    await check('Beide Häkchen: alle 4 Vereinbarungen (inkl. AVV und Testvereinbarung über den Satz) einzeln mit Fassung gespeichert', async () => {
      await p.check('#eoC-0'); await p.check('#eoC-1'); await p.click('#eoC-go');
      await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      const c = db.consents.map((x) => x.kind + ':' + x.version).join('|');
      assert(c === 'b2b:B1|agb:G1|test:T1|avv:A1', c);
    });
    await check('Häkchen + Satz: keine Fehler im Browser', async () => { assert(!errors.filter((e) => !/favicon|Failed to load resource/.test(e)).length, errors.join(' | ')); });
  }
  {
    // Nur die AVV hat eine neue Fassung → kein Häkchen, nur der Satz + Knopf
    const db = new FakeDB(2);
    db.consents = [{ owner: uid, kind: 'test', version: 'T1', accepted_at: 'x' }, { owner: uid, kind: 'avv', version: 'A1', accepted_at: 'x' }, { owner: uid, kind: 'b2b', version: 'B1', accepted_at: 'x' }];
    const L2 = Object.assign(LEGAL('T1', 'A2'), { consentNote: 'Satz {avv}.' });
    L2.require = [{ kind: 'b2b', page: 'agb', version: 'B1', box: true, label: 'gewerblich' }].concat(L2.require);
    const { page: p } = await newPage(browser, db, { uid, legal: L2 });
    p.setDefaultTimeout(9000);
    await check('Neue AVV-Fassung bei Satz-Modus: kein Häkchen, Satz + „neue Fassung“, Zustimmen speichert nur die AVV', async () => {
      await login(p); await p.waitForSelector('#eoC-note');
      assert(!(await p.$$('#eoConsent input[type=checkbox]')).length && /neue Fassung/.test(await p.textContent('#eoConsent')), 'Häkchen/Hinweis');
      await p.click('#eoC-go');
      await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      assert(db.consents.length === 4 && db.consents[3].kind === 'avv' && db.consents[3].version === 'A2', JSON.stringify(db.consents));
    });
  }
  {
    // Neue Fassung der AVV → nur die AVV wird erneut gefragt, mit Hinweis „neue Fassung“
    const db = new FakeDB(2);
    db.consents = [{ owner: uid, kind: 'test', version: 'T1', accepted_at: 'x' }, { owner: uid, kind: 'avv', version: 'A1', accepted_at: 'x' }];
    const { page: p } = await newPage(browser, db, { uid, legal: LEGAL('T1', 'A2') });
    p.setDefaultTimeout(9000);
    await check('Neue Fassung: nur die geänderte Vereinbarung, Hinweis „neue Fassung“', async () => {
      await login(p);
      await p.waitForSelector('#eoConsent input[type=checkbox]');
      const tx = await p.textContent('#eoConsent');
      assert((await p.$$('#eoConsent input[type=checkbox]')).length === 1 && /AVV/.test(tx) && /neue Fassung/.test(tx), tx.slice(0, 200));
      await p.check('#eoC-0'); await p.click('#eoC-go');
      await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      assert(db.consents.length === 3 && db.consents[2].version === 'A2', JSON.stringify(db.consents));
    });
  }
  {
    const db = new FakeDB(2);
    const { page: p } = await newPage(browser, db, { uid, legal: LEGAL('T1', 'A1') });
    p.setDefaultTimeout(9000);
    await check('„Nicht zustimmen und abmelden“ meldet ab, nichts gespeichert', async () => {
      await login(p); await p.waitForSelector('#eoC-out');
      await p.click('#eoC-out');
      await p.waitForSelector('#eoAuth #eoA-trial, #eoAuth #eoA-login', { timeout: 15000 });
      assert(!(db.consents || []).length && !(await p.evaluate(() => localStorage.getItem('appbuero.auth'))), 'noch angemeldet');
    });
  }

  // ---------- Pflichtpunkt 10: Google-Knopf ausgeblendet (ein Schalter showGoogle) ----------
  await check('config.js: showGoogle:false (Google-Knopf aus bis zur Google-Freigabe), Google bleibt im Server eingerichtet', async () => {
    const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8'))(w);
    assert(w.APPBUERO_CONFIG.showGoogle === false && w.APPBUERO_CONFIG.oauth.includes('google'), JSON.stringify([w.APPBUERO_CONFIG.showGoogle, w.APPBUERO_CONFIG.oauth]));
  });
  for (const show of [false, true]) {
    const db = new FakeDB(2);
    const { page: p } = await newPage(browser, db, { uid: '77777777-7777-4777-8777-77777777777' + (show ? '9' : '8'), oauth: ['google'], showGoogle: show });
    p.setDefaultTimeout(9000);
    await check(`showGoogle:${show} → „Mit Google …“ ${show ? 'sichtbar' : 'nirgends'} (Anmelden, Konto sichern)`, async () => {
      await p.goto('https://appbuero.test/index.html'); await p.waitForSelector('#eoAuth');
      await p.click('#eoA-toLogin'); await p.waitForSelector('#eoA-login');
      const n = (await p.$$('#eoA-google')).length;
      assert(n === (show ? 1 : 0), 'Anmeldeseite: ' + n);
      await p.click('#eoA-toStart'); await p.click('#eoA-noMail'); await p.click('#eoA-demo');
      await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      const prov = await p.evaluate(() => window.APPBUERO_HOST.account.providers);
      assert(prov.includes('google') === show, 'Konto sichern: ' + JSON.stringify(prov));
      await p.evaluate(() => ktoSecure()); await p.waitForSelector('#layer .kto-sheet');
      const tx = await p.textContent('#layer');
      assert(/Google/.test(tx) === show, 'Fenster „Konto sichern“: ' + tx.slice(0, 200));
    });
  }

  // ---------- „Mehr“ → Rechtliches und KI-Fristen-Hinweis ----------
  for (const lang of ['de', 'ar']) {
    const db = new FakeDB(2);
    db.consents = [{ owner: uid, kind: 'test', version: 'T1', accepted_at: 'x' }, { owner: uid, kind: 'avv', version: 'A1', accepted_at: 'x' }];
    const { page: p, errors } = await newPage(browser, db, { uid, legal: LEGAL('T1', 'A1') });
    p.setDefaultTimeout(9000);
    await loadApp(p);
    if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'Recht Test'); await p.click('[data-a=setupSave]'); }
    await p.waitForFunction(() => S.view === 'home');
    await p.evaluate(async (lang) => { if (lang !== 'de') setLang(lang); render(); }, lang);
    await check(`[${lang}] „Mehr“ → Rechtliches: Anbieter und 5 Rechtstexte`, async () => {
      await p.evaluate(() => { go('more'); });
      await p.waitForFunction(() => document.querySelectorAll('a.cell[href^="rechtliches/"]').length === 5);
      const [tx, head] = await p.evaluate(() => [document.body.textContent, t('vr.legal')]);
      assert(tx.includes('Muster Betrieb GmbH') && tx.includes(head), 'Anbieter/Überschrift fehlt');
      if (lang === 'ar') assert(tx.includes('(بالألمانية)'), 'Hinweis „auf Deutsch“ fehlt');
    });
    await check(`[${lang}] „Start“ in der App: unten Impressum · Datenschutz · AGB`, async () => {
      await p.evaluate(() => go('home')); await p.waitForSelector('.vr-legal a');
      const h = await p.$$eval('.vr-legal a', (x) => x.map((e) => e.getAttribute('href')).join());
      assert(h === 'rechtliches/impressum.html,rechtliches/datenschutz.html,rechtliches/agb.html', h);
    });
    await check(`[${lang}] KI-Frist: Kennzeichen in Liste und Heute, Hinweis an der Frist und an der Unterlage`, async () => {
      await p.evaluate(async () => {
        const now = new Date().toISOString(), y = new Date().getFullYear() + 1;
        const d = { id: 'dk', title: 'Mahnung', sender: 'Stadtwerke', folder: 'rechnungen', status: 'saved', analyzed_at: now, created_at: now, updated_at: now, version: 1,
          dates: [{ kind: 'payment', date: y + '-01-15', description: 'Zahlung' }], due_date: y + '-01-15' };
        await store.put('docs', d); await reloadAll();
        await autoTakeDates(getDoc('dk'));
        const e = { id: 'de', title: 'E-Rechnung', sender: 'Lieferant', folder: 'rechnungen', status: 'saved', einvoice: { format: 'XRechnung' }, analyzed_at: now, created_at: now, updated_at: now, version: 1,
          dates: [], due_date: y + '-01-20' };
        await store.put('docs', e); await reloadAll(); await autoTakeDates(getDoc('de'));
        render();
      });
      const ai = await p.evaluate(() => S.tasks.filter((x) => x.document_id === 'dk').map((x) => x.ai)), ei = await p.evaluate(() => S.tasks.filter((x) => x.document_id === 'de').map((x) => x.ai));
      assert(ai.length === 1 && ai[0] === true, 'KI-Frist ohne Kennzeichen: ' + JSON.stringify(ai));
      assert(ei.length === 1 && ei[0] === false, 'E-Rechnung fälschlich als KI: ' + JSON.stringify(ei));
      const short = await p.evaluate(() => t('vr.aiShort'));
      await p.evaluate(() => { go('tasks'); }); await p.waitForTimeout(300);
      let tx = await p.evaluate(() => document.body.textContent);
      assert(tx.split(short).length - 1 === 1, 'Fristenliste: Kennzeichen nicht genau einmal');
      await p.evaluate(() => { go('home'); }); await p.waitForTimeout(300);
      tx = await p.evaluate(() => document.body.textContent);
      assert(tx.includes(short), 'Heute: Kennzeichen fehlt');
      const id = await p.evaluate(() => S.tasks.find((x) => x.document_id === 'dk').id);
      await p.evaluate((id) => go('task', { id }), id); await p.waitForTimeout(300);
      tx = await p.evaluate(() => document.body.textContent);
      assert(tx.includes(await p.evaluate(() => t('vr.aiTask'))), 'Frist: Hinweis fehlt');
      const icoW = await p.evaluate(() => { const e = [...document.querySelectorAll('p.small > svg')][0]; return e ? e.getBoundingClientRect().width : -1; });
      assert(icoW > 0 && icoW < 30, 'Frist: Hinweis-Symbol zu groß (' + icoW + ' px)');
      if (lang === 'de') assert(/keine Rechtsauskunft/.test(tx) && /abgleichen/.test(tx), 'Frist: Satz „abgleichen … Keine Rechtsauskunft“ fehlt');
      await p.evaluate(() => { go('doc', { id: 'dk' }); S.docUi = Object.assign({}, S.docUi, { step: 2 }); render(); }); await p.waitForTimeout(300);
      const all = await p.evaluate(() => { const o = []; for (let s = 1; s <= 4; s++) { S.docUi = Object.assign({}, S.docUi, { step: s }); render(); o.push(document.body.textContent); } return o.join(' '); });
      assert(all.includes(await p.evaluate(() => t('vr.aiHint'))), 'Unterlage: Hinweis fehlt');
      if (lang === 'de') assert(/damit Sie keine Frist übersehen/.test(all) && /keine Gewähr für Fristen/.test(all), 'Unterlage: Text laut Dogan 15.12. fehlt');
    });
    await check(`[${lang}] Datum selbst geändert → gilt als geprüft, Kennzeichen weg; eigene Erinnerung nie als KI`, async () => {
      const id = await p.evaluate(() => S.tasks.find((x) => x.document_id === 'dk').id);
      await p.evaluate((id) => go('task', { id }), id); await p.waitForSelector('#t_due');
      await p.fill('#t_due', '20.01.' + (new Date().getFullYear() + 1)); await p.click('[data-a=taskSave]');
      await p.waitForFunction((id) => S.tasks.find((x) => x.id === id).ai === false, id);
      await p.evaluate(async () => { await takeDate(getDoc('dk'), { kind: 'reply', date: (new Date().getFullYear() + 1) + '-02-01', description: 'Erinnerung' }, false); });
      assert(await p.evaluate(() => S.tasks.find((x) => x.due_date.endsWith('-02-01')).ai === false), 'eigene Erinnerung als KI');
      assert(/description: t\('doc\.setReminder'\) \}, false\)/.test(fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8')), '„Erinnerung setzen“ ohne false');
    });
    await check(`[${lang}] keine Skriptfehler`, async () => { assert(!errors.filter((e) => !/favicon|Failed to load resource/.test(e)).length, errors.join(' | ')); });
  }
  await browser.close();
  console.log(failed ? `${failed} FEHLER` : 'ALLE GRÜN');
  process.exit(failed ? 1 : 0);
})();
