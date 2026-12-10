// F1 Beleg-Postfach (02.12.2026): Adresse, Eingang, Übernehmen (PDF und Text), Löschen, offener Scan, Startseite, Mehr, Demo.
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 60000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 400)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const browser = await chromium.launch();
  const { page: p, errors } = await newPage(browser, new FakeDB(), { uid: '88888888-8888-4888-8888-888888888882' });
  p.setDefaultTimeout(15000);
  await loadApp(p);
  if (await p.evaluate(() => S.view === 'setup')) { await p.fill('#s_name', 'Postfach Test'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home');
  // Server-Seite nachbilden: zwei Mails (PDF-Rechnung, reine Text-Mail); Aufrufe mitschreiben
  await p.evaluate(() => {
    const pdf = new window.jspdf.jsPDF(); pdf.text('Rechnung R-77 Stadtwerke 99,00 EUR', 20, 20);
    const blob = pdf.output('blob');
    window.__pf = { removed: [], rows: [
      { id: 'm1', received_at: '2026-12-02T08:00:00Z', from_addr: 'rechnung@stadtwerke.test', subject: 'Ihre Rechnung R-77', body: 'Anbei', files: [{ name: 'R-77.pdf', type: 'application/pdf', path: 'x/m1/0-R-77.pdf', size: blob.size }] },
      { id: 'm2', received_at: '2026-12-02T09:00:00Z', from_addr: 'noreply@google.test', subject: 'Gmail-Weiterleitungsbestätigung', body: 'Bestätigungscode: 123456789\nBitte geben Sie den Code ein.', files: [] },
      { id: 'm3', received_at: '2026-12-02T10:00:00Z', from_addr: 'spam@x.test', subject: '<img src=x onerror=window.__xss=1>', body: '<script>window.__xss=1</script>', files: [] },
    ] };
    window.APPBUERO_HOST.inbox = {
      address: async () => 'k7f3a9mnpq@belege.appbuero.de',
      list: async () => window.__pf.rows.slice(),
      files: async (r) => r.files.map((f) => new File([blob], f.name, { type: f.type })),
      remove: async (r) => { window.__pf.removed.push(r.id); window.__pf.rows = window.__pf.rows.filter((x) => x.id !== r.id); },
    };
    PF.list = null; PF.at = 0; PF.addr = '';
  });

  await check('Mehr → „Beleg-Postfach“ vorhanden und öffnet Adresse + Anleitung', async () => {
    await p.evaluate(() => go('more'));
    await p.click('#main [data-go=postfach]');
    await p.waitForFunction(() => S.view === 'postfach' && /k7f3a9mnpq@belege\.appbuero\.de/.test(document.querySelector('#main').innerText));
    const tx = await p.textContent('#main');
    assert(/Ihre AppBüro-Adresse/.test(tx) && /Adresse kopieren/.test(tx) && /Einmal einrichten: automatisch weiterleiten/.test(tx), tx.slice(0, 300));
    await p.waitForFunction(() => /3 E-Mails eingegangen/.test(document.querySelector('#main').innerText));
    assert(/Bestätigungscode: 123456789/.test(await p.textContent('#main')), 'Text der Mail (Bestätigungscode) nicht sichtbar');
    assert(!(await p.evaluate(() => window.__xss)), 'XSS');
  });
  await check('Startseite zeigt „3 Unterlagen per E-Mail eingegangen“ mit „Ansehen“', async () => {
    await p.evaluate(() => go('home'));
    const tx = await p.textContent('#main');
    assert(/3 Unterlagen per E-Mail eingegangen/.test(tx), tx.slice(0, 200));
    await p.click('#main [data-go=postfach]'); assert(await p.evaluate(() => S.view === 'postfach'), 'Ansehen öffnet nicht');
  });
  await check('PDF-Mail „Übernehmen“ → Beleg angelegt, KI-Auswertung startet, Mail auf dem Server gelöscht', async () => {
    const n0 = await p.evaluate(() => S.docs.length);
    await p.click('[data-a=pfTake][data-v=m1]');
    await p.waitForFunction(() => S.view === 'doc', null, { timeout: 20000 });
    const r = await p.evaluate(() => ({ n: S.docs.length, removed: window.__pf.removed.slice(), src: (getDoc(S.params.id) || {}).sources || [] }));
    assert(r.n === n0 + 1 && r.removed.includes('m1') && r.src.some((s) => /R-77\.pdf/.test(s)), JSON.stringify(r));
  });
  await check('Text-Mail ohne Anhang „Übernehmen“ → als Text-Seite übernommen', async () => {
    await p.evaluate(() => go('postfach'));
    await p.waitForSelector('[data-a=pfTake][data-v=m2]');
    await p.click('[data-a=pfTake][data-v=m2]');
    await p.waitForFunction(() => S.view === 'doc' && window.__pf.removed.includes('m2'), null, { timeout: 20000 });
  });
  await check('„Löschen“ fragt nach; Abbrechen behält, Bestätigen löscht', async () => {
    await p.evaluate(() => go('postfach'));
    await p.waitForSelector('[data-a=pfDel][data-v=m3]');
    await p.click('[data-a=pfDel][data-v=m3]'); await p.click('#askNo');
    assert(!(await p.evaluate(() => window.__pf.removed.includes('m3'))), 'ohne Bestätigung gelöscht');
    await p.click('[data-a=pfDel][data-v=m3]'); await p.click('#askYes');
    await p.waitForFunction(() => window.__pf.removed.includes('m3'));
    await p.waitForFunction(() => /Noch keine E-Mails eingegangen/.test(document.querySelector('#main').innerText));
  });
  await check('Angefangener Scan: Übernehmen mischt nichts hinein, sondern führt zum Scan', async () => {
    await p.evaluate(async () => {
      window.__pf.rows.push({ id: 'm4', received_at: '2026-12-02T11:00:00Z', from_addr: 'a@b.test', subject: 'Noch eine', body: 'Rechnung Text lang genug für die Übernahme', files: [] });
      S.scan = { items: [], open: true }; const c = document.createElement('canvas'); c.width = 50; c.height = 50; await addPageFromCanvas(c, 'Foto'); await persistDraft();
      PF.at = 0; go('postfach');
    });
    await p.waitForSelector('[data-a=pfTake][data-v=m4]');
    await p.click('[data-a=pfTake][data-v=m4]');
    await p.waitForFunction(() => S.view === 'scan');
    const r = await p.evaluate(() => ({ items: S.scan.items.length, removed: window.__pf.removed.includes('m4') }));
    assert(r.items === 1 && !r.removed, JSON.stringify(r));
    await p.evaluate(async () => { S.scan.items = []; await persistDraft(); });
  });
  await check('Doppelklick auf „Übernehmen“ legt nur einen Beleg an', async () => {
    await p.evaluate(() => { PF.at = 0; go('postfach'); });
    await p.waitForSelector('[data-a=pfTake][data-v=m4]');
    const n0 = await p.evaluate(() => S.docs.length);
    await p.evaluate(() => { const b = document.querySelector('[data-a=pfTake][data-v=m4]'); b.click(); b.click(); });
    await p.waitForFunction(() => S.view === 'doc', null, { timeout: 20000 }); await p.waitForTimeout(500);
    assert(await p.evaluate((n0) => S.docs.length === n0 + 1, n0), 'doppelt angelegt');
  });
  await check('Server nicht erreichbar → verständlicher Hinweis, Mail bleibt erhalten', async () => {
    await p.evaluate(() => {
      window.__pf.rows.push({ id: 'm5', received_at: '2026-12-02T12:00:00Z', from_addr: 'a@b.test', subject: 'Kaputt', body: '', files: [{ name: 'x.pdf', type: 'application/pdf', path: 'p', size: 1 }] });
      window.APPBUERO_HOST.inbox.files = async () => { throw new Error('offline'); };
      PF.at = 0; go('postfach');
    });
    await p.waitForSelector('[data-a=pfTake][data-v=m5]');
    await p.click('[data-a=pfTake][data-v=m5]');
    await p.waitForFunction(() => /nicht übernommen werden/.test(document.body.innerText));
    assert(!(await p.evaluate(() => window.__pf.removed.includes('m5'))) && await p.evaluate(() => S.view === 'postfach'), 'Mail verloren oder Seite gewechselt');
  });
  await check('Ohne eingerichtetes Postfach: kein Eintrag unter „Mehr“', async () => {
    await p.evaluate(() => { window.__keep = window.APPBUERO_HOST.inbox; window.APPBUERO_HOST.inbox = null; go('more'); });
    assert(!(await p.$('#main [data-go=postfach]')), 'Eintrag sichtbar');
    await p.evaluate(() => { window.APPBUERO_HOST.inbox = window.__keep; });
  });
  await check('Alle 6 Sprachen vollständig, Deutsch mit „Sie“', async () => {
    const r = await p.evaluate(() => { const miss = []; for (const l of Object.keys(I18N)) for (const k of Object.keys(I18N.de.pf)) if (!I18N[l].pf || !I18N[l].pf[k]) miss.push(l + '.' + k); const du = Object.entries(I18N.de.pf).filter(([, v]) => /\b(du|dein\w*|dich|dir)\b/i.test(v)).map(([k]) => k); return { miss, du }; });
    assert(!r.miss.length && !r.du.length, JSON.stringify(r));
  });
  await check('Schmal (360 px): nichts ragt heraus', async () => {
    await p.setViewportSize({ width: 360, height: 740 });
    await p.evaluate(() => { PF.at = 0; go('postfach'); });
    await p.waitForTimeout(300);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= 361), 'horizontal scroll');
  });
  await check('HTML-Mails (auch maskiert, wie Gmail-Bestätigung über Brevo) werden lesbarer Klartext – App und Server gleich', async () => {
    const fs = require('fs');
    const ts = fs.readFileSync(require('path').join(__dirname, '../supabase/functions/appbuero-api/index.ts'), 'utf8');
    const src = ts.slice(ts.indexOf('const MAIL_ENT'), ts.indexOf('async function inboundMail('))
      .replace(': Record<string, string>', '').replace(/\((\w+): (string|unknown)\)/g, '($1)').replace('at: string | null = null', 'at = null');
    const server = ts.includes('function mailText(') ? new Function(src + '; return mailText;')() : null; // Server-Teil wird getrennt eingespielt
    const gmail = '&lt;html&gt;&lt;meta http-equiv="Content-Type" content="text/html; charset=UTF-8"&gt;dgnysr@x.test hat die automatische Weiterleitung angefordert.\n\nhttps://mail-settings.google.com/mail/vf-%5BANGjdJ%5D-abc\n\nBestätigungscode: 123456789&lt;/html&gt;';
    const cases = [
      [gmail, (r) => !/[<>]|&lt;|&gt;|&amp;|meta|html/i.test(r) && r.includes('https://mail-settings.google.com/mail/vf-%5BANGjdJ%5D-abc') && r.includes('Bestätigungscode: 123456789')],
      ['&amp;lt;p&amp;gt;Doppelt&amp;lt;/p&amp;gt;', (r) => r === 'Doppelt'],
      ['<html><head><style>p{color:red}</style><title>T</title></head><body><p>Hallo&nbsp;Welt</p><p><a href="https://x.test/a?b=1&amp;c=2">Bestätigen</a></p><script>alert(1)</script><!-- k --></body></html>', (r) => r === 'Hallo Welt\nBestätigen (https://x.test/a?b=1&c=2)'],
      ['<a href="javascript:alert(1)">Klick</a>', (r) => r === 'Klick'],
      ['Preis < 5 € & mehr > 3', (r) => r === 'Preis < 5 € & mehr > 3'],
      ['Rechnung R-1\r\n\r\n\r\n\r\nBetrag 10,00 €   \n', (r) => r === 'Rechnung R-1\n\nBetrag 10,00 €'],
      ['&#128512; &#x1F600; &#55296; &#99999999;', (r) => r === '😀 😀'],
      [null, (r) => r === ''], [undefined, (r) => r === ''], ['<ul><li>A</li><li>B</li></ul>', (r) => r === '• A\n• B'],
      ['x'.repeat(200000) + '&lt;b&gt;', (r) => r.length === 200000],
      ['<style'.repeat(40000) + '<a href="https://x'.repeat(5000), (r) => typeof r === 'string'],
    ];
    const t0 = Date.now(); const app = await p.evaluate((cs) => cs.map((c) => mailText(c)), cases.map((c) => c[0]));
    assert(Date.now() - t0 < 3000, 'zu langsam: ' + (Date.now() - t0) + ' ms');
    cases.forEach(([inp, ok], i) => {
      const a = app[i], b = server ? server(inp) : a;
      assert(a === b, `App/Server verschieden bei Fall ${i}: ${JSON.stringify(a).slice(0, 120)} / ${JSON.stringify(b).slice(0, 120)}`);
      assert(ok(a), `Fall ${i}: ${JSON.stringify(a).slice(0, 200)}`);
    });
  });
  await check('Vorschau der Gmail-Bestätigung: Klartext, Link anklickbar, kein Fremd-Code', async () => {
    await p.evaluate(() => { PF.list = [{ id: 'g1', received_at: '2026-12-03T15:43:15Z', from_addr: 'forwarding-noreply@google.com', subject: 'Gmail: Bestätigen der Weiterleitung', files: [],
      body: '&lt;html&gt;&lt;meta charset=UTF-8&gt;Bitte bestätigen:\n\nhttps://mail-settings.google.com/mail/vf-abc"onmouseover=window.__xss=1\n\n&lt;img src=x onerror=window.__xss=1&gt;' }]; PF.at = Date.now(); PF.loaded = true; go('postfach'); });
    const prev = p.locator('[data-v=g1]').first().locator('xpath=ancestor::div[contains(@class,"cell")]').locator('.cs.small');
    const txt = await prev.innerText();
    assert(!/&lt;|<html|meta/.test(txt) && txt.includes('Bitte bestätigen:'), txt);
    const href = await prev.locator('a').first().getAttribute('href');
    assert(href && href.startsWith('https://mail-settings.google.com/mail/vf-abc'), href);
    assert(await prev.locator('img').count() === 0 && !(await p.evaluate(() => window.__xss)), 'Fremd-Code');
    await p.evaluate(() => { PF.list = []; });
  });
  await check('Gmail-Bestätigung (vollständiger Text): Link wird ganz übernommen, auch mit Null-Breite-Zeichen/Klammern/Satzzeichen', async () => {
    const L1 = 'https://mail-settings.google.com/mail/vf-%5BANGjdJ_aB3xY9-Qw_Zr8KpLm%5D-HkTnPq_7WxYzAbCdEfGhIjKl';
    const L2 = 'https://mail-settings.google.com/mail/uf-%5BANGjdJ_aB3xY9%5D-ZzYy';
    const body = `dgnysr@googlemail.com hat die automatische Weiterleitung von E‑Mails\nan Ihre E‑Mail-Adresse ug7shzdjat@belege.appbuero.de angefordert.\nBestätigungscode: 123456789\n\nWenn Sie dgnysr@googlemail.com erlauben möchten, E‑Mails automatisch\nan Ihre Adresse weiterzuleiten, klicken Sie auf den Link unten, um die\nAnfrage zu bestätigen:\n\n${L1}\n\nWenn Sie auf den Link klicken und er nicht funktioniert, kopieren Sie ihn.\nAbbrechen: (${L2}).\nMehr: https://support.google.com/mail/answer/184973?hl=de&amp;x=1​wurde`;
    await p.evaluate((b) => { PF.list = [{ id: 'g2', received_at: '2026-12-03T15:43:15Z', from_addr: 'forwarding-noreply@google.com', subject: 'Gmail', files: [], body: '&lt;html&gt;&lt;meta charset=UTF-8&gt;' + b.replace(/&/g, '&amp;') }]; PF.at = Date.now(); PF.loaded = true; go('postfach'); }, body);
    const prev = p.locator('[data-v=g2]').first().locator('xpath=ancestor::div[contains(@class,"cell")]').locator('.cs.small');
    const hrefs = await prev.locator('a').evaluateAll((as) => as.map((a) => a.href));
    assert(hrefs[0] === L1, 'Link 1: ' + hrefs[0]);
    assert(hrefs[1] === L2, 'Link 2: ' + hrefs[1]);
    assert(hrefs[2] === 'https://support.google.com/mail/answer/184973?hl=de&x=1', 'Link 3: ' + hrefs[2]);
    assert((await prev.innerText()).includes('Bestätigungscode: 123456789'), 'Code fehlt');
    await p.evaluate(() => { PF.list = []; });
  });
  await check('Anhang-Namen mit Prozent-Kodierung (Lidl_Kn%C3%B6llchen.pdf) werden lesbar – App und Server gleich', async () => {
    const fs = require('fs'), path = require('path');
    const pick = (f) => { const x = fs.readFileSync(path.join(__dirname, f), 'utf8'); const a = x.indexOf('const mailFileName'); return new Function(x.slice(a, x.indexOf('\n', a)).replace('(n: unknown)', '(n)') + '; return mailFileName;')(); };
    const fns = [pick('../host.js')]; if (fs.readFileSync(path.join(__dirname, '../supabase/functions/appbuero-api/index.ts'), 'utf8').includes('const mailFileName')) fns.push(pick('../supabase/functions/appbuero-api/index.ts')); // Server-Teil getrennt eingespielt
    const cases = [['Lidl_Kn%C3%B6llchen.pdf', 'Lidl_Knöllchen.pdf'], ['Rechnung 100%.pdf', 'Rechnung 100%.pdf'], ['%E0%A4%A.pdf', '%E0%A4%A.pdf'], ['..%2F..%2Fetc%2Fpasswd', '.._.._etc_passwd'], ['', 'Anhang'], [null, 'Anhang'], ['a'.repeat(300) + '.pdf', 'a'.repeat(120)], ['Größe.pdf', 'Größe.pdf']];
    for (const fn of fns) for (const [i, o] of cases) assert(fn(i) === o, `${JSON.stringify(i)} → ${JSON.stringify(fn(i))}`);
  });
  await check('Jedes Symbol der App ist vorhanden (Beleg-Postfach hatte unter „Mehr“ ein leeres Symbol)', async () => {
    const miss = await p.evaluate(() => { const names = new Set(); for (const [, items] of HUB()) for (const it of items) names.add(it[0]);
      for (const n of ['archive','bell','box','cal','camera','check','clip','clock','doc','flask','folder','info','invoice','lock','mail','mic','pen','plus','search','spark','xml','gear']) names.add(n);
      return [...names].filter((n) => !ICON[n]); });
    assert(!miss.length, 'fehlt: ' + miss.join(', '));
    await p.evaluate(() => go('more')); await p.waitForSelector('[data-go=postfach] svg *');
  });
  await check('G4 Einrichtung: Frage „Rechnungen aus Online-Konten“ – „Per E-Mail an AppBüro“ öffnet Beleg-Postfach mit Anleitung, ohne Passwort', async () => {
    const { page: q, errors: e2 } = await newPage(browser, new FakeDB(), { uid: '88888888-8888-4888-8888-888888888883' });
    q.setDefaultTimeout(15000); await loadApp(q);
    await q.waitForFunction(() => S.view === 'setup' || S.view === 'home');
    assert(await q.evaluate(() => S.view === 'setup'), 'keine Einrichtung');
    await q.evaluate(() => { window.APPBUERO_HOST.inbox = { address: async () => 'ab3k7m@belege.appbuero.de', list: async () => [], files: async () => [], remove: async () => {} }; render(); });
    const tx = await q.textContent('#main');
    assert(/Wie sollen sie zu AppBüro kommen\?/.test(tx) && /Ich lade sie selbst hoch/.test(tx) && /Per E-Mail an AppBüro/.test(tx) && /nie nach Ihren Passwörtern/.test(tx), tx.slice(0, 600));
    assert(await q.getAttribute('[data-a=pickOi][data-v=upload]', 'aria-pressed') === 'true', 'Vorauswahl nicht „selbst hochladen“');
    assert(!(await q.$('#main input[type=password]')), 'Passwortfeld');
    await q.click('[data-a=pickOi][data-v=mail]'); await q.click('[data-a=pickOi][data-v=mail]');
    assert(await q.getAttribute('[data-a=pickOi][data-v=upload]', 'aria-pressed') === 'false', 'Auswahl wechselt nicht');
    await q.fill('#s_name', 'Online Test'); await q.click('[data-a=setupSave]');
    await q.waitForFunction(() => S.view === 'postfach' && /ab3k7m@belege\.appbuero\.de/.test(document.querySelector('#main').innerText));
    const t2 = await q.textContent('#main');
    assert(/So kommen Rechnungen aus Online-Konten zu AppBüro/.test(t2) && /„Rechnung per E-Mail“/.test(t2) && /„Datei importieren“/.test(t2), t2.slice(0, 400));
    assert(await q.evaluate(() => S.profile.online_invoices === 'mail'), 'Auswahl nicht gespeichert');
    await q.evaluate(() => go('home')); await q.evaluate(() => go('postfach'));
    assert(!/So kommen Rechnungen aus Online-Konten/.test(await q.evaluate(() => document.querySelector('#main > .card') ? document.querySelector('#main > .card').innerText : '')), 'Hinweiskarte bleibt dauerhaft');
    // Demo (Test ohne Konto): keine Frage
    await q.evaluate(() => { store.space = 'demo'; S.view = 'setup'; render(); });
    assert(!(await q.$('[data-a=pickOi]')), 'Frage im Test ohne Konto');
    assert(!e2.length, e2.join(' | '));
    await q.close();
  });
  await check('G4 Einrichtung ohne Beleg-Postfach: keine Frage, „Los geht’s“ führt wie bisher zur Startseite', async () => {
    const { page: q, errors: e2 } = await newPage(browser, new FakeDB(), { uid: '88888888-8888-4888-8888-888888888884' });
    q.setDefaultTimeout(15000); await loadApp(q);
    await q.evaluate(() => { delete window.APPBUERO_HOST.inbox; render(); });
    assert(!(await q.$('[data-a=pickOi]')), 'Frage ohne Postfach');
    await q.fill('#s_name', 'Ohne Postfach'); await q.click('[data-a=setupSave]');
    await q.waitForFunction(() => S.view === 'home'); assert(await q.evaluate(() => !S.profile.online_invoices), 'Feld gesetzt');
    assert(!e2.length, e2.join(' | ')); await q.close();
  });
  await check('Keine Fehler im Browser', async () => assert(!errors.length, errors.join(' | ')));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
