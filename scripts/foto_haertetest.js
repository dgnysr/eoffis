// Foto-Härtetest (07.12.2026): schickt absichtlich schlechte Handyfotos (scripts/foto_bilder.py) durch den ECHTEN Scan-Ablauf
// der Web-App (Datei wählen → Seite aufbereiten → „Mit KI auswerten“) und vergleicht Betrag, Frist und Absender mit den richtigen Werten.
// Die KI-Anfrage der App geht hier direkt an Amazon Bedrock EU (gleiches Modell, gleiche Anweisungen wie der Server „ai“).
// Aufruf: BEDROCK_API_KEY=… BEDROCK_MODEL_ID=… node scripts/foto_haertetest.js BILDORDNER [AUSGABEORDNER]
// Ohne BEDROCK_API_KEY: Probelauf ohne KI (prüft nur den Ablauf und die Bildaufbereitung, kostet nichts).
const fs = require('fs');
const path = require('path');
const { FakeDB, newPage, loadApp, chromium } = require('../tests/siteharness');

const DIR = process.argv[2] || '/tmp/fotos';
const OUT = process.argv[3] || '/tmp/foto_ergebnis';
fs.mkdirSync(OUT, { recursive: true });
const KEY = process.env.BEDROCK_API_KEY, MODEL = process.env.BEDROCK_MODEL_ID || 'eu.anthropic.claude-sonnet-4-6', REGION = process.env.BEDROCK_REGION || 'eu-north-1';
const MAX_CALLS = Number(process.env.MAX_CALLS || 80);
const SYSTEM = 'Du bist der Büroassistent von AppBüro für kleine Betriebe in Deutschland. Antworte ausschließlich mit einem einzigen gültigen JSON-Wert, ohne Erklärtext und ohne Markdown. Innerhalb von Texten nur typografische Anführungszeichen „…“ verwenden, nie gerade ("). Erfinde keine Angaben; unbekannte Werte sind null. Deutsche Texte für die Nutzer sprechen sie immer mit „Sie“ an.';
const SYSTEM_TEXT = 'Du bist der Büroassistent von AppBüro für kleine Betriebe in Deutschland. Antworte sachlich, klar und ohne Markdown-Formatierung. Deutsche Texte für die Nutzer sprechen sie immer mit „Sie“ an.';
let calls = 0, tokIn = 0, tokOut = 0, others = 0;

// JSON genau wie der Server „ai“ lesen (inkl. Reparatur typischer Modellfehler): Code direkt aus supabase/functions/ai/index.ts
const parseJson = (() => {
  const ts = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', 'ai', 'index.ts'), 'utf8');
  const src = ts.slice(ts.indexOf('function parseJson('), ts.indexOf('Deno.serve('))
    .replace(/\((\w+): string\)/g, '($1)').replace(/\): (unknown|string \| null|string) \{/g, ') {')
    .replace(/ as Error\)/g, ')').replace(/console\.error\(/g, '(() => {})(');
  return new Function(`${src}; return parseJson;`)();
})();
async function bedrock(prompt, images, wantJson) {
  if (++calls > MAX_CALLS) throw new Error('Obergrenze KI-Aufrufe erreicht');
  const content = images.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.type === 'image/png' ? 'image/png' : 'image/jpeg', data: i.data } }));
  content.push({ type: 'text', text: prompt });
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`https://bedrock-runtime.${REGION}.amazonaws.com/model/${encodeURIComponent(MODEL)}/invoke`, {
      method: 'POST', headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ anthropic_version: 'bedrock-2023-05-31', max_tokens: wantJson ? 6000 : 4000, system: wantJson ? SYSTEM : SYSTEM_TEXT, messages: [{ role: 'user', content }] }),
    });
    if (res.ok) {
      const data = await res.json();
      tokIn += (data.usage && data.usage.input_tokens) || 0; tokOut += (data.usage && data.usage.output_tokens) || 0;
      const txt = data.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      fs.writeFileSync(path.join(OUT, `antwort_${String(calls).padStart(3, '0')}${data.stop_reason === 'max_tokens' ? '_ABGESCHNITTEN' : ''}.txt`), txt);
      return txt;
    }
    const txt = await res.text();
    if (![408, 429, 500, 502, 503, 504, 529].includes(res.status)) throw new Error(`Bedrock ${res.status}: ${txt.slice(0, 200)}`);
    await new Promise((r) => setTimeout(r, 3000 * 2 ** attempt));
  }
  throw new Error('Bedrock ausgelastet');
}

const num = (x) => (typeof x === 'number' ? x : x == null ? null : Number(String(x).replace(/\./g, '').replace(',', '.')));
const close = (a, b) => a != null && b != null && Math.abs(Math.abs(a) - b) < 0.011;
function grade(t, d) {
  // Was der Kunde in der App sieht: Betrag, wichtigste Frist, Absender
  const res = { betrag: '–', frist: '–', absender: '–' };
  const amounts = [d.amount_gross, d.cost_amount, d.amount_net].map(num).filter((x) => x != null);
  if (t.amount != null) res.betrag = amounts.some((x) => close(x, t.amount)) ? 'ok' : (amounts.length ? 'FALSCH ' + amounts[0] : 'fehlt');
  const dates = [d.due_date, d.cancellation_date, ...((d.dates || []).map((x) => x && x.date))].filter(Boolean);
  if (t.date) res.frist = dates.includes(t.date) ? 'ok' : (dates.length ? 'FALSCH ' + dates.join('/') : 'fehlt');
  else if (t.docdate) res.frist = d.document_date === t.docdate ? 'ok' : (d.document_date ? 'FALSCH ' + d.document_date : 'fehlt');
  const who = [d.sender, d.contract_party, d.title].filter(Boolean).join(' ');
  res.absender = t.sender.some((s) => who.toLowerCase().includes(s.toLowerCase())) ? 'ok' : (d.sender ? 'FALSCH ' + d.sender.slice(0, 40) : 'fehlt');
  const vals = Object.values(res);
  res.gesamt = vals.some((v) => v.startsWith('FALSCH')) ? 'FALSCH' : vals.every((v) => v === 'ok' || v === '–') ? 'RICHTIG' : 'LÜCKE';
  return res;
}

(async () => {
  const truth = JSON.parse(fs.readFileSync(path.join(DIR, 'wahrheit.json'), 'utf8'));
  const browser = await chromium.launch();
  const db = new FakeDB();
  const cfg = { uid: '88888888-8888-4888-8888-888888888888' };
  const { page: p, errors } = await newPage(browser, db, cfg);
  p.setDefaultTimeout(30000);
  const sent = [];
  // Später registrierte Route gewinnt: KI-Anfragen der App an Bedrock statt an die Test-KI
  await p.route(/^https:\/\/proj\.supabase\.test\/functions\/v1\/ai\?forceFunctionRegion=eu-central-1$/ /* P1: nur Frankfurt */, async (r) => {
    const body = JSON.parse(r.request().postData() || '{}');
    const imgs = body.images || [];
    if (process.env.DEBUG) console.log('KI-Anfrage: ' + String(body.prompt).slice(0, 70).replace(/\s+/g, ' '));
    if (!/Dokumentassistent/.test(body.prompt)) { others++; return r.fulfill({ status: 503, body: JSON.stringify({ error: 'nicht Teil des Tests', code: 'busy' }), contentType: 'application/json' }); }
    sent.push(imgs.map((i) => ({ type: i.type, kb: Math.round(i.data.length * 0.75 / 1024), data: i.data })));
    if (!KEY) return r.fulfill({ body: JSON.stringify(body.json ? { value: { title: 'Probelauf', doc_type: 'Probelauf', sender: null, folder: 'sonstiges', dates: [], next_steps: [], assets: [] } } : { text: 'Probelauf' }), contentType: 'application/json' });
    try {
      const text = await bedrock(body.prompt, imgs, !!body.json);
      r.fulfill({ body: JSON.stringify(body.json ? { value: parseJson(text) } : { text }), contentType: 'application/json' });
    } catch (e) { console.log('KI-Fehler: ' + String(e.message || e).slice(0, 200)); r.fulfill({ status: 503, body: JSON.stringify({ error: 'KI-Fehler', code: 'busy' }), contentType: 'application/json' }); }
  });
  p.on('dialog', (d) => d.dismiss().catch(() => {}));
  await loadApp(p);
  if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'Friseursalon Aydın'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home' || S.view === 'dutwiz' || S.loaded);
  const rows = [];
  for (const t of truth) {
    const file = path.join(DIR, t.file);
    const n0 = sent.length;
    await p.evaluate(() => { document.getElementById('layer').innerHTML = ''; S.scan = null; go('scan'); });
    await p.waitForSelector('#fileIn', { state: 'attached' });
    const d0 = await p.evaluate(() => S.docs.length);
    if (t.fault === 'sauber') await p.setInputFiles('#fileIn', [{ name: t.file, mimeType: 'image/jpeg', buffer: fs.readFileSync(file) }]);
    else { // wie ein Kunde: Kamera → A4-Rahmen → „Zuschnitt verwenden“
      await p.setInputFiles('#camIn', [{ name: t.file, mimeType: 'image/jpeg', buffer: fs.readFileSync(file) }]);
      await p.waitForSelector('[data-a=cropUse]'); await p.click('[data-a=cropUse]');
    }
    await p.waitForFunction(() => S.scan && S.scan.items.length === 1 && !S.busy);
    // Hinweis der App zur Fotoqualität (seit Foto-Härtetest): steht auf der Scan-Seite vor dem Auswerten
    const hint = await p.evaluate(() => { const it = S.scan.items[0]; return (it && it.quality) || null; });
    const row = { bild: t.file.replace('.jpg', ''), fehler: t.fault, hinweis: hint || '' };
    const btn = await p.$('[data-a=finishAnalyze]:not([disabled])');
    if (!btn) { row.gesamt = 'KEIN KNOPF'; rows.push(row); continue; }
    await btn.click();
    try {
      // fertig = ausgewertet oder Fehlermeldung (nicht schon vor dem Start der Auswertung weiterlaufen)
      await p.waitForFunction((n) => S.docs.length === n + 1 && (S.docs[0].analyzed_at || (S.docUi && S.docUi.aiNote)) && !(S.docUi && S.docUi.analyzing), d0, { timeout: 240000 });
    } catch (e) { row.gesamt = 'ZEITÜBERSCHREITUNG'; rows.push(row); continue; }
    const d = await p.evaluate(() => { const x = S.docs[0]; return { title: x.title, sender: x.sender, contract_party: x.contract_party, amount_gross: x.amount_gross, amount_net: x.amount_net, cost_amount: x.cost_amount, due_date: x.due_date, cancellation_date: x.cancellation_date, document_date: x.document_date, dates: x.dates, legibility: x.legibility || null, unreadable: x.unreadable_parts || '', analyzed: !!x.analyzed_at }; });
    if (process.env.DEBUG) console.log("gesendet", n0, sent.length);
    const s = sent[n0] && sent[n0][0];
    if (s) { fs.writeFileSync(path.join(OUT, row.bild + '_gesendet.jpg'), Buffer.from(s.data, 'base64')); row.kb = s.kb; }
    Object.assign(row, KEY ? grade(t, d) : { gesamt: 'PROBELAUF' }, { lesbarkeit: d.legibility || '', neu_erbeten: d.legibility === 'partial' || d.legibility === 'poor' ? 'ja' : '' });
    row.roh = { sender: d.sender, betrag: d.amount_gross ?? d.cost_amount, frist: d.due_date || d.cancellation_date, datum: d.document_date, unlesbar: d.unreadable };
    rows.push(row);
    console.log(`${row.gesamt.padEnd(10)} ${row.bild.padEnd(26)} Betrag ${row.betrag || ''} · Frist ${row.frist || ''} · Absender ${row.absender || ''}${row.hinweis ? ' · Hinweis ' + row.hinweis : ''}${row.neu_erbeten ? ' · KI: ' + d.legibility + ' (' + String(d.unreadable).slice(0, 80) + ')' : ''} (${row.kb || '?'} KB)`);
  }
  await browser.close();
  // „Sicher“ = richtig ODER die App bittet um ein neues Foto. Gefährlich = falscher Wert ohne Bitte um neues Foto.
  const safe = rows.filter((r) => r.gesamt === 'RICHTIG' || r.hinweis || r.neu_erbeten).length;
  const danger = rows.filter((r) => r.gesamt === 'FALSCH' && !r.hinweis && !r.neu_erbeten);
  const usd = tokIn / 1e6 * 3.3 + tokOut / 1e6 * 16.5;
  const sum = `Foto-Härtetest: ${rows.length} Bilder, ${rows.filter((r) => r.gesamt === 'RICHTIG').length} richtig, ${safe} sicher (richtig oder neues Foto erbeten), ${danger.length} gefährlich falsch. KI-Aufrufe ${calls} (andere, nicht gesendet: ${others}), Tokens ${tokIn}/${tokOut}, ca. ${usd.toFixed(2)} $`;
  console.log('\n' + sum);
  for (const r of danger) console.log(`GEFÄHRLICH ${r.bild}: ${JSON.stringify(r.roh)}`);
  if (errors.length) console.log('Seitenfehler: ' + errors.slice(0, 5).join(' | '));
  fs.writeFileSync(path.join(OUT, 'ergebnis.json'), JSON.stringify({ sum, rows }, null, 1));
})().catch((e) => { console.error('ABBRUCH', e); process.exit(1); });
