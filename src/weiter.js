/* =================== Testphase, geführte Einrichtung, „AppBüro weiter nutzen“, „An Steuerbüro übergeben“ (05.12.2026) ===================
   Entscheidungen Dogan 05.12.2026 (Vertriebskonzept Teil A): nie „Abo“; Knopf „AppBüro weiter nutzen“; Preise Start/Komplett netto + brutto
   mit Einführungsangebot bis zu EINEM festen Datum (EO_PRICES.introUntil); kein Bezahlsystem → nur „Unverbindlich anfragen“.
   Die Lösch- und Lesefristen kommen weiter allein vom Server (S.acct.delete_at) – die Texte passen sich der geltenden Regel an. */
/* Dogan 17.12.2026: Einführungspreis gilt 3 Monate ab Online-Gang (geplant 01.01.2027 → bis 31.03.2027). Verschiebt sich der Online-Gang,
   NUR goLive ändern – Enddatum, App-Texte und KI-Hinweis passen sich an (Startseite: Datum dort von Hand nachziehen).
   Wer bis zum Enddatum startet, erhält eine Preisgarantie für guaranteeMonths ab Vertragsbeginn (Rechts-Chat 17.12., statt „dauerhaft“). */
const eoIntroEnd = (goLive, months) => { const [y, m, d] = goLive.split('-').map(Number); const e = new Date(Date.UTC(y, m - 1 + months, d) - 864e5); return e.toISOString().slice(0, 10); };
const EO_PRICES = { goLive: '2027-01-01', introMonths: 3, guaranteeMonths: 12, vat: 0.19, start: { intro: 14.9, reg: 19.9 }, komplett: { intro: 29.9, reg: 39.9 } };
EO_PRICES.introUntil = eoIntroEnd(EO_PRICES.goLive, EO_PRICES.introMonths);
const WN_TEXT = {
  de: {
    smSent: 'Fast geschafft: Wir haben einen Bestätigungslink an {{mail}} geschickt. Sie können AppBüro schon jetzt nutzen.',
    smTaken: 'Für {{mail}} gibt es schon ein AppBüro-Konto. Ihr Test läuft jetzt ohne E-Mail. Möchten Sie sich lieber in Ihrem Konto anmelden?',
    smLogin: 'Zu meinem Konto', smStay: 'Hier weiter testen',
    smFail: 'Ihre E-Mail-Adresse konnte gerade nicht eingetragen werden. Sie können sie jederzeit unter „Konto sichern“ nachtragen.',
    step1: 'Schritt 1 von 3: Ihr Betrieb · 2: Ihre Pflichten · 3: Erster Brief',
    step2: 'Schritt 2 von 3: Wählen Sie, was auf Ihren Betrieb zutrifft. AppBüro trägt die Termine für Sie ein.',
    step3: 'Schritt 3 von 3: Fotografieren Sie jetzt einen Brief von Amt, Bank oder Lieferant. AppBüro erklärt ihn in Ihrer Sprache und trägt Fristen ein.',
    step3Done: '✓ {{count}} Pflichten eingetragen, nächste Frist am {{date}}.', hide: 'Ausblenden',
    w4: 'Nie wieder Dokumente in Ordnern durchwühlen', w4s: 'Alle Firmenunterlagen mit einem Klick – dank geordneter Ablage', langHint: 'Briefe auf Wunsch in Ihrer Sprache übersetzt',
    soon: 'Noch {{n}} Tage Test (bis {{date}}).', soon1: 'Ihr Test endet morgen.', soon0: 'Ihr Test endet heute.', secureAdd: 'Sichern Sie Ihr Konto, damit nichts verloren geht.',
    roBanner: 'Ihr Test ist beendet. Bis {{date}} können Sie alles ansehen und herunterladen, danach wird es gelöscht.',
    roText: 'Ihr Test ist beendet. Scannen und Ändern sind gesperrt. Bis {{date}} können Sie alles ansehen und mit „Alles herunterladen“ sichern. Danach werden Ihre Unterlagen gelöscht.',
    roAi: 'Ihr Test ist beendet. Neue Auswertungen gibt es wieder mit „AppBüro weiter nutzen“.',
    go: 'AppBüro weiter nutzen', sub: 'Ihr digitales Büro – monatlich kündbar',
    intro: 'Einführungspreis bis {{date}}. Wer bis dahin startet, erhält eine Preisgarantie für {{m}} Monate ab Vertragsbeginn.',
    net: 'netto / Monat', gross: '{{p}} inkl. 19 % USt', chosen: 'gewählt', all: 'Alle Leistungen', claimS: 'Verstehen und nichts verpassen', claimK: 'AppBüro erledigt mit',
    year: 'Bei jährlicher Zahlung schenken wir Ihnen 2 Monate. Alle Unterlagen, Fristen und Einstellungen bleiben erhalten.',
    reqSoon: 'Die Online-Bezahlung wird gerade eingerichtet. Tippen Sie auf „Unverbindlich anfragen“ – wir schalten Ihr Konto frei und melden uns per E-Mail.',
    req: 'Unverbindlich anfragen', done: 'Danke! Ihre Anfrage ist eingegangen. Wir melden uns innerhalb von 2 Werktagen.', active: 'AppBüro ist für Sie freigeschaltet. Danke!', stActive: 'Freigeschaltet',
    needMail: 'Damit wir Sie erreichen können, sichern Sie bitte zuerst Ihr Konto mit Ihrer E-Mail-Adresse.',
    quotaSoon: 'Mehr Speicher gibt es mit dem Paket Komplett. Tippen Sie dazu auf „AppBüro weiter nutzen“.',
    aiLeft: 'Noch {{n}} von {{limit}} KI-Auswertungen in diesem Monat.',
    hoBtn: 'An Steuerbüro übergeben', hoOpen: '{{count}} Belege noch nicht übergeben', hoTarget: 'Ziel: {{to}}', hoChange: 'Ziel ändern', hoQ: 'Wohin sollen Ihre Belege gehen?',
    hoNote: 'AppBüro merkt sich Ihre Wahl. Gesendet wird über Ihre eigene Mail-App. Ändern können Sie das Ziel jederzeit.', hoSel: 'Ausgewählte an Steuerbüro übergeben',
    t_datev: 'DATEV Unternehmen online', t_datevS: 'per Upload-Mail', t_lexware: 'Lexware Office', t_lexwareS: 'direkt oder per Belegempfang', t_sevdesk: 'sevDesk', t_sevdeskS: 'per Autobox',
    t_zip: 'ZIP-Datei an Ihr Steuerbüro', t_zipS: 'alle Belege mit Übersicht per E-Mail', t_other: 'Anderes Programm', t_otherS: 'mit eigener Beleg-Adresse',
  },
  tr: {
    smSent: 'Neredeyse tamam: {{mail}} adresine bir onay bağlantısı gönderdik. AppBüro’yu şimdiden kullanabilirsiniz.',
    smTaken: '{{mail}} için zaten bir AppBüro hesabı var. Denemeniz şimdi e-postasız devam ediyor. Bunun yerine hesabınıza giriş yapmak ister misiniz?',
    smLogin: 'Hesabıma git', smStay: 'Burada denemeye devam et',
    smFail: 'E-posta adresiniz şu anda eklenemedi. İstediğiniz zaman „Hesabı güvenceye al“ altından ekleyebilirsiniz.',
    step1: 'Adım 1/3: İşletmeniz · 2: Yükümlülükleriniz · 3: İlk mektup',
    step2: 'Adım 2/3: İşletmeniz için geçerli olanları seçin. AppBüro tarihleri sizin için girer.',
    step3: 'Adım 3/3: Şimdi resmi daireden, bankadan veya tedarikçiden gelen bir mektubu fotoğraflayın. AppBüro onu dilinizde açıklar ve süreleri girer.',
    step3Done: '✓ {{count}} yükümlülük eklendi, sonraki süre {{date}}.', hide: 'Gizle',
    w4: 'Klasörlerde belge aramaya son', w4s: 'Tüm şirket belgeleri tek tıkla – düzenli dosyalar sayesinde', langHint: 'Mektuplar istenirse sizin dilinize çevrilir',
    soon: 'Denemenin bitmesine {{n}} gün ({{date}} tarihine kadar).', soon1: 'Denemeniz yarın bitiyor.', soon0: 'Denemeniz bugün bitiyor.', secureAdd: 'Hiçbir şey kaybolmasın diye hesabınızı güvenceye alın.',
    roBanner: 'Denemeniz bitti. {{date}} tarihine kadar her şeyi görüntüleyip indirebilirsiniz, sonra silinir.',
    roText: 'Denemeniz bitti. Tarama ve değiştirme kapalı. {{date}} tarihine kadar her şeyi görüntüleyebilir ve „Her şeyi indir“ ile kaydedebilirsiniz. Sonra belgeleriniz silinir.',
    roAi: 'Denemeniz bitti. Yeni analizler „AppBüro’yu kullanmaya devam et“ ile tekrar mümkün.',
    go: 'AppBüro’yu kullanmaya devam et', sub: 'Dijital ofisiniz – aylık iptal edilebilir',
    intro: '{{date}} tarihine kadar tanıtım fiyatı. O tarihe kadar başlayanlara sözleşme başlangıcından itibaren {{m}} ay fiyat garantisi.',
    net: 'net / ay', gross: 'KDV %19 dahil {{p}}', chosen: 'seçildi', all: 'Tüm hizmetler', claimS: 'Anlamak ve hiçbir şeyi kaçırmamak', claimK: 'AppBüro işinizi birlikte yapar',
    year: 'Yıllık ödemede 2 ay hediye. Tüm belgeler, süreler ve ayarlar korunur.',
    reqSoon: 'Çevrimiçi ödeme şu anda kuruluyor. „Bağlayıcı olmadan sor“a dokunun – hesabınızı açar ve e-posta ile size döneriz.',
    req: 'Bağlayıcı olmadan sor', done: 'Teşekkürler! Talebiniz alındı. 2 iş günü içinde size döneceğiz.', active: 'AppBüro sizin için açıldı. Teşekkürler!', stActive: 'Açıldı',
    needMail: 'Size ulaşabilmemiz için lütfen önce hesabınızı e-posta adresinizle güvenceye alın.',
    quotaSoon: 'Daha fazla depolama Komplett paketinde var. Bunun için „AppBüro’yu kullanmaya devam et“e dokunun.',
    aiLeft: 'Bu ay {{limit}} yapay zekâ analizinden {{n}} tane kaldı.',
    hoBtn: 'Mali müşavire teslim et', hoOpen: '{{count}} belge henüz teslim edilmedi', hoTarget: 'Hedef: {{to}}', hoChange: 'Hedefi değiştir', hoQ: 'Belgeleriniz nereye gitsin?',
    hoNote: 'AppBüro seçiminizi hatırlar. Gönderim kendi e-posta uygulamanızla yapılır. Hedefi istediğiniz zaman değiştirebilirsiniz.', hoSel: 'Seçilenleri mali müşavire teslim et',
    t_datev: 'DATEV Unternehmen online', t_datevS: 'Upload-Mail ile', t_lexware: 'Lexware Office', t_lexwareS: 'doğrudan veya belge alımı ile', t_sevdesk: 'sevDesk', t_sevdeskS: 'Autobox ile',
    t_zip: 'Mali müşavire ZIP dosyası', t_zipS: 'tüm belgeler özetle e-posta ile', t_other: 'Başka program', t_otherS: 'kendi belge adresiyle',
  },
  pl: {
    smSent: 'Prawie gotowe: wysłaliśmy link potwierdzający na {{mail}}. Już teraz mogą Państwo korzystać z AppBüro.',
    smTaken: 'Dla {{mail}} istnieje już konto AppBüro. Test działa teraz bez e-maila. Czy wolą Państwo zalogować się na swoje konto?',
    smLogin: 'Do mojego konta', smStay: 'Testuj dalej tutaj',
    smFail: 'Nie udało się teraz dodać adresu e-mail. Można go dodać w każdej chwili w „Zabezpiecz konto”.',
    step1: 'Krok 1 z 3: Firma · 2: Obowiązki · 3: Pierwszy list',
    step2: 'Krok 2 z 3: Proszę wybrać, co dotyczy firmy. AppBüro wpisze terminy.',
    step3: 'Krok 3 z 3: Proszę teraz sfotografować list z urzędu, banku lub od dostawcy. AppBüro wyjaśni go w Państwa języku i wpisze terminy.',
    step3Done: '✓ Dodano obowiązki: {{count}}, następny termin {{date}}.', hide: 'Ukryj',
    w4: 'Koniec z przeszukiwaniem folderów', w4s: 'Wszystkie dokumenty firmy jednym kliknięciem – dzięki uporządkowanemu segregatorowi', langHint: 'Listy na życzenie przetłumaczone na Państwa język',
    soon: 'Jeszcze {{n}} dni testu (do {{date}}).', soon1: 'Test kończy się jutro.', soon0: 'Test kończy się dzisiaj.', secureAdd: 'Proszę zabezpieczyć konto, aby nic nie przepadło.',
    roBanner: 'Test zakończony. Do {{date}} można wszystko przeglądać i pobrać, potem dane zostaną usunięte.',
    roText: 'Test zakończony. Skanowanie i zmiany są zablokowane. Do {{date}} można wszystko przeglądać i zapisać przez „Pobierz wszystko”. Potem dokumenty zostaną usunięte.',
    roAi: 'Test zakończony. Nowe analizy znów z „Korzystaj dalej z AppBüro”.',
    go: 'Korzystaj dalej z AppBüro', sub: 'Państwa cyfrowe biuro – z miesięcznym wypowiedzeniem',
    intro: 'Cena wprowadzająca do {{date}}. Kto zacznie do tego dnia, otrzymuje gwarancję ceny na {{m}} miesięcy od rozpoczęcia umowy.',
    net: 'netto / miesiąc', gross: '{{p}} z 19% VAT', chosen: 'wybrano', all: 'Wszystkie usługi', claimS: 'Rozumieć i niczego nie przegapić', claimK: 'AppBüro załatwia razem z Państwem',
    year: 'Przy płatności rocznej 2 miesiące gratis. Wszystkie dokumenty, terminy i ustawienia zostają.',
    reqSoon: 'Płatność online jest właśnie uruchamiana. Proszę dotknąć „Zapytaj niezobowiązująco” – odblokujemy konto i odezwiemy się mailowo.',
    req: 'Zapytaj niezobowiązująco', done: 'Dziękujemy! Zapytanie dotarło. Odezwiemy się w ciągu 2 dni roboczych.', active: 'AppBüro jest odblokowany. Dziękujemy!', stActive: 'Odblokowane',
    needMail: 'Abyśmy mogli się skontaktować, proszę najpierw zabezpieczyć konto adresem e-mail.',
    quotaSoon: 'Więcej miejsca jest w pakiecie Komplett. Proszę dotknąć „Korzystaj dalej z AppBüro”.',
    aiLeft: 'W tym miesiącu pozostało {{n}} z {{limit}} analiz AI.',
    hoBtn: 'Przekaż do doradcy podatkowego', hoOpen: 'Nieprzekazane dokumenty: {{count}}', hoTarget: 'Cel: {{to}}', hoChange: 'Zmień cel', hoQ: 'Dokąd mają trafić dokumenty?',
    hoNote: 'AppBüro zapamięta wybór. Wysyłka przez Państwa aplikację pocztową. Cel można zmienić w każdej chwili.', hoSel: 'Przekaż wybrane do doradcy podatkowego',
    t_datev: 'DATEV Unternehmen online', t_datevS: 'przez Upload-Mail', t_lexware: 'Lexware Office', t_lexwareS: 'bezpośrednio lub przez odbiór dokumentów', t_sevdesk: 'sevDesk', t_sevdeskS: 'przez Autobox',
    t_zip: 'Plik ZIP do doradcy podatkowego', t_zipS: 'wszystkie dokumenty z zestawieniem mailem', t_other: 'Inny program', t_otherS: 'z własnym adresem na dokumenty',
  },
  ru: {
    smSent: 'Почти готово: мы отправили ссылку для подтверждения на {{mail}}. Вы уже можете пользоваться AppBüro.',
    smTaken: 'Для {{mail}} уже есть аккаунт AppBüro. Ваш тест сейчас работает без e-mail. Хотите лучше войти в свой аккаунт?',
    smLogin: 'В мой аккаунт', smStay: 'Продолжить тест здесь',
    smFail: 'Не удалось добавить ваш e-mail. Вы можете сделать это в любое время в разделе «Сохранить аккаунт».',
    step1: 'Шаг 1 из 3: Ваше предприятие · 2: Обязанности · 3: Первое письмо',
    step2: 'Шаг 2 из 3: Выберите, что относится к вашему предприятию. AppBüro внесёт сроки.',
    step3: 'Шаг 3 из 3: Сфотографируйте письмо от ведомства, банка или поставщика. AppBüro объяснит его на вашем языке и внесёт сроки.',
    step3Done: '✓ Обязанностей внесено: {{count}}, следующий срок {{date}}.', hide: 'Скрыть',
    w4: 'Больше не нужно рыться в папках', w4s: 'Все документы фирмы в один клик – благодаря порядку в папках', langHint: 'Письма по желанию переводятся на ваш язык',
    soon: 'Ещё {{n}} дн. теста (до {{date}}).', soon1: 'Ваш тест заканчивается завтра.', soon0: 'Ваш тест заканчивается сегодня.', secureAdd: 'Сохраните аккаунт, чтобы ничего не потерять.',
    roBanner: 'Ваш тест закончился. До {{date}} всё можно просматривать и скачать, затем данные будут удалены.',
    roText: 'Ваш тест закончился. Сканирование и изменения закрыты. До {{date}} всё можно просматривать и сохранить через «Скачать всё». Затем документы будут удалены.',
    roAi: 'Ваш тест закончился. Новые анализы снова доступны через «Продолжить с AppBüro».',
    go: 'Продолжить с AppBüro', sub: 'Ваш цифровой офис – отмена ежемесячно',
    intro: 'Вводная цена до {{date}}. Кто начнёт до этой даты, получает гарантию цены с начала договора (срок в месяцах: {{m}}).',
    net: 'нетто / месяц', gross: '{{p}} с НДС 19 %', chosen: 'выбрано', all: 'Все услуги', claimS: 'Понимать и ничего не пропускать', claimK: 'AppBüro делает вместе с вами',
    year: 'При оплате за год 2 месяца в подарок. Все документы, сроки и настройки сохраняются.',
    reqSoon: 'Онлайн-оплата сейчас настраивается. Нажмите «Запросить без обязательств» – мы откроем доступ и напишем вам.',
    req: 'Запросить без обязательств', done: 'Спасибо! Запрос получен. Мы свяжемся с вами в течение 2 рабочих дней.', active: 'AppBüro для вас открыт. Спасибо!', stActive: 'Открыт',
    needMail: 'Чтобы мы могли с вами связаться, сначала сохраните аккаунт с вашим e-mail.',
    quotaSoon: 'Больше места – в пакете Komplett. Нажмите «Продолжить с AppBüro».',
    aiLeft: 'В этом месяце осталось {{n}} из {{limit}} анализов ИИ.',
    hoBtn: 'Передать налоговому консультанту', hoOpen: 'Не передано документов: {{count}}', hoTarget: 'Цель: {{to}}', hoChange: 'Изменить цель', hoQ: 'Куда отправлять документы?',
    hoNote: 'AppBüro запомнит выбор. Отправка через ваше почтовое приложение. Цель можно изменить в любое время.', hoSel: 'Передать выбранные налоговому консультанту',
    t_datev: 'DATEV Unternehmen online', t_datevS: 'через Upload-Mail', t_lexware: 'Lexware Office', t_lexwareS: 'напрямую или через приём документов', t_sevdesk: 'sevDesk', t_sevdeskS: 'через Autobox',
    t_zip: 'ZIP-файл вашему налоговому консультанту', t_zipS: 'все документы с обзором по e-mail', t_other: 'Другая программа', t_otherS: 'со своим адресом для документов',
  },
  ar: {
    smSent: 'اقتربنا: أرسلنا رابط تأكيد إلى {{mail}}. يمكنك استخدام AppBüro الآن.',
    smTaken: 'يوجد بالفعل حساب AppBüro للعنوان {{mail}}. تجربتك تعمل الآن بدون بريد إلكتروني. هل تفضّل تسجيل الدخول إلى حسابك؟',
    smLogin: 'إلى حسابي', smStay: 'متابعة التجربة هنا',
    smFail: 'تعذّر إضافة بريدك الإلكتروني الآن. يمكنك إضافته في أي وقت من «تأمين الحساب».',
    step1: 'الخطوة 1 من 3: منشأتك · 2: التزاماتك · 3: أول رسالة',
    step2: 'الخطوة 2 من 3: اختر ما ينطبق على منشأتك. يضيف AppBüro المواعيد لك.',
    step3: 'الخطوة 3 من 3: صوّر الآن رسالة من جهة رسمية أو بنك أو مورّد. يشرحها AppBüro بلغتك ويضيف المواعيد.',
    step3Done: '✓ الالتزامات المضافة: {{count}}، الموعد التالي {{date}}.', hide: 'إخفاء',
    w4: 'لا مزيد من البحث في الملفات', w4s: 'كل مستندات الشركة بنقرة واحدة – بفضل ترتيب منظم للملفات', langHint: 'الرسائل تُترجم إلى لغتك عند الطلب',
    soon: 'متبقٍ من التجربة {{n}} من الأيام (حتى {{date}}).', soon1: 'تنتهي تجربتك غدًا.', soon0: 'تنتهي تجربتك اليوم.', secureAdd: 'أمّن حسابك حتى لا يضيع شيء.',
    roBanner: 'انتهت تجربتك. حتى {{date}} يمكنك عرض كل شيء وتنزيله، ثم يُحذف.',
    roText: 'انتهت تجربتك. المسح والتعديل مقفلان. حتى {{date}} يمكنك عرض كل شيء وحفظه عبر «تنزيل الكل». بعد ذلك تُحذف مستنداتك.',
    roAi: 'انتهت تجربتك. التحليلات الجديدة متاحة مجددًا عبر «مواصلة استخدام AppBüro».',
    go: 'مواصلة استخدام AppBüro', sub: 'مكتبك الرقمي – قابل للإلغاء شهريًا',
    intro: 'سعر تعريفي حتى {{date}}. من يبدأ قبل ذلك يحصل على ضمان السعر لمدة {{m}} شهرًا من بداية العقد.',
    net: 'صافٍ / شهريًا', gross: '{{p}} شاملًا ضريبة 19 %', chosen: 'مختار', all: 'كل الخدمات', claimS: 'افهم ولا تفوّت شيئًا', claimK: 'AppBüro ينجز معك',
    year: 'عند الدفع السنوي نهديك شهرين. تبقى كل المستندات والمواعيد والإعدادات.',
    reqSoon: 'الدفع الإلكتروني قيد الإعداد. اضغط «استفسار دون التزام» – سنفعّل حسابك ونراسلك بالبريد.',
    req: 'استفسار دون التزام', done: 'شكرًا! وصل طلبك. سنتواصل معك خلال يومي عمل.', active: 'تم تفعيل AppBüro لك. شكرًا!', stActive: 'مفعّل',
    needMail: 'حتى نتمكن من التواصل معك، أمّن حسابك أولًا ببريدك الإلكتروني.',
    quotaSoon: 'مساحة أكبر متاحة في باقة Komplett. اضغط «مواصلة استخدام AppBüro».',
    aiLeft: 'التحليلات المتبقية بالذكاء الاصطناعي هذا الشهر: {{n}} من {{limit}}.',
    hoBtn: 'التسليم إلى مكتب الاستشارات الضريبية', hoOpen: 'مستندات لم تُسلَّم بعد: {{count}}', hoTarget: 'الوجهة: {{to}}', hoChange: 'تغيير الوجهة', hoQ: 'إلى أين تُرسل مستنداتك؟',
    hoNote: 'يتذكّر AppBüro اختيارك. الإرسال عبر تطبيق البريد الخاص بك. يمكنك تغيير الوجهة في أي وقت.', hoSel: 'تسليم المحدّد إلى مكتب الاستشارات الضريبية',
    t_datev: 'DATEV Unternehmen online', t_datevS: 'عبر Upload-Mail', t_lexware: 'Lexware Office', t_lexwareS: 'مباشرة أو عبر استقبال المستندات', t_sevdesk: 'sevDesk', t_sevdeskS: 'عبر Autobox',
    t_zip: 'ملف ZIP إلى مكتب الاستشارات الضريبية', t_zipS: 'كل المستندات مع ملخص بالبريد', t_other: 'برنامج آخر', t_otherS: 'بعنوان مستندات خاص',
  },
  ro: {
    smSent: 'Aproape gata: am trimis un link de confirmare la {{mail}}. Puteți folosi AppBüro chiar acum.',
    smTaken: 'Pentru {{mail}} există deja un cont AppBüro. Testul continuă acum fără e-mail. Preferați să vă conectați la contul dumneavoastră?',
    smLogin: 'La contul meu', smStay: 'Continuați testul aici',
    smFail: 'Adresa de e-mail nu a putut fi adăugată acum. O puteți adăuga oricând la „Securizează contul”.',
    step1: 'Pasul 1 din 3: Firma · 2: Obligațiile · 3: Prima scrisoare',
    step2: 'Pasul 2 din 3: Alegeți ce se aplică firmei. AppBüro trece termenele pentru dumneavoastră.',
    step3: 'Pasul 3 din 3: Fotografiați acum o scrisoare de la autorități, bancă sau furnizor. AppBüro o explică în limba dumneavoastră și trece termenele.',
    step3Done: '✓ Obligații adăugate: {{count}}, următorul termen {{date}}.', hide: 'Ascunde',
    w4: 'Gata cu căutatul prin dosare', w4s: 'Toate documentele firmei cu un clic – datorită dosarelor ordonate', langHint: 'Scrisori traduse la cerere în limba dumneavoastră',
    soon: 'Test – zile rămase: {{n}} (până la {{date}}).', soon1: 'Testul se încheie mâine.', soon0: 'Testul se încheie astăzi.', secureAdd: 'Securizați contul ca să nu se piardă nimic.',
    roBanner: 'Testul s-a încheiat. Până la {{date}} puteți vedea și descărca totul, apoi se șterge.',
    roText: 'Testul s-a încheiat. Scanarea și modificările sunt blocate. Până la {{date}} puteți vedea totul și salva cu „Descărcați tot”. Apoi documentele vor fi șterse.',
    roAi: 'Testul s-a încheiat. Analize noi din nou cu „Folosiți AppBüro în continuare”.',
    go: 'Folosiți AppBüro în continuare', sub: 'Biroul dumneavoastră digital – reziliabil lunar',
    intro: 'Preț de lansare până la {{date}}. Cine începe până atunci primește garanția prețului pentru {{m}} luni de la începutul contractului.',
    net: 'net / lună', gross: '{{p}} cu TVA 19 %', chosen: 'ales', all: 'Toate serviciile', claimS: 'Înțelegeți și nu ratați nimic', claimK: 'AppBüro rezolvă împreună cu dumneavoastră',
    year: 'La plata anuală vă oferim 2 luni gratuit. Toate documentele, termenele și setările rămân.',
    reqSoon: 'Plata online este în curs de configurare. Atingeți „Întrebați fără obligații” – vă activăm contul și vă scriem pe e-mail.',
    req: 'Întrebați fără obligații', done: 'Mulțumim! Cererea a fost primită. Revenim în termen de 2 zile lucrătoare.', active: 'AppBüro este activat pentru dumneavoastră. Mulțumim!', stActive: 'Activat',
    needMail: 'Ca să vă putem contacta, securizați mai întâi contul cu adresa de e-mail.',
    quotaSoon: 'Mai mult spațiu există în pachetul Komplett. Atingeți „Folosiți AppBüro în continuare”.',
    aiLeft: 'Analize AI rămase în această lună: {{n}} din {{limit}}.',
    hoBtn: 'Predați la biroul de contabilitate', hoOpen: 'Documente încă nepredate: {{count}}', hoTarget: 'Destinație: {{to}}', hoChange: 'Schimbați destinația', hoQ: 'Unde să meargă documentele?',
    hoNote: 'AppBüro reține alegerea. Trimiterea se face prin aplicația dumneavoastră de e-mail. Destinația se poate schimba oricând.', hoSel: 'Predați selecția la biroul de contabilitate',
    t_datev: 'DATEV Unternehmen online', t_datevS: 'prin Upload-Mail', t_lexware: 'Lexware Office', t_lexwareS: 'direct sau prin recepția documentelor', t_sevdesk: 'sevDesk', t_sevdeskS: 'prin Autobox',
    t_zip: 'Fișier ZIP la biroul dvs. de contabilitate', t_zipS: 'toate documentele cu rezumat pe e-mail', t_other: 'Alt program', t_otherS: 'cu adresă proprie pentru documente',
  },
};
// Leistungen je Paket: kurz (Karte) und vollständig („Alle Leistungen“). Eintrag [Titel, Untertitel] = hervorgehobener Vorteil.
const WN_LISTS = {
  de: {
    s: ['Briefe scannen und erklären lassen', 'Fristen und Erinnerungen', 'Pflichten-Kalender', ['w4', 'w4s'], 'Inventar', 'Briefe auf Wunsch übersetzt'],
    sAll: ['Briefe und Rechnungen scannen, als PDF hochladen, Text einfügen oder aus WhatsApp und Mail teilen', '„Einfach erklärt“: wer schreibt, was er will, bis wann, was zu tun ist', 'Briefe auf Wunsch in Ihrer Sprache übersetzt',
      'Fristen und Termine automatisch erkannt, Erinnerung am Morgen per Handy und E-Mail', 'Termine per Sprache eintragen', 'Bezahlen mit einem Scan: QR-Code für die Banking-App, Erinnerung vor Fälligkeit und Skonto',
      'Verträge im Blick: Erinnerung 30 und 7 Tage vor der Kündigungsfrist', 'Pflichten-Kalender für Ihre Branche, mit Steuerterminen und Feiertagen Ihres Bundeslands', 'Geordnete Ablage, Suche und Fragen wie „Wo ist der Mietvertrag?“',
      'Inventar mit Erinnerung vor Ende der Garantie', 'E-Rechnungen empfangen und lesen', 'Belege als ZIP ans Steuerbüro, „Alles herunterladen“', '120 KI-Auswertungen im Monat'],
    k: ['Alles aus Start', 'Antworten auf Briefe vorbereiten', 'Beleg-Postfach', 'Belege direkt an DATEV, Lexware oder sevDesk', 'Notfall-Mappe', 'Mehr KI-Auswertungen und Support-Vorrang'],
    kAll: ['Antworten vorbereiten: verlangte Unterlagen werden erkannt und beigelegt – senden per Mail oder als fertiger Brief', 'Aufträge per Sprache, z. B. „Schick den Mietvertrag an meinen Steuerberater“',
      'Beleg-Postfach: Rechnungen per E-Mail weiterleiten, AppBüro legt sie ab', 'Belege direkt an DATEV, Lexware oder sevDesk, sicherer Freigabe-Link für das Steuerbüro', 'Notfall-Mappe: alles Wichtige für den Ernstfall, geschützt mit Link und Code',
      'Verfahrensdokumentation (GoBD) und Firmen-Checkliste für die Betriebsprüfung', '300 KI-Auswertungen im Monat und mehr Speicher', 'Support-Vorrang', 'Demnächst: Team-Zugang'],
  },
  tr: {
    s: ['Mektupları tarat ve açıklat', 'Süreler ve hatırlatmalar', 'Yükümlülük takvimi', ['w4', 'w4s'], 'Envanter', 'Mektuplar istenirse çevrilir'],
    sAll: ['Mektup ve faturaları tarat, PDF yükle, metin yapıştır veya WhatsApp ve e-postadan paylaş', '„Basitçe açıklandı“: kim yazıyor, ne istiyor, ne zamana kadar, ne yapmalı', 'Mektuplar istenirse dilinize çevrilir',
      'Süreler ve randevular otomatik tanınır, sabah telefona ve e-postaya hatırlatma', 'Randevuları sesle gir', 'Tek taramayla ödeme: banka uygulaması için QR kod, vade ve iskonto öncesi hatırlatma',
      'Sözleşmeler kontrol altında: fesih süresinden 30 ve 7 gün önce hatırlatma', 'Sektörünüz için yükümlülük takvimi, vergi tarihleri ve eyaletinizin tatilleriyle', 'Düzenli arşiv, arama ve „Kira sözleşmesi nerede?“ gibi sorular',
      'Garanti bitmeden hatırlatmalı envanter', 'E-faturaları al ve oku', 'Belgeleri ZIP olarak mali müşavire, „Her şeyi indir“', 'Ayda 120 yapay zekâ analizi'],
    k: ['Start’taki her şey', 'Mektuplara cevap hazırlama', 'Belge posta kutusu', 'Belgeler doğrudan DATEV, Lexware veya sevDesk’e', 'Acil durum dosyası', 'Daha fazla analiz ve öncelikli destek'],
    kAll: ['Cevap hazırlama: istenen belgeler tanınır ve eklenir – e-posta ile veya hazır mektup olarak gönderin', 'Sesle görevler, örn. „Kira sözleşmesini mali müşavirime gönder“',
      'Belge posta kutusu: faturaları e-posta ile iletin, AppBüro arşivler', 'Belgeler doğrudan DATEV, Lexware veya sevDesk’e, mali müşavir için güvenli paylaşım bağlantısı', 'Acil durum dosyası: önemli her şey, bağlantı ve kodla korumalı',
      'Usul dokümantasyonu (GoBD) ve vergi denetimi için şirket kontrol listesi', 'Ayda 300 yapay zekâ analizi ve daha fazla depolama', 'Öncelikli destek', 'Yakında: ekip erişimi'],
  },
  pl: {
    s: ['Skanowanie i wyjaśnianie listów', 'Terminy i przypomnienia', 'Kalendarz obowiązków', ['w4', 'w4s'], 'Inwentarz', 'Listy tłumaczone na życzenie'],
    sAll: ['Skanowanie listów i faktur, PDF, wklejanie tekstu lub udostępnianie z WhatsApp i maila', '„Prosto wyjaśnione”: kto pisze, czego chce, do kiedy, co zrobić', 'Listy na życzenie przetłumaczone na Państwa język',
      'Terminy rozpoznawane automatycznie, przypomnienie rano na telefon i mailem', 'Terminy wpisywane głosem', 'Płatność jednym skanem: kod QR dla aplikacji bankowej, przypomnienie przed terminem i skontem',
      'Umowy pod kontrolą: przypomnienie 30 i 7 dni przed terminem wypowiedzenia', 'Kalendarz obowiązków dla branży, z terminami podatkowymi i świętami landu', 'Uporządkowane archiwum, wyszukiwanie i pytania typu „Gdzie jest umowa najmu?”',
      'Inwentarz z przypomnieniem przed końcem gwarancji', 'Odbiór i odczyt e-faktur', 'Dokumenty jako ZIP do biura rachunkowego, „Pobierz wszystko”', '120 analiz AI miesięcznie'],
    k: ['Wszystko ze Start', 'Przygotowanie odpowiedzi na listy', 'Skrzynka na dokumenty', 'Dokumenty bezpośrednio do DATEV, Lexware lub sevDesk', 'Teczka awaryjna', 'Więcej analiz AI i priorytetowe wsparcie'],
    kAll: ['Przygotowanie odpowiedzi: wymagane dokumenty są rozpoznawane i dołączane – wysyłka mailem lub jako gotowy list', 'Zlecenia głosowe, np. „Wyślij umowę najmu do mojego doradcy podatkowego”',
      'Skrzynka na dokumenty: faktury przekazywane mailem, AppBüro je archiwizuje', 'Dokumenty bezpośrednio do DATEV, Lexware lub sevDesk, bezpieczny link dla biura rachunkowego', 'Teczka awaryjna: wszystko ważne na wypadek awarii, chronione linkiem i kodem',
      'Dokumentacja procedur (GoBD) i lista kontrolna na kontrolę podatkową', '300 analiz AI miesięcznie i więcej miejsca', 'Priorytetowe wsparcie', 'Wkrótce: dostęp dla zespołu'],
  },
  ru: {
    s: ['Сканировать письма и получать объяснение', 'Сроки и напоминания', 'Календарь обязанностей', ['w4', 'w4s'], 'Инвентарь', 'Письма переводятся по желанию'],
    sAll: ['Сканировать письма и счета, загружать PDF, вставлять текст или делиться из WhatsApp и почты', '«Просто объяснено»: кто пишет, чего хочет, до какого срока, что делать', 'Письма по желанию переводятся на ваш язык',
      'Сроки распознаются автоматически, напоминание утром на телефон и по e-mail', 'Встречи голосом', 'Оплата одним сканом: QR-код для банковского приложения, напоминание до срока и скидки',
      'Договоры под контролем: напоминание за 30 и 7 дней до срока расторжения', 'Календарь обязанностей для вашей отрасли, с налоговыми сроками и праздниками земли', 'Упорядоченный архив, поиск и вопросы вроде «Где договор аренды?»',
      'Инвентарь с напоминанием до конца гарантии', 'Приём и чтение электронных счетов', 'Документы ZIP-файлом в налоговое бюро, «Скачать всё»', '120 анализов ИИ в месяц'],
    k: ['Всё из Start', 'Подготовка ответов на письма', 'Почтовый ящик для документов', 'Документы напрямую в DATEV, Lexware или sevDesk', 'Папка на экстренный случай', 'Больше анализов ИИ и приоритетная поддержка'],
    kAll: ['Подготовка ответов: нужные документы распознаются и прикладываются – отправка по e-mail или готовым письмом', 'Поручения голосом, напр. «Отправь договор аренды моему налоговому консультанту»',
      'Почтовый ящик: пересылайте счета по e-mail, AppBüro их сохранит', 'Документы напрямую в DATEV, Lexware или sevDesk, защищённая ссылка для налогового бюро', 'Папка на экстренный случай: всё важное, защищено ссылкой и кодом',
      'Документация процедур (GoBD) и чек-лист для налоговой проверки', '300 анализов ИИ в месяц и больше места', 'Приоритетная поддержка', 'Скоро: доступ для команды'],
  },
  ar: {
    s: ['مسح الرسائل وشرحها', 'المواعيد والتذكيرات', 'تقويم الالتزامات', ['w4', 'w4s'], 'الجرد', 'ترجمة الرسائل عند الطلب'],
    sAll: ['مسح الرسائل والفواتير، رفع PDF، لصق نص أو المشاركة من واتساب والبريد', '«شرح مبسّط»: من يكتب، ماذا يريد، حتى متى، ماذا تفعل', 'الرسائل تُترجم إلى لغتك عند الطلب',
      'التعرّف التلقائي على المواعيد، تذكير صباحي على الهاتف وبالبريد', 'إدخال المواعيد بالصوت', 'الدفع بمسح واحد: رمز QR لتطبيق البنك، تذكير قبل الاستحقاق والخصم',
      'العقود تحت السيطرة: تذكير قبل 30 و7 أيام من موعد الإلغاء', 'تقويم الالتزامات لقطاعك، مع مواعيد الضرائب وعطل ولايتك', 'أرشفة منظمة وبحث وأسئلة مثل «أين عقد الإيجار؟»',
      'جرد مع تذكير قبل انتهاء الضمان', 'استلام الفواتير الإلكترونية وقراءتها', 'المستندات كملف ZIP لمكتب الضرائب، «تنزيل الكل»', '120 تحليلًا بالذكاء الاصطناعي شهريًا'],
    k: ['كل ما في Start', 'تحضير الردود على الرسائل', 'صندوق بريد المستندات', 'المستندات مباشرة إلى DATEV أو Lexware أو sevDesk', 'ملف الطوارئ', 'تحليلات أكثر ودعم بأولوية'],
    kAll: ['تحضير الردود: التعرّف على المستندات المطلوبة وإرفاقها – الإرسال بالبريد أو كرسالة جاهزة', 'مهام بالصوت، مثل «أرسل عقد الإيجار إلى مستشاري الضريبي»',
      'صندوق بريد المستندات: أعد توجيه الفواتير بالبريد، ويؤرشفها AppBüro', 'المستندات مباشرة إلى DATEV أو Lexware أو sevDesk، رابط مشاركة آمن لمكتب الضرائب', 'ملف الطوارئ: كل ما هو مهم، محمي برابط ورمز',
      'توثيق الإجراءات (GoBD) وقائمة تحقق للتدقيق الضريبي', '300 تحليلًا شهريًا ومساحة أكبر', 'دعم بأولوية', 'قريبًا: وصول الفريق'],
  },
  ro: {
    s: ['Scanați scrisori și primiți explicații', 'Termene și mementouri', 'Calendarul obligațiilor', ['w4', 'w4s'], 'Inventar', 'Scrisori traduse la cerere'],
    sAll: ['Scanați scrisori și facturi, încărcați PDF, lipiți text sau partajați din WhatsApp și e-mail', '„Explicat simplu”: cine scrie, ce vrea, până când, ce e de făcut', 'Scrisori traduse la cerere în limba dumneavoastră',
      'Termene recunoscute automat, memento dimineața pe telefon și pe e-mail', 'Programări prin voce', 'Plată cu o scanare: cod QR pentru aplicația bancară, memento înainte de scadență și scont',
      'Contracte sub control: memento cu 30 și 7 zile înainte de termenul de reziliere', 'Calendarul obligațiilor pentru domeniul dumneavoastră, cu termene fiscale și sărbători', 'Arhivă ordonată, căutare și întrebări ca „Unde e contractul de închiriere?”',
      'Inventar cu memento înainte de sfârșitul garanției', 'Primirea și citirea facturilor electronice', 'Documente ca ZIP la biroul fiscal, „Descărcați tot”', '120 de analize AI pe lună'],
    k: ['Tot din Start', 'Pregătirea răspunsurilor la scrisori', 'Căsuță pentru documente', 'Documente direct la DATEV, Lexware sau sevDesk', 'Dosarul de urgență', 'Mai multe analize AI și suport prioritar'],
    kAll: ['Pregătirea răspunsurilor: documentele cerute sunt recunoscute și atașate – trimitere pe e-mail sau ca scrisoare gata făcută', 'Comenzi vocale, de ex. „Trimite contractul de închiriere consultantului meu fiscal”',
      'Căsuță pentru documente: redirecționați facturile pe e-mail, AppBüro le arhivează', 'Documente direct la DATEV, Lexware sau sevDesk, link sigur pentru biroul fiscal', 'Dosarul de urgență: tot ce e important, protejat cu link și cod',
      'Documentația procedurilor (GoBD) și lista de verificare pentru controlul fiscal', '300 de analize AI pe lună și mai mult spațiu', 'Suport prioritar', 'În curând: acces pentru echipă'],
  },
};
for (const l of Object.keys(WN_TEXT)) {
  I18N[l] = I18N[l] || {}; I18N[l].wn = Object.assign({}, I18N[l].wn || {}, WN_TEXT[l]);
  // Nie „Abo“: bisherige Konto-Texte auf die neuen Wörter umstellen
  const W = WN_TEXT[l];
  I18N[l].kto = Object.assign({}, I18N[l].kto || {}, { aboBtn: W.go, aboTitle: W.go, aboReq: W.req, aboSoon: W.reqSoon, aboDone: W.done, aboActive: W.active, stActive: W.stActive,
    aboNeedMail: W.needMail, quotaSoon: W.quotaSoon, roBanner: W.roBanner, roText: W.roText, roAi: W.roAi });
}
const wnList = (k) => (WN_LISTS[lang] && WN_LISTS[lang][k]) || WN_LISTS.de[k];
const wnRound = (n) => Math.round(n * 100) / 100;
const wnIntro = () => todayISO() <= EO_PRICES.introUntil;
const wnEur = (n) => money(wnRound(n), 'EUR');

/* ---------- Seite „AppBüro weiter nutzen“ (ersetzt die bisherige Abo-Seite, Adresse ?abo=1 bleibt gültig) ---------- */
VIEWS.abo = {
  title: () => t('wn.go'),
  render() {
    const A = S.acct || {};
    if (A.state === 'active') return `<div class="card"><p>${esc(t('wn.active'))}</p></div>`;
    // Blindtest 07.12.: nichts vorauswählen – „gewählt“ erst nach eigenem Tippen bzw. nach der Anfrage
    const asked0 = A.abo_requested || S.ktoAboDone;
    const pick = S.wnPick || (asked0 && S.profile && S.profile.plan_wish) || '', intro = wnIntro();
    const li = (x) => (Array.isArray(x) ? `<li><b>${esc(t('wn.' + x[0]))}</b><br><span class="muted">${esc(t('wn.' + x[1]))}</span></li>` : `<li>${esc(x)}</li>`);
    const tier = (k, name, claim, short, full) => {
      const P = EO_PRICES[k], price = intro ? P.intro : P.reg, sel = pick === k;
      return `<div class="card wn-tier ${sel ? 'sel' : ''}" role="radio" aria-checked="${sel}" tabindex="0" data-a="wnPick" data-v="${k}">
        <div class="row between"><h2 style="margin:0">${esc(name)}</h2>${sel ? `<span class="pill">${esc(t('wn.chosen'))}</span>` : ''}</div>
        <p class="small muted" style="margin:2px 0 0">${esc(claim)}</p>
        <p style="margin:8px 0 0"><b class="num" style="font-size:1.5rem">${esc(wnEur(price))}</b> <span class="small">${esc(t('wn.net'))}</span>${intro ? ` <s class="small muted num">${esc(wnEur(P.reg))}</s>` : ''}</p>
        <p class="small muted num" style="margin:0">${esc(t('wn.gross', { p: wnEur(price * (1 + EO_PRICES.vat)) }))}</p>
        <ol class="small wn-list">${wnList(short).map(li).join('')}</ol>
        <details class="small"><summary>${esc(t('wn.all'))}</summary><ul class="wn-all">${wnList(full).map(li).join('')}</ul></details></div>`;
    };
    const asked = A.abo_requested || S.ktoAboDone;
    return `<p class="muted" style="margin:0 0 10px">${esc(t('wn.sub'))}</p>
      ${intro ? `<div class="banner" style="margin-bottom:10px">${esc(t('wn.intro', { date: fmtDate(EO_PRICES.introUntil), m: EO_PRICES.guaranteeMonths }))}</div>` : ''}
      ${tier('start', 'Start', t('wn.claimS'), 's', 'sAll')}${tier('komplett', 'Komplett', t('wn.claimK'), 'k', 'kAll')}
      <p class="small muted">${esc(t('wn.year'))}</p>
      ${asked ? `<p class="banner" role="status">${esc(t('wn.done'))}</p>` : `<p class="small">${esc(t('wn.reqSoon'))}</p><button class="btn" data-a="ktoAbo">${esc(t('wn.req'))}</button>`}
      ${ktoAnon() ? `<button class="btn sec" data-a="ktoSecure">${esc(t('kto.secure'))}</button>` : ''}`;
  },
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-a="wnPick"]'); if (!a || e.target.closest('details')) return;
  S.wnPick = a.dataset.v; render();
});
document.addEventListener('keydown', (e) => { const a = e.target.closest && e.target.closest('[data-a="wnPick"]'); if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); S.wnPick = a.dataset.v; render(); } });
// Gewähltes Paket mit der Anfrage merken (Bezahlsystem fehlt noch: Betreiber schaltet frei)
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-a="ktoAbo"]')) return;
  if (!S.wnPick) { e.stopImmediatePropagation(); e.preventDefault(); toast(t('lu.pickFirst')); const f = $('.wn-tier'); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } return; }
  if (!S.profile || S.profile.plan_wish === S.wnPick) return;
  S.profile = Object.assign({}, S.profile, { plan_wish: S.wnPick }); store.setProfile(S.profile).catch((x) => console.warn(x));
}, true);

/* ---------- Start mit E-Mail: Ergebnis des Anhängens zeigen (Bestätigungslink / Adresse schon vergeben) ---------- */
function wnStartMail() {
  if (!S.loaded || $('#layer').innerHTML) return;
  let r = null; try { r = JSON.parse(localStorage.getItem('appbuero.startMailRes') || 'null'); localStorage.removeItem('appbuero.startMailRes'); } catch { r = null; }
  if (!r || !r.mail) return;
  if (r.res === 'sent') { S.ktoSent = r.mail; toast(t('wn.smSent', { mail: r.mail })); return; }
  if (r.res === 'taken') return showModal(`<p>${esc(t('wn.smTaken', { mail: r.mail }))}</p><button class="btn" data-a="logout" data-sure="1">${esc(t('wn.smLogin'))}</button><button class="btn sec" data-a="ktoClose">${esc(t('wn.smStay'))}</button>`);
  toast(t('wn.smFail'));
}
window.addEventListener('appbuero-startmail', () => setTimeout(wnStartMail, 300));

/* ---------- Geführte Einrichtung: 1 Betrieb → 2 Pflichten (Branche vorgewählt) → 3 erster Brief ---------- */
const wnLS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* egal */ } return null; };
const wnRealDocs = () => S.docs.some((d) => !d.example);
{
  // Willkommensseite: Schritt 1, neuer Vorteil, Übersetzungs-Hinweis unter der Sprachauswahl
  const setupRender = VIEWS.setup.render;
  VIEWS.setup.render = function () {
    let h = setupRender.apply(this, arguments);
    const li = `<li class="wn-adv"><i style="background:#0a6b5b">${ico('folder')}</i><span><b>${esc(t('wn.w4'))}</b><br><small class="muted">${esc(t('wn.w4s'))}</small></span></li>`;
    h = h.replace(/(<div class="welcome">[\s\S]*?)(<\/ul>)/, `$1${li}$2`);
    h = h.replace(/(<div class="chips">(?:(?!<\/div>)[\s\S])*?data-a="setupLang"[\s\S]*?<\/div>)/, `$1<p class="small wn-lang">${ico('lang')}${esc(t('wn.langHint'))}</p>`);
    return `<div class="banner wn-step">${esc(t('wn.step1'))}</div>` + h;
  };
  // Nach „Los geht’s“ direkt in die Pflichten (wenn die App Pflichtenlisten hat)
  // (appbuero.onbOff: nur für ältere automatische Tests, die direkt auf „Start“ erwarten)
  document.addEventListener('click', (e) => { if (e.target.closest('[data-a="setupSave"]') && !S.profile && wnLS('appbuero.onbOff') !== '1') S.wnOnb = 'pending'; }, true);
  const homeRender = VIEWS.home.render;
  VIEWS.home.render = function () {
    let h = homeRender.apply(this, arguments);
    if (S.wnOnb === 'pending' && S.profile) {
      S.wnOnb = null;
      if (typeof dwStart === 'function' && typeof DH === 'function' && DH() && !dutSetup()) { S.wnOnb = 'duties'; wnLS('appbuero.onbScan', '1'); setTimeout(() => dwStart(false), 0); return h; }
      wnLS('appbuero.onbScan', '1');
    }
    if (S.wnOnb === 'duties') S.wnOnb = null; // aus den Pflichten zurück → weiter mit Schritt 3
    if (wnLS('appbuero.onbScan') !== '1') return h;
    if (wnRealDocs()) { wnLS('appbuero.onbScan', null); return h; }
    const act = (S.duties || []).filter((d) => d.active !== false), next = act.map((d) => d.next_due).filter(Boolean).sort()[0];
    const done = act.length && next ? `${esc(t('wn.step3Done', { count: act.length, date: fmtDate(next) }))}<br>` : '';
    const box = `<div class="banner wn-step3" role="status">${done}${esc(t('wn.step3'))} <button class="btn sm ghost" data-a="wnOnbHide" style="width:auto;margin:6px 0 0">${esc(t('wn.hide'))}</button></div>`;
    return h.replace('<button class="scanhero"', `${box}<button class="scanhero wn-glow"`);
  };
  const dwRender = VIEWS.dutwiz.render;
  VIEWS.dutwiz.render = function () { const h = dwRender.apply(this, arguments); return S.wnOnb === 'duties' && S.dw && S.dw.step === 'ind' ? `<div class="banner wn-step">${esc(t('wn.step2'))}</div>${h}` : h; };
  // Pflichten fertig → zurück auf Start zu Schritt 3
  const origR = render;
  render = function () {
    if (S.wnOnb === 'duties' && S.view === 'duties' && dutSetup()) { S.wnOnb = null; S.stack = []; S.view = 'home'; S.params = {}; }
    const r = origR.apply(this, arguments);
    if (S.loaded) setTimeout(wnStartMail, 0);
    return r;
  };
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-a="wnOnbHide"]')) { wnLS('appbuero.onbScan', null); render(); } });

/* ---------- „An Steuerbüro übergeben“: ein Knopf, Ziel beim ersten Mal wählen (DATEV, Lexware, sevDesk, ZIP, anderes Programm) ---------- */
const WN_TARGETS = ['datev', 'lexware', 'sevdesk', 'zip', 'other'];
// Nachtest O-25: Außer bei „ZIP“ gilt immer das eingestellte Programm – sonst nannten Ordner und Übergabe-Fenster verschiedene Ziele
const hoTarget = () => { const P = accProfile(); return P.handover === 'zip' ? 'zip' : P.program || (WN_TARGETS.includes(P.handover) ? P.handover : null); };
const hoName = (k) => (k === 'zip' ? t('wn.t_zip') : k === 'other' && accProfile().name ? accProfile().name : t('wn.t_' + k));
const hoIsOpen = (d) => (hoTarget() === 'zip' ? !d.advisor_sent_at : !isTransferred(d));
async function hoOpen(ids) {
  const k = hoTarget();
  if (!k) return hoAsk(ids);
  return accOpen(k === 'zip' ? 'advisor' : 'transfer', ids);
}
function hoAsk(ids) {
  S.hoIds = ids || null;
  showModal(`<h2>${esc(t('wn.hoBtn'))}</h2><p><b>${esc(t('wn.hoQ'))}</b></p>
    ${group(WN_TARGETS.map((k) => cell({ icon: 'box', ic: hoTarget() === k ? '' : 'g', title: t('wn.t_' + k), sub: t('wn.t_' + k + 'S'), attrs: `data-a="hoSet" data-v="${k}"` })))}
    <p class="small muted">${esc(t('wn.hoNote'))}</p>`);
}
async function hoSet(k) {
  const P = accProfile();
  if (k === 'zip') await saveAccProfile({ handover: 'zip' });
  else await saveAccProfile(P.program === k ? { handover: k } : { handover: k, program: k, email: '', xl: k === 'lexware' ? P.xl : undefined, name: '' });
  $('#layer').innerHTML = '';
  const ids = S.hoIds === 'all' ? accDocs().filter((x) => !x.archived && hoIsOpen(x)).map((x) => x.id) : S.hoIds;
  S.hoIds = null;
  if (ids && ids.length) return hoOpen(ids);
  return render();
}
{
  const accRender = VIEWS.acc.render;
  VIEWS.acc.render = function () {
    let h = accRender.apply(this, arguments);
    const docs = accDocs().filter((d) => !d.archived), open = docs.filter(hoIsOpen), k = hoTarget();
    const head = docs.length ? `<div class="card acc-open wn-ho">${open.length ? `<p><b>${esc(t('wn.hoOpen', { count: open.length }))}</b></p>
        <button class="btn" data-a="hoAll">${ico('box')}${esc(t('wn.hoBtn'))}</button>` : ''}
      ${k ? `<p class="small muted" style="margin:6px 0 0">${esc(t('wn.hoTarget', { to: hoName(k) }))} · <a href="#" data-a="hoChange">${esc(t('wn.hoChange'))}</a></p>` : ''}</div>` : '';
    // bisherige zwei Wege („übertragen“, „an Steuerberater“) durch den einen Knopf ersetzen
    h = h.replace(/<div class="card acc-open"><p><b>[\s\S]*?data-a="accTransferAll"[\s\S]*?<\/div>/, '')
      .replace(/<div class="row between"><span class="small muted">[^<]*<\/span><button class="btn sm ghost" data-a="accAdvAll">[\s\S]*?<\/div>/, '')
      .replace(/<div class="grid2"><button class="btn sm" data-a="accSelTransfer">[\s\S]*?data-a="accSelAdv">[^<]*<\/button><\/div>/, `<button class="btn sm" data-a="hoSel">${esc(t('wn.hoSel'))}</button>`);
    return head + h;
  };
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-a]'); if (!a || a.disabled || !/^ho/.test(a.dataset.a)) return;
  e.preventDefault();
  switch (a.dataset.a) {
    case 'hoAll': { if (!hoTarget()) return hoAsk('all'); return guard(() => hoOpen(accDocs().filter((x) => !x.archived && hoIsOpen(x)).map((x) => x.id))); }
    case 'hoSel': { const ids = [...(S.accSel || [])]; if (!ids.length) return undefined; return guard(() => hoOpen(ids)); }
    case 'hoChange': return hoAsk(null);
    case 'hoSet': return guard(() => hoSet(a.dataset.v));
  }
  return undefined;
});

/* „Mehr“: Eintrag „AppBüro weiter nutzen“ direkt unter der Betriebskarte (Handytest Dogan 05.12.2026) */
(function () {
  const r = VIEWS.more.render;
  VIEWS.more.render = function () {
    const h = r.apply(this, arguments);
    if (store.space === 'demo') return h;
    const c = `<div class="group wn-more">${cell({ icon: 'spark', title: t('wn.go'), sub: t('wn.sub'), attrs: 'data-go="abo"' })}</div>`;
    const i = h.indexOf('</div>');
    return i < 0 ? c + h : h.slice(0, i + 6) + c + h.slice(i + 6);
  };
})();

// KI-Monatsgrenze (Dogan 16.12.2026): Hinweis ab 80 % steht seit 16.12. abends als Hinweis oben mit „Kunde werden“ (src/konto.js, ktoAiQuota) statt als einmaliger Toast.
