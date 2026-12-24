
/* ---------- Nachtest 24.12.2026: Texte in 6 Sprachen und Startkachel ohne KI-Werbung (F-58) ---------- */
const NT_TEXT = {
  de: { pcRoot: 'Hauptordner des Laufwerks', unmark: 'Markierung entfernen', unmarkQ: 'Markierung wirklich entfernen? Der Beleg gilt dann wieder als nicht übergeben. Beim Empfänger ändert sich dadurch nichts.', unmarkPcQ: 'Markierung wirklich entfernen? Die Datei auf Ihrem PC bleibt erhalten.', unmarked: 'Markierung entfernt.', reply2: 'Kostet 2 KI-Auswertungen: eine für die Rückfragen, eine für den Entwurf.', reply1: 'Kostet 1 KI-Auswertung.', scanNoAi: 'Foto aufnehmen oder Datei wählen und sicher ablegen' },
  tr: { pcRoot: 'Sürücünün ana klasörü', unmark: 'İşareti kaldır', unmarkQ: 'İşaret gerçekten kaldırılsın mı? Belge yeniden teslim edilmemiş sayılır. Alıcı tarafında hiçbir şey değişmez.', unmarkPcQ: 'İşaret gerçekten kaldırılsın mı? Bilgisayarınızdaki dosya kalır.', unmarked: 'İşaret kaldırıldı.', reply2: '2 yapay zekâ değerlendirmesi kullanır: biri sorular, biri taslak için.', reply1: '1 yapay zekâ değerlendirmesi kullanır.', scanNoAi: 'Fotoğraf çekin veya dosya seçin ve güvenle saklayın' },
  pl: { pcRoot: 'Główny folder dysku', unmark: 'Usuń oznaczenie', unmarkQ: 'Na pewno usunąć oznaczenie? Dokument będzie znów uznany za nieprzekazany. U odbiorcy nic się nie zmieni.', unmarkPcQ: 'Na pewno usunąć oznaczenie? Plik na komputerze pozostanie.', unmarked: 'Oznaczenie usunięto.', reply2: 'Zużywa 2 analizy AI: jedną na pytania, jedną na projekt pisma.', reply1: 'Zużywa 1 analizę AI.', scanNoAi: 'Zrób zdjęcie lub wybierz plik i bezpiecznie go odłóż' },
  ru: { pcRoot: 'Корневая папка диска', unmark: 'Снять отметку', unmarkQ: 'Действительно снять отметку? Документ снова будет считаться непереданным. У получателя ничего не изменится.', unmarkPcQ: 'Действительно снять отметку? Файл на вашем компьютере останется.', unmarked: 'Отметка снята.', reply2: 'Расходует 2 ИИ-анализа: один на вопросы, один на черновик.', reply1: 'Расходует 1 ИИ-анализ.', scanNoAi: 'Сделайте фото или выберите файл и надёжно сохраните' },
  ar: { pcRoot: 'المجلد الرئيسي للقرص', unmark: 'إزالة العلامة', unmarkQ: 'هل تريد فعلًا إزالة العلامة؟ سيُعدّ المستند غير مُسلَّم من جديد. لا يتغير شيء لدى المستلم.', unmarkPcQ: 'هل تريد فعلًا إزالة العلامة؟ يبقى الملف على حاسوبك.', unmarked: 'أُزيلت العلامة.', reply2: 'يستهلك تحليلين بالذكاء الاصطناعي: واحدًا للأسئلة وواحدًا للمسودة.', reply1: 'يستهلك تحليلًا واحدًا بالذكاء الاصطناعي.', scanNoAi: 'التقط صورة أو اختر ملفًا واحفظه بأمان' },
  ro: { pcRoot: 'Folderul principal al unității', unmark: 'Eliminați marcajul', unmarkQ: 'Sigur eliminați marcajul? Documentul va fi considerat din nou nepredat. La destinatar nu se schimbă nimic.', unmarkPcQ: 'Sigur eliminați marcajul? Fișierul de pe calculatorul dumneavoastră rămâne.', unmarked: 'Marcaj eliminat.', reply2: 'Consumă 2 analize AI: una pentru întrebări, una pentru ciornă.', reply1: 'Consumă 1 analiză AI.', scanNoAi: 'Faceți o fotografie sau alegeți un fișier și păstrați-l în siguranță' },
};
for (const l of Object.keys(NT_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].nt = Object.assign({}, I18N[l].nt || {}, NT_TEXT[l]); }
{
  const orig = VIEWS.home.render;
  VIEWS.home.render = function () {
    const h = orig.apply(this, arguments), q = KH() ? ktoAiQuota() : null;
    return q && q.left <= 0 ? h.split(esc(t('web.uiScanHeroSub'))).join(esc(t('nt.scanNoAi'))) : h;
  };
}
