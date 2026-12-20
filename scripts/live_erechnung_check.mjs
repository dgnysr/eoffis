// Live-Prüfung „E-Rechnungen empfangen“ (20.12.2026) wie ein Kunde, ohne KI-Aufrufe:
// 1. Testzugang ohne E-Mail starten, Einrichtung
// 2. XRechnung (UBL, KoSIT-Testsuite) und ZUGFeRD-PDF (EN 16931, ZUGFeRD-Korpus) über „Scannen“ → Datei → „Nur speichern, ohne KI“
// 3. Felder, Grundprüfung, Original (Prüfsumme) im Beleg; neu laden → Original vom Server identisch; Weitergabe (docFile) = Original
// 4. Konto löschen → Server enthält nichts mehr von diesem Konto (auch keine Originale)
import { chromium } from 'playwright';
import JSZip from 'jszip';
import fs from 'node:fs';
import crypto from 'node:crypto';
const BASE = process.env.LIVE_URL || 'https://dgnysr.github.io/eoffis/';
const REF = 'lqohxlxemawzrtdqjnci', TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; return c; };
const sql = async (q) => {
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ query: q }) });
  if (!r.ok) throw new Error('SQL ' + r.status + ' ' + (await r.text()).slice(0, 200)); return r.json();
};

const E = (f) => fs.readFileSync(new URL('../tests/einvoice/' + f, import.meta.url));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const UBL = E('xrechnung_ubl.xml'), ZF = E('zugferd_en16931.pdf');
const b = await chromium.launch(); const errs = [];
const ctx = await b.newContext({ acceptDownloads: true, bypassCSP: true, viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: 'de-DE', userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
const p = await ctx.newPage(); p.setDefaultTimeout(30000);
p.on('pageerror', (e) => errs.push(e.message));
const ev = (f, a) => p.evaluate(f, a);
let uid = '', STEP = 'Start';
const step = (n) => { STEP = n; console.log('… ' + n); };
const origHash = (id) => ev(async (id) => { const d = getDoc(id); const f = d && await origFile(d); if (!f) return null; const u = new Uint8Array(await f.arrayBuffer());
  return { sha: [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map((x) => x.toString(16).padStart(2, '0')).join(''), size: u.length, type: f.type }; }, id);
const scanSave = async (name, mime, buf) => {
  await ev(() => { document.getElementById('layer').innerHTML = ''; });
  await p.click('.tab[data-go=scan]'); await p.waitForSelector('#fileIn', { state: 'attached' });
  const n0 = await ev(() => S.docs.length);
  await p.setInputFiles('#fileIn', [{ name, mimeType: mime, buffer: buf }]);
  await p.waitForFunction(() => S.scan && S.scan.items.length >= 1 && !S.busy, null, { timeout: 90000 });
  await p.click('[data-a=finishScan][data-v=save]');
  await p.waitForFunction((n) => S.docs.length === n + 1 && !S.busy && S.view === 'doc', n0, { timeout: 60000 });
  return ev(() => getDoc(S.params.id));
};
try {
  await p.goto(BASE + '?nc=' + Date.now(), { waitUntil: 'load' });
  await p.waitForSelector('#eoA-noMail'); await p.click('#eoA-noMail'); await p.click('#eoA-demo');
  step('Zustimmung');
  await p.waitForSelector('#eoConsent', { timeout: 60000 });
  if (await p.$('#eoC-code')) {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = [...crypto.randomBytes(10)].map((b) => abc[b % 32]).join('');
    await sql(`insert into public.invites (code_hash, label, max_uses, expires_at, created_by) values ('${crypto.createHash('sha256').update(code).digest('hex')}', 'Livetest', 1, now() + interval '1 hour', 'live_erechnung')`);
    await p.fill('#eoC-code', code.slice(0, 5) + '-' + code.slice(5));
  }
  for (const c of await p.$$('#eoConsent input[type=checkbox]')) await c.check();
  await p.click('#eoC-go');
  await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && S.view === 'setup', null, { timeout: 60000 });
  uid = await ev(() => { for (const k of Object.keys(localStorage)) if (/auth-token|appbuero\.auth/.test(k)) { try { const j = JSON.parse(localStorage[k]); const u = (j.user || (j.currentSession || {}).user || {}).id; if (u) return u; } catch { /* weiter */ } } return ''; });
  ok(/^[0-9a-f-]{36}$/.test(uid), 'Testzugang ohne E-Mail gestartet (Konto ' + uid.slice(0, 8) + '…)');
  step('Einrichtung');
  await p.fill('#s_name', 'Livetest E-Rechnung'); await p.click('[data-a=setupSave]'); await p.waitForFunction(() => ['home', 'dutwiz'].includes(S.view));
  if (await ev(() => S.view === 'dutwiz')) await ev(() => go('home'));
  ok(await ev(() => typeof einvCheck === 'function' && typeof origFile === 'function'), 'Live-App hat den E-Rechnungs-Stand');
  step('XRechnung einlesen');
  const x = await scanSave('Test_XRechnung.xml', 'text/xml', UBL);
  ok(!!x.einvoice && !!x.invoice_number&& x.amount_gross != null && x.doc_type === 'Eingangsrechnung (E-Rechnung)', `XRechnung erkannt ohne KI: Nr. ${x.invoice_number}, ${x.amount_gross} ${x.currency}, Absender ${x.sender}`);
  ok(x.einvoice_check && x.einvoice_check.ok && x.einvoice_check.profile === 'XRechnung', 'Grundprüfung: ' + JSON.stringify(x.einvoice_check && { ok: x.einvoice_check.ok, profil: x.einvoice_check.profile, regeln: x.einvoice_check.rules, fehler: x.einvoice_check.errors }));
  ok(/E-Rechnung geprüft/.test(await p.textContent('#main')) && !!(await p.$('[data-a=docOrig]')), 'Beleg zeigt „E-Rechnung geprüft“ und „Original herunterladen“');
  step('ZUGFeRD einlesen');
  const z = await scanSave('Test_ZUGFeRD.pdf', 'application/pdf', ZF);
  ok(!!z.einvoice && z.file_kind === 'pdf' && z.page_count >= 1 && z.doc_type === 'Eingangsrechnung (E-Rechnung)', `ZUGFeRD erkannt ohne KI: Nr. ${z.invoice_number}, ${z.amount_gross} ${z.currency}, ${z.page_count} Seite(n)`);
  ok(z.einvoice_check && z.einvoice_check.ok && z.einvoice_check.profile === 'EN 16931', 'Grundprüfung ZUGFeRD: ' + JSON.stringify(z.einvoice_check && { ok: z.einvoice_check.ok, profil: z.einvoice_check.profile }));
  const ai = await sql(`select coalesce(sum(calls),0)::int n from public.ai_usage where owner='${uid}'`);
  // Rechnungsdaten kommen aus der Datei; die KI prüft je E-Rechnung nur einmal die Positionen fürs Inventar (seit 21.11.2026 so gewollt)
  ok(ai[0].n <= 2, `KI nur für die Inventar-Prüfung der Positionen (KI-Aufrufe dieses Kontos: ${ai[0].n}, erlaubt höchstens 2)`);
  await p.waitForTimeout(6000);
  step('Neu laden');
  await p.goto(BASE + '?nc=' + Date.now(), { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && S.view === 'home', null, { timeout: 60000 });
  await ev(() => libsReady());
  const hx = await origHash(x.id), hz = await origHash(z.id);
  ok(hx && hx.sha === sha(UBL) && hx.size === UBL.length, 'Nach Neuladen: Original-XML vom Server Byte für Byte gleich (' + (hx && hx.size) + ' Bytes)');
  ok(hz && hz.sha === sha(ZF) && hz.type === 'application/pdf', 'Nach Neuladen: Original-ZUGFeRD-PDF vom Server Byte für Byte gleich (' + (hz && hz.size) + ' Bytes)');
  const rows = await sql(`select count(*)::int n from public.kv where owner='${uid}' and path like '%/origs/%'`);
  ok(rows[0].n >= 2, `Server-Datenbank: ${rows[0].n} Original-Datensätze`);
  const dfh = await ev(async ([a, b2]) => { const h = async (f) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join(''); const fa = await docFile(getDoc(a)), fb = await docFile(getDoc(b2)); return [fa.name, await h(fa), fb.name, await h(fb)]; }, [x.id, z.id]);
  ok(dfh[1] === sha(UBL) && dfh[3] === sha(ZF), `„An Steuerbüro übergeben“ gibt die Originale weiter: ${dfh[0]}, ${dfh[2]}`);
  step('Konto löschen');
  await ev(() => { document.getElementById('layer').innerHTML = ''; });
  await p.click('#top [data-a=ktoAccount]'); await p.click('#layer [data-a=ktoDel]');
  await p.check('#kto_ack'); await p.fill('#kto_word', 'LÖSCHEN'); await p.click('[data-a=ktoDelGo]');
  await p.waitForSelector('#eoA-noMail', { timeout: 60000 });
  await p.waitForTimeout(3000);
  const after = await sql(`select (select count(*) from auth.users where id='${uid}')::int users, (select count(*) from public.kv where owner='${uid}')::int kv`);
  ok(after[0].users === 0 && after[0].kv === 0, 'Testzugang gelöscht, keine Reste (auch keine Originale): ' + JSON.stringify(after[0]));
  uid = '';
} catch (e) {
  ok(false, 'Abbruch bei „' + STEP + '“: ' + String(e.message || e).split('\n')[0]);
  try { console.log('Zustand: ' + JSON.stringify(await ev(() => ({ view: S.view, busy: S.busy, docs: (S.docs || []).length, scan: S.scan && S.scan.items && S.scan.items.length, toast: (document.querySelector('.toast') || {}).textContent, main: document.body.innerText.slice(0, 400) })))); } catch (x2) { console.log('Zustand nicht lesbar: ' + x2.message); }
  await p.screenshot({ path: 'ergebnis_fehler.png' }).catch(() => {});
}
ok(!errs.length, 'keine Skriptfehler im Browser ' + errs.slice(0, 3).join(' | '));
if (uid) {
  try { await sql(`delete from public.kv where owner='${uid}'`); await sql(`delete from auth.users where id='${uid}' and is_anonymous`); console.log('Testkonto aufgeräumt'); } catch (e) { console.log('Aufräumen fehlgeschlagen: ' + e.message); }
  try { await sql(`delete from public.invites where label = 'Livetest'`); } catch { /* egal */ }
}
await b.close();
console.log('Ergebnis: ' + (fails ? fails + ' Fehler' : 'alles in Ordnung'));
process.exit(fails ? 1 : 0);
