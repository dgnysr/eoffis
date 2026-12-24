/* ---------- E-Rechnungen empfangen (20.12.2026) ----------
   1) Original unverändert aufbewahren: die empfangene Datei (XRechnung-XML oder ZUGFeRD/Factur-X-PDF) wird Byte für Byte in der
      Sammlung „origs“ gespeichert, in Teilen zu je ORIG_CHUNK Zeichen Base64 (ein Datensatz darf höchstens 256 KB groß sein),
      mit SHA-256-Prüfsumme. Seitenbilder und Anzeige sind nur Kopien. Beim Weitergeben (Steuerbüro, ZIP, Alles herunterladen)
      geht das Original hinaus.
   2) Grundprüfung nach EN 16931 direkt im Gerät (Dogan 20.12.: Grundprüfung, keine amtliche KoSIT-Prüfung): Pflichtangaben,
      Summenregeln, Steueraufschlüsselung, Profil. Ergebnis im Beleg (einvoice_check); die Rechnung wird immer gespeichert. */
const ORIG_CHUNK = 180000, ORIG_MAX = 10 * 1024 * 1024, EIN_CHECK_V = 1;

function einB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function einUnB64(b) { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
async function einSha(u8) {
  try { const buf = await crypto.subtle.digest('SHA-256', u8); return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
  catch { return sha256js(u8); }
}
/** Anzeige-Kopie der XML für den Seiten-Datensatz: höchstens 200.000 Zeichen UND sicher unter der Datensatz-Grenze von 256 KB
 *  (Umlaute zählen doppelt). Das vollständige Original liegt unverändert in „origs“. */
function einCopy(text) {
  let s = String(text || '').slice(0, 200000);
  const size = (x) => new TextEncoder().encode(JSON.stringify(x)).length;
  while (s.length && size(s) > 230000) s = s.slice(0, Math.floor(s.length * 0.9));
  return s;
}
async function einBytesOf(f) { return f && typeof f.arrayBuffer === 'function' ? new Uint8Array(await f.arrayBuffer()) : new TextEncoder().encode(String(f || '')); }

/** Original ablegen. docId 'draft' + pid (Seiten-ID im Scan-Zwischenspeicher) solange der Beleg noch nicht gespeichert ist. */
async function origPut(docId, pid, bytes, name, mime) {
  if (!bytes || !bytes.length || bytes.length > ORIG_MAX) return null;
  const b64 = einB64(bytes), sha = await einSha(bytes), parts = Math.ceil(b64.length / ORIG_CHUNK);
  const meta = { pid, name: String(name || 'E-Rechnung').slice(0, 120), mime: mime || 'application/octet-stream', size: bytes.length, sha256: sha, parts };
  const written = [];
  try {
    for (let i = 0; i < parts; i++) {
      const id = `${pid}-o${i}`;
      await store.put('origs', Object.assign({ id, docId, idx: i, b64: b64.slice(i * ORIG_CHUNK, (i + 1) * ORIG_CHUNK) }, meta));
      written.push(id);
    }
  } catch (e) { for (const id of written) await store.del('origs', id).catch(() => {}); throw e; }
  return meta;
}
/** Alle Teile eines Belegs. store.where liefert höchstens 200 – mehrere große Dateien (75 Teile je 10 MB) würden sonst abgeschnitten → je Datei nachladen */
async function origChunks(docId) {
  const list = await store.where('origs', 'docId', docId);
  if (list.length >= 200) {
    const have = new Set(list.map((c) => c.id)), d = docId === 'draft' ? null : getDoc(docId);
    const pids = new Set(list.map((c) => c.pid).concat(docId === 'draft' ? ((S.scan && S.scan.items) || []).map((i) => i.id) : ((d && d.origs) || []).map((o) => o.pid)));
    for (const pid of pids) for (const c of await store.where('origs', 'pid', pid)) if (c.docId === docId && !have.has(c.id)) { have.add(c.id); list.push(c); }
  }
  return list.sort((a, b) => a.idx - b.idx);
}
/** Original zurückholen und gegen die Prüfsumme prüfen (fehlender Teil oder Abweichung → Fehler, nie stillschweigend falsch) */
async function origBytes(docId, meta) {
  const ch = (await origChunks(docId)).filter((c) => c.pid === meta.pid);
  if (ch.length !== meta.parts) throw new Error('orig_parts');
  const u8 = einUnB64(ch.map((c) => c.b64).join(''));
  if ((await einSha(u8)) !== meta.sha256) throw new Error('orig_hash');
  return u8;
}
const origMain = (d) => (d && Array.isArray(d.origs) ? d.origs.find((o) => o.main) || d.origs[0] : null) || null;
const origExt = (o) => (/pdf/i.test(o.mime) || /\.pdf$/i.test(o.name) ? 'pdf' : 'xml');
/** Haupt-Original als Datei (für Steuerbüro, ZIP, Download); null, wenn keines da ist oder es nicht vollständig lesbar ist */
async function origFile(d, name) {
  const o = origMain(d); if (!o) return null;
  try { const u8 = await origBytes(d.id, o); return new File([u8], name || o.name, { type: origExt(o) === 'pdf' ? 'application/pdf' : 'application/xml' }); }
  catch (e) { console.warn('Original', e && e.message); return null; }
}
/** Originale aus dem Scan-Zwischenspeicher dem gespeicherten Beleg zuordnen */
async function origAdopt(items, docId) {
  const pids = new Set(items.filter((i) => i.orig).map((i) => i.id)); if (!pids.size) return [];
  const metas = new Map();
  for (const c of await origChunks('draft')) {
    if (!pids.has(c.pid)) continue;
    c.docId = docId; await store.put('origs', c);
    if (!metas.has(c.pid)) metas.set(c.pid, { pid: c.pid, name: c.name, mime: c.mime, size: c.size, sha256: c.sha256, parts: c.parts });
  }
  return [...metas.values()];
}
/** Zwischengespeicherte Originale verwerfen (Seite entfernt, Scan verworfen, doppelt) */
async function origDrop(pids) {
  const set = new Set(pids || []); if (!set.size) return;
  for (const c of await origChunks('draft')) if (set.has(c.pid)) await store.del('origs', c.id).catch(() => {});
}
/** Verwaiste Zwischen-Originale entfernen (Seite gelöscht, Scan verworfen) – alles, was nicht mehr im Entwurf steht */
async function origSweep(items) {
  const keep = new Set((items || []).map((i) => i.id));
  try { for (const c of await origChunks('draft')) if (!keep.has(c.pid)) await store.del('origs', c.id).catch(() => {}); } catch (e) { console.warn(e); }
}
async function origDelDoc(docId) { for (let n = 0; n < 50; n++) { const l = await store.where('origs', 'docId', docId); for (const c of l) await store.del('origs', c.id); if (l.length < 200) return; } }

/** Vollständige XML zum Auslesen: die Anzeige-Kopie ist bei sehr großen Rechnungen gekürzt (einCopy) – dann aus dem Original lesen */
async function einFullXml(pid, copy) {
  if (!pid) return copy;
  try {
    const ch = (await origChunks('draft')).filter((c) => c.pid === pid).sort((a, b) => a.idx - b.idx);
    if (!ch.length || ch.length !== ch[0].parts) return copy;
    const meta = ch[0], u8 = einUnB64(ch.map((c) => c.b64).join(''));
    if ((await einSha(u8)) !== meta.sha256) return copy;
    if (origExt(meta) === 'xml') return xmlDecode(u8);
    await libsReady(); if (!window.pdfjsLib) return copy;
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({ data: u8, isEvalSupported: false }).promise;
    return (await zugferdXml(pdf)) || copy;
  } catch (e) { console.warn(e); return copy; }
}
/** Beim Speichern: Originale übernehmen, Hauptoriginal = Datei, aus der die E-Rechnung gelesen wurde; Grundprüfung eintragen */
async function einvFinish(rec, items, xml, mainPid, keep) {
  let origs = [];
  try { origs = await origAdopt(items, rec.id); } catch (e) { console.warn(e); if (e && (e.code === 'quota' || e.code === 'read_only')) throw e; toast(t('ein.origFail')); }
  if (origs.length) { const m = origs.find((o) => o.pid === mainPid) || origs[0]; m.main = true; rec.origs = origs; }
  if (keep) rec.einvoice_check = keep.einv_check; // F-35: Datei über 10 MB – Prüfung stammt aus der vollständigen Datei beim Hochladen
  else if (xml) rec.einvoice_check = einvCheck(xml);
  return rec;
}

/* ---------- Grundprüfung EN 16931 ---------- */
const EIN_TOL = 0.011;
const einR2 = (n) => Math.round(n * 100) / 100;
function einDateOk(v, cii) {
  const m = cii ? /^(\d{4})(\d{2})(\d{2})$/.exec(v) : /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
function einProfile(spec) {
  const s = String(spec || '').toLowerCase();
  if (/xrechnung/.test(s)) return 'XRechnung';
  if (/minimum/.test(s)) return 'MINIMUM';
  if (/basicwl/.test(s)) return 'BASIC WL';
  if (/extended/.test(s)) return 'EXTENDED';
  if (/:basic/.test(s)) return 'BASIC';
  if (/en16931/.test(s)) return 'EN 16931';
  return s ? 'unbekannt' : '';
}
/** Prüft eine E-Rechnung (XML-Text). Rückgabe { v, ok, profile, syntax, errors:[{r,m,n}], warnings:[…], rules, at } – wirft nie. */
function einvCheck(xmlText) {
  const errors = [], warnings = [];
  let rules = 0;
  const rule = (r, bad, m, n, o) => { rules++; if (bad) errors.push(n != null ? (o != null ? { r, m, n, o } : { r, m, n }) : { r, m }); };
  const hint = (r, bad, m) => { rules++; if (bad) warnings.push({ r, m }); };
  const out = (syntax, profile) => ({ v: EIN_CHECK_V, ok: !errors.length, profile, syntax, errors: errors.slice(0, 30), warnings, rules, at: nowIso() });
  let dom;
  try { dom = new DOMParser().parseFromString(String(xmlText || ''), 'application/xml'); } catch { dom = null; }
  if (!dom || dom.getElementsByTagName('parsererror').length || !dom.documentElement) { rule('XML', true, 'xml'); return out('', ''); }
  const root = dom.documentElement, num = (v) => (v === '' || v == null ? null : Number(v));
  const has = (el) => !!el;
  const amt = (els, cur) => { // Betrag in Rechnungswährung (CII kann TaxTotalAmount zweimal führen: Rechnungs- und Steuerwährung)
    const list = els.filter(Boolean); if (!list.length) return null;
    const pick = list.find((e) => !cur || !e.getAttribute('currencyID') || e.getAttribute('currencyID') === cur) || list[0];
    const v = Number(pick.textContent.trim()); return isNaN(v) ? null : v;
  };
  const near = (a, b) => a != null && b != null && Math.abs(einR2(a) - einR2(b)) <= EIN_TOL;
  if (root.localName === 'CrossIndustryInvoice') {
    const spec = xText(root, 'ExchangedDocumentContext', 'GuidelineSpecifiedDocumentContextParameter', 'ID');
    const profile = einProfile(spec);
    const doc = xFirst(root, 'ExchangedDocument'), tx = xFirst(root, 'SupplyChainTradeTransaction');
    const agr = xFirst(tx, 'ApplicableHeaderTradeAgreement'), set = xFirst(tx, 'ApplicableHeaderTradeSettlement');
    const seller = xFirst(agr, 'SellerTradeParty'), buyer = xFirst(agr, 'BuyerTradeParty');
    const cur = xText(set, 'InvoiceCurrencyCode');
    rule('BR-01', !spec, 'spec');
    rule('BR-02', !xText(doc, 'ID'), 'number');
    rule('BR-03', !einDateOk(xText(doc, 'IssueDateTime', 'DateTimeString'), true), 'date');
    rule('BR-04', !/^\d{2,3}$/.test(xText(doc, 'TypeCode')), 'type');
    rule('BR-05', !/^[A-Z]{3}$/.test(cur), 'currency');
    rule('BR-06', !xText(seller, 'Name'), 'sellerName');
    rule('BR-07', !xText(buyer, 'Name'), 'buyerName');
    if (profile === 'MINIMUM' || profile === 'BASIC WL') { rule('PROFIL', true, 'profileLow'); return out('CII', profile); }
    rule('BR-08', !has(xFirst(seller, 'PostalTradeAddress')), 'sellerAddr');
    rule('BR-09', !xText(seller, 'PostalTradeAddress', 'CountryID'), 'sellerCountry');
    rule('BR-10', !has(xFirst(buyer, 'PostalTradeAddress')), 'buyerAddr');
    rule('BR-11', !xText(buyer, 'PostalTradeAddress', 'CountryID'), 'buyerCountry');
    const lines = xPath(tx, 'IncludedSupplyChainTradeLineItem');
    rule('BR-16', !lines.length, 'lines');
    let badLines = 0, lineSum = 0;
    for (const li of lines) {
      const q = xFirst(li, 'SpecifiedLineTradeDelivery', 'BilledQuantity');
      const net = num(xText(li, 'SpecifiedLineTradeSettlement', 'SpecifiedTradeSettlementLineMonetarySummation', 'LineTotalAmount'));
      if (!xText(li, 'AssociatedDocumentLineDocument', 'LineID') || !q || !q.getAttribute('unitCode') || isNaN(Number(q.textContent)) || net == null || isNaN(net)
        || !xText(li, 'SpecifiedTradeProduct', 'Name') || num(xText(li, 'SpecifiedLineTradeAgreement', 'NetPriceProductTradePrice', 'ChargeAmount')) == null) badLines++;
      if (net != null && !isNaN(net)) lineSum += net;
    }
    rule('BR-21–26', badLines > 0, 'lineData', badLines);
    const sum = xFirst(set, 'SpecifiedTradeSettlementHeaderMonetarySummation');
    const T = { lines: num(xText(sum, 'LineTotalAmount')), allow: num(xText(sum, 'AllowanceTotalAmount')) || 0, charge: num(xText(sum, 'ChargeTotalAmount')) || 0,
      net: num(xText(sum, 'TaxBasisTotalAmount')), vat: amt(xPath(sum, 'TaxTotalAmount'), cur), gross: num(xText(sum, 'GrandTotalAmount')),
      prepaid: num(xText(sum, 'TotalPrepaidAmount')) || 0, round: num(xText(sum, 'RoundingAmount')) || 0, due: num(xText(sum, 'DuePayableAmount')) };
    const taxes = xPath(set, 'ApplicableTradeTax').map((x) => ({ cat: xText(x, 'CategoryCode'), rate: num(xText(x, 'RateApplicablePercent')), base: num(xText(x, 'BasisAmount')), vat: num(xText(x, 'CalculatedAmount')) }));
    const sellerVat = xPath(seller, 'SpecifiedTaxRegistration').some((r) => xText(r, 'ID')) || xPath(agr, 'SellerTaxRepresentativeTradeParty', 'SpecifiedTaxRegistration').some((r) => xText(r, 'ID'));
    einSums(rule, near, T, lines.length ? lineSum : null, taxes, sellerVat);
    if (profile === 'XRechnung') hint('BR-DE-15', !xText(agr, 'BuyerReference'), 'buyerRef');
    if (profile === 'unbekannt') hint('BR-01', true, 'specUnknown');
    return out('CII', profile);
  }
  if (root.localName === 'Invoice' || root.localName === 'CreditNote') {
    const cn = root.localName === 'CreditNote';
    const spec = xText(root, 'CustomizationID'), profile = einProfile(spec);
    const cur = xText(root, 'DocumentCurrencyCode');
    const sp = xFirst(root, 'AccountingSupplierParty', 'Party'), bp = xFirst(root, 'AccountingCustomerParty', 'Party');
    const pname = (p) => xText(p, 'PartyLegalEntity', 'RegistrationName') || xText(p, 'PartyName', 'Name');
    rule('BR-01', !spec, 'spec');
    rule('BR-02', !xText(root, 'ID'), 'number');
    rule('BR-03', !einDateOk(xText(root, 'IssueDate'), false), 'date');
    rule('BR-04', !/^\d{2,3}$/.test(xText(root, cn ? 'CreditNoteTypeCode' : 'InvoiceTypeCode')), 'type');
    rule('BR-05', !/^[A-Z]{3}$/.test(cur), 'currency');
    rule('BR-06', !pname(sp), 'sellerName');
    rule('BR-07', !pname(bp), 'buyerName');
    rule('BR-08', !has(xFirst(sp, 'PostalAddress')), 'sellerAddr');
    rule('BR-09', !xText(sp, 'PostalAddress', 'Country', 'IdentificationCode'), 'sellerCountry');
    rule('BR-10', !has(xFirst(bp, 'PostalAddress')), 'buyerAddr');
    rule('BR-11', !xText(bp, 'PostalAddress', 'Country', 'IdentificationCode'), 'buyerCountry');
    const lines = xPath(root, cn ? 'CreditNoteLine' : 'InvoiceLine');
    rule('BR-16', !lines.length, 'lines');
    let badLines = 0, lineSum = 0;
    for (const li of lines) {
      const q = xFirst(li, cn ? 'CreditedQuantity' : 'InvoicedQuantity'), net = num(xText(li, 'LineExtensionAmount'));
      if (!xText(li, 'ID') || !q || !q.getAttribute('unitCode') || isNaN(Number(q.textContent)) || net == null || isNaN(net) || !xText(li, 'Item', 'Name') || num(xText(li, 'Price', 'PriceAmount')) == null) badLines++;
      if (net != null && !isNaN(net)) lineSum += net;
    }
    rule('BR-21–26', badLines > 0, 'lineData', badLines);
    const tot = xFirst(root, 'LegalMonetaryTotal');
    const taxTotals = xPath(root, 'TaxTotal');
    const main = taxTotals.find((tt) => xPath(tt, 'TaxSubtotal').length) || taxTotals[0] || null;
    const T = { lines: num(xText(tot, 'LineExtensionAmount')), allow: num(xText(tot, 'AllowanceTotalAmount')) || 0, charge: num(xText(tot, 'ChargeTotalAmount')) || 0,
      net: num(xText(tot, 'TaxExclusiveAmount')), vat: amt(taxTotals.map((tt) => xFirst(tt, 'TaxAmount')), cur), gross: num(xText(tot, 'TaxInclusiveAmount')),
      prepaid: num(xText(tot, 'PrepaidAmount')) || 0, round: num(xText(tot, 'PayableRoundingAmount')) || 0, due: num(xText(tot, 'PayableAmount')) };
    const taxes = xPath(main, 'TaxSubtotal').map((x) => ({ cat: xText(x, 'TaxCategory', 'ID'), rate: num(xText(x, 'TaxCategory', 'Percent')), base: num(xText(x, 'TaxableAmount')), vat: num(xText(x, 'TaxAmount')) }));
    const sellerVat = xPath(sp, 'PartyTaxScheme').some((x) => xText(x, 'CompanyID')) || xPath(root, 'TaxRepresentativeParty', 'PartyTaxScheme').some((x) => xText(x, 'CompanyID'));
    einSums(rule, near, T, lines.length ? lineSum : null, taxes, sellerVat);
    if (profile === 'XRechnung') hint('BR-DE-15', !xText(root, 'BuyerReference'), 'buyerRef');
    if (profile === 'unbekannt') hint('BR-01', true, 'specUnknown');
    return out('UBL', profile);
  }
  rule('XML', true, 'xml');
  return out('', '');
}
/** Summen- und Steuerregeln (gleich für CII und UBL) */
function einSums(rule, near, T, lineSum, taxes, sellerVat) {
  rule('BR-12–15', T.lines == null || T.net == null || T.gross == null || T.due == null, 'totals');
  if (lineSum != null && T.lines != null) rule('BR-CO-10', !near(lineSum, T.lines), 'sumLines');
  if (T.lines != null && T.net != null) rule('BR-CO-13', !near(T.lines - T.allow + T.charge, T.net), 'sumNet');
  if (T.net != null && T.gross != null) rule('BR-CO-15', !near(T.net + (T.vat || 0), T.gross), 'sumGross');
  if (T.gross != null && T.due != null) rule('BR-CO-16', !near(T.gross - T.prepaid + T.round, T.due), 'sumDue');
  rule('BR-CO-18', !taxes.length, 'vatMissing');
  if (taxes.length) {
    const badCalc = taxes.filter((x) => x.rate != null && x.base != null && x.vat != null && !near(x.base * x.rate / 100, x.vat)).length;
    rule('BR-CO-17', badCalc > 0, 'vatCalc', badCalc, taxes.length); // F-10: „x von y Steuersätzen“
    if (T.vat != null) rule('BR-CO-14', !near(taxes.reduce((s, x) => s + (x.vat || 0), 0), T.vat), 'vatSum');
    if (taxes.some((x) => x.cat === 'S')) rule('BR-S-02', !sellerVat, 'sellerVat');
  }
}

/** Anzeige des Prüfergebnisses (im Beleg und in „E-Rechnung lesen“) */
function einvCheckCard(c, unsaved) {
  if (!c) return '';
  const prof = c.profile ? `<p class="small muted">${esc(t('ein.profile'))}: ${esc(c.profile === 'unbekannt' ? t('ein.profUnknown') : c.profile)}${c.syntax ? ` · ${esc(c.syntax)}` : ''}</p>` : '';
  const li = (x) => `<li><span class="mono small">${esc(x.r)}</span> ${esc(x.o ? t('hf.vatCalcOf', { n: x.n, o: x.o }) : t('ein.m_' + x.m, { n: x.n || 0 }))}</li>`;
  if (c.ok) {
    const hints = (c.warnings || []).length; // F-11: mit Hinweisen nicht „keine Mängel“ behaupten
    return `<div class="card"><h2>${ico(hints ? 'info' : 'check')} ${esc(t(hints ? 'hf.okHintT' : 'ein.okT'))}</h2><p class="small">${esc(hints ? t('hf.okHint', { n: c.rules }) : t('ein.ok', { n: c.rules }))}</p>${prof}
      ${c.warnings && c.warnings.length ? `<ul class="small">${c.warnings.map(li).join('')}</ul>` : ''}<p class="small muted">${esc(t('ein.note'))}</p></div>`;
  }
  return `<div class="card"><h2>${ico('info')} ${esc(t(einBadKey(c.errors.length), { n: c.errors.length }))}</h2>${prof}<ul class="small">${c.errors.concat(c.warnings || []).map(li).join('')}</ul>
    <p class="small">${esc(unsaved ? t('hf.badHintRead', { btn: t('web.erechTake') }) : t('ein.badHint'))}</p><p class="small muted">${esc(t('ein.note'))}</p></div>`;
}

/** Titel „n Mängel“ mit richtiger Einzahl/Mehrzahl (PL/RU: drei Formen) */
function einBadKey(n) {
  const l = typeof lang === 'string' ? lang : 'de', m10 = n % 10, m100 = n % 100;
  if (l === 'ru') return m10 === 1 && m100 !== 11 ? 'ein.badT1' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'ein.badT2' : 'ein.badT';
  if (l === 'pl') return n === 1 ? 'ein.badT1' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'ein.badT2' : 'ein.badT';
  return n === 1 ? 'ein.badT1' : 'ein.badT';
}

const EIN_TEXT = {
  de: { okT: 'E-Rechnung geprüft', ok: 'Grundprüfung nach EN 16931: keine Mängel gefunden ({{n}} Regeln geprüft).', badT: 'E-Rechnung: {{n}} Mängel gefunden', badT1: 'E-Rechnung: 1 Mangel gefunden',
    badHint: 'Die Rechnung ist trotzdem gespeichert. Bitten Sie den Absender um eine korrigierte E-Rechnung oder klären Sie es mit Ihrem Steuerbüro.',
    note: 'Grundprüfung der wichtigsten Regeln – keine vollständige amtliche Prüfung.', profile: 'Format', profUnknown: 'unbekannt',
    origT: 'Original-Datei', origDl: 'Original herunterladen', origFail: 'Die Original-Datei konnte nicht gespeichert werden. Die Rechnung ist trotzdem abgelegt.',
    origMissing: 'Original nicht vollständig lesbar – es wird die Kopie verwendet.', origTooBig: 'Die Original-Datei ist größer als 10 MB und wird nur als Kopie abgelegt.', oneOnly: 'Bitte jede E-Rechnung einzeln speichern.',
    m_xml: 'Die Datei ist keine lesbare E-Rechnung (XML fehlerhaft).', m_spec: 'Kennung des Rechnungsformats fehlt.', m_specUnknown: 'Unbekannte Formatkennung.',
    m_number: 'Rechnungsnummer fehlt.', m_date: 'Rechnungsdatum fehlt oder ist ungültig.', m_type: 'Rechnungsart fehlt.', m_currency: 'Währung fehlt oder ist ungültig.',
    m_sellerName: 'Name des Verkäufers fehlt.', m_buyerName: 'Name des Käufers fehlt.', m_sellerAddr: 'Anschrift des Verkäufers fehlt.', m_sellerCountry: 'Land des Verkäufers fehlt.',
    m_buyerAddr: 'Anschrift des Käufers fehlt.', m_buyerCountry: 'Land des Käufers fehlt.', m_lines: 'Keine Rechnungspositionen.', m_lineData: 'Unvollständige Positionen: {{n}} (Nummer, Menge, Einheit, Bezeichnung, Preis oder Betrag).',
    m_totals: 'Summenangaben fehlen.', m_sumLines: 'Summe der Positionen stimmt nicht.', m_sumNet: 'Nettosumme stimmt nicht (Positionen, Abzüge, Zuschläge).', m_sumGross: 'Bruttosumme stimmt nicht (Netto + Umsatzsteuer).',
    m_sumDue: 'Zahlbetrag stimmt nicht.', m_vatMissing: 'Aufschlüsselung der Umsatzsteuer fehlt.', m_vatCalc: 'Umsatzsteuer passt nicht zum Nettobetrag (Anzahl Steuersätze: {{n}}).',
    m_vatSum: 'Umsatzsteuer gesamt passt nicht zur Aufschlüsselung.', m_sellerVat: 'USt-IdNr. oder Steuernummer des Verkäufers fehlt.',
    m_profileLow: 'Format MINIMUM oder BASIC WL: enthält keine Positionen und erfüllt EN 16931 nicht vollständig.', m_buyerRef: 'Käuferreferenz (z. B. Leitweg-ID) fehlt – bei XRechnung vorgeschrieben.' },
  tr: { okT: 'E-fatura kontrol edildi', ok: 'EN 16931’e göre temel kontrol: eksik bulunmadı ({{n}} kural kontrol edildi).', badT: 'E-fatura: {{n}} eksik bulundu', badT1: 'E-fatura: 1 eksik bulundu',
    badHint: 'Fatura yine de kaydedildi. Gönderenden düzeltilmiş bir e-fatura isteyin veya mali müşavirinizle görüşün.',
    note: 'En önemli kuralların temel kontrolü – resmî tam kontrol değildir.', profile: 'Biçim', profUnknown: 'bilinmiyor',
    origT: 'Orijinal dosya', origDl: 'Orijinali indir', origFail: 'Orijinal dosya kaydedilemedi. Fatura yine de dosyalandı.',
    origMissing: 'Orijinal tam okunamadı – kopya kullanılıyor.', origTooBig: 'Orijinal dosya 10 MB’tan büyük, yalnızca kopya olarak saklanıyor.', oneOnly: 'Lütfen her e-faturayı ayrı kaydedin.',
    m_xml: 'Dosya okunabilir bir e-fatura değil (XML hatalı).', m_spec: 'Fatura biçiminin tanımı eksik.', m_specUnknown: 'Bilinmeyen biçim tanımı.',
    m_number: 'Fatura numarası eksik.', m_date: 'Fatura tarihi eksik veya geçersiz.', m_type: 'Fatura türü eksik.', m_currency: 'Para birimi eksik veya geçersiz.',
    m_sellerName: 'Satıcının adı eksik.', m_buyerName: 'Alıcının adı eksik.', m_sellerAddr: 'Satıcının adresi eksik.', m_sellerCountry: 'Satıcının ülkesi eksik.',
    m_buyerAddr: 'Alıcının adresi eksik.', m_buyerCountry: 'Alıcının ülkesi eksik.', m_lines: 'Fatura kalemi yok.', m_lineData: 'Tamamlanmamış kalemler: {{n}} (numara, miktar, birim, tanım, fiyat veya tutar).',
    m_totals: 'Toplam bilgileri eksik.', m_sumLines: 'Kalemlerin toplamı tutmuyor.', m_sumNet: 'Net toplam tutmuyor (kalemler, indirimler, ek ücretler).', m_sumGross: 'Brüt toplam tutmuyor (net + KDV).',
    m_sumDue: 'Ödenecek tutar tutmuyor.', m_vatMissing: 'KDV dökümü eksik.', m_vatCalc: '{{n}} KDV oranında vergi net tutarla uyuşmuyor.',
    m_vatSum: 'Toplam KDV dökümle uyuşmuyor.', m_sellerVat: 'Satıcının KDV numarası veya vergi numarası eksik.',
    m_profileLow: 'MINIMUM veya BASIC WL biçimi: kalem içermez ve EN 16931’i tam karşılamaz.', m_buyerRef: 'Alıcı referansı (ör. Leitweg-ID) eksik – XRechnung’da zorunlu.' },
  pl: { okT: 'E-faktura sprawdzona', ok: 'Kontrola podstawowa wg EN 16931: nie znaleziono braków (sprawdzono reguł: {{n}}).', badT: 'E-faktura: znaleziono {{n}} braków', badT1: 'E-faktura: znaleziono 1 brak', badT2: 'E-faktura: znaleziono {{n}} braki',
    badHint: 'Faktura i tak została zapisana. Proszę poprosić nadawcę o poprawioną e-fakturę lub wyjaśnić to z doradcą podatkowym.',
    note: 'Kontrola podstawowa najważniejszych reguł – nie pełna kontrola urzędowa.', profile: 'Typ formatu', profUnknown: 'nieznany',
    origT: 'Plik oryginalny', origDl: 'Pobierz oryginał', origFail: 'Nie udało się zapisać pliku oryginalnego. Faktura mimo to została odłożona.',
    origMissing: 'Oryginał nie jest w pełni czytelny – używana jest kopia.', origTooBig: 'Plik oryginalny ma ponad 10 MB i jest odkładany tylko jako kopia.', oneOnly: 'Proszę zapisywać każdą e-fakturę osobno.',
    m_xml: 'Plik nie jest czytelną e-fakturą (błędny XML).', m_spec: 'Brak identyfikatora formatu faktury.', m_specUnknown: 'Nieznany identyfikator formatu.',
    m_number: 'Brak numeru faktury.', m_date: 'Brak daty faktury lub data nieprawidłowa.', m_type: 'Brak rodzaju faktury.', m_currency: 'Brak waluty lub waluta nieprawidłowa.',
    m_sellerName: 'Brak nazwy sprzedawcy.', m_buyerName: 'Brak nazwy nabywcy.', m_sellerAddr: 'Brak adresu sprzedawcy.', m_sellerCountry: 'Brak kraju sprzedawcy.',
    m_buyerAddr: 'Brak adresu nabywcy.', m_buyerCountry: 'Brak kraju nabywcy.', m_lines: 'Brak pozycji faktury.', m_lineData: 'Niekompletne pozycje: {{n}} (numer, ilość, jednostka, nazwa, cena lub kwota).',
    m_totals: 'Brak sum.', m_sumLines: 'Suma pozycji się nie zgadza.', m_sumNet: 'Suma netto się nie zgadza (pozycje, rabaty, dopłaty).', m_sumGross: 'Suma brutto się nie zgadza (netto + VAT).',
    m_sumDue: 'Kwota do zapłaty się nie zgadza.', m_vatMissing: 'Brak zestawienia VAT.', m_vatCalc: 'VAT nie pasuje do kwoty netto przy stawkach: {{n}}.',
    m_vatSum: 'VAT łącznie nie pasuje do zestawienia.', m_sellerVat: 'Brak numeru VAT lub numeru podatkowego sprzedawcy.',
    m_profileLow: 'Format MINIMUM lub BASIC WL: bez pozycji, nie spełnia w pełni EN 16931.', m_buyerRef: 'Brak referencji nabywcy (np. Leitweg-ID) – wymagana w XRechnung.' },
  ru: { okT: 'Э-счёт проверен', ok: 'Базовая проверка по EN 16931: замечаний нет (проверено правил: {{n}}).', badT: 'Э-счёт: найдено {{n}} замечаний', badT1: 'Э-счёт: найдено {{n}} замечание', badT2: 'Э-счёт: найдено {{n}} замечания',
    badHint: 'Счёт всё равно сохранён. Попросите отправителя прислать исправленный э-счёт или уточните у налогового консультанта.',
    note: 'Базовая проверка важнейших правил – не полная официальная проверка.', profile: 'Формат', profUnknown: 'неизвестен',
    origT: 'Исходный файл', origDl: 'Скачать оригинал', origFail: 'Не удалось сохранить исходный файл. Счёт всё равно сохранён.',
    origMissing: 'Оригинал прочитан не полностью – используется копия.', origTooBig: 'Исходный файл больше 10 МБ и сохраняется только как копия.', oneOnly: 'Сохраняйте каждый э-счёт отдельно.',
    m_xml: 'Файл не является читаемым э-счётом (ошибка XML).', m_spec: 'Нет идентификатора формата счёта.', m_specUnknown: 'Неизвестный идентификатор формата.',
    m_number: 'Нет номера счёта.', m_date: 'Нет даты счёта или она неверна.', m_type: 'Нет вида счёта.', m_currency: 'Нет валюты или она неверна.',
    m_sellerName: 'Нет названия продавца.', m_buyerName: 'Нет названия покупателя.', m_sellerAddr: 'Нет адреса продавца.', m_sellerCountry: 'Нет страны продавца.',
    m_buyerAddr: 'Нет адреса покупателя.', m_buyerCountry: 'Нет страны покупателя.', m_lines: 'Нет позиций счёта.', m_lineData: 'Неполных позиций: {{n}} (номер, количество, единица, название, цена или сумма).',
    m_totals: 'Нет итоговых сумм.', m_sumLines: 'Сумма позиций не сходится.', m_sumNet: 'Сумма нетто не сходится (позиции, скидки, надбавки).', m_sumGross: 'Сумма брутто не сходится (нетто + НДС).',
    m_sumDue: 'Сумма к оплате не сходится.', m_vatMissing: 'Нет расшифровки НДС.', m_vatCalc: 'НДС не соответствует сумме нетто (ставок: {{n}}).',
    m_vatSum: 'Итоговый НДС не соответствует расшифровке.', m_sellerVat: 'Нет номера НДС или налогового номера продавца.',
    m_profileLow: 'Формат MINIMUM или BASIC WL: без позиций, EN 16931 выполняется не полностью.', m_buyerRef: 'Нет референса покупателя (напр. Leitweg-ID) – обязателен в XRechnung.' },
  ar: { okT: 'تم فحص الفاتورة الإلكترونية', ok: 'فحص أساسي وفق EN 16931: لم يُعثر على نواقص (القواعد التي تم فحصها: {{n}}).', badT: 'الفاتورة الإلكترونية: النواقص التي تم العثور عليها: {{n}}', badT1: 'الفاتورة الإلكترونية: تم العثور على نقص واحد',
    badHint: 'تم حفظ الفاتورة رغم ذلك. اطلب من المرسل فاتورة إلكترونية مصححة أو استوضح الأمر مع مكتب الاستشارات الضريبية.',
    note: 'فحص أساسي لأهم القواعد – ليس فحصًا رسميًا كاملًا.', profile: 'الصيغة', profUnknown: 'غير معروفة',
    origT: 'الملف الأصلي', origDl: 'تنزيل الأصل', origFail: 'تعذّر حفظ الملف الأصلي. تم حفظ الفاتورة رغم ذلك.',
    origMissing: 'الأصل غير مقروء بالكامل – تُستخدم النسخة.', origTooBig: 'الملف الأصلي أكبر من 10 ميغابايت ويُحفظ كنسخة فقط.', oneOnly: 'يرجى حفظ كل فاتورة إلكترونية على حدة.',
    m_xml: 'الملف ليس فاتورة إلكترونية مقروءة (خطأ في XML).', m_spec: 'معرّف صيغة الفاتورة مفقود.', m_specUnknown: 'معرّف صيغة غير معروف.',
    m_number: 'رقم الفاتورة مفقود.', m_date: 'تاريخ الفاتورة مفقود أو غير صالح.', m_type: 'نوع الفاتورة مفقود.', m_currency: 'العملة مفقودة أو غير صالحة.',
    m_sellerName: 'اسم البائع مفقود.', m_buyerName: 'اسم المشتري مفقود.', m_sellerAddr: 'عنوان البائع مفقود.', m_sellerCountry: 'بلد البائع مفقود.',
    m_buyerAddr: 'عنوان المشتري مفقود.', m_buyerCountry: 'بلد المشتري مفقود.', m_lines: 'لا توجد بنود في الفاتورة.', m_lineData: 'بنود غير مكتملة: {{n}} (الرقم، الكمية، الوحدة، الوصف، السعر أو المبلغ).',
    m_totals: 'بيانات المجاميع مفقودة.', m_sumLines: 'مجموع البنود غير صحيح.', m_sumNet: 'المجموع الصافي غير صحيح (البنود، الخصومات، الإضافات).', m_sumGross: 'المجموع الإجمالي غير صحيح (الصافي + ضريبة القيمة المضافة).',
    m_sumDue: 'المبلغ المستحق غير صحيح.', m_vatMissing: 'تفصيل ضريبة القيمة المضافة مفقود.', m_vatCalc: 'الضريبة لا تتطابق مع المبلغ الصافي (عدد نسب الضريبة: {{n}}).',
    m_vatSum: 'إجمالي الضريبة لا يطابق التفصيل.', m_sellerVat: 'رقم ضريبة القيمة المضافة أو الرقم الضريبي للبائع مفقود.',
    m_profileLow: 'صيغة MINIMUM أو BASIC WL: لا تحتوي على بنود ولا تستوفي EN 16931 بالكامل.', m_buyerRef: 'مرجع المشتري (مثل Leitweg-ID) مفقود – إلزامي في XRechnung.' },
  ro: { okT: 'Factură electronică verificată', ok: 'Verificare de bază conform EN 16931: nicio lipsă găsită (reguli verificate: {{n}}).', badT: 'Factură electronică: lipsuri găsite: {{n}}', badT1: 'Factură electronică: 1 lipsă găsită',
    badHint: 'Factura a fost totuși salvată. Cereți expeditorului o factură electronică corectată sau clarificați cu biroul de contabilitate.',
    note: 'Verificare de bază a celor mai importante reguli – nu o verificare oficială completă.', profile: 'Formatul', profUnknown: 'necunoscut',
    origT: 'Fișierul original', origDl: 'Descarcă originalul', origFail: 'Fișierul original nu a putut fi salvat. Factura a fost totuși pusă la dosar.',
    origMissing: 'Originalul nu poate fi citit complet – se folosește copia.', origTooBig: 'Fișierul original depășește 10 MB și este păstrat doar ca o copie.', oneOnly: 'Salvați fiecare factură electronică separat.',
    m_xml: 'Fișierul nu este o factură electronică lizibilă (XML greșit).', m_spec: 'Lipsește identificatorul formatului facturii.', m_specUnknown: 'Identificator de format necunoscut.',
    m_number: 'Lipsește numărul facturii.', m_date: 'Data facturii lipsește sau nu este validă.', m_type: 'Lipsește tipul facturii.', m_currency: 'Moneda lipsește sau nu este validă.',
    m_sellerName: 'Lipsește numele vânzătorului.', m_buyerName: 'Lipsește numele cumpărătorului.', m_sellerAddr: 'Lipsește adresa vânzătorului.', m_sellerCountry: 'Lipsește țara vânzătorului.',
    m_buyerAddr: 'Lipsește adresa cumpărătorului.', m_buyerCountry: 'Lipsește țara cumpărătorului.', m_lines: 'Nicio poziție în factură.', m_lineData: 'Poziții incomplete: {{n}} (număr, cantitate, unitate, denumire, preț sau sumă).',
    m_totals: 'Lipsesc totalurile.', m_sumLines: 'Suma pozițiilor nu se potrivește.', m_sumNet: 'Totalul net nu se potrivește (poziții, reduceri, suplimente).', m_sumGross: 'Totalul brut nu se potrivește (net + TVA).',
    m_sumDue: 'Suma de plată nu se potrivește.', m_vatMissing: 'Lipsește defalcarea TVA.', m_vatCalc: 'TVA nu se potrivește cu suma netă (număr de cote de TVA: {{n}}).',
    m_vatSum: 'TVA total nu se potrivește cu defalcarea.', m_sellerVat: 'Lipsește codul de TVA sau codul fiscal al vânzătorului.',
    m_profileLow: 'Format MINIMUM sau BASIC WL: fără poziții, nu îndeplinește complet EN 16931.', m_buyerRef: 'Lipsește referința cumpărătorului (de ex. Leitweg-ID) – obligatorie la XRechnung.' },
};
for (const l of Object.keys(EIN_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].ein = Object.assign({}, I18N[l].ein || {}, EIN_TEXT[l]); }
if (!ICON.check) ICON.check = '<path d="M20 6 9 17l-5-5"/>';
