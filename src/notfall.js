
/* =================== Notfall-Mappe (29.11.2026) =================== */
// Die wichtigsten Unterlagen für eine Vertretung (Krankheit, Unfall): im Beleg markiert (Feld „emergency“),
// mit einem Knopf als verschlüsselter Link (wie beim Steuerberater: Link + Code, befristet) an eine Vertrauensperson.
const NF_FOLDERS = new Set(['firma', 'versicherungen', 'bank', 'mietvertraege', 'personal', 'behoerden', 'finanzamt']);
const NF_BUSY = new Set(), NF_MAX = 100;
const nfDocs = () => S.docs.filter((d) => d.emergency && !d.example);
const nfSuggest = () => S.docs.filter((d) => !d.emergency && !d.example && !d.archived && (d.is_contract || d.contract_end || NF_FOLDERS.has(d.folder))).slice(0, 30);
async function nfZip(docs) {
  await libsReady();
  const zip = new JSZip();
  const cellv = (v) => `"${csvSafe(v).replace(/"/g, '""')}"`;
  const rows = [['Nr', 'Ordner', 'Titel', 'Absender', 'Datum', 'Vertragsnummer', 'Vertragsende', 'Kündbar bis', 'Datei'].map(cellv).join(';')];
  const used = new Set();
  for (const [i, d] of docs.entries()) {
    const f = await docFile(d);
    let p = t('docs.folder_' + d.folder) + '/' + f.name;
    for (let n = 2; used.has(p); n++) p = t('docs.folder_' + d.folder) + '/' + n + '_' + f.name;
    used.add(p); zip.file(p, f);
    rows.push([i + 1, t('docs.folder_' + d.folder), d.title, d.sender, fmtDate(d.document_date || d.created_at), d.contract_number, fmtDate(d.contract_end), fmtDate(d.cancellation_date), p].map(cellv).join(';'));
  }
  zip.file('Uebersicht.csv', '﻿' + rows.join('\r\n'));
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const name = `Notfall-Mappe_${safeName((S.profile && S.profile.company_name) || '')}_${todayISO()}.zip`;
  return new File([blob], name, { type: 'application/zip' });
}
VIEWS.notfall = {
  title: () => t('nf.title'),
  render() {
    const inM = nfDocs(), sug = nfSuggest();
    const row = (d, add) => `<div class="cell noicon" style="cursor:default"><span class="cx"><span class="ct">${esc(d.title)}</span><span class="cs" style="display:block">${esc(t('docs.folder_' + d.folder))}</span></span><button class="btn sm ${add ? 'sec' : 'ghost'}" data-a="nfToggle" data-v="${esc(d.id)}">${esc(add ? t('nf.add') : t('nf.remove'))}</button></div>`;
    const canShare = !!(window.APPBUERO_HOST && window.APPBUERO_HOST.share);
    return `<p class="muted">${esc(t('nf.intro'))}</p>
      <div class="sec-h">${esc(tn('nf.inN', inM.length))}</div>
      ${inM.length ? `<div class="group">${inM.map((d) => row(d, false)).join('')}</div>` : `<p class="small muted">${esc(t('nf.empty'))}</p>`}
      ${inM.length ? (canShare ? `<button class="btn" data-a="nfShare">${ico('lock')}${esc(t('nf.share'))}</button>` : `<p class="small muted">${esc(t('unt.shMissing'))}</p>`) : ''}
      ${sug.length ? `<div class="sec-h">${esc(t('nf.sugg'))}</div><div class="group">${sug.map((d) => row(d, true)).join('')}</div>` : ''}
      <p class="muted small">${esc(t('nf.note'))}</p><div id="nfShares"></div>`;
  },
  after() { shareListHtml().then((h) => { const el = $('#nfShares'); if (el && S.view === 'notfall') el.innerHTML = h; }).catch(() => {}); },
};
// Eintrag unter „Mehr“ → Unterlagen
{
  const hub0 = HUB;
  HUB = () => hub0().map(([g, items]) => [g, g === 'web.hubRecords' ? items.concat([['lock', 'nf.title', 'nf.hubH', 'data-go="notfall"']]) : items]);
}
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a]');
  if (!a || a.disabled || !/^nf/.test(a.dataset.a)) return;
  const v = a.dataset.v;
  switch (a.dataset.a) {
    case 'nfToggle': {
      const d = getDoc(v); if (!d || NF_BUSY.has(v)) return; NF_BUSY.add(v); // Doppelklick: nicht zweimal umschalten
      return guard(async () => { try { await persistDoc(d, { emergency: !d.emergency }); } finally { NF_BUSY.delete(v); } render(); });
    }
    case 'nfShare': { const all = nfDocs(); if (all.length > NF_MAX) toast(t('nf.tooMany', { max: NF_MAX })); S.sh = { ids: all.slice(0, NF_MAX).map((d) => d.id), days: 30, mode: 'nf' }; return shModal(); }
  }
});
