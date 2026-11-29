// Neue Funktionen (29.11.2026): Briefe einfach erklärt (Beleg-Seite, neben „Übersetzen“).
const { FakeDB, newPage, loadApp, chromium } = require('./siteharness');
let failed = 0;
async function check(name, fn) {
  try { await Promise.race([fn(), new Promise((_, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 45000))]); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' – ' + String(e.message || e).split('\n')[0].slice(0, 300)); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };

(async () => {
  const browser = await chromium.launch();
  const { page: p, errors } = await newPage(browser, new FakeDB(4), { uid: '99999999-9999-4999-8999-999999999994' });
  p.setDefaultTimeout(9000);
  await p.setViewportSize({ width: 360, height: 780 });
  const ev = (fn, arg) => p.evaluate(fn, arg);
  await loadApp(p);
  if (await ev(() => S.view === 'setup')) { await p.fill('#s_name', 'Friseur Yılmaz'); await p.click('[data-a=setupSave]'); }
  await p.waitForFunction(() => S.view === 'home');
  await ev(() => {
    window.__prompts = [];
    const orig = S.sample;
    const fake = async (prompt, opts = {}) => { __prompts.push(prompt); const text = 'Wer schreibt?\nDas Finanzamt.\nBis wann?\n15.12.2026'; if (opts.onText) opts.onText({ text }); return { text }; };
    fake.json = orig.json; fake.limits = orig.limits; S.sample = fake;
    S.docs.unshift({ id: 'easy1', title: 'Finanzamt Bescheid', sender: 'Finanzamt Köln', page_count: 1, file_kind: 'image', status: 'saved', folder: 'behoerden', analyzed_at: nowIso(), created_at: nowIso() });
    S.docUi = null; go('doc', { id: 'easy1' });
  });

  await check('Beleg: Knopf „Einfach erklärt“ steht vor den Sprachen', async () => {
    const chips = await ev(() => [...document.querySelectorAll('[data-a=translate]')].map((b) => b.dataset.v + '=' + b.textContent));
    assert(chips[0] === 'easy=Einfach erklärt' && chips.length === 7, JSON.stringify(chips));
  });
  await check('Einfach erklärt (Deutsch): Gliederung, „Sie“, Hinweis „keine Rechtsberatung“', async () => {
    await p.click('[data-a=translate][data-v=easy]');
    await p.waitForSelector('#easyNote');
    const pr = await ev(() => __prompts[__prompts.length - 1]);
    assert(/einfacher Sprache auf Deutsch/.test(pr) && /Was müssen Sie tun\?/.test(pr) && /„Sie“/.test(pr) && /Nichts erfinden/.test(pr), pr.slice(-400));
    const tx = await p.textContent('#main');
    assert(/Das Finanzamt/.test(tx) && /Keine Rechtsberatung/.test(tx), tx.slice(-300));
  });
  await check('Übersetzen zeigt keinen Erklär-Hinweis', async () => {
    await p.click('[data-a=translate][data-v=tr]');
    await p.waitForFunction(() => !S.docUi.translating);
    assert(!(await p.$('#easyNote')) && /Türkisch/.test(await ev(() => __prompts[__prompts.length - 1])), 'Hinweis oder Sprache falsch');
  });
  await check('Arabische Oberfläche: Erklärung auf Arabisch, von rechts nach links', async () => {
    await ev(() => { setLang('ar'); S.docUi = null; render(); });
    await p.click('[data-a=translate][data-v=easy]');
    await p.waitForSelector('#easyNote');
    assert(/auf Arabisch/.test(await ev(() => __prompts[__prompts.length - 1])) && (await p.getAttribute('#trOut', 'dir')) === 'rtl', 'Sprache/Richtung falsch');
    await ev(() => setLang('de'));
  });
  await check('KI-Fehler: Meldung statt Absturz', async () => {
    await ev(() => { const f = S.sample; S.sample = async () => { throw { code: 'busy', message: '' }; }; S.sample.json = f.json; S.docUi = null; render(); });
    await p.click('[data-a=translate][data-v=easy]');
    await p.waitForFunction(() => S.docUi && !S.docUi.translating && S.docUi.aiNote);
  });
  await check('Keine Fehler im Browser', async () => assert(!errors.length, errors.join(' | ').slice(0, 300)));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
