// Pflichtpunkt 12 (Dogan 11.12.2026): zahlende Kunden nach Vertragsende – Hinweis oben mit Dogans Text und
// „Ich möchte AppBüro weiter nutzen“, Lesemodus mit Erklärung, nach der Anfrage wieder alles nutzbar; 6 Sprachen.
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 45000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB(2);
  const { page: p, errors } = await newPage(browser, db, { uid: '88888888-8888-4888-8888-888888888891' });
  p.setDefaultTimeout(9000);
  const ev = (f, a) => p.evaluate(f, a);
  await loadApp(p);
  if (await ev(() => S.view === 'setup')) { await p.fill('#s_name', 'Juwelier Test'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home' || S.view === 'duties' || S.loaded);
  await ev(() => { if (S.view !== 'home') go('home'); });
  await check('Vertrag läuft: kein Hinweis', async () => {
    db.account.state = 'active'; await ev(() => kontoRefresh()); await ev(() => render());
    assert(!(await p.$('.kto-ro')), 'Hinweis trotz laufendem Vertrag');
  });
  await check('Nach Vertragsende: Hinweis mit Dogans Text, Löschdatum und Knopf „Ich möchte AppBüro weiter nutzen“', async () => {
    db.account.state = 'readonly'; db.account.contract = 1; await ev(() => kontoRefresh()); await ev(() => render());
    await p.waitForSelector('.kto-contract');
    const tx = await p.textContent('.kto-contract');
    assert(/wegen Vertragsende nur noch im Lesemodus\. Keine Sorge, Ihre Unterlagen bleiben erhalten – bis \d\d\.\d\d\.\d{4}/.test(tx), tx);
    assert(/Ich möchte AppBüro weiter nutzen/.test(tx) && !/Test ist beendet|\bAbo\b/.test(tx), tx);
    const del = await ev(() => fmtDate(S.acct.delete_at)); assert(tx.includes(del), 'Datum ' + del);
  });
  await check('Lesemodus: Scannen gesperrt mit Erklärung „Wegen Vertragsende …“, Unterlagen bleiben sichtbar', async () => {
    await p.click('.tab[data-go=scan]'); await p.waitForFunction(() => /Wegen Vertragsende ist AppBüro im Lesemodus/.test(document.getElementById('layer').textContent));
    assert(await ev(() => S.view !== 'scan'), 'Scan geöffnet');
    assert(/Ich möchte AppBüro weiter nutzen/.test(await p.textContent('#layer')), 'Knopf im Dialog');
    await ev(() => { document.getElementById('layer').innerHTML = ''; });
    await p.click('.tab[data-go=docs]'); await p.waitForFunction(() => S.view === 'docs');
  });
  await check('Knopf führt zur Seite „AppBüro weiter nutzen“; nach der Anfrage alles wieder nutzbar, Hinweis weg', async () => {
    await ev(() => go('home')); await p.click('.kto-contract [data-go=abo]'); await p.waitForFunction(() => S.view === 'abo');
    await p.click('[data-a=wnPick][data-v=start]'); await p.click('[data-a=ktoAbo]');
    await p.waitForFunction(() => S.acct && S.acct.state === 'requested');
    await ev(() => go('home')); assert(!(await p.$('.kto-ro')), 'Hinweis nach Anfrage noch da');
    db.account.abo_requested = false;
  });
  for (const [lang, re] of [['tr', /AppBüro’yu kullanmaya devam etmek istiyorum/], ['pl', /Chcę dalej korzystać z AppBüro/], ['ru', /Я хочу и дальше пользоваться AppBüro/], ['ar', /أريد مواصلة استخدام AppBüro/], ['ro', /Doresc să folosesc AppBüro în continuare/]]) {
    await check(`Hinweis auf ${lang}`, async () => {
      await ev((l) => { S.acct = null; lang = l; }, lang); await ev(() => kontoRefresh()); await ev(() => { S.acct.state = 'readonly'; go('home'); });
      await p.waitForSelector('.kto-contract'); const tx = await p.textContent('.kto-contract');
      assert(re.test(tx) && !/\{\{|vr\.c/.test(tx), tx);
    });
  }
  await check('Keine Skriptfehler', async () => { assert(!errors.filter((e) => !/favicon|Failed to load resource/.test(e)).length, errors.join(' | ')); });
  await browser.close();
  console.log(failed ? `${failed} FEHLER` : 'ALLE GRÜN');
  process.exit(failed ? 1 : 0);
})();
