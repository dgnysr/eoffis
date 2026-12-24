
/* ---------- Inventar-Vorschlag bei E-Rechnungen ohne KI (Dogan 24.12.2026) ----------
   Feste Regeln über die Positionen der E-Rechnung (Name, Menge, Einheit, Einzelpreis). Die App schlägt nur vor, der Nutzer hakt an.
   Reihenfolge: (1) Zeit-/Verbrauchseinheiten und Wörter für Leistungen, Verbrauchsmaterial und Zubehör schließen aus,
   (2) Gerätewörter ab 20 € netto je Stück → Vorschlag mit Häkchen, (3) sonst Stückware ab 250 € netto → Vorschlag ohne Häkchen
   (250 € = Grenze, unter der Anschaffungen nicht einzeln verzeichnet werden müssen). In Handelsbetrieben entfällt (3): dort ist teure Stückware meist Verkaufsware.
   Die KI prüft nur auf Knopfdruck. */
const IR_TEXT = {
  de: { t: 'Das könnte in Ihr Inventar gehören', h: 'Bitte haken Sie an, was Ihr Betrieb selbst nutzt. Ware zum Weiterverkauf gehört nicht ins Inventar.', take: 'Ins Inventar übernehmen', no: 'Nicht übernehmen', ai: 'Nicht sicher? Mit KI prüfen (1 KI-Auswertung)', aiOnly: 'Mit KI auf Anschaffungen prüfen (1 KI-Auswertung)', none: 'Bitte haken Sie mindestens einen Gegenstand an.', done: 'Ins Inventar übernommen: {{n}}', skipped: 'Nichts ins Inventar übernommen.', each: '{{p}} netto je Stück' },
  tr: { t: 'Bunlar envanterinize ait olabilir', h: 'Lütfen işletmenizin kendisinin kullandığı eşyaları işaretleyin. Satılacak mallar envantere girmez.', take: 'Envantere ekle', no: 'Ekleme', ai: 'Emin değil misiniz? Yapay zekâ ile kontrol et (1 değerlendirme)', aiOnly: 'Satın alınan eşyaları yapay zekâ ile kontrol et (1 değerlendirme)', none: 'Lütfen en az bir eşya işaretleyin.', done: 'Envantere eklendi: {{n}}', skipped: 'Envantere hiçbir şey eklenmedi.', each: 'adet başına net {{p}}' },
  pl: { t: 'To może należeć do inwentarza', h: 'Proszę zaznaczyć to, czego firma sama używa. Towar na sprzedaż nie należy do inwentarza.', take: 'Dodaj do inwentarza', no: 'Nie dodawaj', ai: 'Brak pewności? Sprawdź z AI (1 analiza AI)', aiOnly: 'Sprawdź zakupy z AI (1 analiza AI)', none: 'Proszę zaznaczyć co najmniej jeden przedmiot.', done: 'Dodano do inwentarza: {{n}}', skipped: 'Nic nie dodano do inwentarza.', each: '{{p}} netto za sztukę' },
  ru: { t: 'Это может относиться к вашему инвентарю', h: 'Отметьте то, чем предприятие пользуется само. Товар для перепродажи в инвентарь не входит.', take: 'Добавить в инвентарь', no: 'Не добавлять', ai: 'Не уверены? Проверить с ИИ (1 ИИ-анализ)', aiOnly: 'Проверить покупки с ИИ (1 ИИ-анализ)', none: 'Отметьте хотя бы один предмет.', done: 'Добавлено в инвентарь: {{n}}', skipped: 'В инвентарь ничего не добавлено.', each: '{{p}} нетто за штуку' },
  ar: { t: 'قد يكون هذا من جرد منشأتك', h: 'يرجى تحديد ما تستخدمه منشأتك بنفسها. البضائع المعدّة للبيع لا تدخل في الجرد.', take: 'إضافة إلى الجرد', no: 'عدم الإضافة', ai: 'لست متأكدًا؟ افحص بالذكاء الاصطناعي (تحليل واحد)', aiOnly: 'فحص المشتريات بالذكاء الاصطناعي (تحليل واحد)', none: 'يرجى تحديد عنصر واحد على الأقل.', done: 'أُضيف إلى الجرد: {{n}}', skipped: 'لم يُضف شيء إلى الجرد.', each: '{{p}} صافي للقطعة' },
  ro: { t: 'Acestea ar putea aparține inventarului', h: 'Vă rugăm să bifați ceea ce folosește firma dumneavoastră. Marfa pentru revânzare nu intră în inventar.', take: 'Adăugați în inventar', no: 'Nu adăugați', ai: 'Nu sunteți sigur? Verificați cu AI (1 analiză AI)', aiOnly: 'Verificați achizițiile cu AI (1 analiză AI)', none: 'Vă rugăm să bifați cel puțin un obiect.', done: 'Adăugate în inventar: {{n}}', skipped: 'Nu s-a adăugat nimic în inventar.', each: '{{p}} net pe bucată' },
};
for (const l of Object.keys(IR_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].ir = Object.assign({}, I18N[l].ir || {}, IR_TEXT[l]); }

const IR_MIN = 250, IR_MIN_WORD = 20;
// Einheiten (UN/ECE Rec. 20): Stück, Packung, Satz, Paar, Pauschale … dürfen; alles andere (Stunden, Tage, Monate, kWh, kg, m², Liter …) ist kein Gegenstand
const IR_UNITS = new Set(['', 'C62', 'H87', 'EA', 'PCE', 'PCB', 'ST', 'STK', 'NAR', 'NPR', 'PR', 'SET', 'KT', 'XPP', 'XPK', 'XBX', 'XCT', 'XUN', 'ZZ', 'LS', 'E48']);
// Wörter ohne Umlaute/klein (baNorm). Leistungen: irgendwo im Wort; Verbrauchsmaterial/Zubehör: am Wortende („Druckerpatrone“, nicht „Patronendrucker“)
const IR_NO_ANY = /miete|mietung|leasing|leihgebuhr|wartung|reparatur|instandsetzung|installation|montage(?!platte)|einrichtungsservice|dienstleistung|beratung|schulung|versand|fracht|porto|lizenz|abonnement|hosting|gebuhr|pauschale|versicherung|garantieverlangerung|anzahlung|abschlag|rabatt|gutschein|entsorgung|reinigungsmittel|ersatzteil|zubehor/;
const IR_NO_END = /(patrone|toner|tinte|trommel|papier|etikett|bonrolle|kassenrolle|farbband|tasche|hulle|cover|folie|kabel|adapter|ladegerat|netzteil|akku|batterie|leuchtmittel|gluhbirne|filter|beutel|(?<!hochdruck|luft|dampf)reiniger|spray|schmierstoff|ol|schraube|dubel|nagel|stift|kugelschreiber|ordner|heft|buch|zeitschrift|kissen|bezug|decke|tuch|handschuh|kleidung|schuh|bohrer|sageblatt|(?<!fest)platte|halterung|wandhalter|schutzglas|kapsel|strom|gas|arbeit|stunde|service|support|tarif|vertrag|lieferung|transport(?!er)|anfahrt|update|software|app)(e|en|er|n|s|es)?$/;
const IR_WORDS = [
  ['it', 1, /(laptop|notebook|computer|macbook|imac|thinkpad|chromebook|ipad|tablet|smartphone|iphone|handy|drucker|multifunktionsgerat|scanner|monitor|bildschirm|beamer|projektor|server|router|festplatte|kamera|webcam|headset|telefon|telefonanlage|fernseher|smartwatch|dockingstation|aktenvernichter|workstation)(e|en|er|n|s)?$|^(pc|minipc|tv|nas)s?$/],
  ['kasse', 1, /(registrierkasse|ladenkasse|kassensystem|kassenschublade|bondrucker|kartenterminal|ecterminal|zahlungsterminal|waage|geldzahler|geldzahlmaschine|kassenterminal)(e|en|n|s)?$|^kassen?$/],
  ['fahrzeug', 0, /(lieferwagen|transporter|pkw|lkw|gabelstapler|hubwagen|fahrrad|lastenrad|ebike|eroller|elektroroller|motorroller|autoanhanger|pkwanhanger)(e|en|er|n|s)?$/],
  ['maschine', 1, /(maschine|kompressor|generator|stromerzeuger|hochdruckreiniger|dampfreiniger|mahroboter|rasenmaher|laubblaser)(e|en|n|s)?$/],
  ['werkzeug', 1, /(akkuschrauber|schlagschrauber|bohrhammer|winkelschleifer|kreissage|stichsage|kettensage|lotkolben|lotstation|schweissgerat|haarschneider|tondeuse|trimmer)(e|en|n|s)?$/],
  ['werkzeug', 0, /(werkzeugkoffer|werkzeugkasten|haarschere|friseurschere|schraubstock|leiter|stehleiter|werkzeugsatz|werkzeugset)(e|en|n|s)?$/],
  ['moebel', 0, /(stuhl|sessel|sofa|hocker|regal|schrank|kommode|vitrine|theke|tresen|werkbank|sitzbank|hobelbank|garderobe|rollcontainer|behandlungsliege|massageliege|kosmetikliege|tresor|geldschrank|schreibtisch|esstisch|stehtisch|arbeitstisch|couchtisch|bistrotisch|besprechungstisch|konferenztisch|werktisch|verkaufstisch|beistelltisch|kuchentisch|frisiertisch|manikuretisch|gartentisch)(e|en|er|n|s)?$|^tische?$/],
  ['geraet', 1, /(gerat|kuhlschrank|gefrierschrank|gefriertruhe|kuhltruhe|kuhlvitrine|ofen|backofen|mikrowelle|herd|fritteuse|grill|staubsauger|saugroboter|wasserkocher|mixer|toaster|fohn|haartrockner|trockenhaube|ventilator|luftreiniger|klimaanlage|heizlufter|autoklav|sterilisator|ultraschallbad|dunstabzugshaube|kaffeeautomat|kaffeevollautomat|vollautomat|alarmanlage|trockner|zapfanlage)(e|en|er|n|s)?$/],
];
const irTrade = () => { const l = ((S.profile && S.profile.duty_setup && S.profile.duty_setup.industries) || []).concat((S.profile && S.profile.industry) || []); return l.some((x) => x === 'einzelhandel' || x === 'juwelier'); };
/** Positionen → Vorschläge [{ name, category, electrical, quantity, unit_price_net, on }] */
function invRules(e, trade) {
  const out = [];
  for (const l of (e && e.lines) || []) {
    const name = baStr(l.name, 120), qty = l.qty == null ? 1 : Number(l.qty);
    if (!name || !(qty > 0) || !IR_UNITS.has(String(l.unit || '').toUpperCase())) continue;
    // Preis je Stück aus dem Positionsbetrag (nach Rabatt, unabhängig von „Preis je 100“); sonst der Einzelpreis
    const each = l.net != null && isFinite(l.net) ? l.net / qty : Number(l.price) || 0;
    if (!(each > 0) || !Number.isInteger(qty) || qty > 9999) continue;
    // „E-Bike“, „Mini-PC“ → ein Wort; bei „Schreibtisch-Stuhl“ zählen auch die Teile
    const words = [...new Set(baNorm(name).split(' ').concat(baNorm(name.replace(/(\p{L})-(?=\p{L})/gu, '$1')).split(' ')))].filter(Boolean);
    // „für …“/„mit …“/„inkl. …“ nennt nur Zubehör oder Zweck: „Tasche für Laptop“, „Laptop mit Netzteil“
    const cut = baNorm(name.replace(/\s(für|fuer|for|mit|with|inkl\.?|inklusive|ohne|zu|zum|zur)\s[\s\S]*$/i, '')).split(' ');
    const head = words.filter((w) => cut.some((c) => c === w || w.includes(c)));
    if (cut.some((w) => IR_NO_ANY.test(w))) continue;
    if (cut.some((w) => IR_NO_END.test(w))) continue;
    const hit = IR_WORDS.find(([, , re]) => head.some((w) => re.test(w)));
    if (hit ? each < IR_MIN_WORD : trade || each < IR_MIN) continue;
    const x = { name, category: hit ? hit[0] : 'sonstiges', electrical: !!(hit && hit[1]), quantity: qty, unit_price_net: Math.round(each * 100) / 100, on: !!hit && qty <= 10 };
    const same = out.find((o) => baNorm(o.name) === baNorm(name));
    if (same && same.unit_price_net === x.unit_price_net) { same.quantity += qty; continue; }
    if (same) x.name = `${name} (${out.filter((o) => baNorm(o.name).startsWith(baNorm(name))).length + 1})`;
    out.push(x); if (out.length >= 30) break;
  }
  return out;
}
const invRulesOf = (d) => invRules(d.einvoice, irTrade()).map((x) => (d.einvoice.currency && d.einvoice.currency !== 'EUR' ? Object.assign(x, { unit_price_net: null, foreign: true }) : x)); // Inventar rechnet nur in Euro
const irOpen = (d) => !!(d && d.einvoice && !d.inv_checked && !d.archived && accTypeOf(d) !== 'gutschrift' && !ktoRO());
S.irSel = {};
const irSel = (d, list) => S.irSel[d.id] || (S.irSel[d.id] = new Set(list.map((x, i) => (x.on ? i : -1)).filter((i) => i >= 0)));
/** Karte oben am Beleg (Vorschlag) bzw. kleiner Knopf unten (nichts gefunden) */
function invRuleCard(d) {
  if (!irOpen(d)) return { top: '', end: '' };
  const list = invRulesOf(d), busy = S.invEinBusy === d.id;
  const ai = !S.sample || !invDocText(d).trim() ? '' : (txt) => `<button class="btn sm ghost" data-a="hfInvCheck" data-v="${esc(d.id)}">${ico('spark')}${esc(txt)}</button>`;
  if (busy) return { top: `<div class="card" id="invEin">${busyCard(t('web.thinking'))}</div>`, end: '' };
  if (!list.length) return { top: '', end: ai ? `<div class="card" id="invEin">${ai(t('ir.aiOnly'))}</div>` : '' };
  const sel = irSel(d, list);
  return { end: '', top: `<div class="card" id="invEin"><h2>${ico('box')} ${esc(t('ir.t'))}</h2><p class="small muted">${esc(t('ir.h'))}</p>
    ${list.map((x, i) => `<label class="check" style="display:flex;gap:10px;align-items:flex-start;margin:8px 0"><input type="checkbox" data-a="irSel" data-id="${esc(d.id)}" data-v="${i}" ${sel.has(i) ? 'checked' : ''} style="margin-top:3px;flex:none"><span style="min-width:0;overflow-wrap:anywhere">${esc((x.quantity > 1 ? x.quantity + ' × ' : '') + x.name)}${x.unit_price_net == null ? '' : `<br><span class="small muted">${esc(t('ir.each', { p: money(x.unit_price_net) }))}</span>`}</span></label>`).join('')}
    <button class="btn" data-a="irTake" data-v="${esc(d.id)}">${esc(t('ir.take'))}</button><button class="btn sec" data-a="irNo" data-v="${esc(d.id)}">${esc(t('ir.no'))}</button>${ai ? ai(t('ir.ai')) : ''}</div>` };
}
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a]'); if (!a || a.disabled || !/^ir[A-Z]/.test(a.dataset.a)) return;
  const d = getDoc(a.dataset.a === 'irSel' ? a.dataset.id : a.dataset.v); if (!d) return;
  const list = invRulesOf(d), sel = irSel(d, list);
  switch (a.dataset.a) {
    case 'irSel': if (a.checked) sel.add(+a.dataset.v); else sel.delete(+a.dataset.v); return;
    case 'irTake': {
      const take = list.filter((_, i) => sel.has(i)); if (!take.length) return toast(t('ir.none'));
      return guard(async () => { a.disabled = true; try { await invApply(d, take); } finally { a.disabled = false; } delete S.irSel[d.id]; toast(t('ir.done', { n: take.length })); render(); });
    }
    case 'irNo': return guard(async () => { await persistDoc(d, { inv_checked: nowIso() }); delete S.irSel[d.id]; toast(t('ir.skipped')); render(); });
  }
});
