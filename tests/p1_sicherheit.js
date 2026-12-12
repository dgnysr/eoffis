// P1 Sicherheit aufräumen (11.12.2026): KI nur Bedrock EU, Server-Funktionen in Frankfurt, pdf.js ohne eval, jsPDF 4.2.1,
// wöchentliche Lückenprüfung, eigenes Fehlerprotokoll, wahrer Datenschutz-Kurztext.
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
const ROOT = path.join(__dirname, '..');
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let failed = 0;
const ok = (c, m, info) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || !info ? '' : ' – ' + String(info).slice(0, 300))); if (!c) failed++; };

(async () => {
  /* ---------- 1) Quelltext ---------- */
  const ai = rd('supabase/functions/ai/index.ts'), host = rd('host.js'), app = rd('appbuero-app.js');
  ok(!/api\.anthropic\.com|ANTHROPIC_API_KEY|AI_US_FALLBACK|AI_PROVIDER/.test(ai.replace(/\/\/.*$/gm, '')), 'KI-Funktion: kein Weg mehr zu api.anthropic.com (USA), keine Umschalter');
  ok(/bedrock-runtime\.\$\{BEDROCK_REGION\}/.test(ai) && /\^eu-\[a-z\]\+-\\d\$/.test(ai) && /\^eu\\\./.test(ai), 'KI-Funktion: nur EU-Region und EU-Modell (eu.…) erlaubt');
  ok(!/ANTHROPIC_API_KEY|AI_PROVIDER/.test(rd('.github/workflows/server.yml')), 'Server-Workflow übergibt keine Anthropic-Schlüssel mehr');
  const calls = [...app.matchAll(/pdfjsLib\.getDocument\(([\s\S]{0,240}?)\.promise/g)].map((m) => m[1]);
  ok(calls.length >= 2 && calls.every((c) => /isEvalSupported:\s*false/.test(c)), `pdf.js öffnet jedes PDF mit isEvalSupported:false (${calls.length} Stellen)`);
  ok(/^jspdf@4\.2\.1 /m.test(rd('vendor/VERSIONS')) && /Version 4\.2\.1/.test(rd('vendor/jspdf.umd.min.js').slice(0, 400)), 'jsPDF auf 4.2.1 (bekannte Lücken bis 4.2.0 behoben)');
  ok(/forceFunctionRegion=/.test(host) && !/fetch\(CFG\.supabaseUrl \+ '\/functions\/v1\//.test(host), 'App ruft Server-Funktionen nur mit Frankfurt-Vorgabe auf');
  ok(/functions\/v1\/appbuero-api\?forceFunctionRegion=/.test(rd('freigabe.js')), 'Freigabe-Seite ruft den Server in Frankfurt auf');

  const FALSE_CLAIMS = /verlassen die EU nicht|AB’den çıkmaz|nie opuszczają UE|не покидают ЕС|لا تغادر الاتحاد|nu părăsesc UE|mit einem Vertrag zur Auftragsverarbeitung|veri işleme sözleşmesiyle çalışır|Claude \(Anthropic\)/;
  ok(!FALSE_CLAIMS.test(app.replace(/\/\/.*$/gm, '')), 'Datenschutz-Text: keine unbelegten Aussagen mehr („verlassen die EU nicht“, „alle mit AVV“, Anthropic) – in allen 6 Sprachen', (app.replace(/\/\/.*$/gm, '').match(FALSE_CLAIMS) || [])[0]);
  /* ---------- 2) Lückenprüfung (ohne Netz, mit gespeicherter npm-audit-Antwort) ---------- */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'luecken-'));
  const accTest = path.join(tmp, 'akzeptiert.txt'); fs.writeFileSync(accTest, '# Test\nGHSA-test-acc1 jszip Nur im Test: Funktion wird nicht genutzt\n');
  const run = (audit, acc) => { const f = path.join(tmp, 'a.json'); fs.writeFileSync(f, JSON.stringify(audit)); return spawnSync('node', [path.join(ROOT, 'scripts/lueckenpruefung.mjs')], { env: { ...process.env, AUDIT_JSON: f, GITHUB_STEP_SUMMARY: '', ...(acc ? { LUECKEN_AKZEPTIERT: acc } : {}) }, encoding: 'utf8' }); };
  const adv = (id, sev, title) => ({ source: 1, url: 'https://github.com/advisories/' + id, severity: sev, title });
  let r = run({ vulnerabilities: {} });
  ok(r.status === 0 && /keine offenen Lücken/.test(r.stdout) && /jspdf@4\.2\.1/.test(r.stdout) && /web-push@3\.6\.7/.test(r.stdout), 'Lückenprüfung: alles sauber → grün (prüft auch Server-Pakete)', r.stdout + r.stderr);
  r = run({ vulnerabilities: { jszip: { severity: 'high', via: [adv('GHSA-test-0001', 'high', 'Neue Lücke')], fixAvailable: { name: 'jszip', version: '3.10.2' } } } });
  ok(r.status === 1 && /OFFEN jszip@3\.10\.1: GHSA-test-0001/.test(r.stdout) && /behoben in jszip@3\.10\.2/.test(r.stdout), 'Lückenprüfung: neue Lücke in ausgelieferter Bibliothek → rot mit Hinweis auf Abhilfe', r.stdout);
  r = run({ vulnerabilities: { jszip: { severity: 'high', via: [adv('GHSA-test-acc1', 'high', 'Test')] }, tar: { severity: 'critical', via: [adv('GHSA-tar-x', 'critical', 'tar')] } } }, accTest);
  ok(r.status === 0 && /AKZEPTIERT jszip/.test(r.stdout) && /HINWEIS tar/.test(r.stdout), 'Lückenprüfung: begründet akzeptierte Lücke und nicht ausgelieferte Unterpakete → grün mit Hinweis', r.stdout);
  ok(!/^GHSA/m.test(rd('.github/luecken_akzeptiert.txt')), 'Keine akzeptierte Lücke mehr offen (pdf.js 6 behebt GHSA-wgrm-67xf-hhpq)');
  ok(/cron: '23 5 \* \* 1'/.test(rd('.github/workflows/luecken.yml')), 'Lückenprüfung läuft jede Woche (montags)');

  const browser = await chromium.launch();
  /* ---------- 3) jsPDF 4.2.1 mit allen Funktionen, die AppBüro nutzt ---------- */
  {
    const ctx = await browser.newContext(); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.setContent('<html><body></body></html>');
    await p.addScriptTag({ path: path.join(ROOT, 'vendor/jspdf.umd.min.js') });
    await p.addScriptTag({ path: path.join(ROOT, 'vendor/pdf-lib.min.js') });
    const out = await p.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 300; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 400); g.fillStyle = '#000'; g.fillText('Beleg', 10, 20);
      const jpg = c.toDataURL('image/jpeg', 0.8);
      const { jsPDF } = window.jspdf; const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16); pdf.setTextColor(20, 20, 20); pdf.text('Übergabe – Größe ÄÖÜß €', 20, 20);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10); const lines = pdf.splitTextToSize('Ein sehr langer Text '.repeat(30), 170); pdf.text(lines, 20, 30);
      pdf.setDrawColor(200); pdf.setLineWidth(0.3); pdf.line(20, 100, 190, 100);
      pdf.addPage(); pdf.addImage(jpg, 'JPEG', 10, 10, 90, 120);
      if (pdf.GState) { pdf.setGState(new pdf.GState({ opacity: 0.35 })); pdf.text('Kopie', 50, 150); pdf.setGState(new pdf.GState({ opacity: 1 })); }
      const blob = pdf.output('blob');
      const doc = await PDFLib.PDFDocument.load(await blob.arrayBuffer());
      return { pages: doc.getPageCount(), size: blob.size, lines: lines.length, gstate: !!pdf.GState };
    });
    ok(out.pages === 2 && out.size > 1000 && out.lines > 2 && out.gstate && !errs.length, 'jsPDF 4.2.1: Text, Umlaute, Zeilenumbruch, Linie, Bild (JPEG), Transparenz, 2 Seiten – PDF lesbar ' + JSON.stringify(out), errs.join(' | '));
    await ctx.close();
  }

  /* ---------- 4) Fehlerprotokoll in der echten Web-App ---------- */
  {
    const db = new FakeDB(2);
    const { page: p, ctx } = await newPage(browser, db, { uid: '77777777-7777-4777-8777-777777777771' });
    const posted = [];
    await p.route('https://proj.supabase.test/rest/v1/client_errors', (rt) => { posted.push({ body: JSON.parse(rt.request().postData() || '{}'), h: rt.request().headers() }); rt.fulfill({ status: 201, body: '' }); });
    await loadApp(p);
    const priv = await p.evaluate(() => ['de', 'tr', 'pl', 'ru', 'ar', 'ro'].map((l) => [l, (I18N[l].web || {}).privacyText || '', (I18N[l].web || {}).privacy || '']));
    ok(priv.every(([, t, s]) => t.length > 200 && /Frankfurt|فرانكفورت|Франкфурт|Frankfurcie/.test(t) && /Amazon Web Services/.test(t) && s.length > 50), 'Datenschutz-Text in allen 6 Sprachen vorhanden: Frankfurt, KI in der EU, Hilfsdienste außerhalb der EU genannt', JSON.stringify(priv.map(([l, t]) => [l, t.length])));
    ok(/außerhalb der EU/.test(priv[0][1]) && /Datenschutzerklärung/.test(priv[0][1]) && /andere Kunden/.test(priv[0][1]), 'Datenschutz-Text (Deutsch): nennt Dienste außerhalb der EU und verweist auf die Datenschutzerklärung');
    await p.evaluate(() => {
      setTimeout(() => { throw new Error('Kaputt bei max@muster.de Nr. 4711123 https://geheim.example/x?y=1'); }, 0);
      setTimeout(() => { throw new Error('Kaputt bei max@muster.de Nr. 4711123 https://geheim.example/x?y=1'); }, 5); // gleiche Meldung nur einmal
      Promise.reject(new TypeError('Versprechen gebrochen'));
      Promise.reject(new DOMException('abgebrochen', 'AbortError')); // Abbruch durch Nutzer: kein Fehler
      window.dispatchEvent(new ErrorEvent('error', { message: 'Fremd', filename: 'chrome-extension://abc/x.js', lineno: 1 })); // Browser-Erweiterung
    });
    await p.waitForTimeout(600);
    const b = posted.map((x) => x.body);
    const e1 = b.find((x) => x.kind === 'error'), e2 = b.find((x) => x.kind === 'rejection');
    ok(b.length === 2 && e1 && e2, 'Fehlerprotokoll: unerwartete Fehler werden gemeldet (doppelte, Abbrüche und Browser-Erweiterungen nicht)', JSON.stringify(b));
    ok(e1 && !/max@muster|4711123|geheim\.example/.test(JSON.stringify(b)) && /\[E-Mail\]/.test(e1.msg) && /\[Link\]/.test(e1.msg), 'Fehlerprotokoll: keine E-Mail-Adressen, Links oder Ziffernfolgen in der Meldung', e1 && e1.msg);
    ok(e2 && e2.msg === 'TypeError: Versprechen gebrochen' && e2.src === null, 'Fehlerprotokoll: abgelehnte Versprechen mit Fehlerart', e2 && JSON.stringify(e2));
    ok(e1 && /^[\w.-]+\.js:\d+:\d+$|^index\.html:\d+:\d+$/.test(e1.src || 'index.html:1:1') && e1.ua && /^(iOS|Android|Windows|Mac|Linux|anderes) /.test(e1.ua) && Object.keys(e1).sort().join() === 'kind,msg,src,ua,ver', 'Fehlerprotokoll: nur Fehlertext, Datei/Zeile, Version, grobe Geräteart – kein Konto-Bezug', JSON.stringify(e1));
    ok(posted.every((x) => x.h.prefer === 'return=minimal' && !/eyJ.*\.eyJ.*\.(?!.*ANON)/.test(x.h.authorization || '')), 'Fehlerprotokoll: ohne Anmeldedaten des Kunden gesendet');
    for (let i = 0; i < 8; i++) await p.evaluate((n) => setTimeout(() => { throw new Error('Viele ' + 'abcdefgh'[n]); }, 0), i);
    await p.waitForTimeout(400);
    ok(posted.length === 5, 'Fehlerprotokoll: höchstens 5 Meldungen je Seitenaufruf', posted.length);
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? `${failed} Fehler` : 'ALLE GRÜN');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL Abbruch: ' + (e && e.stack || e)); process.exit(1); });
