
/* ---------- Nachtest 24.12.2026: Texte in 6 Sprachen und Startkachel ohne KI-Werbung (F-58) ---------- */
const NT_TEXT = {
  de: { invHave: 'Schon im Inventar: {{name}}. Der Beleg wurde dort zugeordnet.', dupT: 'Möglicherweise doppelt', dupQ: '{{name}} steht schon einmal im Inventar ({{info}}). Ist es derselbe Gegenstand?', dupSame: 'Derselbe Gegenstand', dupTwo: 'Zwei Gegenstände', dupMerged: 'Zu einem Gegenstand zusammengeführt.', dupKept: 'Beide Gegenstände bleiben im Inventar.', pcRoot: 'Hauptordner des Laufwerks', unmark: 'Markierung entfernen', unmarkQ: 'Markierung wirklich entfernen? Der Beleg gilt dann wieder als nicht übergeben. Beim Empfänger ändert sich dadurch nichts.', unmarkPcQ: 'Markierung wirklich entfernen? Die Datei auf Ihrem PC bleibt erhalten.', unmarked: 'Markierung entfernt.', reply2: 'Kostet 2 KI-Auswertungen: eine für die Rückfragen, eine für den Entwurf.', reply1: 'Kostet 1 KI-Auswertung.', scanNoAi: 'Foto aufnehmen oder Datei wählen und sicher ablegen' },
  tr: { invHave: 'Zaten envanterde: {{name}}. Belge oraya bağlandı.', dupT: 'Mükerrer olabilir', dupQ: '{{name}} envanterde zaten bir kez var ({{info}}). Aynı eşya mı?', dupSame: 'Aynı eşya', dupTwo: 'İki ayrı eşya', dupMerged: 'Tek eşya olarak birleştirildi.', dupKept: 'İki eşya da envanterde kalıyor.', pcRoot: 'Sürücünün ana klasörü', unmark: 'İşareti kaldır', unmarkQ: 'İşaret gerçekten kaldırılsın mı? Belge yeniden teslim edilmemiş sayılır. Alıcı tarafında hiçbir şey değişmez.', unmarkPcQ: 'İşaret gerçekten kaldırılsın mı? Bilgisayarınızdaki dosya kalır.', unmarked: 'İşaret kaldırıldı.', reply2: '2 yapay zekâ değerlendirmesi kullanır: biri sorular, biri taslak için.', reply1: '1 yapay zekâ değerlendirmesi kullanır.', scanNoAi: 'Fotoğraf çekin veya dosya seçin ve güvenle saklayın' },
  pl: { invHave: 'Już w inwentarzu: {{name}}. Dokument został tam przypisany.', dupT: 'Możliwy duplikat', dupQ: '{{name}} jest już w inwentarzu ({{info}}). Czy to ten sam przedmiot?', dupSame: 'Ten sam przedmiot', dupTwo: 'Dwa przedmioty', dupMerged: 'Połączono w jeden przedmiot.', dupKept: 'Oba przedmioty pozostają w inwentarzu.', pcRoot: 'Główny folder dysku', unmark: 'Usuń oznaczenie', unmarkQ: 'Na pewno usunąć oznaczenie? Dokument będzie znów uznany za nieprzekazany. U odbiorcy nic się nie zmieni.', unmarkPcQ: 'Na pewno usunąć oznaczenie? Plik na komputerze pozostanie.', unmarked: 'Oznaczenie usunięto.', reply2: 'Zużywa 2 analizy AI: jedną na pytania, jedną na projekt pisma.', reply1: 'Zużywa 1 analizę AI.', scanNoAi: 'Zrób zdjęcie lub wybierz plik i bezpiecznie go odłóż' },
  ru: { invHave: 'Уже в инвентаре: {{name}}. Документ привязан к этому предмету.', dupT: 'Возможен повтор', dupQ: '{{name}} уже есть в инвентаре ({{info}}). Это тот же предмет?', dupSame: 'Тот же предмет', dupTwo: 'Два предмета', dupMerged: 'Объединено в один предмет.', dupKept: 'Оба предмета остаются в инвентаре.', pcRoot: 'Корневая папка диска', unmark: 'Снять отметку', unmarkQ: 'Действительно снять отметку? Документ снова будет считаться непереданным. У получателя ничего не изменится.', unmarkPcQ: 'Действительно снять отметку? Файл на вашем компьютере останется.', unmarked: 'Отметка снята.', reply2: 'Расходует 2 ИИ-анализа: один на вопросы, один на черновик.', reply1: 'Расходует 1 ИИ-анализ.', scanNoAi: 'Сделайте фото или выберите файл и надёжно сохраните' },
  ar: { invHave: 'موجود في الجرد بالفعل: {{name}}. رُبط المستند به.', dupT: 'قد يكون مكررًا', dupQ: '{{name}} موجود في الجرد بالفعل ({{info}}). هل هو العنصر نفسه؟', dupSame: 'العنصر نفسه', dupTwo: 'عنصران مختلفان', dupMerged: 'دُمجا في عنصر واحد.', dupKept: 'يبقى العنصران في الجرد.', pcRoot: 'المجلد الرئيسي للقرص', unmark: 'إزالة العلامة', unmarkQ: 'هل تريد فعلًا إزالة العلامة؟ سيُعدّ المستند غير مُسلَّم من جديد. لا يتغير شيء لدى المستلم.', unmarkPcQ: 'هل تريد فعلًا إزالة العلامة؟ يبقى الملف على حاسوبك.', unmarked: 'أُزيلت العلامة.', reply2: 'يستهلك تحليلين بالذكاء الاصطناعي: واحدًا للأسئلة وواحدًا للمسودة.', reply1: 'يستهلك تحليلًا واحدًا بالذكاء الاصطناعي.', scanNoAi: 'التقط صورة أو اختر ملفًا واحفظه بأمان' },
  ro: { invHave: 'Deja în inventar: {{name}}. Documentul a fost asociat acolo.', dupT: 'Posibil dublat', dupQ: '{{name}} există deja în inventar ({{info}}). Este același obiect?', dupSame: 'Același obiect', dupTwo: 'Două obiecte', dupMerged: 'Unite într-un singur obiect.', dupKept: 'Ambele obiecte rămân în inventar.', pcRoot: 'Folderul principal al unității', unmark: 'Eliminați marcajul', unmarkQ: 'Sigur eliminați marcajul? Documentul va fi considerat din nou nepredat. La destinatar nu se schimbă nimic.', unmarkPcQ: 'Sigur eliminați marcajul? Fișierul de pe calculatorul dumneavoastră rămâne.', unmarked: 'Marcaj eliminat.', reply2: 'Consumă 2 analize AI: una pentru întrebări, una pentru ciornă.', reply1: 'Consumă 1 analiză AI.', scanNoAi: 'Faceți o fotografie sau alegeți un fișier și păstrați-l în siguranță' },
};
for (const l of Object.keys(NT_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].nt = Object.assign({}, I18N[l].nt || {}, NT_TEXT[l]); }
{
  const orig = VIEWS.home.render;
  VIEWS.home.render = function () {
    const h = orig.apply(this, arguments), q = KH() ? ktoAiQuota() : null;
    return q && q.left <= 0 ? h.split(esc(t('web.uiScanHeroSub'))).join(esc(t('nt.scanNoAi'))) : h;
  };
}

/* ---------- Inventar: Meldung passend zum Ergebnis, Rückfrage bei möglichem Doppel (Nachtest 2, 24.12.2026) ---------- */
function invResult(st) {
  const have = (st.linked || []).length ? t('nt.invHave', { name: [...new Set(st.linked)].slice(0, 3).join(', ') }) : '';
  return [st.added ? t('ir.done', { n: st.added }) : '', have].filter(Boolean).join(' ') || t('hf.invNone');
}
const invDupTwin = (a) => (a && a.dup_of && S.assets.find((x) => x.id === a.dup_of && x.id !== a.id)) || null;
function invDupCards(list) {
  if (ktoRO()) return '';
  return list.filter(invDupTwin).slice(0, 10).map((a) => {
    const w = invDupTwin(a), doc = (w.doc_ids || []).map(getDoc).find(Boolean);
    const info = [w.supplier, w.purchase_date ? fmtDate(w.purchase_date) : '', doc ? doc.title : ''].filter(Boolean).join(' · ') || '–';
    return `<div class="card invdup"><h2>${ico('info')} ${esc(t('nt.dupT'))}</h2><p style="overflow-wrap:anywhere">${esc(t('nt.dupQ', { name: a.name, info }))}</p>
      <div class="grid2"><button class="btn sm sec" data-a="ntDupTwo" data-v="${esc(a.id)}">${esc(t('nt.dupTwo'))}</button><button class="btn sm sec" data-a="ntDupSame" data-v="${esc(a.id)}">${esc(t('nt.dupSame'))}</button></div></div>`;
  }).join('');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a="ntDupTwo"],[data-a="ntDupSame"]'); if (!b || b.disabled) return;
  const a = S.assets.find((x) => x.id === b.dataset.v), w = invDupTwin(a); if (!a) return;
  b.disabled = true;
  guard(async () => {
    if (b.dataset.a === 'ntDupTwo' || !w) { upsertLocal('assets', await saveVersioned('assets', Object.assign({}, a, { dup_of: null }))); toast(t('nt.dupKept')); return render(); }
    const p = { doc_ids: [...new Set((w.doc_ids || []).concat(a.doc_ids || []))], electrical: !!(w.electrical || a.electrical) };
    for (const k of ['manufacturer', 'model', 'serial_number', 'unit_price_net', 'unit_price_gross', 'warranty_until', 'location', 'notes']) if ((w[k] == null || w[k] === '') && a[k]) p[k] = a[k];
    upsertLocal('assets', await saveVersioned('assets', Object.assign({}, w, p), 'Beleg')); // erst sichern, dann den doppelten Eintrag entfernen
    await store.del('assets', a.id); S.assets = S.assets.filter((x) => x.id !== a.id);
    toast(t('nt.dupMerged')); render();
  }).finally(() => { b.disabled = false; });
});
