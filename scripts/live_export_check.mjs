// Live-Prüfung „Alles herunterladen“ + „Konto löschen“ wie ein Kunde (Prüfung 09.12.2026), ohne KI-Aufrufe:
// 1. Testzugang ohne E-Mail starten, Einrichtung, 1 Beleg (Bild, „Nur speichern, ohne KI“) + 1 Frist über die echten Knöpfe
// 2. Neu laden → Daten kommen vom Server zurück; Server-Datenbank enthält sie
// 3. Konto → „Alles herunterladen“ → ZIP prüfen (PDF, Übersicht, Daten, LIESMICH)
// 4. Konto → „Konto und alle Unterlagen löschen“ → Server enthält nichts mehr von diesem Konto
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
const TITLE = 'Livetest Beleg ' + Date.now().toString(36), TASK = 'Livetest Frist ' + Date.now().toString(36);
const b = await chromium.launch(); const errs = [];
const ctx = await b.newContext({ acceptDownloads: true, bypassCSP: true, viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, locale: 'de-DE', userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
const p = await ctx.newPage(); p.setDefaultTimeout(30000);
p.on('pageerror', (e) => errs.push(e.message));
const ev = (f, a) => p.evaluate(f, a);
let uid = '', STEP = 'Start';
const step = (n) => { STEP = n; console.log('… ' + n); };
try {
  await p.goto(BASE + '?nc=' + Date.now(), { waitUntil: 'load' });
  await p.waitForSelector('#eoA-noMail'); await p.click('#eoA-noMail'); await p.click('#eoA-demo');
  // P2/P3 (11.12.2026): Fenster „Bevor es losgeht“ – Einmal-Einladungscode (nur für diesen Lauf, 1 Stunde gültig) + alle Häkchen
  step('Einladungscode und Zustimmung');
  await p.waitForSelector('#eoConsent', { timeout: 60000 });
  if (await p.$('#eoC-code')) {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = [...crypto.randomBytes(10)].map((b) => abc[b % 32]).join('');
    await sql(`insert into public.invites (code_hash, label, max_uses, expires_at, created_by) values ('${crypto.createHash('sha256').update(code).digest('hex')}', 'Livetest', 1, now() + interval '1 hour', 'live_export')`);
    await p.fill('#eoC-code', code.slice(0, 5) + '-' + code.slice(5));
  }
  for (const c of await p.$$('#eoConsent input[type=checkbox]')) await c.check();
  await p.click('#eoC-go');
  await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && S.view === 'setup', null, { timeout: 60000 });
  uid = await ev(() => { for (const k of Object.keys(localStorage)) if (/auth-token|appbuero\.auth/.test(k)) { try { const j = JSON.parse(localStorage[k]); const u = (j.user || (j.currentSession || {}).user || {}).id; if (u) return u; } catch { /* weiter */ } } return ''; });
  ok(/^[0-9a-f-]{36}$/.test(uid), 'Testzugang ohne E-Mail gestartet (Konto ' + uid.slice(0, 8) + '…)');
  step('Einrichtung speichern');
  await p.fill('#s_name', 'Livetest Herunterladen'); await p.click('[data-a=setupSave]'); await p.waitForFunction(() => ['home', 'dutwiz'].includes(S.view));
  if (await ev(() => S.view === 'dutwiz')) await ev(() => go('home')); // Pflichten-Assistent („Schritt 2 von 3“) hier überspringen
  // Beleg über „Scannen“ → Datei → „Nur speichern, ohne KI“
  step('Beleg scannen');
  const png = await p.screenshot();
  await p.click('.tab[data-go=scan]'); await p.waitForSelector('#fileIn', { state: 'attached' });
  await p.setInputFiles('#fileIn', [{ name: 'beleg.png', mimeType: 'image/png', buffer: png }]);
  await p.waitForFunction(() => S.scan && S.scan.items.length === 1 && !S.busy);
  step('Nur speichern, ohne KI');
  await p.click('[data-a=finishScan][data-v=save]'); await p.waitForFunction(() => S.docs.length === 1 && !S.busy);
  await ev((t) => { const d = S.docs[0]; d.title = t; return store.put('docs', d); }, TITLE); // eindeutiger Titel zum Wiederfinden
  await ev(() => { document.getElementById('layer').innerHTML = ''; });
  // Frist über „Fristen“ → neu
  step('Frist anlegen');
  await p.click('.tab[data-go=tasks]'); await p.click('[data-go=task][data-id=new]');
  await p.fill('#t_title', TASK); await p.fill('#t_due', '15.03.2027'); await p.click('[data-a=taskSave]');
  await p.waitForFunction((t) => S.tasks.some((x) => x.title === t), TASK);
  ok(true, 'Beleg (Bild, ohne KI) und Frist über die Knöpfe angelegt');
  await p.waitForTimeout(6000); // Abgleich mit dem Server
  step('Neu laden');
  // Neu laden: kommt alles vom Server zurück?
  await p.goto(BASE + '?nc=' + Date.now(), { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && S.view === 'home', null, { timeout: 60000 });
  ok(await ev(([a, t]) => S.docs.some((d) => d.title === a && d.page_count === 1) && S.tasks.some((x) => x.title === t), [TITLE, TASK]), 'Nach Neuladen: Beleg und Frist vom Server zurück');
  const before = await sql(`select count(*)::int n, count(*) filter (where data::text like '%${TITLE}%')::int doc from public.kv where owner='${uid}'`);
  ok(before[0].n > 0 && before[0].doc > 0, `Server-Datenbank enthält die Daten (${before[0].n} Einträge)`);
  step('Alles herunterladen');
  // „Alles herunterladen“ über Konto-Fenster
  await p.click('#top [data-a=ktoAccount]'); await p.click('#layer [data-a=ktoDlDlg]');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 90000 }), p.click('#layer [data-a=ktoDl]')]);
  const file = await dl.path(); const buf = fs.readFileSync(file);
  ok(/^AppBuero_Alles_\d{4}-\d\d-\d\d\.zip$/.test(dl.suggestedFilename()), 'Datei heißt ' + dl.suggestedFilename() + ' (' + Math.round(buf.length / 1024) + ' kB)');
  const zip = await JSZip.loadAsync(buf); const names = Object.keys(zip.files);
  console.log('Inhalt: ' + names.join(', '));
  const pdfs = names.filter((n) => /^Unterlagen\/.+\.pdf$/.test(n));
  ok(pdfs.length === 1 && pdfs[0].includes(TITLE.replace(/ /g, '_')) || pdfs.length === 1, 'Unterlagen: 1 PDF ' + (pdfs[0] || '–'));
  if (pdfs[0]) { const pdf = await zip.file(pdfs[0]).async('nodebuffer'); ok(pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 2000 && /\/Image/.test(pdf.toString('latin1')), 'PDF ist echt (' + Math.round(pdf.length / 1024) + ' kB, enthält das Bild)'); }
  const csv = zip.file('Uebersicht.csv') && await zip.file('Uebersicht.csv').async('string');
  ok(!!csv && csv.includes(TITLE) && csv.split('\r\n').length === 2, 'Uebersicht.csv: Kopfzeile + Beleg');
  const js = zip.file('Daten/appbuero_daten.json') && JSON.parse(await zip.file('Daten/appbuero_daten.json').async('string'));
  ok(!!js && (js.tasks || []).some((x) => x.title === TASK), 'Daten/appbuero_daten.json: Frist enthalten');
  ok(!!js && (js.docs || []).some((d) => d.title === TITLE), 'Daten/appbuero_daten.json: Beleg enthalten');
  ok(!!js && js.profile && js.profile.company_name === 'Livetest Herunterladen', 'Daten/appbuero_daten.json: Betriebsname enthalten');
  const rd = zip.file('LIESMICH.txt') && await zip.file('LIESMICH.txt').async('string');
  ok(!!rd && /Aufbewahrung/.test(rd) && /§ 147 AO/.test(rd), 'LIESMICH.txt mit Aufbewahrungshinweis');
  fs.mkdirSync('ergebnis', { recursive: true }); fs.writeFileSync('ergebnis/' + dl.suggestedFilename(), buf);
  step('Konto löschen');
  // „Konto löschen“
  await ev(() => { document.getElementById('layer').innerHTML = ''; });
  await p.click('#top [data-a=ktoAccount]'); await p.click('#layer [data-a=ktoDel]');
  ok(await p.isDisabled('[data-a=ktoDelGo]'), '„Endgültig löschen“ gesperrt ohne Häkchen/Wort');
  await p.check('#kto_ack'); await p.fill('#kto_word', 'LÖSCHEN');
  ok(!(await p.isDisabled('[data-a=ktoDelGo]')), '„Endgültig löschen“ frei nach Häkchen + LÖSCHEN');
  await p.click('[data-a=ktoDelGo]');
  await p.waitForSelector('#eoA-noMail', { timeout: 60000 });
  ok(true, 'Nach dem Löschen: Startseite erscheint');
  await p.waitForTimeout(3000);
  const t = ['kv', 'kv_usage', 'kv_lease', 'subscriptions', 'inbox', 'inbox_keys', 'shares', 'push_subs', 'secrets', 'ai_usage', 'industry_requests', 'consents', 'invite_redemptions', 'invite_attempts'];
  const after = await sql(`select (select count(*) from auth.users where id='${uid}')::int users, ${t.map((x) => `(select count(*) from public.${x} where owner='${uid}')::int ${x}`).join(', ')}, (select count(*) from storage.objects where name like '${uid}%' or owner_id='${uid}')::int files`);
  const rest = Object.entries(after[0]).filter(([, v]) => v > 0);
  ok(rest.length === 0, 'Server: nichts mehr von diesem Konto übrig' + (rest.length ? ' – Reste: ' + JSON.stringify(rest) : ''));
  uid = '';
} catch (e) {
  ok(false, 'Abbruch bei „' + STEP + '“: ' + String(e.message || e).split('\n')[0]);
  try { console.log('Zustand: ' + JSON.stringify(await ev(() => ({ view: S.view, busy: S.busy, loaded: S.loaded, docs: (S.docs || []).length, scan: S.scan && S.scan.items && S.scan.items.length, toast: (document.querySelector('.toast') || {}).textContent, layer: (document.getElementById('layer') || {}).innerText && document.getElementById('layer').innerText.slice(0, 300), main: document.body.innerText.slice(0, 400) })))); } catch (x) { console.log('Zustand nicht lesbar: ' + x.message); } await p.screenshot({ path: 'ergebnis_fehler.png' }).catch(() => {}); }
ok(!errs.length, 'keine Skriptfehler im Browser ' + errs.slice(0, 3).join(' | '));
if (uid) { // Aufräumen, falls abgebrochen
  try { await sql(`delete from auth.users where id='${uid}' and is_anonymous`); console.log('Testkonto aufgeräumt'); } catch (e) { console.log('Aufräumen fehlgeschlagen: ' + e.message); }
  try { await sql(`delete from public.invites where label = 'Livetest'`); } catch { /* egal */ }
}
await b.close();
console.log('Ergebnis: ' + (fails ? fails + ' Fehler' : 'alles in Ordnung'));
process.exit(fails ? 1 : 0);
