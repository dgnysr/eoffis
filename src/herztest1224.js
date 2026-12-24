
/* ---------- Herz-und-Nieren-Test 23.12.2026: Funde F-01 … F-61 (24.12.2026) ----------
   Texte (6 Sprachen) und gemeinsame Bausteine; die Korrekturen selbst stehen an Ort und Stelle (Suche nach „F-..“). */
const HF_TEXT = {
  de: { shareFail: 'Direktes Teilen klappt auf diesem Gerät nicht. Bitte laden Sie die Datei herunter und hängen Sie sie in Ihrem Mail-Programm an.', shareFailLink: 'Direktes Teilen klappt auf diesem Gerät nicht. Bitte kopieren Sie den Link oder öffnen Sie Ihr Mail-Programm.',
    shareAlt: 'Teilen klappt nicht? Datei herunterladen', handedOver: 'Übergeben am {{date}}', notAllowed: 'Der Browser hat das nicht erlaubt. Bitte versuchen Sie es erneut oder nutzen Sie einen anderen Weg.',
    netFail: 'Der Server ist gerade nicht erreichbar. Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.',
    linesMore: 'Gezeigt werden {{n}} von {{total}} Positionen. Alle Positionen stehen in der Original-Datei.', creditHint: 'Das ist eine Gutschrift. Sie müssen nichts bezahlen.',
    badHintRead: 'Die Rechnung ist noch nicht gespeichert. Tippen Sie auf „{{btn}}“, um sie abzulegen. Bitten Sie den Absender um eine korrigierte E-Rechnung oder klären Sie es mit Ihrem Steuerbüro.',
    okHintT: 'E-Rechnung geprüft – mit Hinweis', okHint: 'Grundprüfung nach EN 16931: {{n}} Regeln geprüft. Bitte beachten Sie:', vatCalcOf: 'Umsatzsteuer passt nicht zum Nettobetrag (bei {{n}} von {{o}} Steuersätzen).',
    dateNeed: 'Bitte geben Sie ein Datum ein.', dueTaken: 'Die Zahlungsfrist steht unter „Fristen“.', invAsk: 'Auf Anschaffungen prüfen (1 KI-Auswertung)', invAskH: 'Sind Geräte oder Möbel dabei? AppBüro kann die Positionen für Ihr Inventar prüfen.', invNone: 'Keine Anschaffungen gefunden.',
    retainPre: 'Nach dem Archivieren mindestens aufbewahren bis {{date}} ({{n}} Jahre ab Jahresende).', copy: 'kopieren', stTrial0: 'Kostenloser Test · endet heute',
    ro7: 'Nur noch lesen und herunterladen: Ihre Unterlagen werden ab dem {{date}} endgültig gelöscht. Bitte laden Sie vorher alles herunter.', ro1: 'Ihre Unterlagen können ab morgen endgültig gelöscht werden. Bitte laden Sie jetzt alles herunter.', ro0: 'Ihre Unterlagen können ab heute endgültig gelöscht werden. Bitte laden Sie jetzt alles herunter.',
    hide: 'Ausblenden', dutUpd: 'Geänderte Punkte in Ihrer Pflichtenliste: {{n}}', pcNo: 'Kein neuer Ordner freigegeben. Belege werden weiter in „{{name}}“ gespeichert.', pcNo0: 'Kein Ordner freigegeben. Bitte wählen Sie den Ordner noch einmal und erlauben Sie den Zugriff.',
    planStart: 'Paket Start', planFull: 'Paket Komplett', planUntil: 'Laufzeit bis {{date}}', planOpen: 'ohne festes Enddatum', mailNeed: 'Bitte tragen Sie zuerst eine gültige E-Mail-Adresse ein.',
    exInv: '{{format}}: Rechnung {{no}} von {{from}} vom {{date}} über {{sum}}.', exDue: 'Zu zahlen bis {{date}}.', exCredit: '{{format}}: Gutschrift {{no}} von {{from}} vom {{date}} über {{sum}}. Sie müssen nichts bezahlen.',
    s1: 'Rechnung sachlich prüfen (Leistung erhalten, Preise korrekt)', s2: 'Bis {{date}} bezahlen', s2o: 'Zahlung veranlassen', s3: 'Für den Steuerberater als Vorbuchhaltung markieren', c1: 'Gutschrift prüfen: Stimmen Betrag und Bezug zur ursprünglichen Rechnung?', c2: 'Prüfen, ob das Geld eingeht oder verrechnet wird' },
  tr: { shareFail: 'Bu cihazda doğrudan paylaşım çalışmıyor. Lütfen dosyayı indirin ve e-posta programınızda ekleyin.', shareFailLink: 'Bu cihazda doğrudan paylaşım çalışmıyor. Lütfen bağlantıyı kopyalayın veya e-posta programınızı açın.',
    shareAlt: 'Paylaşım çalışmıyor mu? Dosyayı indirin', handedOver: '{{date}} tarihinde teslim edildi', notAllowed: 'Tarayıcı buna izin vermedi. Lütfen tekrar deneyin veya başka bir yol kullanın.',
    netFail: 'Sunucuya şu anda ulaşılamıyor. Lütfen bağlantınızı kontrol edip tekrar deneyin.',
    linesMore: '{{total}} kalemden {{n}} tanesi gösteriliyor. Tüm kalemler orijinal dosyadadır.', creditHint: 'Bu bir iade faturasıdır. Ödeme yapmanız gerekmez.',
    badHintRead: 'Fatura henüz kaydedilmedi. Kaydetmek için „{{btn}}“ düğmesine dokunun. Gönderenden düzeltilmiş bir e-fatura isteyin veya mali müşavirinizle görüşün.',
    okHintT: 'E-fatura kontrol edildi – bir not var', okHint: 'EN 16931’e göre temel kontrol: {{n}} kural kontrol edildi. Lütfen dikkat edin:', vatCalcOf: 'KDV net tutarla uyuşmuyor ({{o}} vergi oranından {{n}} tanesinde).',
    dateNeed: 'Lütfen bir tarih girin.', dueTaken: 'Ödeme tarihi „Süreler“ altında.', invAsk: 'Satın alınan eşyaları kontrol et (1 yapay zekâ değerlendirmesi)', invAskH: 'Cihaz veya mobilya var mı? AppBüro kalemleri envanteriniz için kontrol edebilir.', invNone: 'Envantere uygun eşya bulunamadı.',
    retainPre: 'Arşivledikten sonra en az {{date}} tarihine kadar saklanmalı (yıl sonundan itibaren {{n}} yıl).', copy: 'kopyala', stTrial0: 'Ücretsiz deneme · bugün bitiyor',
    ro7: 'Yalnızca okuma ve indirme: Belgeleriniz {{date}} tarihinden itibaren kalıcı olarak silinir. Lütfen önce her şeyi indirin.', ro1: 'Belgeleriniz yarından itibaren kalıcı olarak silinebilir. Lütfen şimdi her şeyi indirin.', ro0: 'Belgeleriniz bugünden itibaren kalıcı olarak silinebilir. Lütfen şimdi her şeyi indirin.',
    hide: 'Gizle', dutUpd: 'Yükümlülük listenizde değişen maddeler: {{n}}', pcNo: 'Yeni klasöre izin verilmedi. Belgeler „{{name}}“ klasörüne kaydedilmeye devam eder.', pcNo0: 'Klasöre izin verilmedi. Lütfen klasörü yeniden seçin ve erişime izin verin.',
    planStart: 'Start paketi', planFull: 'Komplett paketi', planUntil: '{{date}} tarihine kadar', planOpen: 'sabit bitiş tarihi yok', mailNeed: 'Lütfen önce geçerli bir e-posta adresi girin.',
    exInv: '{{format}}: {{from}} tarafından {{date}} tarihli, {{sum}} tutarında {{no}} numaralı fatura.', exDue: 'Son ödeme tarihi: {{date}}.', exCredit: '{{format}}: {{from}} tarafından {{date}} tarihli, {{sum}} tutarında {{no}} numaralı iade faturası. Ödeme yapmanız gerekmez.',
    s1: 'Faturayı kontrol edin (hizmet alındı mı, fiyatlar doğru mu)', s2: '{{date}} tarihine kadar ödeyin', s2o: 'Ödemeyi yapın', s3: 'Mali müşavir için ön muhasebe olarak işaretleyin', c1: 'İade faturasını kontrol edin: Tutar ve ilgili fatura doğru mu?', c2: 'Paranın gelip gelmediğini veya mahsup edilip edilmediğini kontrol edin' },
  pl: { shareFail: 'Bezpośrednie udostępnianie nie działa na tym urządzeniu. Proszę pobrać plik i dołączyć go w programie pocztowym.', shareFailLink: 'Bezpośrednie udostępnianie nie działa na tym urządzeniu. Proszę skopiować link lub otworzyć program pocztowy.',
    shareAlt: 'Udostępnianie nie działa? Pobierz plik', handedOver: 'Przekazano {{date}}', notAllowed: 'Przeglądarka na to nie pozwoliła. Proszę spróbować ponownie lub innym sposobem.',
    netFail: 'Serwer jest teraz nieosiągalny. Proszę sprawdzić połączenie i spróbować ponownie.',
    linesMore: 'Widoczne pozycje: {{n}} z {{total}}. Wszystkie pozycje są w pliku oryginalnym.', creditHint: 'To jest nota korygująca (Gutschrift). Nie trzeba nic płacić.',
    badHintRead: 'Faktura nie jest jeszcze zapisana. Aby ją odłożyć, proszę dotknąć „{{btn}}”. Proszę poprosić nadawcę o poprawioną e-fakturę lub wyjaśnić to z doradcą podatkowym.',
    okHintT: 'E-faktura sprawdzona – z uwagą', okHint: 'Kontrola podstawowa wg EN 16931: sprawdzono reguł: {{n}}. Proszę zwrócić uwagę:', vatCalcOf: 'VAT nie pasuje do kwoty netto (stawki z błędem: {{n}} z {{o}}).',
    dateNeed: 'Proszę podać datę.', dueTaken: 'Termin płatności jest w „Terminy”.', invAsk: 'Sprawdź pod kątem zakupów (1 analiza AI)', invAskH: 'Są tam urządzenia lub meble? AppBüro może sprawdzić pozycje do inwentarza.', invNone: 'Nie znaleziono zakupów do inwentarza.',
    retainPre: 'Po archiwizacji przechowywać co najmniej do {{date}} (lata od końca roku: {{n}}).', copy: 'kopiuj', stTrial0: 'Bezpłatny test · kończy się dzisiaj',
    ro7: 'Tylko odczyt i pobieranie: od {{date}} dokumenty zostaną trwale usunięte. Proszę wcześniej wszystko pobrać.', ro1: 'Od jutra dokumenty mogą zostać trwale usunięte. Proszę teraz wszystko pobrać.', ro0: 'Od dzisiaj dokumenty mogą zostać trwale usunięte. Proszę teraz wszystko pobrać.',
    hide: 'Ukryj', dutUpd: 'Zmienione punkty na liście obowiązków: {{n}}', pcNo: 'Nie udostępniono nowego folderu. Dokumenty są nadal zapisywane w „{{name}}”.', pcNo0: 'Nie udostępniono folderu. Proszę wybrać folder ponownie i zezwolić na dostęp.',
    planStart: 'Pakiet Start', planFull: 'Pakiet Komplett', planUntil: 'ważny do {{date}}', planOpen: 'bez stałej daty końcowej', mailNeed: 'Proszę najpierw podać prawidłowy adres e-mail.',
    exInv: '{{format}}: faktura {{no}} od {{from}} z {{date}} na kwotę {{sum}}.', exDue: 'Do zapłaty do {{date}}.', exCredit: '{{format}}: nota korygująca {{no}} od {{from}} z {{date}} na kwotę {{sum}}. Nie trzeba nic płacić.',
    s1: 'Sprawdzić fakturę (usługa wykonana, ceny poprawne)', s2: 'Zapłacić do {{date}}', s2o: 'Zlecić płatność', s3: 'Oznaczyć dla doradcy podatkowego jako dokument księgowy', c1: 'Sprawdzić notę korygującą: czy kwota i faktura pierwotna się zgadzają?', c2: 'Sprawdzić, czy pieniądze wpłyną lub zostaną rozliczone' },
  ru: { shareFail: 'На этом устройстве поделиться напрямую не получается. Скачайте файл и прикрепите его в почтовой программе.', shareFailLink: 'На этом устройстве поделиться напрямую не получается. Скопируйте ссылку или откройте почтовую программу.',
    shareAlt: 'Не получается поделиться? Скачать файл', handedOver: 'Передано {{date}}', notAllowed: 'Браузер это не разрешил. Попробуйте ещё раз или выберите другой способ.',
    netFail: 'Сервер сейчас недоступен. Проверьте соединение и попробуйте ещё раз.',
    linesMore: 'Показано позиций: {{n}} из {{total}}. Все позиции есть в исходном файле.', creditHint: 'Это кредит-нота (возврат). Платить ничего не нужно.',
    badHintRead: 'Счёт ещё не сохранён. Чтобы сохранить его, нажмите «{{btn}}». Попросите отправителя прислать исправленный э-счёт или уточните у налогового консультанта.',
    okHintT: 'Э-счёт проверен – есть замечание', okHint: 'Базовая проверка по EN 16931: проверено правил: {{n}}. Обратите внимание:', vatCalcOf: 'НДС не соответствует сумме нетто (ставок с ошибкой: {{n}} из {{o}}).',
    dateNeed: 'Введите дату.', dueTaken: 'Срок оплаты указан в разделе «Сроки».', invAsk: 'Проверить на покупки (1 ИИ-анализ)', invAskH: 'Есть приборы или мебель? AppBüro может проверить позиции для вашего инвентаря.', invNone: 'Покупок для инвентаря не найдено.',
    retainPre: 'После архивирования хранить как минимум до {{date}} (лет с конца года: {{n}}).', copy: 'копировать', stTrial0: 'Бесплатный тест · заканчивается сегодня',
    ro7: 'Только чтение и скачивание: с {{date}} ваши документы будут окончательно удалены. Скачайте всё заранее.', ro1: 'Начиная с завтрашнего дня ваши документы могут быть окончательно удалены. Скачайте всё сейчас.', ro0: 'Начиная с сегодняшнего дня ваши документы могут быть окончательно удалены. Скачайте всё сейчас.',
    hide: 'Скрыть', dutUpd: 'Изменённые пункты в списке обязанностей: {{n}}', pcNo: 'Доступ к новой папке не разрешён. Документы по-прежнему сохраняются в «{{name}}».', pcNo0: 'Доступ к папке не разрешён. Выберите папку ещё раз и разрешите доступ.',
    planStart: 'Пакет Start', planFull: 'Пакет Komplett', planUntil: 'действует до {{date}}', planOpen: 'без фиксированной даты окончания', mailNeed: 'Сначала введите действительный адрес эл. почты.',
    exInv: '{{format}}: счёт {{no}} от {{from}} от {{date}} на сумму {{sum}}.', exDue: 'Оплатить до {{date}}.', exCredit: '{{format}}: кредит-нота {{no}} от {{from}} от {{date}} на сумму {{sum}}. Платить ничего не нужно.',
    s1: 'Проверить счёт (услуга получена, цены верны)', s2: 'Оплатить до {{date}}', s2o: 'Произвести оплату', s3: 'Отметить для налогового консультанта как бухгалтерский документ', c1: 'Проверить кредит-ноту: верны ли сумма и исходный счёт?', c2: 'Проверить, поступят ли деньги или будут зачтены' },
  ar: { shareFail: 'المشاركة المباشرة لا تعمل على هذا الجهاز. يرجى تنزيل الملف وإرفاقه في برنامج البريد.', shareFailLink: 'المشاركة المباشرة لا تعمل على هذا الجهاز. يرجى نسخ الرابط أو فتح برنامج البريد.',
    shareAlt: 'المشاركة لا تعمل؟ نزّل الملف', handedOver: 'سُلِّم في {{date}}', notAllowed: 'لم يسمح المتصفح بذلك. يرجى المحاولة مرة أخرى أو استخدام طريقة أخرى.',
    netFail: 'لا يمكن الوصول إلى الخادم الآن. يرجى التحقق من الاتصال والمحاولة مرة أخرى.',
    linesMore: 'المعروض {{n}} من أصل {{total}} من البنود. جميع البنود موجودة في الملف الأصلي.', creditHint: 'هذا إشعار دائن. لا يلزمك دفع أي شيء.',
    badHintRead: 'لم تُحفظ الفاتورة بعد. لحفظها اضغط «{{btn}}». اطلب من المرسل فاتورة إلكترونية مصححة أو استوضح الأمر مع مكتب الاستشارات الضريبية.',
    okHintT: 'تم فحص الفاتورة الإلكترونية – مع ملاحظة', okHint: 'فحص أساسي وفق EN 16931: القواعد التي تم فحصها: {{n}}. يرجى الانتباه:', vatCalcOf: 'ضريبة القيمة المضافة لا تطابق المبلغ الصافي (النسب الخاطئة: {{n}} من {{o}}).',
    dateNeed: 'يرجى إدخال تاريخ.', dueTaken: 'موعد الدفع موجود في «المواعيد».', invAsk: 'فحص المشتريات (تحليل واحد بالذكاء الاصطناعي)', invAskH: 'هل توجد أجهزة أو أثاث؟ يستطيع AppBüro فحص البنود من أجل الجرد.', invNone: 'لم يُعثر على مشتريات للجرد.',
    retainPre: 'بعد الأرشفة يجب الاحتفاظ به حتى {{date}} على الأقل (عدد السنوات من نهاية السنة: {{n}}).', copy: 'نسخ', stTrial0: 'تجربة مجانية · تنتهي اليوم',
    ro7: 'القراءة والتنزيل فقط: ستُحذف مستنداتك نهائيًا ابتداءً من {{date}}. يرجى تنزيل كل شيء قبل ذلك.', ro1: 'قد تُحذف مستنداتك نهائيًا ابتداءً من الغد. يرجى تنزيل كل شيء الآن.', ro0: 'قد تُحذف مستنداتك نهائيًا ابتداءً من اليوم. يرجى تنزيل كل شيء الآن.',
    hide: 'إخفاء', dutUpd: 'البنود المعدّلة في قائمة التزاماتك: {{n}}', pcNo: 'لم يُسمح بمجلد جديد. تُحفظ المستندات كما كانت في «{{name}}».', pcNo0: 'لم يُسمح بالوصول إلى المجلد. يرجى اختيار المجلد مرة أخرى والسماح بالوصول.',
    planStart: 'باقة Start', planFull: 'باقة Komplett', planUntil: 'سارية حتى {{date}}', planOpen: 'دون تاريخ انتهاء ثابت', mailNeed: 'يرجى إدخال عنوان بريد إلكتروني صالح أولًا.',
    exInv: '{{format}}: فاتورة {{no}} من {{from}} بتاريخ {{date}} بمبلغ {{sum}}.', exDue: 'يجب الدفع حتى {{date}}.', exCredit: '{{format}}: إشعار دائن {{no}} من {{from}} بتاريخ {{date}} بمبلغ {{sum}}. لا يلزمك دفع أي شيء.',
    s1: 'مراجعة الفاتورة (هل استُلمت الخدمة وهل الأسعار صحيحة)', s2: 'الدفع حتى {{date}}', s2o: 'إجراء الدفع', s3: 'وضع علامة محاسبة أولية للمستشار الضريبي', c1: 'مراجعة الإشعار الدائن: هل المبلغ والفاتورة الأصلية صحيحان؟', c2: 'التحقق من وصول المبلغ أو احتسابه' },
  ro: { shareFail: 'Partajarea directă nu funcționează pe acest dispozitiv. Vă rugăm să descărcați fișierul și să îl atașați în programul de e-mail.', shareFailLink: 'Partajarea directă nu funcționează pe acest dispozitiv. Vă rugăm să copiați linkul sau să deschideți programul de e-mail.',
    shareAlt: 'Partajarea nu merge? Descărcați fișierul', handedOver: 'Predat la {{date}}', notAllowed: 'Browserul nu a permis acest lucru. Vă rugăm să încercați din nou sau să folosiți altă cale.',
    netFail: 'Serverul nu poate fi contactat acum. Vă rugăm să verificați conexiunea și să încercați din nou.',
    linesMore: 'Poziții afișate: {{n}} din {{total}}. Toate pozițiile sunt în fișierul original.', creditHint: 'Aceasta este o notă de credit. Nu trebuie să plătiți nimic.',
    badHintRead: 'Factura nu este încă salvată. Atingeți „{{btn}}” pentru a o arhiva. Cereți expeditorului o e-factură corectată sau clarificați cu biroul de contabilitate.',
    okHintT: 'E-factură verificată – cu o observație', okHint: 'Verificare de bază conform EN 16931: reguli verificate: {{n}}. Vă rugăm să rețineți:', vatCalcOf: 'TVA nu corespunde sumei nete (cote cu eroare: {{n}} din {{o}}).',
    dateNeed: 'Vă rugăm să introduceți o dată.', dueTaken: 'Termenul de plată este la „Termene”.', invAsk: 'Verificați achizițiile (1 analiză AI)', invAskH: 'Sunt aparate sau mobilier? AppBüro poate verifica pozițiile pentru inventar.', invNone: 'Nu au fost găsite achiziții pentru inventar.',
    retainPre: 'După arhivare, de păstrat cel puțin până la {{date}} (ani de la sfârșitul anului: {{n}}).', copy: 'copiază', stTrial0: 'Test gratuit · se încheie astăzi',
    ro7: 'Doar citire și descărcare: începând cu {{date}} documentele vor fi șterse definitiv. Vă rugăm să descărcați totul înainte.', ro1: 'Începând de mâine documentele pot fi șterse definitiv. Vă rugăm să descărcați acum totul.', ro0: 'Începând de astăzi documentele pot fi șterse definitiv. Vă rugăm să descărcați acum totul.',
    hide: 'Ascunde', dutUpd: 'Puncte modificate în lista de obligații: {{n}}', pcNo: 'Nu a fost permis un dosar nou. Documentele se salvează în continuare în „{{name}}”.', pcNo0: 'Accesul la dosar nu a fost permis. Vă rugăm să alegeți din nou dosarul și să permiteți accesul.',
    planStart: 'Pachetul Start', planFull: 'Pachetul Komplett', planUntil: 'valabil până la {{date}}', planOpen: 'fără dată fixă de încheiere', mailNeed: 'Vă rugăm să introduceți mai întâi o adresă de e-mail validă.',
    exInv: '{{format}}: factura {{no}} de la {{from}} din {{date}}, în valoare de {{sum}}.', exDue: 'De plătit până la {{date}}.', exCredit: '{{format}}: nota de credit {{no}} de la {{from}} din {{date}}, în valoare de {{sum}}. Nu trebuie să plătiți nimic.',
    s1: 'Verificați factura (serviciu primit, prețuri corecte)', s2: 'Plătiți până la {{date}}', s2o: 'Efectuați plata', s3: 'Marcați pentru contabil ca document contabil', c1: 'Verificați nota de credit: suma și factura inițială sunt corecte?', c2: 'Verificați dacă banii sosesc sau se compensează' },
};
for (const l of Object.keys(HF_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].hf = Object.assign({}, I18N[l].hf || {}, HF_TEXT[l]); }

/* Fertig-Meldung „1 Beleg abgelegt, 1 Gegenstand neu“ (F-54); andere Sprachen zählen schon neutral oder brauchen keine Mehrzahl */
function bulkDoneText(n, m) {
  if (lang === 'de') return `Fertig: ${n} ${n === 1 ? 'Beleg' : 'Belege'} abgelegt, ${m} ${m === 1 ? 'Gegenstand' : 'Gegenstände'} neu im Inventar.`;
  return t('ba.bulkDone', { count: n, assets: m });
}

/* Datei über 10 MB: Original wird nicht aufbewahrt – das ehrlich sagen (F-35) */
{
  const TOO_BIG = {
    de: 'Die Datei ist größer als 10 MB. AppBüro speichert die Rechnungsangaben und eine gekürzte Kopie. Bitte bewahren Sie die Original-Datei selbst auf.',
    tr: 'Dosya 10 MB’tan büyük. AppBüro fatura bilgilerini ve kısaltılmış bir kopyayı saklar. Lütfen orijinal dosyayı kendiniz saklayın.',
    pl: 'Plik ma ponad 10 MB. AppBüro zapisuje dane faktury i skróconą kopię. Proszę zachować plik oryginalny u siebie.',
    ru: 'Файл больше 10 МБ. AppBüro сохраняет данные счёта и сокращённую копию. Сохраните исходный файл у себя.',
    ar: 'الملف أكبر من 10 ميغابايت. يحفظ AppBüro بيانات الفاتورة ونسخة مختصرة. يرجى الاحتفاظ بالملف الأصلي لديك.',
    ro: 'Fișierul are peste 10 MB. AppBüro salvează datele facturii și o copie scurtată. Vă rugăm să păstrați dumneavoastră fișierul original.',
  };
  for (const l of Object.keys(TOO_BIG)) I18N[l].ein = Object.assign({}, I18N[l].ein, { origTooBig: TOO_BIG[l] });
}

/** Text in einer bestimmten Sprache (gespeicherte Belegtexte bleiben deutsch, Anzeige folgt der App-Sprache) */
function I18nIn(l, key, vars) {
  const get = (x) => key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), x);
  const s = get(I18N[l]) || get(I18N.de) || '';
  return String(s).replace(/\{\{(\w+)\}\}/g, (_, v) => (vars && vars[v] !== undefined ? vars[v] : ''));
}

/* ---------- E-Rechnung: Erklärung und Schritte in der App-Sprache (F-34), Gutschrift (F-06) ---------- */
function einvText(e, credit, tr) {
  const pay = !credit && (e.payable ?? e.gross ?? 0) > 0;
  const v = { format: e.format, no: e.number || '', from: (e.seller && e.seller.name) || '–', date: fmtDate(e.issue_date), sum: money(credit ? Math.abs(e.gross ?? e.payable ?? 0) : e.gross ?? e.payable, e.currency) };
  return {
    explanation: credit ? tr('hf.exCredit', v) : tr('hf.exInv', v) + (pay && e.due_date ? ' ' + tr('hf.exDue', { date: fmtDate(e.due_date) }) : ''),
    next_steps: credit ? [tr('hf.c1'), tr('hf.c2'), tr('hf.s3')] : [tr('hf.s1')].concat(pay ? [e.due_date ? tr('hf.s2', { date: fmtDate(e.due_date) }) : tr('hf.s2o')] : [], [tr('hf.s3')]),
  };
}
const einvDe = (d) => einvText(d.einvoice, einvCredit(d.einvoice), (k, v) => I18nIn('de', k, v));
function einvExpl(d) {
  const e = d.einvoice, x = String(d.explanation || '');
  if (!e || !(x === einvDe(d).explanation || x.startsWith(`${e.format}: Rechnung `))) return x; // von der KI oder von Hand: unverändert
  return einvText(e, einvCredit(e), t).explanation;
}
function einvStep(d, s) {
  if (!d.einvoice) return s;
  const i = einvDe(d).next_steps.indexOf(s);
  return i < 0 ? s : einvText(d.einvoice, einvCredit(d.einvoice), t).next_steps[i];
}
/* Hinweis unter der Positionsliste, wenn nicht alle Positionen im Beleg stehen (F-49) */
{
  const orig = einvoiceTable;
  einvoiceTable = function (e) {
    const h = orig.apply(this, arguments);
    return e && e.lines_total > (e.lines || []).length ? `${h}<p class="small muted">${esc(t('hf.linesMore', { n: e.lines.length, total: e.lines_total }))}</p>` : h;
  };
}

/* ---------- Speichern ohne halbe Belege (F-35, F-36, F-40, F-49) ---------- */
/** Seite einer XML-Rechnung für den Zwischenspeicher. Ist die Kopie gekürzt, zählt für „schon gespeichert?“ die Prüfsumme der ganzen Datei;
 *  über 10 MB (Original wird nicht aufbewahrt) stehen Angaben und Prüfergebnis aus der vollständigen Datei gleich dabei. */
async function xmlPage(text, bytes) {
  const xml = einCopy(text); if (xml === text) return { xml };
  const p = { xml, xml_sha: await einSha(bytes) };
  if (bytes.length > ORIG_MAX) { const e = parseEInvoice(text); if (e) Object.assign(p, { xml: xml.slice(0, 90000), einv: einvSlim(e), einv_check: einvCheck(text) }); }
  return p;
}
const pageSrc = (pg) => pg.dataUrl || (pg.xml_sha ? 'xml:' + pg.xml_sha : pg.xml) || '';
/** Reicht der Speicher? Sonst gleich „Speicher voll“ zeigen, statt mittendrin abzubrechen */
function quotaCheck(bytes) {
  const A = S.acct; if (!A || !A.quota_bytes) return;
  if ((Number(A.used_bytes) || 0) + bytes > A.quota_bytes) throw Object.assign(new Error('appbuero_quota'), { code: 'quota' });
}
/** Speichern gescheitert: Seiten und Originale zurück in den Entwurf (zum erneuten Versuch) bzw. ganz entfernen – nichts bleibt verwaist */
async function scanUndo(id, items, drop) {
  if (getDoc(id)) return; // Beleg ist gespeichert – nichts zurücknehmen
  const back = !drop && items.length > 0;
  for (const col of ['pages', 'origs']) {
    for (let n = 0; n < 50; n++) {
      let list = []; try { list = await store.where(col, 'docId', id); } catch (e) { console.warn(e); break; }
      for (const x of list) { try { if (back) await store.put(col, Object.assign(x, { docId: 'draft' })); else await store.del(col, x.id); } catch (e) { console.warn(e); n = 50; } }
      if (list.length < 200) break;
    }
  }
  if (drop) { for (const it of items) await store.del('pages', it.id).catch(() => {}); await origDrop(items.map((i) => i.id)).catch(() => {}); }
  if (typeof kontoRefreshSoon === 'function' && KH()) kontoRefreshSoon();
}
/** SHA-256 genau der gelieferten Datei (F-48) */
async function fileSha(x) {
  try { const u8 = typeof x === 'string' ? new TextEncoder().encode(x) : new Uint8Array(await (x.arrayBuffer ? x : new Blob([x])).arrayBuffer()); return await einSha(u8); } catch (e) { console.warn(e); return ''; }
}

/* ---------- Aufbewahrung (F-28, F-50): Ende des Kalenderjahres + 8 Jahre (Buchungsbelege), 6 (Geschäftsbriefe, Verträge), 10 (Bücher, Abschlüsse) ---------- */
function retainYears(d) {
  if (/jahresabschluss|bilanz|kassenbuch|inventurliste|verfahrensdokumentation/i.test(`${d.doc_type || ''} ${d.title || ''}`) || d.generated === 'vdoc') return 10;
  return accTypeOf(d) || d.einvoice ? 8 : 6;
}
function retainUntil(d) {
  const y = (v) => Number(String(v || '').slice(0, 4)) || 0, now = Number(todayISO().slice(0, 4));
  let from = y(d.document_date) || y(d.created_at) || now;
  if (d.is_contract) from = Math.max(from, y(d.contract_end) || now); // Verträge: erst nach Vertragsende
  return `${from + retainYears(d)}-12-31`;
}

/* ---------- Konto: Lesemodus, Laufzeit, Ausblenden, KI-Rest ---------- */
function ktoRoText(A) {
  const n = ktoDays(A.delete_at), date = fmtDate(A.delete_at);
  if (A.delete_at && n <= 7) return n <= 0 ? t('hf.ro0') : n === 1 ? t('hf.ro1') : t('hf.ro7', { date }); // F-03/F-04: kurz vor der Löschung keine Beruhigung mehr
  return t(A.contract ? 'vr.cBanner' : 'kto.roBanner', { date });
}
const ktoPlanLine = (A) => [t('kto.stActive'), t(A.plan === 'start' ? 'hf.planStart' : 'hf.planFull'), A.paid_until ? t('hf.planUntil', { date: fmtDate(A.paid_until) }) : t('hf.planOpen')].join(' · '); // F-37
const hfHidden = (k) => ktoLS('appbuero.hide.' + k) === todayISO(); // F-25: für heute ausgeblendet
/** KI-Rest vom Server (Tabelle ai_usage, nur eigene Zeilen) – so stimmt der Hinweis auch auf einem neuen Gerät (F-38, F-58) */
async function aiQuotaLoad() {
  const H = KH(); if (!H || !H.account.aiUsage) return;
  try {
    const u = await H.account.aiUsage(); if (!u) return;
    const A = S.acct || {}, anon = ktoAnon();
    const start = A.plan === 'start' && A.state === 'active', mLimit = start ? 120 : 300;
    const mLeft = u.usd >= (start ? 3 : 5) ? 0 : Math.max(0, mLimit - u.month), day = anon && mLeft > 0; // ohne E-Mail zusätzlich 5 je Tag
    const before = JSON.stringify(ktoAiQuota());
    ktoLS('appbuero.aiQuota', JSON.stringify({ at: new Date().toISOString().slice(0, 10), left: day ? Math.max(0, Math.min(5 - u.day, mLeft)) : mLeft, limit: day ? 5 : mLimit, period: day ? 'day' : 'month' }));
    if (JSON.stringify(ktoAiQuota()) !== before) ktoSafeRender();
  } catch (e) { console.warn(e); }
}
// Scan-Seite: keine KI-Werbung, wenn heute/diesen Monat keine Auswertung mehr übrig ist (F-58)
{
  const orig = VIEWS.scan.render;
  VIEWS.scan.render = function () {
    const h = orig.apply(this, arguments), q = KH() ? ktoAiQuota() : null;
    if (!q || q.left > 0) return h;
    return h.split(esc(t('web.moreHint'))).join(esc(t(q.period === 'month' ? 'kto.aiLeftM0' : 'kto.aiLeft0')));
  };
}

/* ---------- Sprache (F-31, F-53) ---------- */
const langKey = () => 'appbuero.langLocal.' + (store.uid || '');
const langLocal = () => { const l = ktoLS(langKey()); return LANGS.includes(l) ? l : null; };
/** Sprache wechseln: Eingaben im offenen Formular behalten; im Lesemodus nur auf diesem Gerät merken (Speichern ist dort gesperrt) */
async function langSave(v) {
  const keep = [...document.querySelectorAll('#main input[id],#main textarea[id],#main select[id]')].filter((el) => !/^(file|password|checkbox|radio)$/.test(el.type) && el.value !== (el.tagName === 'SELECT' ? '' : el.defaultValue)).map((el) => [el.id, el.value]);
  if (S.view === 'task') keepTaskInputs();
  setLang(v);
  if (keep.length) setTimeout(() => { for (const [id, x] of keep) { const el = document.getElementById(id); if (el && el.value !== x) { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); } } }, 0);
  if (!S.profile) return;
  if (typeof ktoRO === 'function' && ktoRO()) { ktoLS(langKey(), v); return; }
  S.profile = Object.assign({}, S.profile, { language: v });
  render(); // sofort zeigen, auch wenn das Speichern dauert oder scheitert
  await store.setProfile(S.profile); ktoLS(langKey(), null);
}

/* ---------- Pflichten: Hinweis auf der Startseite (F-43) ---------- */
{
  const r = VIEWS.home.render, a = VIEWS.home.after;
  VIEWS.home.render = function () { const h = r.apply(this, arguments); return S.profile && dutSetup() && !ktoRO() ? dutNews() + h : h; };
  VIEWS.home.after = function () { if (a) a.apply(this, arguments); dutCheck(); };
}

/* ---------- E-Mail-Adressen (F-51): höchstens 254 Zeichen, vor dem @ höchstens 64 ---------- */
function mailLenOk(m) { const s = String(m || ''); return s.length <= 254 && s.lastIndexOf('@') <= 64; }

/* ---------- Zusatzsicherheit beim Anmelden (Wunsch Dogan 23.12.2026) – verständlicher Name statt „Zwei-Faktor-Anmeldung“ ---------- */
{
  const Z = {
    de: { mfaTitle: 'Zusatzsicherheit beim Anmelden', mfaOff: 'Aus. Mit der Zusatzsicherheit brauchen Sie beim Anmelden außer dem Passwort einen Code aus einer App auf Ihrem Handy. So kommt niemand an Ihre Unterlagen, auch wenn er Ihr Passwort kennt.', mfaDone: 'Die Zusatzsicherheit ist eingeschaltet.', mfaDisableQ: 'Zusatzsicherheit wirklich ausschalten? Dann reicht zum Anmelden wieder das Passwort.', mfaDisabled: 'Die Zusatzsicherheit ist ausgeschaltet.' },
    tr: { mfaTitle: 'Girişte ek güvenlik', mfaOff: 'Kapalı. Ek güvenlik açıkken girişte şifrenin yanında telefonunuzdaki bir uygulamadan kod gerekir. Böylece şifrenizi bilen biri bile belgelerinize ulaşamaz.', mfaDone: 'Ek güvenlik açıldı.', mfaDisableQ: 'Ek güvenlik gerçekten kapatılsın mı? O zaman giriş için yine yalnızca şifre yeterli olur.', mfaDisabled: 'Ek güvenlik kapatıldı.' },
    pl: { mfaTitle: 'Dodatkowe zabezpieczenie logowania', mfaOff: 'Wyłączone. Z dodatkowym zabezpieczeniem przy logowaniu oprócz hasła potrzebny jest kod z aplikacji na telefonie. Dzięki temu nikt nie dostanie się do Państwa dokumentów, nawet znając hasło.', mfaDone: 'Dodatkowe zabezpieczenie jest włączone.', mfaDisableQ: 'Na pewno wyłączyć dodatkowe zabezpieczenie? Wtedy do logowania znów wystarczy hasło.', mfaDisabled: 'Dodatkowe zabezpieczenie jest wyłączone.' },
    ru: { mfaTitle: 'Дополнительная защита входа', mfaOff: 'Выключена. С дополнительной защитой при входе кроме пароля нужен код из приложения на вашем телефоне. Так никто не получит доступ к вашим документам, даже зная пароль.', mfaDone: 'Дополнительная защита включена.', mfaDisableQ: 'Действительно выключить дополнительную защиту? Тогда для входа снова будет достаточно пароля.', mfaDisabled: 'Дополнительная защита выключена.' },
    ar: { mfaTitle: 'حماية إضافية عند تسجيل الدخول', mfaOff: 'متوقفة. مع الحماية الإضافية تحتاج عند الدخول إلى رمز من تطبيق على هاتفك إلى جانب كلمة المرور. هكذا لا يصل أحد إلى مستنداتك حتى لو عرف كلمة مرورك.', mfaDone: 'تم تفعيل الحماية الإضافية.', mfaDisableQ: 'هل تريد فعلًا إيقاف الحماية الإضافية؟ عندها تكفي كلمة المرور للدخول من جديد.', mfaDisabled: 'تم إيقاف الحماية الإضافية.' },
    ro: { mfaTitle: 'Siguranță suplimentară la conectare', mfaOff: 'Oprită. Cu siguranța suplimentară aveți nevoie la conectare, pe lângă parolă, de un cod dintr-o aplicație de pe telefon. Astfel nimeni nu ajunge la documentele dumneavoastră, chiar dacă vă știe parola.', mfaDone: 'Siguranța suplimentară este pornită.', mfaDisableQ: 'Sigur doriți să opriți siguranța suplimentară? Atunci pentru conectare va fi suficientă din nou parola.', mfaDisabled: 'Siguranța suplimentară este oprită.' },
  };
  for (const l of Object.keys(Z)) I18N[l].vr = Object.assign({}, I18N[l].vr, Z[l]);
}

/* ---------- Knöpfe ---------- */
document.addEventListener('click', async (e) => {
  const m = e.target.closest('#mailLink');
  if (m) { // F-32: ohne gültige Adresse nicht einfach ein leeres Mail-Fenster öffnen
    const to = val('l_email').trim();
    if (!to || !mailOk(to) || !mailLenOk(to)) { e.preventDefault(); fieldErr('l_email', t('hf.mailNeed')); }
    return;
  }
  const a = e.target.closest('[data-a]'); if (!a || a.disabled) return;
  const v = a.dataset.v;
  switch (a.dataset.a) {
    case 'hfSha': return copy(v); // F-19
    case 'hfHide': ktoLS('appbuero.hide.' + v, todayISO()); return render(); // F-25
    case 'hfInvCheck': { // F-09
      const d = getDoc(v); if (!d || S.invEinBusy) return;
      S.invEinBusy = v; render();
      try { const n = await invFromText([d]); if (!n) toast(t('hf.invNone')); } catch (x) { console.warn(x); toast(aiError(x)); }
      S.invEinBusy = null; return render();
    }
  }
});
