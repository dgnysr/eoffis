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
  await p.evaluate(() => { setLang('de'); render(); });
  ok(errors.length === 0, 'Keine Skriptfehler ' + errors.slice(0, 3).join(' | '));
  await browser.close();
})();
