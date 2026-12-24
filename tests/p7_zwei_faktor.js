// P7 (12.12.2026): Zwei-Faktor-Anmeldung für Kunden – Einrichten unter „Einstellungen“ (QR-Code, Schlüssel, Code bestätigen),
// beim nächsten Anmelden erst nach dem Code in die App, Ausschalten; Testzugang ohne E-Mail: erst Konto sichern.
const fs = require('fs'), path = require('path');
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 45000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const ROOT = path.join(__dirname, '..');
(async () => {
  await check('Server: Datenbank-Regeln (aal2) für alle Kundendaten, Server-Funktionen prüfen, TOTP eingeschaltet', async () => {
    const sql = fs.readFileSync(path.join(ROOT, 'supabase', 'schema.sql'), 'utf8');
    for (const t of ['kv', 'shares', 'push_subs', 'consents', 'inbox']) assert(new RegExp(`'${t}'`).test(sql.slice(sql.indexOf('P7 Zwei-Faktor'))), 'Tabelle ' + t);
    assert(/create policy "Dateien nur mit zweitem Faktor" on storage\.objects as restrictive/.test(sql), 'Dateien');
    for (const f of ['ai', 'appbuero-api']) assert(/needsMfa\(auth, u\.user/.test(fs.readFileSync(path.join(ROOT, 'supabase', 'functions', f, 'index.ts'), 'utf8')), f);
    assert(/mfa_totp_enroll_enabled: true, mfa_totp_verify_enabled: true/.test(fs.readFileSync(path.join(ROOT, 'scripts', 'supabase_setup.mjs'), 'utf8')), 'Setup');
  });
  const browser = await chromium.launch();
  const db = new FakeDB(2);
  const { page: p, errors } = await newPage(browser, db, { uid: '88888888-8888-4888-8888-888888888871' });
  p.setDefaultTimeout(9000);
  const ev = (f, a) => p.evaluate(f, a);
  await loadApp(p);
  if (await ev(() => S.view === 'setup')) { await p.fill('#s_name', 'Zwei Faktor GmbH'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.loaded);
  await check('Einstellungen: Karte „Zusatzsicherheit beim Anmelden“ – aus, mit Erklärung und „Einrichten“', async () => {
    await ev(() => go('settings')); await p.waitForSelector('.vr-mfa');
    const tx = await p.textContent('.vr-mfa');
    assert(/^Aus\. Mit der Zusatzsicherheit/.test(tx.trim()) && await p.$('.vr-mfa [data-go=mfa]'), tx);
  });
  await check('Einrichten: QR-Code, Schlüssel zum Kopieren, falscher Code → Hinweis, richtiger Code → eingeschaltet', async () => {
    await p.click('.vr-mfa [data-go=mfa]'); await p.waitForSelector('[data-a=vrMfaOn]');
    assert(await p.$('img[alt="QR-Code"]') && /JBSW Y3DP EHPK 3PXP/.test(await p.textContent('#main, body')), 'QR/Schlüssel');
    await p.fill('#mfa_code', '111111'); await p.click('[data-a=vrMfaOn]');
    await p.waitForFunction(() => /Der Code stimmt nicht/.test(document.getElementById('mfa_err').textContent));
    await p.fill('#mfa_code', '123 456'); await p.click('[data-a=vrMfaOn]');
    await p.waitForFunction(() => S.view === 'settings' && document.querySelector('.vr-mfa') && /^An\./.test(document.querySelector('.vr-mfa').textContent.trim()));
    assert(await p.$('.vr-mfa [data-a=vrMfaOff]'), 'Ausschalten fehlt');
  });
  await check('Neu anmelden: erst Passwort, dann Code – vorher lädt die App nicht; falscher Code → Hinweis', async () => {
    await ev(() => window.APPBUERO_HOST.logout()); await p.waitForSelector('#eoA-toLogin, #eoA-login');
    if (await p.$('#eoA-toLogin')) await p.click('#eoA-toLogin');
    await p.fill('#eoA-mail', 'test@example.com'); await p.fill('#eoA-pw', 'richtig123'); await p.click('#eoA-login');
    await p.waitForSelector('#eoM-code');
    assert(await ev(() => typeof S === 'undefined' || !S.loaded), 'App lädt ohne Code');
    assert(/Handy verloren|Kein Zugriff auf die App/.test(await p.textContent('#eoConsent')) && /info@appbuero\.de/.test(await p.textContent('#eoConsent')), 'Hinweis Handy verloren');
    await p.fill('#eoM-code', '000000'); await p.click('#eoM-go');
    await p.waitForFunction(() => /Der Code stimmt nicht/.test((document.querySelector('#eoConsent .eoA-note.err') || {}).textContent || ''));
    await p.fill('#eoM-code', '123456'); await p.click('#eoM-go');
    await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && !document.getElementById('eoConsent'));
  });
  await check('Ausschalten mit Rückfrage → wieder „Aus“', async () => {
    await ev(() => { S.vrMfa = null; go('settings'); }); await p.waitForSelector('.vr-mfa [data-a=vrMfaOff]');
    await p.click('.vr-mfa [data-a=vrMfaOff]'); await p.waitForSelector('[data-a=vrMfaOffYes]');
    assert(/wirklich ausschalten/.test(await p.textContent('#layer')), 'Rückfrage');
    await p.click('[data-a=vrMfaOffYes]');
    await p.waitForFunction(() => document.querySelector('.vr-mfa') && /^Aus\./.test(document.querySelector('.vr-mfa').textContent.trim()));
  });
  await check('Keine Skriptfehler', async () => { assert(!errors.filter((e) => !/favicon|Failed to load resource/.test(e)).length, errors.join(' | ')); });
  {
    const db2 = new FakeDB(2);
    const { page: q } = await newPage(browser, db2, { uid: '88888888-8888-4888-8888-888888888872' });
    q.setDefaultTimeout(9000);
    await check('Testzugang ohne E-Mail: kein Einrichten, Hinweis „zuerst Konto sichern“', async () => {
      await q.goto('https://appbuero.test/index.html'); await q.waitForSelector('#eoA-noMail'); await q.click('#eoA-noMail'); await q.click('#eoA-demo');
      await q.waitForFunction(() => typeof S !== 'undefined' && S.loaded);
      if (await q.evaluate(() => S.view === 'setup')) { await q.fill('#s_name', 'Test'); await q.click('[data-a=setupSave]'); }
      await q.evaluate(() => go('settings')); await q.waitForSelector('.vr-mfa');
      const tx = await q.textContent('.vr-mfa');
      assert(/zuerst Ihr Konto/.test(tx) && !(await q.$('.vr-mfa [data-go=mfa]')) && await q.$('.vr-mfa [data-a=ktoSecure]'), tx);
    });
  }
  await browser.close();
  console.log(failed ? `${failed} FEHLER` : 'ALLE GRÜN');
  process.exit(failed ? 1 : 0);
})();
