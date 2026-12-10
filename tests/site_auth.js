const { KvStore, newPage, loadApp, chromium } = require('./siteharness');
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
(async () => {
  const b = await chromium.launch(); const store = new KvStore();
  // 1. Anmeldeseite erscheint, falsches Passwort → Meldung
  let { page: p, errors } = await newPage(b, store, { uid: '11111111-1111-4111-8111-111111111111' }); p.setDefaultTimeout(10000);
  await loadApp(p, null, { stayOnLogin: true });
  ok(await p.isVisible('#eoA-trial') && await p.isVisible('#eoA-noMail') && await p.isVisible('#eoA-toLogin') && !(await p.$('#eoA-pw')), 'Start: „Kostenlos testen“, „Lieber ohne E-Mail“, „Anmelden“ (Passwortfelder erst danach)');
  await p.click('#eoA-toLogin');
  ok(await p.isVisible('#eoA-login') && await p.isVisible('#eoA-signup') && await p.isVisible('#eoA-toStart'), 'Anmelden: E-Mail, Passwort, Registrieren, zurück zum Test');
  await p.fill('#eoA-mail', 'a@b.de'); await p.fill('#eoA-pw', 'falsch1234'); await p.click('#eoA-login');
  await p.waitForSelector('.eoA-note.err'); ok(/fehlgeschlagen/.test(await p.textContent('.eoA-note')), 'Falsches Passwort → verständliche Meldung');
  await p.fill('#eoA-mail', 'a@b.de'); await p.fill('#eoA-pw', 'kurz'); await p.click('#eoA-signup');
  ok(/mindestens 8/.test(await p.textContent('.eoA-note')), 'Zu kurzes Passwort beim Registrieren abgelehnt');
  await p.fill('#eoA-mail', 'neu@b.de'); await p.fill('#eoA-pw', 'langesPasswort'); await p.click('#eoA-signup');
  await p.waitForFunction(() => /bestätige/.test(document.querySelector('.eoA-note')?.textContent || ''));
  ok(true, 'Registrieren → Hinweis „E-Mail bestätigen“');
  // 2. Anmelden → Einrichtung → Reload bleibt angemeldet → Abmelden
  await p.fill('#eoA-mail', 'test@example.com'); await p.fill('#eoA-pw', 'richtig123'); await p.click('#eoA-login');
  await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && !document.getElementById('eoAuth'));
  ok(await p.evaluate(() => S.view === 'setup' && store.mode === 'db'), 'Nach Anmeldung: Betrieb einrichten, Konto-Speicher aktiv');
  await p.fill('#s_name', 'Goldschmiede Test'); await p.click('[data-a=setupSave]'); await p.waitForFunction(() => S.view === 'home');
  await loadApp(p, null); ok(await p.evaluate(() => S.profile.company_name === 'Goldschmiede Test'), 'Neuladen: bleibt angemeldet, Daten aus der Datenbank');
  await p.click('.gear'); await p.click('[data-go=settings]');
  ok(/test@example\.com/.test(await p.textContent('#main')), 'Einstellungen zeigen Konto-E-Mail');
  await Promise.all([p.waitForNavigation(), p.click('[data-a=logout]')]);
  await p.waitForSelector('#eoA-trial'); ok(true, 'Abmelden → zurück zur Startseite');
  await p.context().close();
  // 3. Kostenlos testen (ohne E-Mail) → eigener leerer Bereich, Testzeitraum sichtbar, Konto später sichern – Daten bleiben
  const s2 = new KvStore();
  ({ page: p, errors } = await newPage(b, s2, { uid: '22222222-2222-4222-8222-222222222222' })); p.setDefaultTimeout(15000);
  await loadApp(p, null, { stayOnLogin: true });
  ok(/35 Tage kostenlos testen/.test(await p.textContent('#eoAuth')) && /Keine Werbung\. Keine Zahlungsdaten/.test(await p.textContent('#eoAuth')), 'Startseite: „35 Tage kostenlos testen“, keine Werbung, keine Zahlungsdaten');
  await p.click('#eoA-trial'); await p.waitForSelector('.eoA-note.err'); ok(/gültige E-Mail/.test(await p.textContent('.eoA-note')) && !(await p.evaluate(() => window.APPBUERO_HOST.isDemo())), 'Kostenlos testen ohne gültige E-Mail → Hinweis, kein Start');
  await p.click('#eoA-noMail'); let nm = await p.textContent('#eoAuth');
  ok(/Kein Problem/.test(nm) && /nicht an Fristen/.test(nm) && /nicht retten/.test(nm) && /jederzeit später/.test(nm) && await p.isVisible('#eoA-toStart'), 'Ohne E-Mail: ehrlicher Hinweis, „Doch E-Mail eintragen“');
  await p.click('#eoA-toStart'); ok(await p.isVisible('#eoA-trial'), '„Doch E-Mail eintragen“ → zurück zum E-Mail-Feld');
  await p.click('#eoA-noMail'); await p.click('#eoA-demo');
  await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && store.space === 'main' && window.APPBUERO_HOST.isDemo());
  ok(await p.evaluate(() => S.docs.length === 0 && S.tasks.length === 0 && S.invoices.length === 0), 'Kostenlos testen → leerer Bereich, keine Beispielunterlagen');
  ok(await p.evaluate(() => S.view === 'setup'), 'Test beginnt mit eigenen Betriebsdaten');
  await p.fill('#s_name', 'Testbetrieb Nord'); await p.click('[data-a=setupSave]'); await p.waitForFunction(() => S.view === 'home' && S.acct);
  ok(/Kostenloser Test · noch \d+ Tage/.test(await p.textContent('.kto-line')) && await p.$('.kto-line [data-a=ktoSecure]'), 'Start: Testzeitraum + „Konto sichern“');
  { // Regel 05.12.2026: ab Tag 28 „Noch n Tage Test“ (ohne E-Mail mit „Konto sichern“), danach 30 Tage lesen; alte Regel (Löschung am Testende) weiter erkannt
    const day = 86400000;
    const banner = (trialEndDays, state, oldRule) => p.evaluate(([d, st, D, old]) => { window.__acct0 = window.__acct0 || S.acct; const te = Date.now() + d * D - 3600000;
      S.acct = Object.assign({}, window.__acct0, { state: st, warn_at: new Date(Date.now() - D).toISOString(), trial_end: new Date(te).toISOString(), delete_at: new Date(old ? te : te + 30 * D).toISOString() }); go('docs');
      const b = document.querySelector('.kto-b'); return b ? b.className + ' ' + b.innerText + (b.querySelector('[data-a=ktoSecure]') ? ' |BTN' : '') + (b.querySelector('[data-go=abo]') ? ' |GO' : '') : ''; }, [trialEndDays, state, day, !!oldRule]);
    let b1 = await banner(5, 'trial'); ok(/kto-soon/.test(b1) && /Noch 5 Tage Test \(bis \d\d\.\d\d\.\d{4}\)/.test(b1) && /Sichern Sie Ihr Konto/.test(b1) && /\|BTN/.test(b1) && !/gelöscht/.test(b1), 'Tag 28+: „Noch 5 Tage Test“ mit „Konto sichern“ ' + b1);
    b1 = await banner(1, 'trial'); ok(/Ihr Test endet morgen/.test(b1) && /\|BTN/.test(b1), 'Letzter Testtag: „Ihr Test endet morgen“ ' + b1);
    b1 = await banner(-1, 'readonly'); ok(/kto-ro/.test(b1) && /Ihr Test ist beendet\. Bis \d\d\.\d\d\.\d{4} können Sie alles ansehen und herunterladen/.test(b1) && /AppBüro weiter nutzen/.test(b1) && /\|BTN/.test(b1) && /Alles herunterladen/.test(b1), 'Nach Tag 35: Lesemodus mit „AppBüro weiter nutzen“, „Konto sichern“, „Alles herunterladen“ ' + b1);
    b1 = await banner(5, 'trial', true); ok(/Testzugang wird in 5 Tagen gelöscht/.test(b1) && /\|BTN/.test(b1), 'Alte Server-Regel erkannt: Lösch-Hinweis ' + b1);
    ok(!/Abo/.test(b1 + (await banner(-1, 'readonly'))), 'Nirgends „Abo“');
    await p.evaluate(() => { S.acct = window.__acct0; go('home'); });
    ok(!(await p.$('.kto-soon')) && !(await p.$('.kto-anon')), 'Vor Tag 28: kein Hinweis');
  }
  await p.click('.kto-line [data-a=ktoSecure]'); await p.waitForSelector('#kto_mail');
  await p.fill('#kto_mail', 'keine-mail'); await p.click('[data-a=ktoSend]'); ok(/gültige E-Mail/.test(await p.textContent('#kto_err')), 'Konto sichern: ungültige E-Mail abgelehnt');
  await p.fill('#kto_mail', 'vergeben@example.com'); await p.click('[data-a=ktoSend]'); await p.waitForFunction(() => /schon ein Konto/.test(document.getElementById('kto_err').textContent));
  ok(true, 'Konto sichern: vergebene E-Mail verständlich gemeldet');
  await p.fill('#kto_mail', 'neu@betrieb.de'); await p.click('[data-a=ktoSend]'); await p.waitForFunction(() => /neu@betrieb\.de/.test(document.getElementById('layer').textContent));
  ok(await p.evaluate(() => window.__updateUser.email === 'neu@betrieb.de' && localStorage.getItem('appbuero.setpw') === '1' && S.profile.company_name === 'Testbetrieb Nord'), 'Konto sichern: Bestätigungslink, Daten bleiben erhalten');
  await p.click('[data-a=ktoLater]');
  await p.click('.tab[data-go=more]'); await p.click('[data-go=settings]');
  let tx = await p.textContent('#main'); ok(/Testzugang ohne E-Mail/.test(tx) && /Bestätigung ausstehend: neu@betrieb\.de/.test(tx) && /Speicher: \d+ von 20 MB/.test(tx), 'Einstellungen: Testzugang, ausstehende Bestätigung, 20 MB');
  // Rückkehr über den Bestätigungslink: Passwort anbieten (optional)
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('appbuero.auth')); s.user.is_anonymous = false; s.user.email = 'neu@betrieb.de'; localStorage.setItem('appbuero.auth', JSON.stringify(s)); });
  s2.account = {}; await p.reload(); await p.waitForSelector('#eoA-skip');
  ok(/Konto ist gesichert/.test(await p.textContent('#eoAuth')), 'Nach Bestätigung: Passwort festlegen angeboten');
  await p.click('#eoA-skip'); await p.waitForFunction(() => !document.getElementById('eoAuth') && S.loaded && S.profile && S.profile.company_name === 'Testbetrieb Nord');
  await p.click('.tab[data-go=more]'); await p.click('[data-go=settings]'); tx = await p.textContent('#main');
  ok(/neu@betrieb\.de/.test(tx) && /von 200 MB/.test(tx) && !/Konto sichern/.test(tx), 'Gesichertes Konto: E-Mail, 200 MB, Unterlagen da');
  await Promise.all([p.waitForNavigation(), p.click('[data-a=logout]')]);
  await p.waitForSelector('#eoA-trial'); ok(true, 'Abmelden → Startseite');
  ok(errors.length === 0, 'keine Konsolenfehler ' + errors.join(' | '));
  await p.context().close();
  // 3b. Start MIT E-Mail (05.12.2026): sofort im Test, E-Mail wird angehängt (Bestätigungslink), vergebene Adresse verständlich
  for (const [mail, taken] of [['inhaber@betrieb.de', false], ['vergeben@example.com', true]]) {
    ({ page: p, errors } = await newPage(b, new KvStore(), { uid: taken ? '55555555-2222-4222-8222-222222222225' : '55555555-2222-4222-8222-222222222224' })); p.setDefaultTimeout(15000);
    await loadApp(p, null, { stayOnLogin: true });
    await p.fill('#eoA-mail', '  ' + mail + ' '); await p.click('#eoA-trial');
    await p.waitForFunction(() => typeof S !== 'undefined' && S.loaded && window.APPBUERO_HOST.isDemo());
    if (!taken) {
      await p.waitForFunction((m) => window.__updateUser && window.__updateUser.email === m, mail);
      await p.waitForFunction(() => /Bestätigungslink/.test(document.getElementById('toast')?.textContent || document.body.innerText));
      ok(await p.evaluate(() => S.view === 'setup' && !localStorage.getItem('appbuero.startMail')), 'Start mit E-Mail: sofort Einrichtung, Bestätigungslink unterwegs');
    } else {
      await p.waitForFunction(() => /schon ein AppBüro-Konto/.test(document.getElementById('layer').textContent));
      ok(await p.isVisible('#layer [data-a=logout][data-sure="1"]') && await p.isVisible('#layer [data-a=ktoClose]'), 'Start mit vergebener E-Mail: Hinweis, „Zu meinem Konto“ oder „Hier weiter testen“');
      await p.click('#layer [data-a=ktoClose]'); ok(await p.evaluate(() => !document.getElementById('layer').innerHTML && S.view === 'setup'), '„Hier weiter testen“ → weiter ohne E-Mail');
    }
    ok(errors.length === 0, 'keine Konsolenfehler ' + errors.join(' | '));
    await p.context().close();
  }
  // 4. Anonyme Anmeldung in Supabase aus → Hinweis; Roboter-Prüfung aktiv → ohne Bestätigung kein Start; Apple/Google
  ({ page: p } = await newPage(b, new KvStore(), { uid: '3', noAnon: true })); await loadApp(p, null, { stayOnLogin: true });
  await p.click('#eoA-noMail'); await p.click('#eoA-demo'); await p.waitForSelector('.eoA-note.err'); ok(/konnte nicht gestartet werden/.test(await p.textContent('.eoA-note')), 'Test nicht freigeschaltet → Hinweis');
  await p.context().close();
  // Blindtest EO-BT-01/03: Cloudflare-Prüfung lädt nicht (Werbeblocker, Firmennetz) → klare Anleitung, nie „Verbindung prüfen“
  ({ page: p } = await newPage(b, new KvStore(), { uid: '3b', captcha: true, oauth: ['apple', 'google'] }));
  await p.route(/challenges\.cloudflare\.com/, (r) => r.abort()); await loadApp(p, null, { stayOnLogin: true });
  await p.click('#eoA-noMail'); await p.waitForTimeout(300); await p.click('#eoA-demo'); await p.waitForSelector('.eoA-note.err:not([hidden])');
  let capTx = await p.evaluate(() => [...document.querySelectorAll('#eoAuth .eoA-note')].filter((x) => !x.hidden).map((x) => x.textContent).join(' | '));
  ok(/Sicherheitsprüfung hat in diesem Browser nicht geklappt/.test(capTx) && /anderen Browser, z\. B\. Chrome, Firefox oder Safari/.test(capTx) && capTx.split('Sicherheitsprüfung').length === 2 && await p.evaluate(() => !window.__anonOpts), 'Roboter-Prüfung scheitert: klare Anleitung (einmal), kein Start: ' + capTx);
  await p.waitForTimeout(13000);
  const behind = await p.evaluate(() => document.getElementById('main').textContent);
  ok(!/Daten werden geladen|Verbindung prüfen/.test(behind), 'EO-BT-02: hinter der Startseite kein „Daten werden geladen …“/„Verbindung prüfen“ (auch nach 13 s)');
  await p.click('#eoA-toStart'); await p.click('#eoA-toLogin');
  ok(await p.evaluate(() => [...document.querySelectorAll('.eoA-btn.oa')].map((x) => x.textContent.trim()).join('|')) === 'Mit Apple fortfahren|G Mit Google fortfahren', 'Apple/Google-Knöpfe, wenn eingerichtet');
  await p.click('#eoA-google'); ok(await p.evaluate(() => window.__oauth === 'google'), 'Mit Google fortfahren → Google-Anmeldung');
  await p.context().close();
  // 5. Ohne config.js → klare Meldung statt leerer Seite
  // (01.12.2026: kam config.js kurz nicht an, lädt die Seite einmal selbst neu; erst danach der Hinweis)
  ({ page: p } = await newPage(b, new KvStore(), { uid: '4', noConfig: true })); let cfgLoads = 0; p.on('request', (r) => { if (/config\.js/.test(r.url())) cfgLoads++; });
  await p.goto('https://appbuero.test/index.html');
  await p.waitForSelector('#eoAuth', { timeout: 15000 }); ok(/Verbindung zur Datenbank konnte nicht geladen werden/.test(await p.textContent('#eoAuth')) && cfgLoads === 2, 'Fehlende Einrichtung → einmal neu laden, dann klare Meldung (' + cfgLoads + ')');
  // 6. Fremde Daten: anderer Nutzer sieht nichts
  const s3 = new KvStore();
  s3.rows.set('data/users/A/main', { path: 'data/users/A/main', owner: 'A', parent: 'data/users/A', data: { company_name: 'Fremd' } });
  ({ page: p } = await newPage(b, s3, { uid: 'B' })); await loadApp(p, null);
  ok(await p.evaluate(() => S.view === 'setup' && !S.profile), 'Anderes Konto sieht fremde Daten nicht');
  await b.close();
})();
