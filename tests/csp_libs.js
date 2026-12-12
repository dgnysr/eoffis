// Echte Bibliotheken aus vendor/ mit Prüfsummen (integrity) und Sicherheitsrichtlinie (CSP), so wie GitHub Pages sie ausliefert:
// - jede Datei passt zu ihrer Prüfsumme, nichts wird blockiert
// - PDF erzeugen (jsPDF), lesen (pdf.js mit Worker aus vendor/), zusammenfügen (pdf-lib), ZIP (JSZip) funktionieren unter der CSP
// - eine veränderte Bibliothek wird vom Browser abgelehnt
const fs = require('fs'), path = require('path');
const { chromium } = require('./harness');
const ROOT = path.join(__dirname, '..');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const type = (f) => (f.endsWith('.js') || f.endsWith('.mjs') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.json') || f.endsWith('.webmanifest') ? 'application/json' : 'text/html');
async function open(b, tamper) {
  const ctx = await b.newContext(); const p = await ctx.newPage();
  const errors = [], csp = [];
  p.on('console', (m) => { const t = m.text(); if (/Content Security Policy|integrity|digest/i.test(t)) csp.push(t); else if (m.type() === 'error' && !/Failed to load resource|net::|ServiceWorker|fetching the script/.test(t)) errors.push(t); });
  p.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  await p.route(/supabase\.co/, (r) => r.abort());
  await p.route('https://appbuero.test/**', (r) => {
    const f = new URL(r.request().url()).pathname.replace(/^\//, '') || 'index.html';
    const fp = path.join(ROOT, f); if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: 'nf' });
    let body = fs.readFileSync(fp);
    if (tamper && f === tamper) body = Buffer.concat([body, Buffer.from('\n;window.__boese=1;')]);
    r.fulfill({ body, contentType: type(f) });
  });
  await p.goto('https://appbuero.test/index.html');
  await p.waitForSelector('#eoAuth', { timeout: tamper ? 4000 : 20000 }).catch(() => { if (!tamper) throw new Error('Anmeldeseite fehlt'); });
  return { ctx, p, errors, csp };
}
(async () => {
  const b = await chromium.launch();
  let { ctx, p, errors, csp } = await open(b);
  ok(!csp.length, 'Alle Skripte passen zu ihren Prüfsummen, CSP blockiert nichts' + (csp.length ? ': ' + csp.join(' | ').slice(0, 300) : ''));
  ok(await p.evaluate(() => !window.jspdf && !window.PDFLib && !window.pdfjsLib && !window.JSZip && typeof qrcode === 'function'), 'Schneller Start: große PDF-/ZIP-Bibliotheken blockieren den Start nicht (QR sofort da)');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ok(!/<script src="vendor\/(pdf\.min|jspdf|jszip|pdf-lib)/.test(html) && (html.match(/rel="prefetch" href="vendor\//g) || []).length === 4, 'Schneller Start: 4 Bibliotheken nur vorgeladen (prefetch, damit auch ohne Internet verfügbar)');
  await p.evaluate(() => libsReady());
  ok(await p.evaluate(() => !!(window.pdfjsLib && window.jspdf && window.JSZip && window.PDFLib && window.supabase && window.APPBUERO_HOST)), 'Bibliotheken geladen (pdf.js, jsPDF, JSZip, pdf-lib, Supabase)');
  const r = await p.evaluate(async () => {
    const out = {};
    const doc = new window.jspdf.jsPDF(); doc.text('AppBüro Test äöü', 20, 20); doc.addPage(); doc.text('Seite 2', 20, 20);
    const bytes = new Uint8Array(doc.output('arraybuffer')); out.pdfBytes = bytes.length;
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.mjs';
    const pdf = await pdfjsLib.getDocument({ data: bytes.slice() }).promise; out.pages = pdf.numPages;
    const page = await pdf.getPage(1); const tc = await page.getTextContent(); out.text = tc.items.map((i) => i.str).join(' ');
    const vp = page.getViewport({ scale: 1 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; out.render = c.toDataURL('image/jpeg', 0.5).length > 1000;
    const merged = await PDFLib.PDFDocument.create(); const src = await PDFLib.PDFDocument.load(bytes);
    (await merged.copyPages(src, src.getPageIndices())).forEach((pg) => merged.addPage(pg)); out.merged = (await merged.save()).length > 500;
    const zip = new JSZip(); zip.file('a.txt', 'x'); out.zip = (await zip.generateAsync({ type: 'uint8array' })).length > 50;
    return out;
  });
  ok(r.pages === 2 && /AppBüro Test/.test(r.text) && r.render, 'PDF erzeugen und mit pdf.js (Worker aus vendor/) lesen/anzeigen unter CSP: ' + JSON.stringify({ pages: r.pages, text: r.text }));
  ok(r.merged && r.zip, 'PDF zusammenfügen (pdf-lib) und ZIP (JSZip) unter CSP');
  // 12.12.2026: pdf.js 6 (Modul) – Version und E-Rechnung im PDF (ZUGFeRD-Anhang) wie in der App lesen
  const z = await p.evaluate(async () => {
    const d = await PDFLib.PDFDocument.create(); d.addPage();
    await d.attach(new TextEncoder().encode('<rsm:CrossIndustryInvoice>TEST</rsm:CrossIndustryInvoice>'), 'factur-x.xml', { mimeType: 'text/xml' });
    const bytes = await d.save({ useObjectStreams: false }); const raw = new TextDecoder('latin1').decode(bytes);
    const pdf = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise;
    const att = await pdf.getAttachments();
    const f = att && (att instanceof Map ? [...att.values()] : Object.values(att))[0];
    return { emb: /EmbeddedFiles/.test(raw), att: att === null ? 'null' : (att instanceof Map ? 'Map' : typeof att), keys: att ? (att instanceof Map ? [...att.keys()] : Object.keys(att)) : [], first: att instanceof Map ? Object.keys([...att.values()][0] || {}) : [], v: pdfjsLib.version, name: f && f.filename, xml: f ? new TextDecoder().decode(f.content || await pdf.getAttachmentContent('factur-x.xml')) : '', app: await zugferdXml(pdf) };
  });
  ok(/^6\./.test(z.v) && z.name === 'factur-x.xml' && /TEST/.test(z.xml) && /TEST/.test(z.app || ''), 'pdf.js ' + z.v + ': E-Rechnung im PDF (Anhang) wird gelesen');
  ok(!csp.length && !errors.length, 'keine Konsolenfehler ' + [...csp, ...errors].join(' | ').slice(0, 300));
  await ctx.close();
  for (const f of ['vendor/jspdf.umd.min.js', 'vendor/pdf.min.mjs', 'host.js', 'appbuero-app.js']) {
    ({ ctx, p, errors, csp } = await open(b, f));
    if (p) await p.evaluate(() => (typeof libsReady === 'function' ? libsReady() : null)).catch(() => {});
    const blocked = csp.some((x) => /integrity|digest/i.test(x));
    ok(blocked && (!p || !(await p.evaluate(() => window.__boese === 1))), `Veränderte Datei ${f} wird abgelehnt`);
    if (ctx) await ctx.close();
  }
  { // Schutz gegen Einbetten in fremde Seiten
    const ctx2 = await b.newContext(); const q = await ctx2.newPage();
    await q.route(/supabase\.co/, (x) => x.abort());
    await q.route('https://fremd.test/**', (x) => x.fulfill({ body: '<html><body><iframe id="f" src="https://appbuero.test/index.html" style="width:400px;height:600px" sandbox="allow-scripts allow-same-origin"></iframe></body></html>', contentType: 'text/html' }));
    await q.route('https://appbuero.test/**', (x) => { const f = new URL(x.request().url()).pathname.replace(/^\//, '') || 'index.html'; const fp = path.join(ROOT, f); if (!fs.existsSync(fp)) return x.fulfill({ status: 404, body: 'nf' }); x.fulfill({ body: fs.readFileSync(fp), contentType: type(f) }); });
    await q.goto('https://fremd.test/');
    const fr = await (await q.waitForSelector('#f')).contentFrame(); await fr.waitForLoadState('load'); await q.waitForTimeout(500);
    const disp = await fr.evaluate(() => getComputedStyle(document.documentElement).display).catch(() => 'weg');
    ok(disp === 'none' || disp === 'weg' || q.url().startsWith('https://appbuero.test/'), 'In fremde Seite eingebettet: AppBüro unsichtbar und nicht anklickbar (' + disp + ')');
    await ctx2.close();
  }
  ok(!/#6b7280/i.test(fs.readFileSync(path.join(ROOT, 'host.css'), 'utf8')) && /#5f6672/.test(fs.readFileSync(path.join(ROOT, 'host.css'), 'utf8')), 'Kontrast: grauer Hinweistext auf Anmeldeseiten mindestens 4,5:1 (#5f6672 auf #f2f2f7 = 5,2:1)');
  await b.close();
})();
