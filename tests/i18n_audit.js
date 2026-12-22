// Blindtest EO-BT-07 (07.12.2026): keine deutschen Reste in anderen Sprachen.
// 1) Jeder deutsche Text hat in tr/pl/ru/ar/ro eine eigene Übersetzung (Ausnahmen: Namen, Briefe an deutsche Stellen, gleiche Wörter).
// 2) Auf den Hauptseiten erscheint in fremder Sprache kein deutscher Text, der übersetzt wäre (fängt fest eingebaute Texte).
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
// bewusst deutsch: Sprachnamen, Bundesländer, Schreiben/Mails an deutsche Stellen und Steuerbüros
const KEEP = /^(lang\.|web\.bl_|mail\.(body|subjDocs|subjReply)$|unt\.(pkStamp|shMsg)$|doc\.(iban|bic)$|acc\.prog_|wn\.t_)/;
// Wörter, die in der Sprache gleich geschrieben werden
const SAME = { tr: ['tasks.prio_normal', 'web.phone', 'unt.shLink'], pl: ['tabs.start', 'tasks.kind_skonto', 'inv.net', 'inv.gross', 'web.format', 'web.phone', 'web.discount', 'web.account', 'unt.shLink'],
  ru: [], ar: [], ro: ['tabs.start', 'docs.folder_personal', 'reply.body', 'tasks.kind_personnel', 'settings.ind_gastro', 'web.format', 'web.phone', 'web.uiGallery', 'mail.text', 'unt.shLink', 'ba.invT', 'ba.cat_software'] };
(async () => {
  const browser = await chromium.launch();
  const db = new FakeDB(2);
  const { page: p, errors } = await newPage(browser, db, { uid: '77777777-7777-4777-8777-777777777799' });
  await loadApp(p);
  const res = await p.evaluate(({ keep, same }) => {
    const K = new RegExp(keep);
    const flat = (o, pre, out) => { for (const [k, v] of Object.entries(o || {})) { if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, pre + k + '.', out); else out[pre + k] = v; } return out; };
    const de = flat(I18N.de, '', {}); const r = {};
    for (const l of Object.keys(I18N)) {
      if (l === 'de') continue; const x = flat(I18N[l], '', {});
      r[l] = Object.keys(de).filter((k) => typeof de[k] === 'string' && /[a-zäöüß]{3}/i.test(de[k]) && !K.test(k) && !(same[l] || []).includes(k) && (x[k] === undefined || x[k] === de[k]));
    }
    return r;
  }, { keep: KEEP.source, same: SAME });
  for (const [l, ks] of Object.entries(res)) ok(ks.length === 0, `Sprache ${l}: alle Texte übersetzt` + (ks.length ? ' – fehlt: ' + ks.slice(0, 30).join(' ') : ''));

  // Hauptseiten in jeder Sprache: kein übersetzbarer deutscher Text sichtbar
  const views = ['home', 'more', 'tasks', 'docs', 'scan', 'settings', 'abo', 'inv', 'tax', 'notfall'];
  for (const l of ['tr', 'pl', 'ru', 'ar', 'ro']) {
    const found = await p.evaluate(async ({ l, views, keep }) => {
      const K = new RegExp(keep);
      const flat = (o, pre, out) => { for (const [k, v] of Object.entries(o || {})) { if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, pre + k + '.', out); else out[pre + k] = v; } return out; };
      setLang(l); const de = flat(I18N.de, '', {}), x = flat(I18N[l], '', {});
      // nur deutsche Texte mit mind. 2 Wörtern oder 8 Zeichen, die in der Sprache anders heißen (sonst Fehlalarm bei „Start“, „Format“)
      const cand = Object.keys(de).filter((k) => typeof de[k] === 'string' && !K.test(k) && x[k] && x[k] !== de[k] && !x[k].includes(de[k]) && !/\{\{/.test(de[k]) && (de[k].length >= 8 || /\s/.test(de[k])) && /[a-zäöüß]/.test(de[k]));
      const hits = [];
      for (const v of views) {
        if (!VIEWS[v]) continue;
        try { go(v); } catch { continue; }
        await new Promise((r) => setTimeout(r, 60));
        const txt = (document.getElementById('main').innerText || '') + ' ' + (document.getElementById('top') ? document.getElementById('top').innerText : '') + ' ' + (document.querySelector('.tabs') ? document.querySelector('.tabs').innerText : '');
        for (const k of cand) { const re = new RegExp('(?<![\\p{L}\\p{N}])' + de[k].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', 'u'); if (re.test(txt)) hits.push(v + ': ' + de[k]); }
      }
      go('home'); return [...new Set(hits)];
    }, { l, views, keep: KEEP.source });
    ok(found.length === 0, `Sprache ${l}: keine deutschen Reste auf den Hauptseiten` + (found.length ? ' – ' + found.slice(0, 15).join(' | ') : ''));
  }

  /* ---------- Anmeldeseiten in 6 Sprachen (20.12.2026) ---------- */
  {
    const fs = require('fs'), path = require('path');
    const src = fs.readFileSync(path.join(__dirname, '..', 'host.js'), 'utf8');
    const cut = (a, b) => { const i = src.indexOf(a); return src.slice(i + a.length - 1, src.indexOf(b, i)); };
    const AUTH = new Function('return ' + cut('const AUTH_TXT = {', '\n  const LKEY'))();
    const DE = { T: new Function('return ' + cut('const T_DE = {', '\n  const T ='))(), TC: new Function('return ' + cut('const TC_DE = {', '\n  const TC ='))(),
      TM: new Function('SUPPORT', 'return ' + cut('const TM_DE = {', '\n  const TM ='))('info@appbuero.de') };
    const LS = ['tr', 'pl', 'ru', 'ar', 'ro'];
    for (const l of LS) {
      const miss = [];
      for (const part of ['T', 'TC', 'TM']) for (const k of Object.keys(DE[part])) { const v = (AUTH[l][part] || {})[k]; if (typeof v !== 'string' || !v.trim() || (v === DE[part][k] && /[a-zäöüß]{3}/i.test(v) && v !== 'E-Mail')) miss.push(part + '.' + k); }
      const ph = (AUTH[l].TC.codeBad.includes('{n}') ? [] : ['TC.codeBad{n}']).concat(AUTH[l].TM.lost.includes('{mail}') ? [] : ['TM.lost{mail}']);
      ok(!miss.length && !ph.length, `Anmeldung ${l}: alle Texte übersetzt` + (miss.length || ph.length ? ' – fehlt: ' + miss.concat(ph).join(' ') : ''));
    }
    // deutsche Texte (mind. 8 Zeichen), die nicht auf einer fremdsprachigen Anmeldeseite stehen dürfen
    const deVals = [...Object.values(DE.T), ...Object.values(DE.TC), ...Object.values(DE.TM)].filter((v) => typeof v === 'string' && v.length >= 8);
    const LEGAL = { pages: { impressum: 'rechtliches/impressum.html', avv: 'rechtliches/avv.html' }, require: [{ kind: 'avv', page: 'avv', version: 'A1', label: 'AVV ok' }] };
    const authText = (pg) => pg.evaluate(() => { const e = document.querySelector('#eoConsent') || document.querySelector('#eoAuth'); return e ? e.innerText : ''; });
    const germanIn = (txt) => deVals.filter((v) => txt.includes(v));
    const ctxP = await newPage(browser, new FakeDB(2), { uid: '77777777-7777-4777-8777-777777777798', legal: LEGAL });
    const q = ctxP.page; q.setDefaultTimeout(9000);
    await loadApp(q, null, { stayOnLogin: true });
    const bar = await q.evaluate(() => [...document.querySelectorAll('#eoAuth .eoA-lang .eoA-lg')].map((b) => b.textContent + (b.classList.contains('on') ? '*' : '')).join('|'));
    ok(bar === 'Deutsch*|Türkçe|Polski|Русский|العربية|Română' && /35 Tage kostenlos testen/.test(await authText(q)), 'Anmeldung: Browser englisch → Deutsch, Sprachzeile mit allen 6 Sprachen oben – ' + bar);
    ok(!/Migrant|Ausländ|Herkunft|Zielgruppe/i.test(await authText(q)), 'Anmeldung: kein Hinweis auf eine Zielgruppe');
    for (const l of LS) {
      await q.click(`#eoAuth .eoA-lg[data-lang=${l}]`);
      const pages = {};
      pages.start = await authText(q);
      const dir = await q.evaluate(() => document.getElementById('eoAuth').getAttribute('dir'));
      await q.click('#eoA-noMail'); pages.ohneMail = await authText(q); await q.click('#eoA-toStart');
      await q.click('#eoA-toLogin'); pages.anmelden = await authText(q);
      await q.click('#eoA-forgot'); pages.passwortVergessen = await authText(q);
      await q.click('#eoA-back'); await q.click('#eoA-toStart');
      const bad = Object.entries(pages).flatMap(([n, t]) => germanIn(t).map((v) => n + ': ' + v.slice(0, 40)));
      const okTitle = pages.start.includes(AUTH[l].T.startTitle) && pages.anmelden.includes(AUTH[l].T.login) && pages.passwortVergessen.includes(AUTH[l].T.forgotTitle) && pages.ohneMail.includes(AUTH[l].T.noMailGo);
      ok(okTitle && !bad.length && dir === (l === 'ar' ? 'rtl' : 'ltr'), `Anmeldung ${l}: Start, Ohne E-Mail, Anmelden, Passwort vergessen übersetzt, Schreibrichtung ${dir}` + (bad.length ? ' – deutsch: ' + bad.slice(0, 5).join(' | ') : '') + (okTitle ? '' : ' – Titel fehlt'));
    }
    // Hinweis wechselt mit der Sprache, eingetippte E-Mail bleibt
    await q.click('#eoAuth .eoA-lg[data-lang=tr]'); await q.fill('#eoA-mail', 'kaputt'); await q.click('#eoA-trial');
    await q.waitForSelector('#eoAuth .eoA-note.err');
    const n1 = await q.textContent('#eoAuth .eoA-note.err');
    await q.click('#eoAuth .eoA-lg[data-lang=ru]');
    const n2 = await q.textContent('#eoAuth .eoA-note.err').catch(() => ''); const keptMail = await q.inputValue('#eoA-mail');
    ok(n1 === AUTH.tr.T.errMail && n2 === AUTH.ru.T.errMail && keptMail === 'kaputt', 'Anmeldung: Fehlermeldung wechselt mit der Sprache, E-Mail bleibt stehen');
    // Wahl bleibt nach Neuladen
    await q.click('#eoAuth .eoA-lg[data-lang=ro]'); await q.reload(); await q.waitForSelector('#eoA-trial');
    ok((await authText(q)).includes(AUTH.ro.T.startTitle) && await q.evaluate(() => localStorage.getItem('appbuero.lang')) === 'ro', 'Anmeldung: gewählte Sprache bleibt nach Neuladen');
    // „Bevor es losgeht“ in der gewählten Sprache, danach Einrichtung der App in derselben Sprache
    await q.click('#eoA-noMail'); await q.click('#eoA-demo'); await q.waitForSelector('#eoConsent');
    const ct = await authText(q);
    ok(ct.includes(AUTH.ro.TC.title) && ct.includes(AUTH.ro.TC.go) && !germanIn(ct).length && !!(await q.$('#eoConsent .eoA-lang')), '„Bevor es losgeht“ auf Rumänisch (Rechtstexte aus config.js bleiben deutsch)' + (germanIn(ct).length ? ' – ' + germanIn(ct).join(' | ') : ''));
    for (const c of await q.$$('#eoConsent input[type=checkbox]')) await c.check();
    await q.click('#eoC-go'); await q.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 30000 });
    ok(await q.evaluate(() => lang === 'ro' && document.documentElement.lang === 'ro'), 'App übernimmt die Sprache der Anmeldeseite (Einrichtung auf Rumänisch)');
    ok(ctxP.errors.length === 0, 'Anmeldung: keine Skriptfehler ' + ctxP.errors.slice(0, 3).join(' | '));
    await q.close();
    // Browser auf Polnisch → Anmeldeseite automatisch Polnisch
    const pl = await newPage(browser, new FakeDB(2), { uid: '77777777-7777-4777-8777-777777777797', locale: 'pl-PL' });
    await loadApp(pl.page, null, { stayOnLogin: true });
    ok((await authText(pl.page)).includes(AUTH.pl.T.startTitle), 'Anmeldung: Browser polnisch → Seite polnisch');
    await pl.page.close();
    // Einladungscode auf Türkisch
    const db3 = new FakeDB(2); db3.invite = { codes: { ABCDE12345: 1 } };
    const iv = await newPage(browser, db3, { uid: '77777777-7777-4777-8777-777777777796', locale: 'tr-TR' });
    iv.page.setDefaultTimeout(9000);
    await iv.page.goto('https://appbuero.test/index.html'); await iv.page.waitForSelector('#eoA-noMail');
    await iv.page.click('#eoA-noMail'); await iv.page.click('#eoA-demo'); await iv.page.waitForSelector('#eoC-code');
    await iv.page.fill('#eoC-code', 'FALSCH1234'); await iv.page.click('#eoC-go'); await iv.page.waitForSelector('#eoConsent .eoA-note.err');
    const it = await authText(iv.page);
    ok(it.includes(AUTH.tr.TC.code) && /Bu kod geçerli değil/.test(it) && !germanIn(it).length, 'Einladungscode auf Türkisch, Fehlermeldung übersetzt' + (germanIn(it).length ? ' – ' + germanIn(it).join(' | ') : ''));
    await iv.page.close();
    // Zwei-Faktor-Code auf Arabisch
    const mf = await newPage(browser, new FakeDB(2), { uid: '77777777-7777-4777-8777-777777777795', locale: 'ar' });
    mf.page.setDefaultTimeout(9000);
    await mf.page.addInitScript(() => { if (!localStorage.getItem('mock.mfa')) localStorage.setItem('mock.mfa', JSON.stringify({ f: [{ id: 'f1', status: 'verified' }] })); });
    await mf.page.goto('https://appbuero.test/index.html'); await mf.page.waitForSelector('#eoA-toLogin');
    await mf.page.click('#eoA-toLogin'); await mf.page.fill('#eoA-mail', 'test@example.com'); await mf.page.fill('#eoA-pw', 'richtig123'); await mf.page.click('#eoA-login');
    await mf.page.waitForSelector('#eoM-code');
    const mt = await authText(mf.page);
    ok(mt.includes(AUTH.ar.TM.title) && mt.includes('info@appbuero.de') && !germanIn(mt).length && await mf.page.evaluate(() => document.getElementById('eoConsent').getAttribute('dir')) === 'rtl', 'Zwei-Faktor-Code auf Arabisch (rechts nach links), Support-Adresse eingesetzt');
    await mf.page.close();
  }
  await p.evaluate(() => { setLang('de'); render(); });
  ok(errors.length === 0, 'Keine Skriptfehler ' + errors.slice(0, 3).join(' | '));
  await browser.close();
})();
