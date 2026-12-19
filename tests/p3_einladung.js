// P3 (11.12.2026): Test nur mit Einladungscode – Eingabe im Fenster „Bevor es losgeht“, Fehlversuche, verbrauchte Codes,
// Sperre nach 5 Versuchen, ohne Code nichts speichern, Betreiber erzeugt Codes unter „Mehr“ → „Einladungscodes“.
const fs = require('fs'), path = require('path');
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 45000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const ROOT = path.join(__dirname, '..');
const LEGAL = { pages: { impressum: 'rechtliches/impressum.html', test: 'rechtliches/testvereinbarung.html', avv: 'rechtliches/avv.html' },
  require: [{ kind: 'test', page: 'test', version: 'T1', label: 'Testvereinbarung ok' }, { kind: 'avv', page: 'avv', version: 'A1', label: 'AVV ok' }] };
const noteTx = (p) => p.evaluate(() => (document.querySelector('#eoConsent .eoA-note.err') || {}).textContent || '');
async function startNoMail(p) {
  await p.goto('https://appbuero.test/index.html'); await p.waitForSelector('#eoA-noMail');
  await p.click('#eoA-noMail'); await p.click('#eoA-demo');
  await p.waitForSelector('#eoConsent');
}

(async () => {
  const browser = await chromium.launch();
  await check('Server: Sperre in schema.sql (kv, KI, Freigaben) und Schalter appbuero_invite_only() AUS (19.12.2026), Codes bleiben; config.js ohne Hinweis', async () => {
    const sql = fs.readFileSync(path.join(ROOT, 'supabase', 'schema.sql'), 'utf8');
    assert(/if not public\.invite_ok\(new\.owner\) then\s+raise exception 'appbuero_invite_required'/.test(sql), 'kv-Sperre');
    assert(/appbuero_invite_only\(\) returns boolean language sql immutable set search_path = '' as \$\$ select false \$\$/.test(sql), 'Schalter nicht aus (19.12.2026: Einladungspflicht aus)');
    assert(/create table if not exists public\.invites/.test(sql) && !/drop table[^;]*invites/i.test(sql), 'Einladungscodes dürfen nicht gelöscht werden');
    assert(/created_at < timestamptz '2026-12-11 18:00:00\+00'/.test(sql), 'Bestandskonten-Stichtag');
    assert(/invite_required/.test(fs.readFileSync(path.join(ROOT, 'supabase', 'functions', 'ai', 'index.ts'), 'utf8')), 'KI ohne Sperre');
    const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8'))(w);
    assert(w.APPBUERO_CONFIG.inviteOnly === false, 'inviteOnly muss aus sein (19.12.2026)');
    const w2 = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'config.example.js'), 'utf8'))(w2);
    assert(w2.APPBUERO_CONFIG.inviteOnly === false, 'config.example.js inviteOnly');
  });
  {
    // 19.12.2026: Einladungspflicht aus – kein Hinweis auf der Startseite, kein Code-Feld, App startet nach den Häkchen
    const db = new FakeDB(2);
    const { page: p, errors } = await newPage(browser, db, { uid: '88888888-8888-4888-8888-888888888884', legal: LEGAL });
    p.setDefaultTimeout(9000);
    await check('Pflicht aus: Startseite ohne Hinweis „nur mit Einladung“', async () => {
      await p.goto('https://appbuero.test/index.html'); await p.waitForSelector('#eoA-no-mail, [data-a], body');
      await p.waitForTimeout(500);
      assert(!(await p.$('#eoA-invite')), 'Hinweis sichtbar');
      assert(!/Einladung/.test(await p.textContent('body')), 'Wort Einladung auf der Startseite');
    });
    await check('Pflicht aus: nach „Ohne E-Mail starten“ kein Code-Feld, App startet und speichert', async () => {
      await startNoMail(p);
      assert(!(await p.$('#eoC-code')), 'Code-Feld sichtbar');
      for (const c of await p.$$('#eoConsent input[type=checkbox]')) await c.check();
      await p.click('#eoC-go');
      await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'Ohne Code'); await p.click('[data-a=setupSave]'); }
      await p.waitForFunction(() => S.view === 'home');
      assert([...db.rows.keys()].some((k) => k.includes('88888888-8888-4888-8888-888888888884')), 'nichts gespeichert');
      assert(!errors.length, errors.join(' | '));
    });
    await p.close();
  }
  {
    const db = new FakeDB(2); db.invite = { codes: { ABCDE12345: 1, VOLL000001: 0 } };
    const { page: p, errors } = await newPage(browser, db, { uid: '88888888-8888-4888-8888-888888888881', legal: LEGAL, inviteOnly: true });
    p.setDefaultTimeout(9000);
    await check('Startseite: Hinweis „nur mit Einladung“', async () => {
      await p.goto('https://appbuero.test/index.html'); await p.waitForSelector('#eoA-invite');
      assert(/nur mit Einladung möglich/.test(await p.textContent('#eoA-invite')), 'Text');
    });
    await check('Nach „Ohne E-Mail starten“: Code-Feld + Häkchen, App lädt noch nicht', async () => {
      await startNoMail(p);
      assert(await p.$('#eoC-code') && (await p.$$('#eoConsent input[type=checkbox]')).length === 2, 'Feld/Häkchen fehlen');
      assert(!(await p.evaluate(() => typeof S !== 'undefined' && S.loaded)), 'App lief schon');
    });
    await check('Ohne Code: Hinweis; Häkchen fehlen: Hinweis, Code bleibt im Feld', async () => {
      await p.check('#eoC-0'); await p.check('#eoC-1'); await p.click('#eoC-go');
      await p.waitForFunction(() => /Bitte geben Sie Ihren Einladungscode ein/.test(document.querySelector('#eoConsent').textContent));
      await p.fill('#eoC-code', 'abcde-12345'); await p.click('#eoC-go');
      await p.waitForFunction(() => /alle Häkchen/.test(document.querySelector('#eoConsent').textContent));
      assert(await p.inputValue('#eoC-code') === 'abcde-12345', 'Code verloren');
    });
    await check('Falscher Code: „nicht gültig … Noch 4 Versuche“; verbrauchter Code: eigener Hinweis', async () => {
      await p.fill('#eoC-code', 'FALSCH-0000'); await p.check('#eoC-0'); await p.check('#eoC-1'); await p.click('#eoC-go');
      await p.waitForFunction(() => /nicht gültig/.test(document.querySelector('#eoConsent').textContent));
      assert(/Noch 4 Versuche/.test(await noteTx(p)), await noteTx(p));
      await p.fill('#eoC-code', 'VOLL0-00001'); await p.check('#eoC-0'); await p.check('#eoC-1'); await p.click('#eoC-go');
      await p.waitForFunction(() => /schon verwendet oder ist abgelaufen/.test(document.querySelector('#eoConsent').textContent));
      assert(!(db.consents || []).length, 'Zustimmung trotz falschem Code gespeichert');
    });
    await check('Richtiger Code (klein, mit Bindestrich): eingelöst, Zustimmungen gespeichert, App startet und speichert', async () => {
      await p.fill('#eoC-code', ' abcde-12345 '); await p.check('#eoC-0'); await p.check('#eoC-1'); await p.click('#eoC-go');
      await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      assert(db.invite.red['88888888-8888-4888-8888-888888888881'] && db.invite.codes.ABCDE12345 === 0 && db.consents.length === 2, 'nicht eingelöst');
      if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'Einladung Test'); await p.click('[data-a=setupSave]'); }
      await p.waitForFunction(() => S.view === 'home');
      assert([...db.rows.keys()].some((k) => k.includes('88888888-8888-4888-8888-888888888881')), 'nichts gespeichert');
    });
    await check('Neu laden: kein Code mehr gefragt', async () => {
      await p.reload(); await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
      assert(!(await p.$('#eoConsent')), 'erneut gefragt');
    });
    await check('Kunde sieht keine „Einladungscodes“ unter „Mehr“', async () => {
      await p.evaluate(() => go('more')); await p.waitForTimeout(500);
      assert(!(await p.$('[data-go=invites]')), 'sichtbar');
    });
    await check('keine Skriptfehler', async () => { assert(!errors.filter((e) => !/favicon|Failed to load resource/.test(e)).length, errors.join(' | ')); });
  }
  {
    const db = new FakeDB(2); db.invite = { codes: { RICHTIG123: 1 } };
    const { page: p } = await newPage(browser, db, { uid: '88888888-8888-4888-8888-888888888882', inviteOnly: true });
    p.setDefaultTimeout(9000);
    await check('Ohne Pflicht-Zustimmungen: Fenster nur mit Code-Feld; 5 Fehlversuche → gesperrt (auch richtiger Code)', async () => {
      await startNoMail(p);
      assert(!(await p.$$('#eoConsent input[type=checkbox]')).length && await p.$('#eoC-code'), 'Aufbau');
      for (let i = 0; i < 5; i++) { await p.fill('#eoC-code', 'XXXXX-0000' + i); await p.click('#eoC-go'); await p.waitForFunction((n) => document.querySelector('#eoConsent .eoA-note.err') && window.__n !== n, i); await p.evaluate((n) => { window.__n = n; }, i); }
      await p.fill('#eoC-code', 'RICHTIG123'); await p.click('#eoC-go');
      await p.waitForFunction(() => /Zu viele falsche Versuche/.test(document.querySelector('#eoConsent').textContent));
      assert(db.invite.codes.RICHTIG123 === 1, 'trotz Sperre eingelöst');
    });
  }
  {
    // Betreiber: Codes erzeugen
    const db = new FakeDB(2); db.invite = { codes: {}, operator: true, red: { '88888888-8888-4888-8888-888888888883': true } };
    const { page: p, errors } = await newPage(browser, db, { uid: '88888888-8888-4888-8888-888888888883', inviteOnly: true });
    p.setDefaultTimeout(9000);
    await loadApp(p);
    if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'Betreiber'); await p.click('[data-a=setupSave]'); }
    await p.waitForFunction(() => S.view === 'home');
    await check('Betreiber: „Mehr“ → „Einladungscodes“ → 3 Codes erzeugen, einmal angezeigt, Übersicht ohne Codes', async () => {
      await p.evaluate(() => go('more')); await p.waitForSelector('[data-go=invites]');
      await p.click('[data-go=invites]'); await p.waitForSelector('[data-a=vrInvMake]');
      await p.fill('#inv_n', '0'); await p.click('[data-a=vrInvMake]'); await p.waitForTimeout(200);
      assert(Object.keys(db.invite.codes).length === 0, 'ungültige Anzahl angenommen');
      await p.fill('#inv_n', '3'); await p.fill('#inv_l', 'Friseur Kaya'); await p.fill('#inv_u', '2'); await p.click('[data-a=vrInvMake]');
      await p.waitForSelector('[data-a=vrInvCopy]');
      const tx = await p.evaluate(() => document.body.textContent);
      const codes = tx.match(/TEST\d-\d{5}/g) || [];
      assert(codes.length === 3 && Object.values(db.invite.codes).every((u) => u === 2), 'Codes: ' + codes.join(','));
      await p.waitForFunction(() => /Friseur Kaya/.test(document.body.textContent) && /0 von 2 genutzt/.test(document.body.textContent));
    });
    await check('Betreiber: keine Skriptfehler', async () => { assert(!errors.filter((e) => !/favicon|Failed to load resource/.test(e)).length, errors.join(' | ')); });
  }
  await browser.close();
  console.log(failed ? `${failed} FEHLER` : 'ALLE GRÜN');
  process.exit(failed ? 1 : 0);
})();
