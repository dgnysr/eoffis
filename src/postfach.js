/* =================== F1 Beleg-Postfach (02.12.2026) =================== */
// Rechnungen, die per E-Mail kommen, an die eigene AppBüro-Adresse weiterleiten (einmal als automatische Regel im eigenen Postfach).
// Der Server (appbuero-api, Brevo „Inbound parsing“) legt Anhänge im privaten Speicher ab; hier werden sie mit einem Tipp wie
// „Datei importieren“ übernommen (dann KI-Auswertung wie beim Scan) und danach auf dem Server gelöscht. AppBüro sendet selbst nichts.
const PF = { list: null, addr: '', busy: false, loaded: false };
// Herztest EO-CL-01/09: nur mit E-Mail-Konto (im Testzugang ohne E-Mail gibt es keine Adresse – weder im Menü, in der Einrichtung noch über ?go=postfach)
const pfHost = () => { const H = window.APPBUERO_HOST; return H && H.inbox && !(H.isDemo && H.isDemo()) ? H.inbox : null; };
/** Mail-Text lesbar machen (03.12.2026): Brevo liefert HTML-Mails teils als maskiertes HTML („&lt;html&gt;…“) → Klartext, Links bleiben sichtbar.
 *  Linear (Zerlegen an Tags, keine verschachtelten Suchmuster), damit auch riesige oder kaputte Mails nicht hängen. */
const MAIL_ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ' };
function mailDecode(s) {
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,8}|[a-z]{2,6});/gi, (m, e) => {
    const l = e.toLowerCase();
    if (l[0] === '#') { const n = l[1] === 'x' ? parseInt(l.slice(2), 16) : parseInt(l.slice(1), 10); return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : ''; }
    return MAIL_ENT[l] != null ? MAIL_ENT[l] : m;
  });
}
function mailText(raw) {
  let t = String(raw == null ? '' : raw).slice(0, 200000); // Obergrenze gegen sehr große Mails
  for (let k = 0; k < 3 && /&(amp;)*lt;\/?[a-z!]/i.test(t); k++) t = mailDecode(t);
  if (/<\/?[a-z!][^<>]*>/i.test(t)) {
    const SKIP = ['head', 'style', 'script', 'title'], NL = ['p', 'div', 'tr', 'table', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
    let out = '', skip = '', href = '', at = null;
    const put = (x) => { if (at != null) at += x; else out += x; };
    const endA = () => { if (at == null) return; const x = mailDecode(at.replace(/\s+/g, ' ').trim()), h = mailDecode(href); at = null;
      out += !/^https?:\/\//i.test(h) || !x || x === h ? (x || (/^https?:\/\//i.test(h) ? h : '')) : `${x} (${h})`; };
    for (const p of t.split(/(<[^<>]*>)/)) {
      const m = p[0] === '<' && p.length > 1 && p[p.length - 1] === '>' ? /^<\s*(\/?)\s*([a-z0-9!]+)/i.exec(p) : null;
      if (!m) { if (!skip) put(p); continue; }
      const close = !!m[1], name = m[2].toLowerCase();
      if (skip) { if (close && name === skip) skip = ''; continue; }
      if (name[0] === '!') continue;
      if (!close && SKIP.includes(name)) { if (!/\/>$/.test(p)) skip = name; continue; }
      if (name === 'a') { if (close) endA(); else { endA(); const h = /href\s*=\s*["']?([^"'\s>]+)/i.exec(p); href = h ? h[1] : ''; at = ''; } continue; }
      if (name === 'br' || (close && NL.includes(name))) put('\n');
      else if (!close && name === 'li') put('\n• ');
    }
    endA(); t = out;
  }
  t = mailDecode(t).replace(/\r\n?/g, '\n').replace(/ /g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  return t.trim();
}
/** Links in der Vorschau anklickbar (nur http/https, Text vorher maskiert; nur echte URL-Zeichen, damit unsichtbare Zeichen den Link nicht verlängern) */
const pfLinks = (s) => esc(s).replace(/https?:\/\/[A-Za-z0-9\-._~:/?#[\]@!$&*+,;=%()]+/g, (u) => { const h = u.replace(/[.,;:!?)]+$/, ''); return `<a href="${h}" target="_blank" rel="noopener noreferrer" style="overflow-wrap:anywhere">${h}</a>${u.slice(h.length)}`; });
async function pfRefresh() {
  const H = pfHost(); if (!H || store.space === 'demo') { PF.list = []; return; }
  try { PF.list = await H.list(); } catch (e) { console.warn(e); PF.list = PF.list || []; }
  PF.loaded = true;
}
VIEWS.postfach = {
  title: () => t('pf.title'),
  render() {
    if (store.space === 'demo' || !pfHost()) return `<div class="card"><p>${esc(t('pf.demo'))}</p>${window.APPBUERO_HOST && window.APPBUERO_HOST.isDemo() ? `<button class="btn" data-a="ktoSecure">${esc(t('kto.secure'))}</button>` : ''}</div>`;
    const L = PF.list || [];
    const prov = ['gmail', 'outlook', 'ionos', 'webde', 'iphone'];
    const fromSetup = S.params && S.params.setup;
    return `${fromSetup ? `<div class="card"><p><b>${esc(t('pf.portalH'))}</b></p><p class="small">${esc(t('pf.portal'))}</p></div>` : ''}<p class="muted">${esc(t('pf.intro'))}</p>
      <div class="sec-h">${esc(t('pf.addrH'))}</div>
      <div class="card"><p class="mono" id="pfAddr" style="font-size:1.05rem;overflow-wrap:anywhere;user-select:all">${esc(PF.addr || '…')}</p>
        <button class="btn sm" data-a="pfCopy" ${PF.addr ? '' : 'disabled'}>${ico('mail')}${esc(t('pf.copy'))}</button></div>
      <div class="sec-h">${esc(PF.loaded ? (L.length ? tn('pf.inH', L.length) : t('pf.none')) : '…')}</div>
      ${L.length ? `<div class="group">${L.map((m) => `<div class="cell noicon" style="cursor:default"><span class="cx"><span class="ct">${esc(m.subject || m.from_addr || '–')}</span>
        <span class="cs" style="display:block">${esc([m.from_addr, fmtDT(m.received_at), (m.files || []).length ? tn('pf.files', m.files.length) : t('pf.noFiles')].filter(Boolean).join(' · '))}</span>
        ${!(m.files || []).length && m.body ? `<span class="cs small" style="display:block;white-space:pre-wrap;max-height:12em;overflow:auto;overflow-wrap:anywhere">${pfLinks(mailText(m.body).slice(0, 1500))}</span>` : ''}</span>
        <span class="row" style="gap:6px;flex-shrink:0"><button class="btn sm" data-a="pfTake" data-v="${esc(m.id)}" ${PF.busy ? 'disabled' : ''}>${esc(t('pf.take'))}</button>
        <button class="btn sm ghost" data-a="pfDel" data-v="${esc(m.id)}" ${PF.busy ? 'disabled' : ''}>${esc(t('pf.del'))}</button></span></div>`).join('')}</div>` : ''}
      <details class="card"><summary style="cursor:pointer;font-weight:700">${esc(t('pf.autoH'))}</summary>
        <p class="small">${esc(t('pf.portal'))}</p><p class="small">${esc(t('pf.autoIntro'))}</p>${PF.addr ? `<p class="small">${esc(t('pf.addrH'))}: <b class="mono" style="overflow-wrap:anywhere;user-select:all">${esc(PF.addr)}</b></p>` : ''}${prov.map((k) => `<p class="small">${esc(t('pf.' + k))}</p>`).join('')}</details>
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
      const text = [m.subject, m.from_addr ? 'Von: ' + m.from_addr : '', '', mailText(m.body)].join('\n').slice(0, TXT_MAX);
      if (text.trim().length > 10) { for (const [i, c] of textToCanvases(text, MAX_PAGES).entries()) await addPageFromCanvas(c, `${t('scan.txtName')} · ${i + 1}`); await persistDraft(); }
    }
    if (!S.scan.items.length) throw new Error('empty');
    await H.remove(m);
    PF.list = (PF.list || []).filter((x) => x.id !== id);
    PF.busy = false;
    await finishScan('ai', { einvMix: true });
    // Nicht speicherbar (z. B. zwei E-Rechnungen in einer Mail): Entwurf bleibt erhalten – im Scan zeigen statt still liegen lassen
    if (S.scan && S.scan.items && S.scan.items.length) { const pr = draftProblem(S.scan.items); toast(t(pr === 'scan.xmlAlone' ? 'ein.oneOnly' : pr || 'pf.takeFail')); go('scan'); }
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
    case 'pfCopy': if (PF.addr) { await copy(PF.addr, t('pf.copied')); } return;
    case 'pfTake': return pfTake(v);
    case 'pfDel': {
      const m = (PF.list || []).find((x) => x.id === v); if (!m || PF.busy) return;
      if (!(await ask(t('pf.delAsk'), t('pf.del')))) return;
      return guard(async () => { await pfHost().remove(m); PF.list = PF.list.filter((x) => x.id !== v); render(); });
    }
  }
});
