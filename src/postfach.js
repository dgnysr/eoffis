/* =================== F1 Beleg-Postfach (02.12.2026) =================== */
// Rechnungen, die per E-Mail kommen, an die eigene eOffis-Adresse weiterleiten (einmal als automatische Regel im eigenen Postfach).
// Der Server (eoffis-api, Brevo „Inbound parsing“) legt Anhänge im privaten Speicher ab; hier werden sie mit einem Tipp wie
// „Datei importieren“ übernommen (dann KI-Auswertung wie beim Scan) und danach auf dem Server gelöscht. eOffis sendet selbst nichts.
const PF = { list: null, addr: '', busy: false, loaded: false };
const pfHost = () => (window.EOFFIS_HOST && window.EOFFIS_HOST.inbox) || null;
async function pfRefresh() {
  const H = pfHost(); if (!H || store.space === 'demo') { PF.list = []; return; }
  try { PF.list = await H.list(); } catch (e) { console.warn(e); PF.list = PF.list || []; }
  PF.loaded = true;
}
VIEWS.postfach = {
  title: () => t('pf.title'),
  render() {
    if (store.space === 'demo') return `<p class="muted">${esc(t('pf.demo'))}</p>`;
    const L = PF.list || [];
    const prov = ['gmail', 'outlook', 'ionos', 'webde', 'iphone'];
    return `<p class="muted">${esc(t('pf.intro'))}</p>
      <div class="sec-h">${esc(t('pf.addrH'))}</div>
      <div class="card"><p class="mono" id="pfAddr" style="font-size:1.05rem;overflow-wrap:anywhere;user-select:all">${esc(PF.addr || '…')}</p>
        <button class="btn sm" data-a="pfCopy" ${PF.addr ? '' : 'disabled'}>${ico('mail')}${esc(t('pf.copy'))}</button></div>
      <div class="sec-h">${esc(PF.loaded ? (L.length ? tn('pf.inH', L.length) : t('pf.none')) : '…')}</div>
      ${L.length ? `<div class="group">${L.map((m) => `<div class="cell noicon" style="cursor:default"><span class="cx"><span class="ct">${esc(m.subject || m.from_addr || '–')}</span>
        <span class="cs" style="display:block">${esc([m.from_addr, fmtDT(m.received_at), (m.files || []).length ? tn('pf.files', m.files.length) : t('pf.noFiles')].filter(Boolean).join(' · '))}</span>
        ${!(m.files || []).length && m.body ? `<span class="cs small" style="display:block;white-space:pre-wrap;max-height:7em;overflow:auto">${esc(String(m.body).slice(0, 600))}</span>` : ''}</span>
        <span class="row" style="gap:6px;flex-shrink:0"><button class="btn sm" data-a="pfTake" data-v="${esc(m.id)}" ${PF.busy ? 'disabled' : ''}>${esc(t('pf.take'))}</button>
        <button class="btn sm ghost" data-a="pfDel" data-v="${esc(m.id)}" ${PF.busy ? 'disabled' : ''}>${esc(t('pf.del'))}</button></span></div>`).join('')}</div>` : ''}
      <details class="card"><summary style="cursor:pointer;font-weight:700">${esc(t('pf.autoH'))}</summary>
        <p class="small">${esc(t('pf.autoIntro'))}</p>${prov.map((k) => `<p class="small">${esc(t('pf.' + k))}</p>`).join('')}</details>
      <p class="muted small">${esc(t('pf.limits'))}</p>`;
  },
  after() {
    const H = pfHost(); if (!H) return;
    if (!PF.addr) H.address().then((a) => { PF.addr = a; if (S.view === 'postfach') render(); }).catch((e) => console.warn(e));
    // höchstens alle 5 s neu laden (after() läuft nach jedem Zeichnen)
    if (PF.refreshing || Date.now() - (PF.at || 0) < 5000) return;
    PF.refreshing = true; PF.at = Date.now();
    pfRefresh().finally(() => { PF.refreshing = false; if (S.view === 'postfach') render(); });
  },
};
async function pfTake(id) {
  const H = pfHost(); const m = (PF.list || []).find((x) => x.id === id);
  if (!H || !m || PF.busy) return;
  PF.busy = true; // sofort, vor dem ersten await (Doppelklick)
  const dr = await loadDraft();
  if (dr.items.length) { PF.busy = false; toast(t('pf.draftOpen')); return go('scan'); }
  render();
  try {
    const files = await H.files(m);
    S.scan = { items: [], open: true };
    if (files.length) await importFiles(files);
    if (!S.scan.items.length) { // ohne (lesbaren) Anhang: Text der Mail wie „Text einfügen“
      const text = [m.subject, m.from_addr ? 'Von: ' + m.from_addr : '', '', m.body || ''].join('\n').slice(0, TXT_MAX);
      if (text.trim().length > 10) { for (const [i, c] of textToCanvases(text, MAX_PAGES).entries()) await addPageFromCanvas(c, `${t('scan.txtName')} · ${i + 1}`); await persistDraft(); }
    }
    if (!S.scan.items.length) throw new Error('empty');
    await H.remove(m);
    PF.list = (PF.list || []).filter((x) => x.id !== id);
    PF.busy = false;
    await finishScan('ai');
  } catch (e) { console.warn(e); PF.busy = false; toast(t('pf.takeFail')); if (S.view === 'postfach') render(); }
  PF.busy = false;
}
// Eintrag unter „Mehr“ → Unterlagen (nur wenn das Beleg-Postfach eingerichtet ist)
{
  const hub0 = HUB;
  HUB = () => hub0().map(([g, items]) => [g, g === 'web.hubRecords' && pfHost() ? items.concat([['mail', 'pf.title', 'pf.hubH', 'data-go="postfach"']]) : items]);
}
// Start: eingegangene Mails als Hinweis auf der Startseite
{
  const homeRender = VIEWS.home.render;
  VIEWS.home.render = function () {
    const h = homeRender.apply(this, arguments);
    const n = (PF.list || []).length;
    return n ? `<div class="card"><p><b>${esc(tn('pf.homeN', n))}</b></p><button class="btn sm" data-go="postfach">${esc(t('pf.homeGo'))}</button></div>${h}` : h;
  };
  const orig = render; let asked = false;
  render = function () {
    if (!asked && S.loaded && S.profile && !S.loadError && pfHost()) { asked = true; pfRefresh().then(() => { if ((PF.list || []).length && S.view === 'home') render(); }); }
    return orig.apply(this, arguments);
  };
}
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a]');
  if (!a || a.disabled || !/^pf/.test(a.dataset.a)) return;
  const v = a.dataset.v;
  switch (a.dataset.a) {
    case 'pfCopy': if (PF.addr) { await copy(PF.addr); } return;
    case 'pfTake': return pfTake(v);
    case 'pfDel': {
      const m = (PF.list || []).find((x) => x.id === v); if (!m || PF.busy) return;
      if (!(await ask(t('pf.delAsk'), t('pf.del')))) return;
      return guard(async () => { await pfHost().remove(m); PF.list = PF.list.filter((x) => x.id !== v); render(); });
    }
  }
});
