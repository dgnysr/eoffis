
/* =================== Unterlagen beilegen + Mail vorbereiten (29.11.2026) =================== */
// 1) Verlangt ein Schreiben Unterlagen (Mietvertrag, Gehaltsabrechnung …), sucht eOffis sie in der Ablage und bereitet die
//    Antwort-Mail mit Anhängen vor. 2) Auftrag in der Frage-Suche (auch per Sprache): „Schick den Mietvertrag an meinen Steuerberater“.
// Gesendet wird NIE von eOffis: die Mail-App des Nutzers öffnet sich mit allem, der Nutzer drückt selbst auf „Senden“.
const MAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
function reqDocsClean(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((x) => x && (x.name || typeof x === 'string')).slice(0, 10).map((x) => ({
    name: String(x.name || x).trim().slice(0, 120),
    keywords: (Array.isArray(x.keywords) ? x.keywords : []).map((k) => String(k || '').trim().toLowerCase()).filter((k) => k.length >= 3).slice(0, 6).map((k) => k.slice(0, 40)),
  })).filter((x) => x.name);
}
/** passende Unterlagen in der Ablage, beste zuerst (ohne das Schreiben selbst und ohne Beispiele) */
// Schnell auch bei Tausenden Belegen: je Beleg kurzer Suchtext (Titel, Art, Absender, Beschreibung, Textanfang) und je Wort nur einmal prüfen
const REQ_TXT = new WeakMap();
/** Zwischenspeicher je Beleg; wird neu berechnet, sobald Titel/Art/Absender/Text sich ändern (z. B. nach Bearbeiten oder neuer Auswertung) */
function reqCache(x) {
  let c = REQ_TXT.get(x);
  if (c && c.t === x.title && c.dt === x.doc_type && c.s === x.sender && c.n === x.contract_number && c.e === x.explanation && c.o === x.ocr_text) return c;
  c = { t: x.title, dt: x.doc_type, s: x.sender, n: x.contract_number, e: x.explanation, o: x.ocr_text,
    head: (String(x.title || '') + ' ' + String(x.doc_type || '')).toLowerCase(), all: [x.title, x.doc_type, x.sender, x.contract_number, x.explanation, String(x.ocr_text || '').slice(0, 2000)].filter(Boolean).join(' ').toLowerCase(), w: new Map() };
  REQ_TXT.set(x, c); return c;
}
function reqHit(c, w) {
  let v = c.w.get(w); if (v === undefined) { v = c.head.includes(w) ? 3 : c.all.includes(w) ? 1 : 0; c.w.set(w, v); }
  return v;
}
function reqCandidates(d, req) {
  const words = [...new Set(req.keywords.concat(req.name.toLowerCase().split(/[^\p{L}\p{N}]+/u)).filter((w) => w && w.length >= 4))];
  if (!words.length) return [];
  const out = [];
  for (const x of S.docs) {
    if (x.id === d.id || x.example) continue;
    const c = reqCache(x); let sc = 0; for (const w of words) sc += reqHit(c, w);
    if (sc >= 2) out.push({ x, sc });
  }
  const dt = (x) => String(x.document_date || x.created_at || '');
  return out.sort((a, b) => b.sc - a.sc || dt(b.x).localeCompare(dt(a.x)) || String(b.x.created_at || '').localeCompare(String(a.x.created_at || '')) || String(a.x.id).localeCompare(String(b.x.id))).slice(0, 8).map((o) => o.x);
}
/** gewählte Unterlage je Anforderung: eigene Auswahl (req_pick) oder bester Treffer; '' = bewusst keine */
function reqPicked(d) {
  const pick = d.req_pick || {};
  return (d.requested_documents || []).map((r, i) => {
    const c = reqCandidates(d, r);
    const id = Object.prototype.hasOwnProperty.call(pick, i) ? pick[i] : (c[0] && c[0].id) || '';
    return { r, i, c, doc: id ? getDoc(id) : null };
  });
}
function reqCard(d) {
  const rows = reqPicked(d); if (!rows.length) return '';
  const found = rows.filter((x) => x.doc).length;
  return `<div class="card" id="reqCard"><h2>${esc(t('mail.reqTitle'))}</h2><p class="small muted">${esc(found ? t('mail.reqH', { found, count: rows.length }) : t('mail.reqNoneH'))}</p>
    ${rows.map(({ r, i, c, doc }) => `<div style="padding:10px 0;border-top:1px solid var(--line)"><p style="margin:0 0 6px;font-weight:700">${doc ? '✓' : '✗'} ${esc(r.name)}</p>
      ${c.length || doc ? `<select class="in" data-a="reqPick" data-i="${i}" aria-label="${esc(r.name)}">${c.concat(doc && !c.includes(doc) ? [doc] : []).map((x) => `<option value="${esc(x.id)}" ${doc && doc.id === x.id ? 'selected' : ''}>${esc(x.title)}${x.document_date ? ' (' + esc(fmtDate(x.document_date)) + ')' : ''}</option>`).join('')}<option value="" ${doc ? '' : 'selected'}>${esc(t('mail.reqNone'))}</option></select>` : ''}
      ${doc ? '' : `<button class="btn sm sec" data-go="scan">${ico('camera')}${esc(t('mail.reqScan'))}</button>`}</div>`).join('')}
    ${found ? `<button class="btn" data-a="reqMail">${esc(t('mail.reqPrepare', { count: found }))}</button>` : ''}</div>`;
}
function mailBody(names) {
  const p = S.profile || {};
  return t('mail.body', { list: names.map((n) => '– ' + n).join('\n'), company: p.company_name || '' });
}
/* ---------- Mail-Fenster (gemeinsam für beide Wege) ---------- */
function mailOpen(o) { S.mail = Object.assign({ to: '', subject: '', body: '', ids: [], docId: null }, o); mailModal(); }
function mailRead() { const M = S.mail; if (!M || !$('#m_to')) return; M.to = val('m_to').trim(); M.subject = val('m_subj'); M.body = val('m_body'); }
function mailModal() {
  const M = S.mail; if (!M) { $('#layer').innerHTML = ''; return; }
  const docs = M.ids.map(getDoc).filter(Boolean);
  const canFiles = !!(navigator.share && navigator.canShare);
  // Am PC zeigt das Teilen-Menü klassische Mail-Programme (Thunderbird u. a.) oft nicht → dort zuerst „speichern + Mail-Programm öffnen“,
  // Teilen-Menü nur als zweiter Weg (Einzeltest Dogan 30.11.2026). Handys/Tablets: Teilen-Menü wie bisher.
  const share = canFiles && mailMobile();
  $('#layer').innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mT"><div class="card"><h2 id="mT">${esc(t('mail.title'))}</h2>
    ${M.done ? `<div class="banner">✓ ${esc(t(M.done))}</div>` : ''}
    ${M.err ? `<div class="banner warn">${esc(M.err)}</div>` : ''}
    ${field('m_to', t('mail.to'), M.to, 'type="email" autocomplete="email" inputmode="email"')}
    ${!M.to ? `<p class="small muted" style="margin-top:-6px">${esc(t('mail.toHint'))}</p>` : ''}
    ${field('m_subj', t('mail.subject'), M.subject)}
    ${area('m_body', t('mail.text'), M.body, 'style="min-height:140px"')}
    <p class="small" style="font-weight:700;margin:8px 0 4px">${esc(tn('mail.att', docs.length))}</p>
    ${docs.length ? `<div class="mail-att">${docs.map((x) => `<div class="row between" style="gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--line)"><span style="flex:1;min-width:0;overflow-wrap:anywhere">📎 ${esc(x.title)}</span><button class="btn sm ghost" data-a="mailDrop" data-v="${esc(x.id)}" aria-label="${esc(t('mail.drop'))}" style="width:auto;flex:0 0 auto;margin:0">✕</button></div>`).join('')}</div>` : `<p class="small muted">${esc(t('mail.noAtt'))}</p>`}
    ${M.busy ? busyCard(t('mail.busy')) : `<button class="btn" data-a="mailGo" data-v="${share ? 'share' : 'desk'}">${esc(t(share ? 'mail.goShare' : 'mail.goDesk'))}</button>
    <p class="small muted">${esc(t(share ? 'mail.shareHint' : 'mail.deskHint'))}</p>
    ${canFiles && !share && docs.length ? `<button class="btn sm ghost" data-a="mailGo" data-v="share">${esc(t('mail.goShareAlt'))}</button>` : ''}
    ${share ? `<button class="btn sm ghost" data-a="mailGo" data-v="desk">${esc(t('mail.goDeskAlt'))}</button>` : ''}`}
    <button class="btn ghost" data-a="mailClose">${esc(t('common.close'))}</button></div></div>`;
}
function mailMobile() { return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent || '')); }
async function mailGo(mode) {
  const M = S.mail; if (!M || M.busy) return; // Doppelklick: nur einmal teilen
  mailRead();
  if (M.to && !MAIL_RE.test(M.to)) { M.err = t('mail.badTo'); return mailModal(); }
  M.err = null; M.busy = true; mailModal();
  try {
    const docs = M.ids.map(getDoc).filter(Boolean);
    const files = []; for (const x of docs) files.push(await docFile(x));
    const shareOk = files.length && (mode ? mode === 'share' : mailMobile()) && navigator.share && navigator.canShare && (() => { try { return navigator.canShare({ files }); } catch { return false; } })();
    if (shareOk) {
      if (M.to) { try { await navigator.clipboard.writeText(M.to); } catch { /* egal */ } }
      try { await navigator.share({ files, title: M.subject, text: M.body }); M.done = M.to ? 'mail.doneShareTo' : 'mail.doneShare'; }
      catch (e) { if (!e || e.name !== 'AbortError') throw e; }
    } else {
      for (const f of files) await saveFile(f.name, f);
      const href = `mailto:${encodeURIComponent(M.to)}?subject=${encodeURIComponent(M.subject)}&body=${encodeURIComponent(M.body)}`;
      const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
      M.done = files.length ? 'mail.doneDesk' : 'mail.doneDeskNoAtt';
    }
    if (M.done && M.docId) { const d = getDoc(M.docId); if (d) await persistDoc(d, { mails: (d.mails || []).concat([{ at: nowIso(), to: M.to || null, ids: M.ids.slice(0, 20) }]).slice(-20) }, t('mail.title')); }
  } catch (e) { console.warn(e); M.err = t('web.saveFailed', { msg: errText(e) }); }
  M.busy = false; mailModal();
}
/* ---------- Frage-Suche: Auftrag „Schick … an …“ ---------- */
function askContacts() {
  const p = S.profile || {}, out = [], seen = new Set();
  const add = (name, email) => { const e = String(email || '').trim(); if (MAIL_RE.test(e) && !seen.has(e.toLowerCase())) { seen.add(e.toLowerCase()); out.push({ name: String(name || '').slice(0, 60), email: e }); } };
  add(t('mail.advisor'), p.tax_advisor_email);
  for (const d of S.docs) if (!d.example && d.recipient_email) add(d.response_recipient || d.sender, d.recipient_email);
  return out.slice(0, 40);
}
function askResolveTo(r, q) {
  const inQ = (String(q).match(/[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}/i) || [])[0];
  if (inQ) return inQ;
  const e = String((r && r.to_email) || '').trim();
  if (e && askContacts().some((c) => c.email.toLowerCase() === e.toLowerCase())) return e;
  if (/steuerberat|danışman|doradc|консультант|consultant|مستشار/i.test(String((r && r.to_name) || '') + ' ' + q) && MAIL_RE.test((S.profile || {}).tax_advisor_email || '')) return S.profile.tax_advisor_email;
  return '';
}
function askMail() {
  const a = S.ask; if (!a || !a.ids) return;
  const docs = a.ids.map(getDoc).filter(Boolean);
  mailOpen({ to: a.to || '', subject: t('mail.subjDocs', { list: docs.map((x) => x.title).join(', ').slice(0, 120) }), body: mailBody(docs.map((x) => x.title)), ids: docs.map((x) => x.id) });
}
/* ---------- Spracheingabe im Suchfeld ---------- */
function askListen() {
  const C = typeof SR === 'function' ? SR() : null; if (!C) return;
  const r = new C(); r.lang = (typeof SR_LANG !== 'undefined' && SR_LANG[lang]) || 'de-DE'; r.interimResults = true; r.continuous = false;
  let fin = '';
  r.onresult = (ev) => { let tmp = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { const x = ev.results[i][0].transcript; if (ev.results[i].isFinal) fin += x + ' '; else tmp += x; } const el = $('#dq'); if (el) el.value = (fin + tmp).trim(); };
  r.onerror = (ev) => { S.askMic = false; if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toast(t('heu.voiceDenied')); render(); };
  r.onend = () => { S.askMic = false; const q = fin.trim(); if (q) { S.filters.q = q; S.lim = null; S.ask = null; render(); if (S.sample) askDocs(); } else render(); };
  S.askMic = true; render();
  try { r.start(); } catch (e) { S.askMic = false; toast(errText(e)); render(); }
}
// Mikrofon neben dem Suchfeld der Ablage (nur wenn der Browser Spracherkennung kann)
{
  const docsRender = VIEWS.docs.render;
  VIEWS.docs.render = function () {
    const h = docsRender.apply(this, arguments);
    if (typeof SR !== 'function' || !SR() || !S.sample) return h;
    return h.replace(/(<input class="in" id="dq"[^>]*>)/, `<div class="row" style="gap:8px;align-items:center">$1<button class="btn sm ${S.askMic ? 'danger' : 'sec'}" data-a="askMic" style="width:auto;flex:0 0 auto;margin:0" aria-label="${esc(t('mail.mic'))}">${ico('mic')}</button></div>${S.askMic ? `<p class="small" role="status" style="font-weight:700;color:var(--accent)">● ${esc(t('heu.voiceListening'))}</p>` : ''}`);
  };
  const docRender = VIEWS.doc.render;
  VIEWS.doc.render = function () {
    const h = docRender.apply(this, arguments); const d = getDoc(S.params.id);
    return d && d.requested_documents && d.requested_documents.length ? reqCard(d) + h : h;
  };
}
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-a=reqPick]'); if (!el) return;
  const d = getDoc(S.params.id); if (!d) return;
  guard(async () => { await persistDoc(d, { req_pick: Object.assign({}, d.req_pick || {}, { [el.dataset.i]: el.value }) }); render(); });
});
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a]');
  if (!a || a.disabled || !/^(mail|req|askMic)/.test(a.dataset.a)) return;
  switch (a.dataset.a) {
    case 'reqMail': {
      const d = getDoc(S.params.id); if (!d) return;
      const docs = reqPicked(d).map((x) => x.doc).filter(Boolean).filter((x, i, l) => l.indexOf(x) === i);
      const ref = d.response_reference ? ` – ${d.response_reference}` : '';
      return mailOpen({ to: MAIL_RE.test(d.recipient_email || '') ? d.recipient_email : '', subject: d.response_subject || t('mail.subjReply', { date: fmtDate(d.document_date || d.created_at), ref }), body: mailBody(docs.map((x) => x.title)), ids: docs.map((x) => x.id), docId: d.id });
    }
    case 'mailDrop': mailRead(); S.mail.ids = S.mail.ids.filter((id) => id !== a.dataset.v); return mailModal();
    case 'mailGo': return mailGo(a.dataset.v);
    case 'mailClose': S.mail = null; return mailModal();
    case 'askMic': return S.askMic ? null : askListen();
  }
});
/* ---------- Direkt-Links für Tests und Anleitungen (30.11.2026): ?go=text|scan|ask|docs|notfall|last ---------- */
{
  const orig = render; let done = false;
  render = function () {
    if (!done && S.loaded && S.profile && !S.loadError) {
      done = true;
      const m = location.search.match(/[?&]go=([a-z]+)/);
      if (m) {
        try { history.replaceState(null, '', location.pathname + location.hash); } catch { /* egal */ }
        const v = m[1];
        if (v === 'text') { S.txtOpen = true; S.scan = S.scan || null; return go('scan'); }
        if (v === 'scan') return go('scan');
        if (v === 'notfall') return go('notfall');
        if (v === 'ask' || v === 'docs') { S.filters.q = ''; S.ask = null; go('docs'); setTimeout(() => { const q = $('#dq'); if (q) q.focus(); }, 60); return; }
        if (v === 'last') { const d = S.docs.filter((x) => !x.example).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0]; if (d) { S.docUi = null; return go('doc', { id: d.id }); } }
      }
    }
    return orig.apply(this, arguments);
  };
}
