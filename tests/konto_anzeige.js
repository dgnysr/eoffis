// Kontoanzeige oben (20.11.2026): Testzugang vs. eigenes Konto sichtbar, „Konto sichern“ erreichbar, Abmelden mit Schutz vor Datenverlust.
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 45000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 200)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const browser = await chromium.launch();
  // ---------- Testzugang ----------
  {
    const { page: p, errors } = await newPage(browser, new FakeDB(2), { uid: '44444444-4444-4444-8444-444444444441' });
    p.setDefaultTimeout(9000);
    const modal = async () => ((await p.textContent('#layer')) || '').replace(/\s+/g, ' ');
    await loadApp(p, null, { stayOnLogin: true }); await p.click('#eoA-noMail'); await p.click('#eoA-demo');
    await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && S.view === 'setup');
    await check('Schon bei der Einrichtung sichtbar: Testzugang', async () => { await p.waitForSelector('#top .accbtn.anon'); });
    await p.fill('#s_name', 'Friseur Test'); await p.click('[data-a=setupSave]'); await p.waitForFunction(() => S.view === 'home' && S.acct);
    await check('„Kostenloser Test · noch n Tage“ und „Mehr“ führen zu „AppBüro weiter nutzen“ (Handytest 05.12.2026)', async () => {
      await p.waitForSelector('.kto-line [data-go=abo]'); await p.click('.kto-line [data-go=abo]'); await p.waitForFunction(() => S.view === 'abo');
      await p.click('.tab[data-go=more]'); await p.click('.wn-more [data-go=abo]'); await p.waitForFunction(() => S.view === 'abo'); await p.evaluate(() => go('home'));
    });
    await check('KI-Monatsgrenze: Hinweis „Noch n von 300“ erst ab 80 % und höchstens einmal am Tag (16.12.2026)', async () => {
      const shown = async (used, limit) => p.evaluate(([u, l]) => { document.querySelectorAll('.toast').forEach((x) => x.remove()); window.dispatchEvent(new CustomEvent('appbuero-ai-quota', { detail: { used: u, limit: l } }));
        return [...document.querySelectorAll('.toast')].map((x) => x.textContent).join(' '); }, [used, limit]);
      await p.evaluate(() => localStorage.removeItem('appbuero.aiLeftDay'));
      assert(!/Noch/.test(await shown(239, 300)), 'Hinweis zu früh (239 von 300)');
      const t1 = await shown(240, 300); assert(/Noch 60 von 300 KI-Auswertungen/.test(t1), 'kein Hinweis bei 240 von 300: ' + t1);
      assert(!/Noch/.test(await shown(250, 300)), 'Hinweis am selben Tag doppelt');
      await p.evaluate(() => localStorage.removeItem('appbuero.aiLeftDay'));
      assert(/Noch 24 von 120/.test(await shown(96, 120)), 'Start: kein Hinweis bei 96 von 120');
      await p.evaluate(() => localStorage.removeItem('appbuero.aiLeftDay'));
      assert(!/Noch/.test(await shown(5, 0)) && !/Noch/.test(await shown(301, 300)), 'Unsinnige Werte erzeugen Hinweis');
    });
    await check('Testzugang oben rechts deutlich als „Testzugang“ erkennbar', async () => {
      await p.waitForSelector('#top .accbtn.anon'); assert(/Testzugang/.test(await p.textContent('#top .accbtn')), 'Beschriftung');
    });
    await check('Kontoanzeige auf jeder Hauptseite', async () => {
      for (const v of ['docs', 'tasks', 'more']) { await p.click(`.tab[data-go=${v}]`); await p.waitForSelector('#top .accbtn.anon'); }
      await p.click('.tab[data-go=home]');
    });
    await check('Tipp darauf: Erklärung, „Konto sichern“ und Anmelden mit bestehendem Konto', async () => {
      await p.click('#top .accbtn'); const m = await modal();
      assert(/ohne Konto/.test(m) && /Kostenloser Test · noch \d+ Tage? \(bis \d\d\.\d\d\.\d{4}\)/.test(m) && /Speicher: [\d,]+ von \d+ MB/.test(m), m.slice(0, 260));
      assert(await p.$('#layer [data-a=ktoSecure]') && /schon ein Konto/.test(m), 'Knöpfe fehlen');
    });
    await check('„Konto sichern“ öffnet die E-Mail-Eingabe', async () => {
      await p.click('#layer [data-a=ktoSecure]'); await p.waitForSelector('#kto_mail');
      await p.evaluate(() => { document.getElementById('layer').innerHTML = ''; });
    });
    await check('Abmelden aus ungesichertem Testzugang: erst Warnung, Daten bleiben', async () => {
      await p.click('#top .accbtn'); await p.click('#layer [data-a=logout]');
      const m = await modal(); assert(/nicht gesichert/.test(m) && /Trotzdem abmelden/.test(m), m.slice(0, 160));
      assert(await p.evaluate(() => S.loaded && !document.getElementById('eoAuth')), 'schon abgemeldet');
    });
    await check('„Trotzdem abmelden“ meldet wirklich ab', async () => {
      await p.click('#layer [data-sure="1"]'); await p.waitForSelector('#eoA-trial', { timeout: 15000 });
    });
    await check('Keine Fehler im Browser (Testzugang)', async () => assert(!errors.length, errors.join(' | ').slice(0, 200)));
  }
  // ---------- Eigenes Konto ----------
  {
    const { page: p, errors } = await newPage(browser, new FakeDB(2), { uid: '44444444-4444-4444-8444-444444444442' });
    p.setDefaultTimeout(9000);
    await loadApp(p);
    if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'Juwelier Test'); await p.click('[data-a=setupSave]'); }
    await p.waitForFunction(() => S.view === 'home');
    await check('Eigenes Konto: Name der E-Mail oben, nicht „Testzugang“', async () => {
      await p.waitForSelector('#top .accbtn.ok'); const tx = await p.textContent('#top .accbtn');
      assert(/test/.test(tx) && !/Testzugang/.test(tx), tx);
    });
    await check('Tipp darauf: „Angemeldet als …“ und Abmelden ohne Warnung', async () => {
      await p.click('#top .accbtn'); const m = ((await p.textContent('#layer')) || '');
      assert(/Angemeldet als test@example.com/.test(m) && /Konto gesichert/.test(m) && !(await p.$('#layer [data-a=ktoSecure]')), m.slice(0, 160));
      await p.click('#layer [data-a=logout]'); await p.waitForSelector('#eoA-trial', { timeout: 15000 });
    });
    await check('Keine Fehler im Browser (eigenes Konto)', async () => assert(!errors.length, errors.join(' | ').slice(0, 200)));
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
