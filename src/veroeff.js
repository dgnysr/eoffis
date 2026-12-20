/* =================== Veröffentlichungsreife (11.12.2026) =================== */
/* Pflichtpunkt 2 (Dogans Ja 11.12.2026): Kunden können eine einzelne Unterlage endgültig löschen (Art. 17 DSGVO).
   Gelöscht werden Dokument, alle Seitenbilder, zugehörige Fristen/Aufgaben und Antwortschreiben – im Konto und damit auf allen Geräten.
   Inventar-Einträge bleiben, verlieren nur den Verweis auf die Unterlage. Vorher Rückfrage mit Hinweis auf die Aufbewahrungspflicht. */
const VR_TEXT = {
  de: { delForever: 'Endgültig löschen',
    delConfirm: 'Diese Unterlage endgültig löschen? Gelöscht werden das Dokument, alle Seitenbilder, die zugehörigen Fristen und Antwortschreiben – im Konto und auf allen Geräten. Das lässt sich nicht rückgängig machen. Achtung: Unterlagen mit gesetzlicher Aufbewahrungspflicht (z. B. Rechnungen und Buchungsbelege 8 Jahre, Handelsbriefe 6 Jahre) dürfen Sie vor Ablauf der Frist nicht löschen – laden Sie sie im Zweifel vorher herunter. Bereits verschickte Freigabe-Links sperren Sie unter „Aktive Freigabe-Links“.',
    delRetain: 'Diese Unterlage ist archiviert und bis {{date}} aufbewahrungspflichtig.', delDone: 'Unterlage endgültig gelöscht.' },
  tr: { delForever: 'Kalıcı olarak sil',
    delConfirm: 'Bu belge kalıcı olarak silinsin mi? Belge, tüm sayfa görüntüleri, ilgili süreler ve cevap yazıları silinir – hesapta ve tüm cihazlarda. Bu işlem geri alınamaz. Dikkat: Yasal saklama yükümlülüğü olan belgeleri (ör. faturalar ve muhasebe belgeleri 8 yıl, ticari yazışmalar 6 yıl) süre dolmadan silmemelisiniz – emin değilseniz önce indirin. Gönderilmiş paylaşım linklerini „Aktif paylaşım linkleri“ altında kapatabilirsiniz.',
    delRetain: 'Bu belge arşivlenmiştir ve {{date}} tarihine kadar saklanmalıdır.', delDone: 'Belge kalıcı olarak silindi.' },
  pl: { delForever: 'Usuń na stałe',
    delConfirm: 'Usunąć ten dokument na stałe? Zostaną usunięte dokument, wszystkie obrazy stron, powiązane terminy i pisma z odpowiedzią – na koncie i na wszystkich urządzeniach. Tej operacji nie można cofnąć. Uwaga: dokumentów objętych ustawowym obowiązkiem przechowywania (np. faktury i dowody księgowe 8 lat, korespondencja handlowa 6 lat) nie wolno usuwać przed upływem terminu – w razie wątpliwości proszę najpierw je pobrać. Wysłane już linki udostępniania można zablokować w „Aktywne linki“.',
    delRetain: 'Ten dokument jest zarchiwizowany i podlega obowiązkowi przechowywania do {{date}}.', delDone: 'Dokument usunięty na stałe.' },
  ru: { delForever: 'Удалить навсегда',
    delConfirm: 'Удалить этот документ навсегда? Будут удалены документ, все изображения страниц, связанные сроки и письма-ответы – в аккаунте и на всех устройствах. Это нельзя отменить. Внимание: документы с установленным законом сроком хранения (например, счета и бухгалтерские документы 8 лет, деловая переписка 6 лет) нельзя удалять до окончания срока – при сомнении сначала скачайте их. Уже отправленные ссылки можно заблокировать в разделе «Активные ссылки».',
    delRetain: 'Этот документ в архиве и подлежит хранению до {{date}}.', delDone: 'Документ удалён навсегда.' },
  ar: { delForever: 'حذف نهائي',
    delConfirm: 'هل تريد حذف هذا المستند نهائيًا؟ سيُحذف المستند وجميع صور الصفحات والمواعيد المرتبطة به وخطابات الرد – في الحساب وعلى جميع الأجهزة. لا يمكن التراجع عن ذلك. تنبيه: المستندات التي يلزم القانون بحفظها (مثل الفواتير ومستندات المحاسبة 8 سنوات والمراسلات التجارية 6 سنوات) لا يجوز حذفها قبل انتهاء المدة – عند الشك قم بتنزيلها أولًا. يمكنك إيقاف روابط المشاركة المرسلة مسبقًا من „روابط المشاركة النشطة“.',
    delRetain: 'هذا المستند مؤرشف ويجب حفظه حتى {{date}}.', delDone: 'تم حذف المستند نهائيًا.' },
  ro: { delForever: 'Șterge definitiv',
    delConfirm: 'Ștergeți definitiv acest document? Se șterg documentul, toate imaginile paginilor, termenele asociate și scrisorile de răspuns – în cont și pe toate dispozitivele. Acțiunea nu poate fi anulată. Atenție: documentele cu obligație legală de păstrare (de ex. facturi și documente contabile 8 ani, corespondență comercială 6 ani) nu au voie să fie șterse înainte de termen – dacă aveți dubii, descărcați-le mai întâi. Linkurile de partajare deja trimise le puteți bloca la „Linkuri active“.',
    delRetain: 'Acest document este arhivat și trebuie păstrat până la {{date}}.', delDone: 'Document șters definitiv.' },
};
if (!ICON.trash) ICON.trash = '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>';
for (const l of Object.keys(VR_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].vr = Object.assign({}, I18N[l].vr || {}, VR_TEXT[l]); }

/** Unterlage samt Seitenbildern, Fristen und Antwortschreiben löschen. Das Dokument selbst zuletzt: bricht etwas ab, bleibt es sichtbar
 *  und der Kunde kann erneut löschen – es bleiben keine unsichtbaren Reste zurück. */
async function vrDeleteDoc(d) {
  for (const pg of await store.where('pages', 'docId', d.id)) await store.del('pages', pg.id);
  if (typeof origDelDoc === 'function') await origDelDoc(d.id); // E-Rechnung: Original-Datei mit löschen
  for (const x of (S.tasks || []).filter((k) => k.document_id === d.id)) { await store.del('tasks', x.id); S.tasks = S.tasks.filter((k) => k.id !== x.id); }
  for (const r of (S.replies || []).filter((k) => k.docId === d.id)) { await store.del('replies', r.id); S.replies = S.replies.filter((k) => k.id !== r.id); }
  for (const a of (S.assets || []).filter((k) => (k.doc_ids || []).includes(d.id))) {
    upsertLocal('assets', await saveVersioned('assets', Object.assign({}, a, { doc_ids: a.doc_ids.filter((i) => i !== d.id) }), t('vr.delForever')));
  }
  await store.del('docs', d.id);
  S.docs = S.docs.filter((k) => k.id !== d.id);
}
{
  const docRender = VIEWS.doc.render;
  VIEWS.doc.render = function () {
    const h = docRender.apply(this, arguments);
    if (h.indexOf('data-a="toggleFields"') < 0 || !getDoc(S.params.id)) return h;
    return h.replace(/(<button class="btn ghost" data-a="toggleFields")/, `<button class="btn ghost" data-a="vrDelDoc">${ico('trash')}${esc(t('vr.delForever'))}</button>\n    $1`);
  };
}
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a=vrDelDoc]');
  if (!a || a.disabled) return;
  const d = getDoc(S.params.id); if (!d) return;
  const msg = (d.archived && d.retain_until ? t('vr.delRetain', { date: fmtDate(d.retain_until) }) + ' ' : '') + t('vr.delConfirm');
  if (!(await ask(msg, t('vr.delForever'), true))) return;
  await guard(async () => { await vrDeleteDoc(d); S.docUi = null; S.replyUi = null; toast(t('vr.delDone')); back(); });
});

/* =================== P2 (11.12.2026): KI-Fristen-Hinweis und „Rechtliches“ =================== */
/* Pflichtpunkt 11: Jede von der KI erkannte Frist trägt sichtbar „von der KI erkannt – bitte prüfen“ (Liste, Heute, Frist selbst,
   Unterlage, Kalender-Angebot). Ändert der Kunde das Datum selbst, gilt die Frist als geprüft und der Hinweis entfällt. */
const P2_TEXT = {
  de: { aiShort: 'KI-erkannt – bitte prüfen', aiHint: 'AppBüro hat diese Termine für Sie markiert, damit Sie keine Frist übersehen. Bitte kurz mit dem Schreiben abgleichen – keine Rechtsauskunft. AppBüro übernimmt keine Gewähr für Fristen.',
    aiTask: 'Für Sie aus dem Schreiben erkannt, damit Sie keine Frist übersehen. Bitte kurz mit dem Original abgleichen – keine Rechtsauskunft.',
    legal: 'Rechtliches', operator: 'Anbieter', impressum: 'Impressum', datenschutz: 'Datenschutzerklärung', agb: 'Allgemeine Geschäftsbedingungen (AGB)', avv: 'Vertrag zur Auftragsverarbeitung (AVV)', test: 'Testvereinbarung', onlyDe: '' },
  tr: { aiShort: 'Yapay zekâ buldu – lütfen kontrol edin', aiHint: 'AppBüro hiçbir süreyi gözden kaçırmamanız için bu tarihleri sizin için işaretledi. Lütfen yazıyla kısaca karşılaştırın – hukuki danışmanlık değildir. AppBüro süreler için sorumluluk kabul etmez.',
    aiTask: 'Hiçbir süreyi gözden kaçırmamanız için yazıdan sizin için tespit edildi. Lütfen asıl belgeyle kısaca karşılaştırın – hukuki danışmanlık değildir.',
    legal: 'Yasal bilgiler', operator: 'Sağlayıcı', impressum: 'Künye (Impressum)', datenschutz: 'Gizlilik bildirimi', agb: 'Genel iş koşulları (AGB)', avv: 'Veri işleme sözleşmesi (AVV)', test: 'Test sözleşmesi', onlyDe: 'Almanca' },
  pl: { aiShort: 'Rozpoznane przez AI – proszę sprawdzić', aiHint: 'AppBüro zaznaczyło dla Państwa te terminy, aby nie przeoczyli Państwo żadnego terminu. Proszę krótko porównać z pismem – to nie jest porada prawna. AppBüro nie odpowiada za terminy.',
    aiTask: 'Rozpoznane dla Państwa w piśmie, aby nie przeoczyli Państwo żadnego terminu. Proszę krótko porównać z oryginałem – to nie jest porada prawna.',
    legal: 'Informacje prawne', operator: 'Dostawca', impressum: 'Nota prawna (Impressum)', datenschutz: 'Polityka prywatności', agb: 'Ogólne warunki (AGB)', avv: 'Umowa powierzenia danych (AVV)', test: 'Umowa testowa', onlyDe: 'po niemiecku' },
  ru: { aiShort: 'Распознано ИИ – проверьте', aiHint: 'AppBüro отметило для вас эти даты, чтобы вы не пропустили ни одного срока. Пожалуйста, быстро сверьте с письмом – это не юридическая консультация. AppBüro не несёт ответственности за сроки.',
    aiTask: 'Распознано для вас в письме, чтобы вы не пропустили ни одного срока. Пожалуйста, быстро сверьте с оригиналом – это не юридическая консультация.',
    legal: 'Правовая информация', operator: 'Поставщик', impressum: 'Выходные данные (Impressum)', datenschutz: 'Политика конфиденциальности', agb: 'Общие условия (AGB)', avv: 'Договор обработки данных (AVV)', test: 'Соглашение о тестировании', onlyDe: 'на немецком' },
  ar: { aiShort: 'تعرّف عليه الذكاء الاصطناعي – يرجى التحقق', aiHint: 'حدّد AppBüro هذه المواعيد لك حتى لا يفوتك أي موعد نهائي. يرجى مقارنتها بسرعة مع الخطاب – هذا ليس استشارة قانونية. لا يضمن AppBüro صحة المواعيد.',
    aiTask: 'تم التعرّف عليه لك من الخطاب حتى لا يفوتك أي موعد نهائي. يرجى مقارنته بسرعة مع الأصل – هذا ليس استشارة قانونية.',
    legal: 'معلومات قانونية', operator: 'مقدّم الخدمة', impressum: 'بيانات الناشر (Impressum)', datenschutz: 'سياسة الخصوصية', agb: 'الشروط العامة (AGB)', avv: 'عقد معالجة البيانات (AVV)', test: 'اتفاقية الاختبار', onlyDe: 'بالألمانية' },
  ro: { aiShort: 'Recunoscut de AI – verificați', aiHint: 'AppBüro a marcat aceste date pentru dumneavoastră, ca să nu scăpați niciun termen. Vă rugăm comparați-le scurt cu scrisoarea – nu este consultanță juridică. AppBüro nu garantează termenele.',
    aiTask: 'Recunoscut pentru dumneavoastră din scrisoare, ca să nu scăpați niciun termen. Vă rugăm comparați scurt cu originalul – nu este consultanță juridică.',
    legal: 'Informații juridice', operator: 'Furnizor', impressum: 'Date de identificare (Impressum)', datenschutz: 'Politica de confidențialitate', agb: 'Condiții generale (AGB)', avv: 'Contract de prelucrare a datelor (AVV)', test: 'Acord de testare', onlyDe: 'în germană' },
};
for (const l of Object.keys(P2_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].vr = Object.assign({}, I18N[l].vr || {}, P2_TEXT[l]); }
// Pflichtpunkt 12 (Dogan 11.12.2026): zahlende Kunden nach Vertragsende – 90 Tage Lesemodus, Hinweis oben mit „Ich möchte AppBüro weiter nutzen“
// (Regeln und Mails im Server: schema.sql appbuero_account/appbuero_contract_due, appbuero-api contractDaily)
const P12_TEXT = {
  de: { cGo: 'Ich möchte AppBüro weiter nutzen',
    cBanner: 'Die Dienste von AppBüro sind wegen Vertragsende nur noch im Lesemodus. Keine Sorge, Ihre Unterlagen bleiben erhalten – bis {{date}} können Sie alles ansehen und herunterladen.',
    cText: 'Wegen Vertragsende ist AppBüro im Lesemodus. Scannen und Ändern sind gesperrt. Bis {{date}} können Sie alles ansehen und mit „Alles herunterladen“ sichern. Danach werden Ihre Unterlagen gelöscht.',
    cAi: 'Wegen Vertragsende ist AppBüro im Lesemodus. Neue Auswertungen gibt es wieder mit „Ich möchte AppBüro weiter nutzen“.' },
  tr: { cGo: 'AppBüro’yu kullanmaya devam etmek istiyorum',
    cBanner: 'Sözleşmenin sona ermesi nedeniyle AppBüro hizmetleri yalnızca okuma modunda. Endişelenmeyin, belgeleriniz korunuyor – {{date}} tarihine kadar her şeyi görüntüleyip indirebilirsiniz.',
    cText: 'Sözleşmenin sona ermesi nedeniyle AppBüro okuma modunda. Tarama ve değiştirme kapalı. {{date}} tarihine kadar her şeyi görüntüleyebilir ve „Her şeyi indir“ ile kaydedebilirsiniz. Sonra belgeleriniz silinir.',
    cAi: 'Sözleşmenin sona ermesi nedeniyle AppBüro okuma modunda. Yeni değerlendirmeler „AppBüro’yu kullanmaya devam etmek istiyorum“ ile yeniden mümkün.' },
  pl: { cGo: 'Chcę dalej korzystać z AppBüro',
    cBanner: 'Z powodu zakończenia umowy usługi AppBüro działają tylko w trybie do odczytu. Spokojnie, Państwa dokumenty pozostają zachowane – do {{date}} można wszystko przeglądać i pobrać.',
    cText: 'Z powodu zakończenia umowy AppBüro działa tylko do odczytu. Skanowanie i zmiany są zablokowane. Do {{date}} można wszystko przeglądać i zapisać przez „Pobierz wszystko”. Potem dokumenty zostaną usunięte.',
    cAi: 'Z powodu zakończenia umowy AppBüro działa tylko do odczytu. Nowe analizy będą znów możliwe po „Chcę dalej korzystać z AppBüro”.' },
  ru: { cGo: 'Я хочу и дальше пользоваться AppBüro',
    cBanner: 'В связи с окончанием договора сервисы AppBüro доступны только в режиме чтения. Не волнуйтесь, ваши документы сохраняются – до {{date}} всё можно просматривать и скачать.',
    cText: 'В связи с окончанием договора AppBüro в режиме чтения. Сканирование и изменения закрыты. До {{date}} всё можно просматривать и сохранить через «Скачать всё». Затем документы будут удалены.',
    cAi: 'В связи с окончанием договора AppBüro в режиме чтения. Новые анализы снова доступны после «Я хочу и дальше пользоваться AppBüro».' },
  ar: { cGo: 'أريد مواصلة استخدام AppBüro',
    cBanner: 'بسبب انتهاء العقد أصبحت خدمات AppBüro في وضع القراءة فقط. لا تقلق، تبقى مستنداتك محفوظة – حتى {{date}} يمكنك عرض كل شيء وتنزيله.',
    cText: 'بسبب انتهاء العقد أصبح AppBüro في وضع القراءة فقط. المسح والتعديل مقفلان. حتى {{date}} يمكنك عرض كل شيء وحفظه عبر «تنزيل الكل». بعد ذلك تُحذف مستنداتك.',
    cAi: 'بسبب انتهاء العقد أصبح AppBüro في وضع القراءة فقط. تعود التحليلات الجديدة مع «أريد مواصلة استخدام AppBüro».' },
  ro: { cGo: 'Doresc să folosesc AppBüro în continuare',
    cBanner: 'Din cauza încheierii contractului, serviciile AppBüro sunt doar în modul citire. Nu vă faceți griji, documentele rămân păstrate – până la {{date}} puteți vedea și descărca totul.',
    cText: 'Din cauza încheierii contractului, AppBüro este în modul citire. Scanarea și modificările sunt blocate. Până la {{date}} puteți vedea totul și salva cu „Descărcați tot”. Apoi documentele vor fi șterse.',
    cAi: 'Din cauza încheierii contractului, AppBüro este în modul citire. Analizele noi sunt din nou posibile cu „Doresc să folosesc AppBüro în continuare”.' },
};
for (const l of Object.keys(P12_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].vr = Object.assign({}, I18N[l].vr || {}, P12_TEXT[l]); }
{
  const taskRender = VIEWS.task.render;
  VIEWS.task.render = function () {
    const h = taskRender.apply(this, arguments);
    const x = S.params.id === 'new' ? null : S.tasks.find((k) => k.id === S.params.id);
    // 15.12.2026 (Dogan): Hinweis klein direkt unter dem Datum statt als Karte oben
    return x && x.ai && h ? h.replace('<h2>', `<p class="small muted">${ico('info')} ${esc(t('vr.aiTask'))}</p><h2>`) : h;
  };
  // „Mehr“ → Rechtliches: Anbieter und alle Rechtstexte (zentral aus config.js → legal), immer erreichbar
  const moreRender = VIEWS.more.render;
  VIEWS.more.render = function () {
    const h = moreRender.apply(this, arguments);
    const L = ((window.APPBUERO_CONFIG || {}).legal) || {}, P = L.pages || {}, op = L.operator || {};
    const keys = ['impressum', 'datenschutz', 'agb', 'avv', 'test'].filter((k) => P[k]);
    if (!keys.length) return h;
    const de = lang === 'de' ? '' : ` (${t('vr.onlyDe')})`;
    return h + `<div class="sec-h">${esc(t('vr.legal'))}</div><div class="group">
      ${op.name ? `<div class="cell noicon" style="cursor:default"><span class="cx"><span class="ct">${esc(t('vr.operator'))}</span><span class="cs" style="display:block">${esc(op.name)}</span></span></div>` : ''}
      ${keys.map((k) => `<a class="cell" style="text-decoration:none;color:inherit" href="${esc(P[k])}" target="_blank" rel="noopener"><span class="ci g">${ico('doc')}</span><span class="cx"><span class="ct">${esc(t('vr.' + k) + de)}</span></span><span class="chev">›</span></a>`).join('')}</div>`;
  };
}

/* =================== P3 (11.12.2026): Test nur mit Einladungscode =================== */
/* Code-Eingabe steht im Fenster „Bevor es losgeht“ (host.js). Hier: Betreiber-Ansicht „Einladungscodes“ unter „Mehr“
   (nur sichtbar, wenn der Server das Konto als Betreiber erkennt) – Codes erzeugen, einmal anzeigen/kopieren, Nutzung sehen. */
const P3_TEXT = {
  de: { inviteNeeded: 'Bitte lösen Sie zuerst Ihren Einladungscode ein (App neu laden).', invTitle: 'Einladungscodes', invSub: 'Nur für den Betreiber: Codes für Testbetriebe',
    invCount: 'Anzahl Codes (1–50)', invLabel: 'Für wen? (Notiz, z. B. Betriebsname)', invUses: 'Wie oft nutzbar je Code', invDays: 'Gültig (Tage, 0 = unbegrenzt)', invMake: 'Codes erzeugen',
    invNew: 'Neue Codes – nur jetzt sichtbar, bitte sofort kopieren:', invCopy: 'Alle kopieren', invList: 'Bisherige Codes', invNone: 'Noch keine Codes.', invUsed: '{{u}} von {{m}} genutzt', invUntil: 'gültig bis {{d}}', invBad: 'Bitte gültige Zahlen eingeben.' },
  tr: { inviteNeeded: 'Lütfen önce davet kodunuzu girin (uygulamayı yeniden yükleyin).', invTitle: 'Davet kodları', invSub: 'Yalnızca işletmeci için: test işletmeleri için kodlar',
    invCount: 'Kod sayısı (1–50)', invLabel: 'Kimin için? (not)', invUses: 'Kod başına kullanım', invDays: 'Geçerlilik (gün, 0 = sınırsız)', invMake: 'Kod oluştur',
    invNew: 'Yeni kodlar – yalnızca şimdi görünür, lütfen hemen kopyalayın:', invCopy: 'Tümünü kopyala', invList: 'Önceki kodlar', invNone: 'Henüz kod yok.', invUsed: '{{m}} kullanımdan {{u}}', invUntil: '{{d}} tarihine kadar geçerli', invBad: 'Lütfen geçerli sayılar girin.' },
  pl: { inviteNeeded: 'Proszę najpierw użyć kodu zaproszenia (proszę odświeżyć aplikację).', invTitle: 'Kody zaproszeń', invSub: 'Tylko dla operatora: kody dla firm testowych',
    invCount: 'Liczba kodów (1–50)', invLabel: 'Dla kogo? (notatka)', invUses: 'Ile razy na kod', invDays: 'Ważność (dni, 0 = bez limitu)', invMake: 'Utwórz kody',
    invNew: 'Nowe kody – widoczne tylko teraz, proszę od razu skopiować:', invCopy: 'Kopiuj wszystkie', invList: 'Dotychczasowe kody', invNone: 'Brak kodów.', invUsed: 'użyto {{u}} z {{m}}', invUntil: 'ważny do {{d}}', invBad: 'Proszę podać prawidłowe liczby.' },
  ru: { inviteNeeded: 'Сначала введите код приглашения (перезагрузите приложение).', invTitle: 'Коды приглашения', invSub: 'Только для оператора: коды для тестовых компаний',
    invCount: 'Количество кодов (1–50)', invLabel: 'Для кого? (заметка)', invUses: 'Сколько раз на код', invDays: 'Срок (дней, 0 = без ограничения)', invMake: 'Создать коды',
    invNew: 'Новые коды – видны только сейчас, скопируйте сразу:', invCopy: 'Скопировать все', invList: 'Прежние коды', invNone: 'Кодов пока нет.', invUsed: 'использовано {{u}} из {{m}}', invUntil: 'действует до {{d}}', invBad: 'Введите корректные числа.' },
  ar: { inviteNeeded: 'يرجى إدخال رمز الدعوة أولاً (أعد تحميل التطبيق).', invTitle: 'رموز الدعوة', invSub: 'للمشغّل فقط: رموز لشركات الاختبار',
    invCount: 'عدد الرموز (1–50)', invLabel: 'لمن؟ (ملاحظة)', invUses: 'عدد مرات الاستخدام لكل رمز', invDays: 'الصلاحية (أيام، 0 = بلا حد)', invMake: 'إنشاء الرموز',
    invNew: 'رموز جديدة – تظهر الآن فقط، يرجى نسخها فورًا:', invCopy: 'نسخ الكل', invList: 'الرموز السابقة', invNone: 'لا توجد رموز بعد.', invUsed: 'استُخدم {{u}} من {{m}}', invUntil: 'صالح حتى {{d}}', invBad: 'يرجى إدخال أرقام صحيحة.' },
  ro: { inviteNeeded: 'Vă rugăm introduceți mai întâi codul de invitație (reîncărcați aplicația).', invTitle: 'Coduri de invitație', invSub: 'Doar pentru operator: coduri pentru firmele de test',
    invCount: 'Număr de coduri (1–50)', invLabel: 'Pentru cine? (notă)', invUses: 'De câte ori per cod', invDays: 'Valabil (zile, 0 = nelimitat)', invMake: 'Creează coduri',
    invNew: 'Coduri noi – vizibile doar acum, copiați-le imediat:', invCopy: 'Copiază tot', invList: 'Coduri anterioare', invNone: 'Încă nu există coduri.', invUsed: '{{u}} din {{m}} folosite', invUntil: 'valabil până la {{d}}', invBad: 'Introduceți numere valide.' },
};
for (const l of Object.keys(P3_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].vr = Object.assign({}, I18N[l].vr || {}, P3_TEXT[l]); }
{
  const H3 = () => window.APPBUERO_HOST && window.APPBUERO_HOST.account && window.APPBUERO_HOST.account.invites;
  let opCheck = null;
  const isOp = () => { if (S.vrOp !== undefined || !H3()) return; if (!opCheck) opCheck = H3().isOperator().then((v) => { S.vrOp = v; if (v && S.view === 'more') render(); }).catch(() => { S.vrOp = false; }); };
  const moreRender3 = VIEWS.more.render;
  VIEWS.more.render = function () {
    const h = moreRender3.apply(this, arguments);
    isOp();
    if (!S.vrOp) return h;
    return h + group([cell({ icon: 'key', title: t('vr.invTitle'), sub: t('vr.invSub'), attrs: 'data-go="invites"' })]);
  };
  if (!ICON.key) ICON.key = '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M16 7l3 3M14 9l2 2"/>';
  VIEWS.invites = {
    title: () => t('vr.invTitle'),
    render() {
      const st = S.vrInv || (S.vrInv = { list: null, made: null });
      if (st.list === null && H3()) { st.list = 'loading'; H3().list().then((l) => { st.list = l; render(); }).catch(() => { st.list = []; render(); }); }
      const list = Array.isArray(st.list) ? st.list : [];
      return `${st.made ? `<div class="card" style="border:2px solid var(--accent)"><p class="small">${esc(t('vr.invNew'))}</p>
          <p class="num" style="font-size:1.15rem;line-height:1.8;user-select:all">${st.made.map(esc).join('<br>')}</p>
          <button class="btn sec" data-a="vrInvCopy">${esc(t('vr.invCopy'))}</button></div>` : ''}
        <div class="card">${field('inv_n', t('vr.invCount'), '1', 'inputmode="numeric"')}${field('inv_l', t('vr.invLabel'), '', 'maxlength="80"')}
          <div class="grid2">${field('inv_u', t('vr.invUses'), '1', 'inputmode="numeric"')}${field('inv_d', t('vr.invDays'), '60', 'inputmode="numeric"')}</div>
          <button class="btn" data-a="vrInvMake">${esc(t('vr.invMake'))}</button></div>
        <div class="sec-h">${esc(t('vr.invList'))}</div>
        ${list.length ? group(list.map((x) => cell({ icon: 'key', title: x.label || '–', sub: [t('vr.invUsed', { u: x.uses, m: x.max_uses }), x.expires_at ? t('vr.invUntil', { d: fmtDate(String(x.expires_at).slice(0, 10)) }) : ''].filter(Boolean).join(' · '), chevron: false }))) : `<p class="muted">${esc(st.list === 'loading' ? '…' : t('vr.invNone'))}</p>`}`;
    },
  };
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a=vrInvMake],[data-a=vrInvCopy]');
    if (!a || a.disabled) return;
    const st = S.vrInv || (S.vrInv = { list: null, made: null });
    if (a.dataset.a === 'vrInvCopy') return copy((st.made || []).join('\n'));
    const n = +val('inv_n'), u = +val('inv_u'), d = +val('inv_d');
    if (!(n >= 1 && n <= 50 && u >= 1 && u <= 500 && d >= 0 && d <= 365) || [n, u, d].some((x) => !Number.isInteger(x))) return toast(t('vr.invBad'));
    await guard(async () => { st.made = await H3().create(n, val('inv_l').trim(), u, d); st.list = null; render(); });
  });
}

/* P2-Nachtrag (11.12.2026, Handytest Dogan): Impressum · Datenschutz · AGB auch unten auf „Start“ in der App – nicht nur vor der Anmeldung und unter „Mehr“ */
{
  const homeRender = VIEWS.home.render;
  VIEWS.home.render = function () {
    const h = homeRender.apply(this, arguments);
    const P = (((window.APPBUERO_CONFIG || {}).legal) || {}).pages || {};
    const keys = ['impressum', 'datenschutz', 'agb'].filter((k) => P[k]);
    if (!h || !keys.length) return h;
    return h + `<p class="muted small vr-legal" style="text-align:center;margin:28px 0 8px">${keys.map((k) => `<a href="${esc(P[k])}" target="_blank" rel="noopener" style="color:inherit">${esc(k === 'agb' ? 'AGB' : t('vr.' + k))}</a>`).join(' · ')}</p>`;
  };
}

/* ---------- P7 Zwei-Faktor-Anmeldung für Kunden (12.12.2026) ----------
   Freiwillig unter „Einstellungen“ → Konto: Authenticator-App einrichten (QR-Code oder Schlüssel), mit Code bestätigen, jederzeit ausschalten.
   Beim Anmelden fragt host.js nach dem Code (mfaGate); der Server verlangt ihn ebenfalls (public.mfa_ok(), Server-Funktionen). */
const P7_TEXT = {
  de: { mfaTitle: 'Zwei-Faktor-Anmeldung', mfaOff: 'Aus. Mit der Zwei-Faktor-Anmeldung brauchen Sie beim Anmelden zusätzlich einen Code aus einer App auf Ihrem Handy. So kommt niemand an Ihre Unterlagen, auch wenn er Ihr Passwort kennt.',
    mfaOn: 'An. Beim Anmelden fragt AppBüro zusätzlich nach dem Code aus Ihrer Authenticator-App.', mfaSetup: 'Einrichten', mfaDisable: 'Ausschalten',
    mfaNeedMail: 'Dafür sichern Sie zuerst Ihr Konto mit Ihrer E-Mail-Adresse.',
    mfaStep1: '1. Installieren Sie eine Authenticator-App auf Ihrem Handy, zum Beispiel Google Authenticator oder Microsoft Authenticator (kostenlos).',
    mfaStep2: '2. Scannen Sie in der App diesen QR-Code. Nutzen Sie AppBüro auf demselben Handy? Dann tippen Sie auf „Schlüssel kopieren“ und fügen den Schlüssel in der App ein.',
    mfaCopyKey: 'Schlüssel kopieren', mfaStep3: '3. Geben Sie den 6-stelligen Code ein, den die App jetzt anzeigt.', mfaCode: 'Code aus der App', mfaConfirm: 'Bestätigen und einschalten',
    mfaBad: 'Der Code stimmt nicht. Bitte geben Sie den aktuellen Code aus der App ein.', mfaRate: 'Zu viele Versuche. Bitte warten Sie einen Moment.',
    mfaDone: 'Zwei-Faktor-Anmeldung ist eingeschaltet.', mfaLost: 'Handy verloren? Schreiben Sie an {{mail}}. Wir prüfen, ob das Konto Ihnen gehört, und schalten den zweiten Schritt ab.',
    mfaDisableQ: 'Zwei-Faktor-Anmeldung wirklich ausschalten? Dann reicht zum Anmelden wieder das Passwort.', mfaDisabled: 'Zwei-Faktor-Anmeldung ist ausgeschaltet.', mfaFail: 'Das hat gerade nicht geklappt. Bitte versuchen Sie es noch einmal.' },
  tr: { mfaTitle: 'İki adımlı giriş', mfaOff: 'Kapalı. İki adımlı girişte, giriş yaparken telefonunuzdaki bir uygulamadan ek bir kod gerekir. Böylece şifrenizi bilen biri bile belgelerinize ulaşamaz.',
    mfaOn: 'Açık. AppBüro girişte ayrıca kimlik doğrulama uygulamanızdaki kodu sorar.', mfaSetup: 'Kur', mfaDisable: 'Kapat',
    mfaNeedMail: 'Bunun için önce hesabınızı e-posta adresinizle güvenceye alın.',
    mfaStep1: '1. Telefonunuza bir kimlik doğrulama uygulaması yükleyin, örneğin Google Authenticator veya Microsoft Authenticator (ücretsiz).',
    mfaStep2: '2. Uygulamada bu QR kodunu tarayın. AppBüro’yu aynı telefonda mı kullanıyorsunuz? O zaman „Anahtarı kopyala“ya dokunun ve anahtarı uygulamaya yapıştırın.',
    mfaCopyKey: 'Anahtarı kopyala', mfaStep3: '3. Uygulamanın şimdi gösterdiği 6 haneli kodu girin.', mfaCode: 'Uygulamadaki kod', mfaConfirm: 'Onayla ve aç',
    mfaBad: 'Kod doğru değil. Lütfen uygulamadaki güncel kodu girin.', mfaRate: 'Çok fazla deneme. Lütfen biraz bekleyin.',
    mfaDone: 'İki adımlı giriş açıldı.', mfaLost: 'Telefonunuzu mu kaybettiniz? {{mail}} adresine yazın. Hesabın size ait olduğunu kontrol eder ve ikinci adımı kapatırız.',
    mfaDisableQ: 'İki adımlı giriş gerçekten kapatılsın mı? O zaman giriş için yine yalnızca şifre yeterli olur.', mfaDisabled: 'İki adımlı giriş kapatıldı.', mfaFail: 'Bu şu anda olmadı. Lütfen tekrar deneyin.' },
  pl: { mfaTitle: 'Logowanie dwuetapowe', mfaOff: 'Wyłączone. Przy logowaniu dwuetapowym potrzebny jest dodatkowo kod z aplikacji na telefonie. Dzięki temu nikt nie dostanie się do Państwa dokumentów, nawet znając hasło.',
    mfaOn: 'Włączone. Przy logowaniu AppBüro pyta dodatkowo o kod z aplikacji uwierzytelniającej.', mfaSetup: 'Skonfiguruj', mfaDisable: 'Wyłącz',
    mfaNeedMail: 'W tym celu proszę najpierw zabezpieczyć konto adresem e-mail.',
    mfaStep1: '1. Proszę zainstalować na telefonie aplikację uwierzytelniającą, np. Google Authenticator lub Microsoft Authenticator (bezpłatnie).',
    mfaStep2: '2. Proszę zeskanować w aplikacji ten kod QR. Korzystają Państwo z AppBüro na tym samym telefonie? Wtedy proszę dotknąć „Kopiuj klucz” i wkleić klucz w aplikacji.',
    mfaCopyKey: 'Kopiuj klucz', mfaStep3: '3. Proszę wpisać 6-cyfrowy kod, który pokazuje teraz aplikacja.', mfaCode: 'Kod z aplikacji', mfaConfirm: 'Potwierdź i włącz',
    mfaBad: 'Kod jest nieprawidłowy. Proszę wpisać aktualny kod z aplikacji.', mfaRate: 'Zbyt wiele prób. Proszę chwilę poczekać.',
    mfaDone: 'Logowanie dwuetapowe jest włączone.', mfaLost: 'Zgubiony telefon? Proszę napisać na {{mail}}. Sprawdzimy, czy konto należy do Państwa, i wyłączymy drugi krok.',
    mfaDisableQ: 'Na pewno wyłączyć logowanie dwuetapowe? Wtedy do logowania znów wystarczy hasło.', mfaDisabled: 'Logowanie dwuetapowe jest wyłączone.', mfaFail: 'To się teraz nie udało. Proszę spróbować ponownie.' },
  ru: { mfaTitle: 'Двухэтапный вход', mfaOff: 'Выключен. При двухэтапном входе нужен ещё код из приложения на вашем телефоне. Так никто не получит доступ к документам, даже зная пароль.',
    mfaOn: 'Включён. При входе AppBüro дополнительно запрашивает код из приложения-аутентификатора.', mfaSetup: 'Настроить', mfaDisable: 'Выключить',
    mfaNeedMail: 'Для этого сначала сохраните аккаунт с вашим адресом e-mail.',
    mfaStep1: '1. Установите на телефон приложение-аутентификатор, например Google Authenticator или Microsoft Authenticator (бесплатно).',
    mfaStep2: '2. Отсканируйте в приложении этот QR-код. Пользуетесь AppBüro на том же телефоне? Тогда нажмите «Скопировать ключ» и вставьте ключ в приложение.',
    mfaCopyKey: 'Скопировать ключ', mfaStep3: '3. Введите 6-значный код, который сейчас показывает приложение.', mfaCode: 'Код из приложения', mfaConfirm: 'Подтвердить и включить',
    mfaBad: 'Код неверный. Введите текущий код из приложения.', mfaRate: 'Слишком много попыток. Пожалуйста, подождите немного.',
    mfaDone: 'Двухэтапный вход включён.', mfaLost: 'Потеряли телефон? Напишите на {{mail}}. Мы проверим, что аккаунт ваш, и отключим второй шаг.',
    mfaDisableQ: 'Действительно выключить двухэтапный вход? Тогда для входа снова будет достаточно пароля.', mfaDisabled: 'Двухэтапный вход выключен.', mfaFail: 'Сейчас не получилось. Попробуйте ещё раз.' },
  ar: { mfaTitle: 'تسجيل الدخول بخطوتين', mfaOff: 'متوقف. مع تسجيل الدخول بخطوتين تحتاج عند الدخول إلى رمز إضافي من تطبيق على هاتفك. هكذا لا يصل أحد إلى مستنداتك حتى لو عرف كلمة المرور.',
    mfaOn: 'مفعّل. عند تسجيل الدخول يطلب AppBüro أيضًا الرمز من تطبيق المصادقة.', mfaSetup: 'إعداد', mfaDisable: 'إيقاف',
    mfaNeedMail: 'لذلك أمّن حسابك أولًا بعنوان بريدك الإلكتروني.',
    mfaStep1: '1. ثبّت تطبيق مصادقة على هاتفك، مثل Google Authenticator أو Microsoft Authenticator (مجانًا).',
    mfaStep2: '2. امسح رمز QR هذا في التطبيق. هل تستخدم AppBüro على الهاتف نفسه؟ إذن اضغط «نسخ المفتاح» والصق المفتاح في التطبيق.',
    mfaCopyKey: 'نسخ المفتاح', mfaStep3: '3. أدخل الرمز المكوّن من 6 أرقام الذي يعرضه التطبيق الآن.', mfaCode: 'الرمز من التطبيق', mfaConfirm: 'تأكيد وتفعيل',
    mfaBad: 'الرمز غير صحيح. يرجى إدخال الرمز الحالي من التطبيق.', mfaRate: 'محاولات كثيرة جدًا. يرجى الانتظار قليلًا.',
    mfaDone: 'تم تفعيل تسجيل الدخول بخطوتين.', mfaLost: 'فقدت هاتفك؟ اكتب إلى {{mail}}. سنتحقق من أن الحساب لك ونوقف الخطوة الثانية.',
    mfaDisableQ: 'هل تريد فعلًا إيقاف تسجيل الدخول بخطوتين؟ عندها تكفي كلمة المرور للدخول من جديد.', mfaDisabled: 'تم إيقاف تسجيل الدخول بخطوتين.', mfaFail: 'لم ينجح ذلك الآن. يرجى المحاولة مرة أخرى.' },
  ro: { mfaTitle: 'Autentificare în doi pași', mfaOff: 'Oprită. Cu autentificarea în doi pași aveți nevoie la conectare și de un cod dintr-o aplicație de pe telefon. Astfel nimeni nu ajunge la documentele dumneavoastră, chiar dacă vă știe parola.',
    mfaOn: 'Pornită. La conectare, AppBüro cere în plus codul din aplicația de autentificare.', mfaSetup: 'Configurare', mfaDisable: 'Oprire',
    mfaNeedMail: 'Pentru aceasta securizați mai întâi contul cu adresa de e-mail.',
    mfaStep1: '1. Instalați pe telefon o aplicație de autentificare, de exemplu Google Authenticator sau Microsoft Authenticator (gratuit).',
    mfaStep2: '2. Scanați în aplicație acest cod QR. Folosiți AppBüro pe același telefon? Atunci atingeți „Copiază cheia” și lipiți cheia în aplicație.',
    mfaCopyKey: 'Copiază cheia', mfaStep3: '3. Introduceți codul de 6 cifre pe care îl afișează acum aplicația.', mfaCode: 'Codul din aplicație', mfaConfirm: 'Confirmă și pornește',
    mfaBad: 'Codul nu este corect. Introduceți codul actual din aplicație.', mfaRate: 'Prea multe încercări. Vă rugăm să așteptați puțin.',
    mfaDone: 'Autentificarea în doi pași este pornită.', mfaLost: 'Ați pierdut telefonul? Scrieți la {{mail}}. Verificăm dacă contul vă aparține și oprim al doilea pas.',
    mfaDisableQ: 'Sigur doriți să opriți autentificarea în doi pași? Atunci pentru conectare va fi suficientă din nou parola.', mfaDisabled: 'Autentificarea în doi pași este oprită.', mfaFail: 'Nu a reușit acum. Vă rugăm să încercați din nou.' },
};
for (const l of Object.keys(P7_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].vr = Object.assign({}, I18N[l].vr || {}, P7_TEXT[l]); }
{
  const M7 = () => window.APPBUERO_HOST && window.APPBUERO_HOST.account && window.APPBUERO_HOST.account.mfa;
  const mfaLoad = () => { if (!M7() || S.vrMfa) return; S.vrMfa = { loading: true }; M7().status().then((x) => { S.vrMfa = x; if (S.view === 'settings') render(); }).catch(() => { S.vrMfa = { available: false, enabled: false }; }); };
  const setRender7 = VIEWS.settings.render;
  VIEWS.settings.render = function () {
    const h = setRender7.apply(this, arguments);
    if (!M7()) return h;
    mfaLoad();
    const m = S.vrMfa || {};
    if (m.loading) return h;
    const anon = window.APPBUERO_HOST.isDemo();
    const card = `<div class="sec-h">${esc(t('vr.mfaTitle'))}</div><div class="card vr-mfa"><p class="small">${esc(m.enabled ? t('vr.mfaOn') : t('vr.mfaOff'))}</p>
      ${anon || !m.available ? `<p class="small muted">${esc(t('vr.mfaNeedMail'))}</p>${anon ? `<button class="btn sec" data-a="ktoSecure">${esc(t('kto.secure'))}</button>` : ''}`
        : m.enabled ? `<button class="btn sec" data-a="vrMfaOff">${esc(t('vr.mfaDisable'))}</button>` : `<button class="btn" data-go="mfa">${esc(t('vr.mfaSetup'))}</button>`}</div>`;
    const re = /(data-a="logout"[^>]*>[^<]*<\/button>[\s\S]*?<\/div>)/;
    return re.test(h) ? h.replace(re, `$1${card}`) : card + h;
  };
  VIEWS.mfa = {
    title: () => t('vr.mfaTitle'),
    render() {
      const st = S.vrMfaSetup;
      if (!st && M7()) { S.vrMfaSetup = { loading: true }; M7().enroll().then((x) => { S.vrMfaSetup = x; render(); }).catch(() => { S.vrMfaSetup = { error: true }; render(); }); }
      if (!st || st.loading) return `<p class="muted">…</p>`;
      if (st.error) return `<div class="card"><p>${esc(t('vr.mfaFail'))}</p><button class="btn sec" data-a="vrMfaRetry">${esc(t('vr.mfaSetup'))}</button></div>`;
      // QR-Code als Bild (SVG vom Server, nur als data:-Bild eingebunden – führt keinen Code aus)
      const qr = /^data:image\/svg\+xml/.test(st.qr || '') ? `<img src="${esc(st.qr)}" alt="QR-Code" width="200" height="200" style="display:block;margin:10px auto;background:#fff;padding:8px;border-radius:12px">` : '';
      return `<div class="card"><p>${esc(t('vr.mfaStep1'))}</p><p>${esc(t('vr.mfaStep2'))}</p>${qr}
        <p class="num small" style="text-align:center;word-break:break-all;user-select:all">${esc(String(st.secret || '').replace(/(.{4})/g, '$1 ').trim())}</p>
        <button class="btn sec" data-a="vrMfaCopy">${esc(t('vr.mfaCopyKey'))}</button>
        <p>${esc(t('vr.mfaStep3'))}</p>${field('mfa_code', t('vr.mfaCode'), '', 'inputmode="numeric" autocomplete="one-time-code" maxlength="8"')}
        <p class="small kto-err" id="mfa_err" role="alert"></p>
        <button class="btn" data-a="vrMfaOn">${esc(t('vr.mfaConfirm'))}</button>
        <p class="small muted">${esc(t('vr.mfaLost', { mail: M7().support }))}</p></div>`;
    },
  };
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a=vrMfaOn],[data-a=vrMfaCopy],[data-a=vrMfaOff],[data-a=vrMfaOffYes],[data-a=vrMfaRetry]');
    if (!a || a.disabled || !M7()) return;
    const k = a.dataset.a, st = S.vrMfaSetup || {};
    if (k === 'vrMfaCopy') return copy(st.secret || '');
    if (k === 'vrMfaRetry') { S.vrMfaSetup = null; return render(); }
    if (k === 'vrMfaOff') return showModal(`<p>${esc(t('vr.mfaDisableQ'))}</p><button class="btn" data-a="vrMfaOffYes">${esc(t('vr.mfaDisable'))}</button><button class="btn ghost" data-a="ktoClose">${esc(t('common.cancel'))}</button>`);
    if (k === 'vrMfaOffYes') {
      a.disabled = true;
      try { await M7().disable(); $('#layer').innerHTML = ''; S.vrMfa = null; toast(t('vr.mfaDisabled')); go('settings'); } catch (x) { console.warn(x); a.disabled = false; toast(t('vr.mfaFail')); }
      return;
    }
    const code = val('mfa_code').replace(/\D/g, ''), err = $('#mfa_err');
    if (code.length !== 6) { if (err) err.textContent = t('vr.mfaBad'); return; }
    a.disabled = true;
    try { await M7().verify(st.id, code); S.vrMfaSetup = null; S.vrMfa = null; toast(t('vr.mfaDone')); go('settings'); }
    catch (x) { a.disabled = false; if (err) err.textContent = t(x && x.code === 'rate' ? 'vr.mfaRate' : 'vr.mfaBad'); }
  });
}
