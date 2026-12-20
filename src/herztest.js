/* ===== Herz-und-Nieren-Test 07./08.12.2026: alle 31 Funde (EO-CL-01 … 31) + gleiche Muster an anderen Stellen =====
   Dogan: „alle Funde beheben, auch die kleinen – keine Lücke für den fremden Tester“. Texte immer in 6 Sprachen. */
const HZ_TEXT = {
  de: {
    amt_date: 'Das sieht aus wie ein Datum. Bitte geben Sie einen Betrag ein, z. B. 119,00.',
    amt_bad: 'Bitte einen gültigen Betrag eingeben, z. B. 1.299,00.',
    amt_neg: 'Bitte einen Betrag ohne Minus eingeben.',
    amt_big: 'Dieser Betrag ist zu groß. Bitte prüfen Sie die Eingabe.',
    amt_cur: 'Diese Währung kennt AppBüro nicht. Bitte z. B. EUR, USD oder TRY verwenden.',
    amt_mix: 'Bitte in allen Betragsfeldern dieselbe Währung verwenden.',
    amt_eur: 'Bitte den Betrag in Euro eingeben.',
    amt_confirm: 'Stimmt der Betrag {{amt}}? Er ist ungewöhnlich hoch. Zum Bestätigen noch einmal „Speichern“ tippen.',
    qrCur: 'Der Überweisungs-QR-Code geht nur bei Beträgen in Euro. Bitte die Überweisung in der Banking-App selbst eingeben.',
    int: 'Bitte eine ganze Zahl von {{min}} bis {{max}} eingeben.',
    empBad: 'Bitte die Zahl der Mitarbeiter als ganze Zahl eingeben (0 bis 9999).',
    indNone: 'Keine Branche gefunden für „{{q}}“. Bitte anders schreiben oder unten „Meine Branche fehlt“ öffnen.',
    indSugMiss: 'Bitte den Namen Ihrer Branche eingeben.',
    dwRestored: 'Ihr angefangener Pflichten-Kalender wurde wiederhergestellt.',
    stateOk: 'Feiertage in {{bl}} sind berücksichtigt (Einstellungen → Bundesland).',
    stateNone: 'Landesfeiertage sind noch nicht berücksichtigt – bitte unter Mehr → Einstellungen Ihr Bundesland wählen.',
    taxIntroBl: 'Wählen Sie die Termine, die für Ihren Betrieb gelten. AppBüro legt sie für die nächsten 12 Monate an – Wochenenden und Feiertage (bundesweit und in {{bl}}) sind berücksichtigt.',
    pushDeniedPc: 'Benachrichtigungen sind blockiert. Bitte in den Einstellungen des Browsers erlauben (Schloss-Symbol links neben der Adresse → Benachrichtigungen).',
    nameMiss: 'Bitte geben Sie den Namen des Betriebs ein.', ruleName: 'Bitte geben Sie einen Namen ein.', timeBad: 'Bitte die Uhrzeit als HH:MM eingeben, z. B. 09:30.', keyShort: 'Der Schlüssel ist zu kurz. Bitte den ganzen Schlüssel einfügen.',
    mailBad: 'Bitte prüfen Sie die E-Mail-Adresse (Beispiel: name@firma.de).', zipBad: 'Die Postleitzahl hat 5 Ziffern.', phoneBad: 'Bitte nur Ziffern, Leerzeichen und + ( ) / - eingeben (mindestens 5 Ziffern).', vatBad: 'Die USt-IdNr. sieht nicht gültig aus (Beispiel: DE123456789).', taxBad: 'Die Steuernummer hat 10 bis 13 Ziffern (Beispiel: 12/345/67890).',
    typeBad: '„{{name}}“: Dateityp nicht unterstützt. Möglich sind Fotos (JPG, PNG, HEIC), PDF und E-Rechnungen (XML).',
    fileEmpty: '„{{name}}“ ist leer und wurde nicht übernommen.',
    pdfCut: 'Höchstens 50 Seiten pro Dokument: Von „{{name}}“ wurden die ersten {{n}} von {{total}} Seiten übernommen.',
    otherMail: 'An eine andere Adresse senden',
    reqPending: 'Anfrage eingegangen – Sie können AppBüro weiter voll nutzen. Bitte bestätigen Sie noch Ihre E-Mail-Adresse über den Link in der Mail an {{mail}}.',
    shLocked: 'Gesperrt – 5 falsche Codes eingegeben',
  },
  tr: {
    amt_date: 'Bu bir tarihe benziyor. Lütfen bir tutar girin, ör. 119,00.',
    amt_bad: 'Lütfen geçerli bir tutar girin, ör. 1.299,00.',
    amt_neg: 'Lütfen eksi işareti olmadan bir tutar girin.',
    amt_big: 'Bu tutar çok büyük. Lütfen girişi kontrol edin.',
    amt_cur: 'AppBüro bu para birimini tanımıyor. Lütfen ör. EUR, USD veya TRY kullanın.',
    amt_mix: 'Lütfen tüm tutar alanlarında aynı para birimini kullanın.',
    amt_eur: 'Lütfen tutarı euro olarak girin.',
    amt_confirm: '{{amt}} tutarı doğru mu? Alışılmadık derecede yüksek. Onaylamak için „Kaydet“e bir kez daha dokunun.',
    qrCur: 'Havale QR kodu yalnızca euro tutarlarında çalışır. Lütfen havaleyi bankacılık uygulamasına kendiniz girin.',
    int: 'Lütfen {{min}} ile {{max}} arasında bir tam sayı girin.',
    empBad: 'Lütfen çalışan sayısını tam sayı olarak girin (0 ile 9999 arası).',
    indNone: '„{{q}}“ için sektör bulunamadı. Lütfen farklı yazın veya aşağıda „Sektörüm yok“u açın.',
    indSugMiss: 'Lütfen sektörünüzün adını girin.',
    dwRestored: 'Başladığınız yükümlülük takvimi geri yüklendi.',
    stateOk: '{{bl}} eyaletinin tatilleri dikkate alınmıştır (Ayarlar → Eyalet).',
    stateNone: 'Eyalet tatilleri henüz dikkate alınmadı – lütfen Daha fazla → Ayarlar’dan eyaletinizi seçin.',
    taxIntroBl: 'İşletmeniz için geçerli tarihleri seçin. AppBüro bunları önümüzdeki 12 ay için ekler – hafta sonları ve resmî tatiller (ülke genelinde ve {{bl}}) dikkate alınır.',
    pushDeniedPc: 'Bildirimler engellenmiş. Lütfen tarayıcı ayarlarından izin verin (adresin solundaki kilit simgesi → Bildirimler).',
    nameMiss: 'Lütfen işletmenin adını girin.', ruleName: 'Lütfen bir ad girin.', timeBad: 'Lütfen saati SS:DD olarak girin, ör. 09:30.', keyShort: 'Anahtar çok kısa. Lütfen anahtarın tamamını yapıştırın.',
    mailBad: 'Lütfen e-posta adresini kontrol edin (örnek: ad@firma.de).', zipBad: 'Posta kodu 5 rakamdan oluşur.', phoneBad: 'Lütfen yalnızca rakam, boşluk ve + ( ) / - girin (en az 5 rakam).', vatBad: 'KDV kimlik numarası geçerli görünmüyor (örnek: DE123456789).', taxBad: 'Vergi numarası 10 ile 13 rakam arasındadır (örnek: 12/345/67890).',
    typeBad: '„{{name}}“: Dosya türü desteklenmiyor. Fotoğraf (JPG, PNG, HEIC), PDF ve e-fatura (XML) yüklenebilir.',
    fileEmpty: '„{{name}}“ boş, alınmadı.',
    pdfCut: 'Belge başına en fazla 50 sayfa: „{{name}}“ dosyasının {{total}} sayfasından ilk {{n}} sayfa alındı.',
    otherMail: 'Başka bir adrese gönder',
    reqPending: 'Talebiniz alındı – AppBüro’yu tam olarak kullanmaya devam edebilirsiniz. Lütfen {{mail}} adresine gönderilen e-postadaki bağlantıyla adresinizi onaylayın.',
    shLocked: 'Kilitlendi – 5 kez yanlış kod girildi',
  },
  pl: {
    amt_date: 'To wygląda jak data. Proszę podać kwotę, np. 119,00.',
    amt_bad: 'Proszę podać prawidłową kwotę, np. 1.299,00.',
    amt_neg: 'Proszę podać kwotę bez minusa.',
    amt_big: 'Ta kwota jest za duża. Proszę sprawdzić wpis.',
    amt_cur: 'AppBüro nie zna tej waluty. Proszę użyć np. EUR, USD lub TRY.',
    amt_mix: 'Proszę używać tej samej waluty we wszystkich polach kwot.',
    amt_eur: 'Proszę podać kwotę w euro.',
    amt_confirm: 'Czy kwota {{amt}} jest prawidłowa? Jest wyjątkowo wysoka. Aby potwierdzić, proszę jeszcze raz dotknąć „Zapisz“.',
    qrCur: 'Kod QR do przelewu działa tylko dla kwot w euro. Proszę wpisać przelew samodzielnie w aplikacji bankowej.',
    int: 'Proszę podać liczbę całkowitą od {{min}} do {{max}}.',
    empBad: 'Proszę podać liczbę pracowników jako liczbę całkowitą (0 do 9999).',
    indNone: 'Nie znaleziono branży dla „{{q}}“. Proszę napisać inaczej lub otworzyć poniżej „Brak mojej branży“.',
    indSugMiss: 'Proszę podać nazwę swojej branży.',
    dwRestored: 'Rozpoczęty kalendarz obowiązków został przywrócony.',
    stateOk: 'Święta w {{bl}} są uwzględnione (Ustawienia → Kraj związkowy).',
    stateNone: 'Święta krajów związkowych nie są jeszcze uwzględnione – proszę wybrać swój kraj związkowy w Więcej → Ustawienia.',
    taxIntroBl: 'Proszę wybrać terminy dotyczące firmy. AppBüro utworzy je na najbliższe 12 miesięcy – weekendy i święta (ogólnokrajowe i w {{bl}}) są uwzględnione.',
    pushDeniedPc: 'Powiadomienia są zablokowane. Proszę zezwolić w ustawieniach przeglądarki (ikona kłódki obok adresu → Powiadomienia).',
    nameMiss: 'Proszę podać nazwę firmy.', ruleName: 'Proszę podać nazwę.', timeBad: 'Proszę podać godzinę w formacie GG:MM, np. 09:30.', keyShort: 'Klucz jest za krótki. Proszę wkleić cały klucz.',
    mailBad: 'Proszę sprawdzić adres e-mail (przykład: imie@firma.de).', zipBad: 'Kod pocztowy ma 5 cyfr.', phoneBad: 'Proszę wpisać tylko cyfry, spacje i + ( ) / - (co najmniej 5 cyfr).', vatBad: 'Numer VAT UE wygląda na nieprawidłowy (przykład: DE123456789).', taxBad: 'Numer podatkowy ma od 10 do 13 cyfr (przykład: 12/345/67890).',
    typeBad: '„{{name}}“: nieobsługiwany typ pliku. Możliwe są zdjęcia (JPG, PNG, HEIC), PDF i e-faktury (XML).',
    fileEmpty: '„{{name}}“ jest pusty i nie został przyjęty.',
    pdfCut: 'Maksymalnie 50 stron na dokument: z „{{name}}“ przyjęto pierwsze {{n}} z {{total}} stron.',
    otherMail: 'Wyślij na inny adres',
    reqPending: 'Zapytanie dotarło – można dalej w pełni korzystać z AppBüro. Proszę jeszcze potwierdzić adres e-mail linkiem w wiadomości wysłanej na {{mail}}.',
    shLocked: 'Zablokowany – 5 razy podano błędny kod',
  },
  ru: {
    amt_date: 'Это похоже на дату. Пожалуйста, введите сумму, напр. 119,00.',
    amt_bad: 'Пожалуйста, введите правильную сумму, напр. 1.299,00.',
    amt_neg: 'Пожалуйста, введите сумму без минуса.',
    amt_big: 'Эта сумма слишком большая. Пожалуйста, проверьте ввод.',
    amt_cur: 'AppBüro не знает эту валюту. Пожалуйста, используйте, напр., EUR, USD или TRY.',
    amt_mix: 'Пожалуйста, используйте одну и ту же валюту во всех полях суммы.',
    amt_eur: 'Пожалуйста, введите сумму в евро.',
    amt_confirm: 'Сумма {{amt}} верна? Она необычно высокая. Для подтверждения ещё раз нажмите «Сохранить».',
    qrCur: 'QR-код для перевода работает только для сумм в евро. Пожалуйста, введите перевод в банковском приложении вручную.',
    int: 'Пожалуйста, введите целое число от {{min}} до {{max}}.',
    empBad: 'Пожалуйста, введите число сотрудников целым числом (от 0 до 9999).',
    indNone: 'Для «{{q}}» отрасль не найдена. Пожалуйста, напишите иначе или откройте ниже «Моей отрасли нет».',
    indSugMiss: 'Пожалуйста, введите название вашей отрасли.',
    dwRestored: 'Начатый календарь обязанностей восстановлен.',
    stateOk: 'Праздники земли {{bl}} учтены (Настройки → Федеральная земля).',
    stateNone: 'Праздники федеральных земель пока не учтены – пожалуйста, выберите свою землю в Ещё → Настройки.',
    taxIntroBl: 'Выберите сроки, которые относятся к вашему предприятию. AppBüro создаст их на 12 месяцев вперёд – выходные и праздники (общегерманские и в {{bl}}) учтены.',
    pushDeniedPc: 'Уведомления заблокированы. Пожалуйста, разрешите их в настройках браузера (значок замка слева от адреса → Уведомления).',
    nameMiss: 'Пожалуйста, введите название предприятия.', ruleName: 'Пожалуйста, введите название.', timeBad: 'Пожалуйста, введите время в формате ЧЧ:ММ, например 09:30.', keyShort: 'Ключ слишком короткий. Пожалуйста, вставьте ключ полностью.',
    mailBad: 'Пожалуйста, проверьте адрес эл. почты (пример: name@firma.de).', zipBad: 'Почтовый индекс состоит из 5 цифр.', phoneBad: 'Пожалуйста, вводите только цифры, пробелы и + ( ) / - (не менее 5 цифр).', vatBad: 'Номер плательщика НДС выглядит неверным (пример: DE123456789).', taxBad: 'Налоговый номер содержит от 10 до 13 цифр (пример: 12/345/67890).',
    typeBad: '«{{name}}»: тип файла не поддерживается. Можно загружать фото (JPG, PNG, HEIC), PDF и электронные счета (XML).',
    fileEmpty: '«{{name}}» пустой и не был принят.',
    pdfCut: 'Не более 50 страниц на документ: из «{{name}}» приняты первые {{n}} из {{total}} страниц.',
    otherMail: 'Отправить на другой адрес',
    reqPending: 'Запрос получен – вы можете и дальше полностью пользоваться AppBüro. Пожалуйста, подтвердите e-mail по ссылке в письме на {{mail}}.',
    shLocked: 'Заблокировано – 5 раз введён неверный код',
  },
  ar: {
    amt_date: 'يبدو هذا كتاريخ. يرجى إدخال مبلغ، مثل 119,00.',
    amt_bad: 'يرجى إدخال مبلغ صحيح، مثل 1.299,00.',
    amt_neg: 'يرجى إدخال مبلغ بدون علامة الطرح.',
    amt_big: 'هذا المبلغ كبير جدًا. يرجى التحقق من الإدخال.',
    amt_cur: 'لا يعرف AppBüro هذه العملة. يرجى استخدام مثلًا EUR أو USD أو TRY.',
    amt_mix: 'يرجى استخدام العملة نفسها في جميع حقول المبالغ.',
    amt_eur: 'يرجى إدخال المبلغ باليورو.',
    amt_confirm: 'هل المبلغ {{amt}} صحيح؟ إنه مرتفع بشكل غير معتاد. للتأكيد اضغط «حفظ» مرة أخرى.',
    qrCur: 'رمز QR للتحويل يعمل فقط مع المبالغ باليورو. يرجى إدخال التحويل بنفسك في تطبيق البنك.',
    int: 'يرجى إدخال عدد صحيح من {{min}} إلى {{max}}.',
    empBad: 'يرجى إدخال عدد الموظفين كعدد صحيح (من 0 إلى 9999).',
    indNone: 'لم يُعثر على قطاع لـ «{{q}}». يرجى الكتابة بطريقة أخرى أو فتح «قطاعي غير موجود» في الأسفل.',
    indSugMiss: 'يرجى إدخال اسم قطاعك.',
    dwRestored: 'تمت استعادة تقويم الالتزامات الذي بدأته.',
    stateOk: 'عطلات {{bl}} مُراعاة (الإعدادات ← الولاية).',
    stateNone: 'لم تُراعَ عطلات الولايات بعد – يرجى اختيار ولايتك في المزيد ← الإعدادات.',
    taxIntroBl: 'اختر المواعيد التي تخص منشأتك. ينشئها AppBüro للأشهر الـ 12 القادمة – مع مراعاة عطلات نهاية الأسبوع والعطلات الرسمية (الاتحادية وفي {{bl}}).',
    pushDeniedPc: 'الإشعارات محظورة. يرجى السماح بها في إعدادات المتصفح (رمز القفل بجانب العنوان ← الإشعارات).',
    nameMiss: 'يرجى إدخال اسم المنشأة.', ruleName: 'يرجى إدخال اسم.', timeBad: 'يرجى إدخال الوقت بصيغة HH:MM، مثل 09:30.', keyShort: 'المفتاح قصير جدًا. يرجى لصق المفتاح كاملًا.',
    mailBad: 'يرجى التحقق من عنوان البريد الإلكتروني (مثال: name@firma.de).', zipBad: 'الرمز البريدي يتكون من 5 أرقام.', phoneBad: 'يرجى إدخال أرقام ومسافات و + ( ) / - فقط (5 أرقام على الأقل).', vatBad: 'رقم ضريبة القيمة المضافة لا يبدو صحيحًا (مثال: DE123456789).', taxBad: 'الرقم الضريبي يتكون من 10 إلى 13 رقمًا (مثال: 12/345/67890).',
    typeBad: '«{{name}}»: نوع الملف غير مدعوم. يمكن رفع الصور (JPG وPNG وHEIC) وملفات PDF والفواتير الإلكترونية (XML).',
    fileEmpty: '«{{name}}» فارغ ولم يُقبل.',
    pdfCut: 'بحد أقصى 50 صفحة لكل مستند: تم قبول أول {{n}} من {{total}} من الصفحات من «{{name}}».',
    otherMail: 'الإرسال إلى عنوان آخر',
    reqPending: 'وصل طلبك – يمكنك متابعة استخدام AppBüro بالكامل. يرجى تأكيد بريدك الإلكتروني عبر الرابط في الرسالة المرسلة إلى {{mail}}.',
    shLocked: 'مقفل – تم إدخال رمز خاطئ 5 مرات',
  },
  ro: {
    amt_date: 'Aceasta pare o dată. Vă rugăm introduceți o sumă, de ex. 119,00.',
    amt_bad: 'Vă rugăm introduceți o sumă validă, de ex. 1.299,00.',
    amt_neg: 'Vă rugăm introduceți o sumă fără minus.',
    amt_big: 'Această sumă este prea mare. Vă rugăm verificați introducerea.',
    amt_cur: 'AppBüro nu cunoaște această monedă. Vă rugăm folosiți de ex. EUR, USD sau TRY.',
    amt_mix: 'Vă rugăm folosiți aceeași monedă în toate câmpurile de sumă.',
    amt_eur: 'Vă rugăm introduceți suma în euro.',
    amt_confirm: 'Suma {{amt}} este corectă? Este neobișnuit de mare. Pentru confirmare atingeți încă o dată „Salvează“.',
    qrCur: 'Codul QR pentru transfer funcționează doar pentru sume în euro. Vă rugăm introduceți singur transferul în aplicația bancară.',
    int: 'Vă rugăm introduceți un număr întreg de la {{min}} la {{max}}.',
    empBad: 'Vă rugăm introduceți numărul de angajați ca număr întreg (0 până la 9999).',
    indNone: 'Nu s-a găsit niciun domeniu pentru „{{q}}”. Vă rugăm scrieți altfel sau deschideți mai jos „Domeniul meu lipsește”.',
    indSugMiss: 'Vă rugăm introduceți numele domeniului dvs.',
    dwRestored: 'Calendarul de obligații început a fost restaurat.',
    stateOk: 'Sărbătorile din {{bl}} sunt luate în calcul (Setări → Land).',
    stateNone: 'Sărbătorile landurilor nu sunt încă luate în calcul – vă rugăm alegeți landul în Mai mult → Setări.',
    taxIntroBl: 'Alegeți termenele valabile pentru firma dvs. AppBüro le creează pentru următoarele 12 luni – weekendurile și sărbătorile (federale și din {{bl}}) sunt luate în calcul.',
    pushDeniedPc: 'Notificările sunt blocate. Vă rugăm permiteți-le în setările browserului (simbolul lacăt din stânga adresei → Notificări).',
    nameMiss: 'Vă rugăm introduceți numele firmei.', ruleName: 'Vă rugăm introduceți un nume.', timeBad: 'Vă rugăm introduceți ora în formatul HH:MM, de ex. 09:30.', keyShort: 'Cheia este prea scurtă. Vă rugăm lipiți cheia completă.',
    mailBad: 'Vă rugăm verificați adresa de e-mail (exemplu: nume@firma.de).', zipBad: 'Codul poștal are 5 cifre.', phoneBad: 'Vă rugăm introduceți doar cifre, spații și + ( ) / - (cel puțin 5 cifre).', vatBad: 'Codul de TVA nu pare valid (exemplu: DE123456789).', taxBad: 'Numărul fiscal are între 10 și 13 cifre (exemplu: 12/345/67890).',
    typeBad: '„{{name}}”: tip de fișier neacceptat. Sunt posibile fotografii (JPG, PNG, HEIC), PDF și facturi electronice (XML).',
    fileEmpty: '„{{name}}” este gol și nu a fost preluat.',
    pdfCut: 'Cel mult 50 de pagini pe document: din „{{name}}” au fost preluate primele {{n}} din {{total}} pagini.',
    otherMail: 'Trimite la altă adresă',
    reqPending: 'Cererea a fost primită – puteți folosi AppBüro în continuare complet. Vă rugăm confirmați adresa de e-mail prin linkul din mesajul trimis la {{mail}}.',
    shLocked: 'Blocat – de 5 ori cod greșit',
  },
};
for (const l of Object.keys(HZ_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].hz = Object.assign({}, I18N[l].hz || {}, HZ_TEXT[l]); }

/* ---------- EO-CL-04: Branchensuche – häufige Schreibweisen (zusätzlich zu den Suchwörtern vom Server) ---------- */
const HZ_IND_ALIAS = {
  friseur: 'Frisör Frisoer Frisur Coiffeur Haarstudio Barbershop Kuaför Kuafor Fryzjer Парикмахер حلاق Frizer',
  juwelier: 'Juwelir Juweller Schmuck Goldschmied Uhren Goldankauf Kuyumcu Jubiler Ювелир صائغ Bijuterie',
  immobilienmakler: 'Makler Immobilien Hausverwaltung Emlak Pośrednik Риелтор عقارات Imobiliare',
  gastro: 'Restaurant Imbiss Cafe Kneipe Bar Döner Pizzeria Bistro Gastronomie Lokal Lokanta Restauracja Ресторан مطعم Restaurant',
  handwerk: 'Handwerker Elektriker Maler Installateur Schreiner Tischler Klempner Dachdecker Bau Fliesenleger Usta Rzemiosło Ремесло حرفي Meserie',
  reinigung: 'Gebäudereinigung Putzfirma Reinigungsfirma Hausmeister Temizlik Sprzątanie Уборка تنظيف Curățenie',
  einzelhandel: 'Laden Geschäft Shop Kiosk Handel Supermarkt Späti Market Sklep Магазин متجر Magazin',
};

/* ---------- EO-CL-06: Pflichten-Assistent übersteht Neuladen (Zwischenstand auf diesem Gerät) ---------- */
const HZ_DW_KEY = 'appbuero.dwDraft';
const hzDwOwner = () => { const H = window.APPBUERO_HOST; return ((H && (H.email() || (H.isDemo() ? 'test' : ''))) || '') + '|' + ((S.profile && S.profile.company_name) || ''); };
function hzDwSave() {
  const W = S.dw; if (!W || W.step === 'loading') return;
  try {
    localStorage.setItem(HZ_DW_KEY, JSON.stringify({ owner: hzDwOwner(), at: Date.now(), w: { step: W.step, sel: W.sel, facts: W.facts, q: W.q, extra: W.extra, adding: false, list: W.list || null, chosen: W.chosen ? [...W.chosen] : null } }));
  } catch { /* Speicher voll oder gesperrt: kein Zwischenstand */ }
}
function hzDwLoad() {
  try {
    const r = JSON.parse(localStorage.getItem(HZ_DW_KEY) || 'null');
    if (!r || r.owner !== hzDwOwner() || Date.now() - r.at > 7 * 86400000 || !r.w) return null;
    const w = r.w; w.chosen = new Set(w.chosen || []); w.err = ''; w.extra = Array.isArray(w.extra) ? w.extra : [];
    if (w.step !== 'ind' && !Array.isArray(w.list)) w.step = 'ind';
    return w;
  } catch { return null; }
}
const hzDwClear = () => { try { localStorage.removeItem(HZ_DW_KEY); } catch { /* egal */ } };
{
  const origStart = dwStart;
  dwStart = async function (direct) {
    const saved = hzDwLoad();
    if (saved && (saved.step !== 'ind' || saved.extra.length || saved.sel.length)) {
      if (!S.baInd && DH()) { try { S.baInd = await DH().industries(); } catch (e) { console.warn(e); } }
      S.dw = saved; go('dutwiz'); toast(t('hz.dwRestored')); return;
    }
    return origStart.apply(this, arguments);
  };
  const origRender = VIEWS.dutwiz.render;
  VIEWS.dutwiz.render = function () { const h = origRender.apply(this, arguments); hzDwSave(); return h; };
  const origCommit = dutCommit;
  dutCommit = async function () { const r = await origCommit.apply(this, arguments); if (!S.dw) hzDwClear(); return r; };
  // Ankreuzen und Eingaben sofort sichern (ohne neues Zeichnen)
  document.addEventListener('change', (e) => { if (S.view === 'dutwiz' && S.dw && e.target && e.target.closest && e.target.closest('[data-a="baDwSel"],#dw_emp,[data-a="baDwFact"]')) { try { dwRead(); } catch { /* egal */ } hzDwSave(); } });
}

/* ---------- EO-CL-14: Datenschutz-Text für Kunden (statt Entwickler-Notiz; KI läuft nur über AWS in der EU) ---------- */
// Bis die Rechtstexte der IT-Recht Kanzlei kommen (vor dem Online-Gang): neutral und sachlich richtig.
// P1 (11.12.2026): wahrheitsgemäß – „Daten verlassen die EU nicht“ und „alle Dienstleister mit AVV“ waren nicht belegt (Sicherung über GitHub, Roboter-Prüfung Cloudflare, Push-Dienste).
const HZ_PRIV = {
  de: { storageFull: 'Der Speicher dieses Geräts ist voll. Bitte etwas Platz schaffen und die Seite neu laden – Ihre gespeicherten Unterlagen bleiben im Konto erhalten.', privacy: 'Ihre Unterlagen liegen geschützt in Ihrem AppBüro-Konto auf Servern in Frankfurt am Main (EU). Auch die KI-Auswertung läuft in Rechenzentren in der EU.',
    privacyText: 'Ihre Unterlagen werden verschlüsselt übertragen und in Ihrem Konto auf Servern in Frankfurt am Main (EU) gespeichert. Die KI-Auswertung läuft in Rechenzentren in der EU (Amazon Web Services); Ihre Unterlagen werden dabei nicht zum Trainieren von KI genutzt. Einige Hilfsdienste haben ihren Sitz außerhalb der EU, z. B. für die nächtliche Sicherung (verschlüsselt in Frankfurt abgelegt), den Schutz vor Robotern bei der Anmeldung und Push-Mitteilungen. Welche Daten dabei wohin gehen, steht in der Datenschutzerklärung. Ihre Daten werden nicht verkauft, und andere Kunden können Ihre Unterlagen nicht sehen. Sie können jederzeit alles herunterladen oder Ihr Konto löschen.' },
  tr: { storageFull: 'Bu cihazın belleği dolu. Lütfen biraz yer açın ve sayfayı yeniden yükleyin – kayıtlı belgeleriniz hesabınızda kalır.', privacy: 'Belgeleriniz AppBüro hesabınızda, Frankfurt am Main’daki (AB) sunucularda korunur. Yapay zekâ analizi de AB’deki veri merkezlerinde yapılır.',
    privacyText: 'Belgeleriniz şifreli olarak aktarılır ve hesabınızda Frankfurt am Main’daki (AB) sunucularda saklanır. Yapay zekâ analizi AB’deki veri merkezlerinde (Amazon Web Services) yapılır; belgeleriniz yapay zekâ eğitimi için kullanılmaz. Bazı yardımcı hizmetlerin merkezi AB dışındadır; örneğin gece yedeklemesi (Frankfurt’ta şifreli saklanır), girişte robot koruması ve anlık bildirimler. Hangi verilerin nereye gittiği gizlilik politikasında yer alır. Verileriniz satılmaz ve diğer müşteriler belgelerinizi göremez. İstediğiniz zaman her şeyi indirebilir veya hesabınızı silebilirsiniz.' },
  pl: { storageFull: 'Pamięć tego urządzenia jest pełna. Proszę zwolnić trochę miejsca i odświeżyć stronę – zapisane dokumenty pozostają na koncie.', privacy: 'Dokumenty są bezpiecznie przechowywane na koncie AppBüro na serwerach we Frankfurcie nad Menem (UE). Analiza AI również odbywa się w centrach danych w UE.',
    privacyText: 'Dokumenty są przesyłane w formie zaszyfrowanej i przechowywane na koncie na serwerach we Frankfurcie nad Menem (UE). Analiza AI odbywa się w centrach danych w UE (Amazon Web Services); dokumenty nie są przy tym używane do trenowania AI. Niektóre usługi pomocnicze mają siedzibę poza UE, np. nocna kopia zapasowa (przechowywana w formie zaszyfrowanej we Frankfurcie), ochrona przed robotami przy logowaniu i powiadomienia push. Jakie dane i dokąd trafiają, opisuje polityka prywatności. Dane nie są sprzedawane, a inni klienci nie widzą Pana/Pani dokumentów. W każdej chwili można wszystko pobrać lub usunąć konto.' },
  ru: { storageFull: 'Память этого устройства заполнена. Пожалуйста, освободите место и перезагрузите страницу – сохранённые документы остаются в аккаунте.', privacy: 'Ваши документы надёжно хранятся в аккаунте AppBüro на серверах во Франкфурте-на-Майне (ЕС). Анализ ИИ тоже выполняется в дата-центрах в ЕС.',
    privacyText: 'Ваши документы передаются в зашифрованном виде и хранятся в аккаунте на серверах во Франкфурте-на-Майне (ЕС). Анализ ИИ выполняется в дата-центрах в ЕС (Amazon Web Services); документы не используются для обучения ИИ. Некоторые вспомогательные сервисы находятся за пределами ЕС, например ночное резервное копирование (хранится в зашифрованном виде во Франкфурте), защита от роботов при входе и push-уведомления. Какие данные и куда передаются, указано в политике конфиденциальности. Ваши данные не продаются, и другие клиенты не видят ваши документы. Вы можете в любой момент всё скачать или удалить аккаунт.' },
  ar: { storageFull: 'ذاكرة هذا الجهاز ممتلئة. يرجى إفراغ بعض المساحة وإعادة تحميل الصفحة – تبقى مستنداتك المحفوظة في الحساب.', privacy: 'مستنداتك محفوظة بأمان في حساب AppBüro على خوادم في فرانكفورت أم ماين (الاتحاد الأوروبي). ويتم تحليل الذكاء الاصطناعي أيضًا في مراكز بيانات داخل الاتحاد الأوروبي.',
    privacyText: 'تُنقل مستنداتك مشفّرة وتُحفظ في حسابك على خوادم في فرانكفورت أم ماين (الاتحاد الأوروبي). يتم تحليل الذكاء الاصطناعي في مراكز بيانات داخل الاتحاد الأوروبي (Amazon Web Services)، ولا تُستخدم مستنداتك لتدريب الذكاء الاصطناعي. بعض الخدمات المساعدة مقرها خارج الاتحاد الأوروبي، مثل النسخ الاحتياطي الليلي (يُحفظ مشفّرًا في فرانكفورت) والحماية من الروبوتات عند تسجيل الدخول والإشعارات الفورية. تجد في سياسة الخصوصية أي البيانات تُرسل وإلى أين. لا تُباع بياناتك، ولا يستطيع العملاء الآخرون رؤية مستنداتك. يمكنك في أي وقت تنزيل كل شيء أو حذف حسابك.' },
  ro: { storageFull: 'Memoria acestui dispozitiv este plină. Vă rugăm eliberați spațiu și reîncărcați pagina – documentele salvate rămân în cont.', privacy: 'Documentele dvs. sunt păstrate în siguranță în contul AppBüro, pe servere din Frankfurt am Main (UE). Și analiza AI are loc în centre de date din UE.',
    privacyText: 'Documentele dvs. sunt transmise criptat și stocate în cont pe servere din Frankfurt am Main (UE). Analiza AI are loc în centre de date din UE (Amazon Web Services); documentele nu sunt folosite pentru antrenarea AI. Unele servicii auxiliare au sediul în afara UE, de exemplu copia de siguranță de noapte (stocată criptat în Frankfurt), protecția împotriva roboților la autentificare și notificările push. Ce date ajung și unde este descris în politica de confidențialitate. Datele dvs. nu sunt vândute, iar alți clienți nu vă pot vedea documentele. Puteți oricând descărca totul sau șterge contul.' },
};
if (window.APPBUERO_HOST) for (const l of Object.keys(HZ_PRIV)) { I18N[l] = I18N[l] || {}; I18N[l].web = Object.assign({}, I18N[l].web || {}, HZ_PRIV[l]); }

/* ---------- EO-CL-18: Bestätigung unterwegs → andere Adresse möglich ---------- */
document.addEventListener('click', (e) => {
  if (!e.target.closest || !e.target.closest('[data-a="hzOtherMail"]')) return;
  S.hzOther = true; ktoSecure(S.hzAboWant ? 'abo' : '');
});

/* ---------- EO-CL-09: Beleg-Postfach nur mit gesichertem Konto; Größe erklärt (E-Mail-Anhang 10 MB, Datei importieren 25 MB) ---------- */
const HZ_PF = {
  de: { demo: 'Das Beleg-Postfach gibt es, sobald Ihr Konto mit Ihrer E-Mail-Adresse gesichert ist. Bis dahin laden Sie Rechnungen über „Scannen“ → „Datei“ hoch.', limits: 'Übernommen werden PDF- und Bilddateien bis 10 MB je E-Mail-Anhang (größere Dateien bis 25 MB über „Datei importieren“), höchstens 50 E-Mails am Tag. Nicht übernommene E-Mails werden nach 30 Tagen gelöscht.' },
  tr: { demo: 'Belge posta kutusu, hesabınız e-posta adresinizle güvenceye alındığında kullanılabilir. O zamana kadar faturaları „Tara“ → „Dosya“ ile yükleyin.', limits: 'E-posta eki başına 10 MB’a kadar PDF ve görüntü dosyaları alınır (daha büyük dosyalar 25 MB’a kadar „Dosya içe aktar“ ile), günde en fazla 50 e-posta. Alınmayan e-postalar 30 gün sonra silinir.' },
  pl: { demo: 'Skrzynka na dokumenty jest dostępna, gdy konto zostanie zabezpieczone adresem e-mail. Do tego czasu proszę wgrywać faktury przez „Skanuj“ → „Plik“.', limits: 'Przyjmowane są pliki PDF i obrazy do 10 MB na załącznik e-mail (większe pliki do 25 MB przez „Importuj plik“), maksymalnie 50 e-maili dziennie. Nieprzyjęte e-maile są usuwane po 30 dniach.' },
  ru: { demo: 'Почтовый ящик для документов появится, как только ваш аккаунт будет сохранён с e-mail. До тех пор загружайте счета через «Сканировать» → «Файл».', limits: 'Принимаются PDF и изображения до 10 МБ на вложение письма (файлы побольше – до 25 МБ через «Импорт файла»), не более 50 писем в день. Непринятые письма удаляются через 30 дней.' },
  ar: { demo: 'يتوفر صندوق بريد المستندات بمجرد حفظ حسابك ببريدك الإلكتروني. حتى ذلك الحين ارفع الفواتير عبر «مسح» ← «ملف».', limits: 'تُقبل ملفات PDF والصور حتى 10 ميغابايت لكل مرفق بريد (الملفات الأكبر حتى 25 ميغابايت عبر «استيراد ملف»)، بحد أقصى 50 رسالة يوميًا. تُحذف الرسائل غير المستلمة بعد 30 يومًا.' },
  ro: { demo: 'Căsuța de documente este disponibilă după ce contul este asigurat cu adresa de e-mail. Până atunci încărcați facturile prin „Scanează” → „Fișier”.', limits: 'Se preiau fișiere PDF și imagini de până la 10 MB per atașament e-mail (fișiere mai mari până la 25 MB prin „Importă fișier”), cel mult 50 de e-mailuri pe zi. E-mailurile nepreluate se șterg după 30 de zile.' },
};
for (const l of Object.keys(HZ_PF)) { I18N[l] = I18N[l] || {}; I18N[l].pf = Object.assign({}, I18N[l].pf || {}, HZ_PF[l]); }

/* ---------- EO-CL-17/23 + Muster: Einzahl/Mehrzahl überall richtig („1 Seite“, „2 Seiten“ – nie „Seite(n)“, nie „1 Belege“) ---------- */
// Einträge: [Einzahl, Mehrzahl] oder { one, few, many, other } (Polnisch/Russisch). Zahl = count, sonst n.
const HZ_PL = {
  de: {
    'scan.pages': ['1 Seite', '{{count}} Seiten'], 'doc.pagesInfo': ['1 Seite', '{{count}} Seiten'],
    'tasks.overdue': ['1 Tag überfällig', '{{count}} Tage überfällig'], 'tasks.inDays': ['morgen', 'in {{count}} Tagen'],
    'tax.created': ['1 Frist angelegt.', '{{count}} Fristen angelegt.'], 'bank.transactions': ['1 Buchung erkannt', '{{count}} Buchungen erkannt'],
    'web.showMore': ['1 weitere anzeigen (von {{total}})', '{{count}} weitere anzeigen (von {{total}})'], 'web.hubAllDocs': ['1 Treffer in der Ablage ›', 'Alle {{count}} Treffer in der Ablage ›'],
    'web.pagesSent': ['Die KI liest die erste Seite.', 'Die KI liest die ersten {{count}} Seiten.'], 'web.exportCount': ['1 Beleg ausgewählt', '{{count}} Belege ausgewählt'],
    'web.pagesDone': ['1 Seite erfasst', '{{count}} Seiten erfasst'], 'web.calTitle': ['1 Frist erkannt', '{{count}} Fristen erkannt'],
    'web.uiFirmaMiss': ['1 wichtige Unterlage fehlt noch', '{{count}} wichtige Unterlagen fehlen noch'],
    'mail.reqPrepare': ['Antwort mit 1 Anlage vorbereiten', 'Antwort mit {{count}} Anlagen vorbereiten'],
    'acc.nFiles': ['1 Datei bereit', '{{count}} Dateien bereit'], 'acc.apiOk': ['1 Beleg an Lexware Office übertragen.', '{{count}} Belege an Lexware Office übertragen.'],
    'acc.pcDone': ['1 Datei im PC-Ordner gespeichert.', '{{count}} Dateien im PC-Ordner gespeichert.'],
    'acc.folderOpenN': ['1 Beleg noch nicht an {{to}} übertragen.', '{{count}} Belege noch nicht an {{to}} übertragen.'],
    'acc.folderOpenNoProg': ['1 Beleg noch nicht an Ihr Buchhaltungsprogramm übertragen.', '{{count}} Belege noch nicht an Ihr Buchhaltungsprogramm übertragen.'],
    'acc.advisorOpenN': ['1 Beleg noch nicht an den Steuerberater gesendet.', '{{count}} Belege noch nicht an den Steuerberater gesendet.'],
    'acc.advisorZip': ['ZIP mit 1 Beleg (Jahr / Monat / Belegart), Übersicht und Inventarliste', 'ZIP mit {{count}} Belegen (Jahr / Monat / Belegart), Übersicht und Inventarliste'],
    'heu.firmaMissing': ['1 Firmenunterlage fehlt', '{{count}} Firmenunterlagen fehlen'], 'heu.vzDone': ['1 Vorauszahlungs-Frist angelegt', '{{count}} Vorauszahlungs-Fristen angelegt'],
    'unt.ctrSoon': ['Kündigungsfrist morgen', 'Kündigungsfrist in {{count}} Tagen'], 'unt.shFiles': ['1 Beleg', '{{count}} Belege'],
    'kto.trialLeft': ['Kostenloser Test · noch 1 Tag', 'Kostenloser Test · noch {{n}} Tage'],
    'ba.invSum': ['1 Gegenstand · Anschaffungswert {{sum}}', '{{count}} Gegenstände · Anschaffungswert {{sum}}'],
    'ba.bulkRun': ['{{n}} von 1 Datei verarbeitet …', '{{n}} von {{count}} Dateien verarbeitet …'],
    'ba.bulkDup': ['1 Datei war schon vorhanden und wurde übersprungen.', '{{count}} Dateien waren schon vorhanden und wurden übersprungen.'],
    'ba.bulkLeft': ['1 Beleg noch nicht ausgewertet – die KI ist gerade nicht verfügbar oder das Tageslimit ist erreicht. Später einfach „Weiter auswerten“ tippen.', '{{count}} Belege noch nicht ausgewertet – die KI ist gerade nicht verfügbar oder das Tageslimit ist erreicht. Später einfach „Weiter auswerten“ tippen.'],
    'ba.existH': ['1 Beleg noch nicht auf Anschaffungen geprüft', '{{count}} Belege noch nicht auf Anschaffungen geprüft'],
    'dut.listMsg': ['AppBüro arbeitet für Ihren Betrieb nach dieser Pflichtenliste: {{names}} – 1 Punkt.', 'AppBüro arbeitet für Ihren Betrieb nach dieser Pflichtenliste: {{names}} – {{count}} Punkte.'],
    'dut.r_every': ['jeden Monat', 'alle {{n}} Monate'], 'dut.made': ['Pflichten-Kalender angelegt: 1 Punkt. Der Termin steht auch unter „Fristen“.', 'Pflichten-Kalender angelegt: {{count}} Punkte. Die Termine stehen auch unter „Fristen“.'],
    'dut.proofs': ['1 Nachweis', '{{count}} Nachweise'], 'dut.upd': ['1 neuer Punkt in Ihrer Pflichtenliste', '{{count}} neue Punkte in Ihrer Pflichtenliste'],
    'dut.dElec': ['1 elektrisches Gerät im Inventar', '{{count}} elektrische Geräte im Inventar'],
    'd3.left': ['noch 1 Tag', 'noch {{count}} Tage'], 'd3.over': ['seit 1 Tag überfällig', 'seit {{count}} Tagen überfällig'],
    'wn.step3Done': ['✓ 1 Pflicht eingetragen, nächste Frist am {{date}}.', '✓ {{count}} Pflichten eingetragen, nächste Frist am {{date}}.'],
    'wn.soon': ['Noch 1 Tag Test (bis {{date}}).', 'Noch {{n}} Tage Test (bis {{date}}).'], 'wn.hoOpen': ['1 Beleg noch nicht übergeben', '{{count}} Belege noch nicht übergeben'],
    'lu.stTrialN': ['Kostenloser Test · noch 1 Tag (bis {{date}})', 'Kostenloser Test · noch {{n}} Tage (bis {{date}})'],
    'kto.anonDel': ['Ihr Testzugang wird in 1 Tag gelöscht ({{date}}). Möchten Sie AppBüro weiter nutzen? Dann sichern Sie jetzt Ihr Konto – alles bleibt erhalten.', null],
  },
  ro: {
    'web.pagesDone': ['1 pagină scanată', '{{count}} pagini scanate'], 'web.calTitle': ['1 termen găsit', '{{count}} termene găsite'],
    'acc.nFiles': ['1 fișier pregătit', '{{count}} fișiere pregătite'], 'acc.apiOk': ['1 document transmis la Lexware Office.', '{{count}} documente transmise la Lexware Office.'],
    'acc.pcDone': ['1 fișier salvat în dosarul PC.', '{{count}} fișiere salvate în dosarul PC.'],
    'acc.folderOpenN': ['1 document încă netransmis la {{to}}.', '{{count}} documente încă netransmise la {{to}}.'],
    'acc.folderOpenNoProg': ['1 document încă netransmis programului de contabilitate.', '{{count}} documente încă netransmise programului de contabilitate.'],
    'acc.advisorOpenN': ['1 document încă netrimis consultantului fiscal.', '{{count}} documente încă netrimise consultantului fiscal.'],
    'unt.shFiles': ['1 document', '{{count}} documente'], 'ba.bulkDup': ['1 fișier exista deja și a fost sărit.', '{{count}} fișiere existau deja și au fost sărite.'],
    'ba.bulkLeft': ['1 document încă neanalizat – AI nu este disponibil acum sau limita zilnică a fost atinsă. Mai târziu apăsați „Continuă analiza”.', '{{count}} documente încă neanalizate – AI nu este disponibil acum sau limita zilnică a fost atinsă. Mai târziu apăsați „Continuă analiza”.'],
    'ba.existH': ['1 document încă neverificat pentru achiziții', '{{count}} documente încă neverificate pentru achiziții'],
  },
  pl: {
    'ba.bulkDup': { one: '1 plik już istniał – pominięto.', few: '{{count}} pliki już istniały – pominięto.', many: '{{count}} plików już istniało – pominięto.' },
    'ba.bulkLeft': { one: '1 dokument jeszcze nie przeanalizowany – AI jest niedostępne lub osiągnięto dzienny limit. Później proszę dotknąć „Analizuj dalej”.', few: '{{count}} dokumenty jeszcze nie przeanalizowane – AI jest niedostępne lub osiągnięto dzienny limit. Później proszę dotknąć „Analizuj dalej”.', many: '{{count}} dokumentów jeszcze nie przeanalizowano – AI jest niedostępne lub osiągnięto dzienny limit. Później proszę dotknąć „Analizuj dalej”.' },
    'ba.existH': { one: '1 dokument jeszcze nie sprawdzony pod kątem zakupów', few: '{{count}} dokumenty jeszcze nie sprawdzone pod kątem zakupów', many: '{{count}} dokumentów jeszcze nie sprawdzono pod kątem zakupów' },
  },
  ru: {
    'ba.bulkDup': { one: '{{count}} файл уже был – пропущен.', few: '{{count}} файла уже были – пропущены.', many: '{{count}} файлов уже были – пропущены.' },
    'ba.bulkLeft': { one: '{{count}} документ ещё не проанализирован – ИИ сейчас недоступен или достигнут дневной лимит. Позже нажмите «Продолжить анализ».', few: '{{count}} документа ещё не проанализированы – ИИ сейчас недоступен или достигнут дневной лимит. Позже нажмите «Продолжить анализ».', many: '{{count}} документов ещё не проанализировано – ИИ сейчас недоступен или достигнут дневной лимит. Позже нажмите «Продолжить анализ».' },
    'ba.existH': { one: '{{count}} документ ещё не проверен на покупки', few: '{{count}} документа ещё не проверены на покупки', many: '{{count}} документов ещё не проверено на покупки' },
  },
};
const hzPlCat = (l, c) => { try { return new Intl.PluralRules(l).select(c); } catch { return c === 1 ? 'one' : 'other'; } };
{
  const tOrig = t;
  t = function (key, vars) {
    const e = vars && HZ_PL[lang] && HZ_PL[lang][key];
    if (e) {
      const c = Number(vars.count !== undefined ? vars.count : vars.n);
      if (Number.isFinite(c)) {
        const cat = hzPlCat(lang, c);
        const f = Array.isArray(e) ? e[cat === 'one' ? 0 : 1] : e[cat] || e.many || e.other;
        if (f) return f.replace(/\{\{(\w+)\}\}/g, (_, v) => (vars[v] !== undefined ? vars[v] : ''));
      }
    }
    return tOrig.apply(this, arguments);
  };
}
// Ohne Zahl verwendete Texte mit „(n)“/„(e)“ eindeutig formulieren
const HZ_NOPAR = {
  de: { unt: { q_staffH: 'Namen und Aufgaben' }, dut: { indT: 'Welche Branchen hat Ihr Betrieb?', f_has_vehicle: 'Firmenfahrzeug vorhanden' },
    acc: { noShare: null } },
  tr: { unt: { q_staffH: 'İsimler ve görevler' }, dut: { indT: 'İşletmeniz hangi sektörlerde?' } },
  ro: { dut: { f_has_vehicle: 'Vehicul de firmă' } },
};
for (const l of Object.keys(HZ_NOPAR)) for (const ns of Object.keys(HZ_NOPAR[l])) for (const [k, v] of Object.entries(HZ_NOPAR[l][ns])) if (v) { I18N[l][ns] = Object.assign({}, I18N[l][ns] || {}, { [k]: v }); }
{ const ns = I18N.de.acc || {}; if (ns.noShare) ns.noShare = ns.noShare.replace('die Datei(en)', 'die Dateien'); }
// Grundtext = Mehrzahl (falls irgendwo ohne Zahl verwendet: nie „(n)“)
for (const l of Object.keys(HZ_PL)) for (const [key, e] of Object.entries(HZ_PL[l])) {
  const f = Array.isArray(e) ? e[1] : e.many || e.other; if (!f) continue;
  const [ns, k] = key.split('.'); I18N[l][ns] = Object.assign({}, I18N[l][ns] || {}, { [k]: f });
}

/* ---------- EO-CL-22: Seite „Steuerberater“ – ZIP per Mail-App und Freigabe-Link direkt anbieten ---------- */
{
  const exRender = VIEWS.export.render;
  VIEWS.export.render = function () {
    let h = exRender.apply(this, arguments);
    if ((S.exTab || 'prebook') !== 'prebook' || S.exBusy) return h;
    const n = S.docs.filter((d) => S.exSel && S.exSel.has(d.id) && d.page_count && d.tax_flag !== 'deadline').length;
    const share = window.APPBUERO_HOST && window.APPBUERO_HOST.share;
    const more = `<button class="btn sec" data-a="hzExMail" ${n ? '' : 'disabled'}>${ico('mail')}${esc(t('export.mail'))}</button>
      ${share ? `<button class="btn sec" data-a="hzExShare" ${n ? '' : 'disabled'}>🔒 ${esc(t('unt.shTitle'))}</button><p class="muted small">${esc(t('unt.shH'))}</p>` : ''}`;
    return h.replace(/(<button class="btn sec" data-a="exPdf"[^>]*>[\s\S]*?<\/button>)/, `$1${more}`);
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-a="hzExMail"],[data-a="hzExShare"]'); if (!a || a.disabled) return;
    const ids = S.docs.filter((d) => S.exSel && S.exSel.has(d.id) && d.page_count && d.tax_flag !== 'deadline').map((d) => d.id);
    if (!ids.length) return toast(t('export.none'));
    if (a.dataset.a === 'hzExMail') return guard(() => accOpen('advisor', ids));
    S.sh = { ids, days: 30 }; shModal();
  });
}

/* ---------- EO-CL-24: Von AppBüro selbst erzeugte Fristtitel in der App-Sprache zeigen ---------- */
// Gespeichert ist der Titel in der Sprache beim Anlegen (meist Deutsch). Beim Anzeigen wird er an den Vorlagen ALLER Sprachen erkannt
// und in der aktuellen Sprache neu zusammengesetzt. Eigene Titel der Nutzer, Pflichtenvorlagen und Inhalte aus Briefen bleiben unverändert.
const HZ_TT_KEYS = ['ba.wTask', 'acc.advisorTask', 'heu.vzTask', 'tax.t_ustva', 'tax.t_lst', 'tax.t_sv', 'tax.t_estvz', 'tax.t_gewst', 'tax.t_grundst', 'tax.t_sondervz'];
const HZ_TT_PREFIX = ['web.cancelBy', 'web.contractEnd', 'doc.setReminder', 'tasks.kind_payment', 'tasks.kind_reply', 'tasks.kind_contract', 'tasks.kind_cancellation', 'tasks.kind_skonto', 'tasks.kind_tax', 'tasks.kind_other'];
let HZ_TT = null;
const hzGet = (l, key) => key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), I18N[l]);
const hzRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function hzTtBuild() {
  HZ_TT = { full: [], pre: new Map() };
  for (const l of LANGS) {
    for (const key of HZ_TT_KEYS) {
      const s = hzGet(l, key); if (typeof s !== 'string' || !s) continue;
      const names = []; const rx = new RegExp('^' + hzRx(s).replace(/\\\{\\\{(\w+)\\\}\\\}/g, (_, v) => { names.push(v); return '(.+?)'; }) + '$');
      HZ_TT.full.push({ key, rx, names });
    }
    for (const key of HZ_TT_PREFIX) { const s = hzGet(l, key); if (typeof s === 'string' && s) HZ_TT.pre.set(s, key); }
  }
}
const HZ_TT_CACHE = new Map();
function hzTaskTitle(title) {
  const s = String(title || ''); if (!s) return s;
  const ck = lang + '|' + s; if (HZ_TT_CACHE.has(ck)) return HZ_TT_CACHE.get(ck);
  if (!HZ_TT) hzTtBuild();
  let out = s;
  for (const e of HZ_TT.full) { const m = e.rx.exec(s); if (m) { const v = {}; e.names.forEach((n, i) => { v[n] = m[i + 1]; }); out = t(e.key, v); break; } }
  if (out === s) { const i = s.indexOf(' – '); if (i > 0) { const k = HZ_TT.pre.get(s.slice(0, i)); if (k) out = t(k) + s.slice(i); } }
  if (HZ_TT_CACHE.size > 2000) HZ_TT_CACHE.clear();
  HZ_TT_CACHE.set(ck, out); return out;
}
{
  const origR = render;
  render = function () {
    if (Array.isArray(S.tasks)) for (const x of S.tasks) { if (x && x.title && !x.duty_id) { const n = hzTaskTitle(x.title); if (n !== x.title) x.title = n; } }
    return origR.apply(this, arguments);
  };
}

/* ---------- EO-CL-07/08: Hinweise passend zur Lage (PC ↔ Handy, Bundesland gewählt ↔ nicht gewählt) ---------- */
const HZ_MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (/Macintosh/.test(navigator.userAgent || '') && (navigator.maxTouchPoints || 0) > 1);
const hzBl = () => (S.profile && BUNDESLAENDER.includes(S.profile.bundesland) ? S.profile.bundesland : '');
const HZ_DYN = {
  'tax.stateNote': () => (hzBl() ? t('hz.stateOk', { bl: hzBl() }) : t('hz.stateNone')),
  'tax.intro': () => (hzBl() ? t('hz.taxIntroBl', { bl: hzBl() }) : null),
  'heu.pushDenied': () => (HZ_MOBILE ? null : t('hz.pushDeniedPc')),
};
{
  const tPrev = t;
  t = function (key, vars) {
    const f = HZ_DYN[key]; if (f) { const r = f(); if (typeof r === 'string') return r; }
    return tPrev.apply(this, arguments);
  };
}

/* ---------- EO-CL-13: Eingaben in Einrichtung und Einstellungen gleich streng prüfen ---------- */
function mailOk(v) { return /^[^\s@<>(),;:"\[\]]+@[^\s@<>(),;:"\[\]]+\.[A-Za-z\u00c0-\uffff]{2,}$/.test(v) && !/\.\.|@\.|\.@|^\.|\.$/.test(v); }
function zipOk(v) { return /^\d{5}$/.test(v); }
function phoneOk(v) { return /^[+\d\s()\/.-]+$/.test(v) && (v.match(/\d/g) || []).length >= 5 && (v.match(/\d/g) || []).length <= 20; }
function taxNoOk(v) { const d = (v.match(/\d/g) || []).length; return /^[\d\s\/-]+$/.test(v) && d >= 10 && d <= 13; }
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-a="settingsSave"],[data-a="setupSave"]'); if (!a) return;
  const set = a.dataset.a === 'settingsSave';
  const chk = set ? [
    ['st_name', (v) => !!v, 'hz.nameMiss'], ['st_zip', (v) => !v || zipOk(v), 'hz.zipBad'], ['st_email', (v) => !v || mailOk(v), 'hz.mailBad'],
    ['st_phone', (v) => !v || phoneOk(v), 'hz.phoneBad'], ['st_tax', (v) => !v || taxNoOk(v), 'hz.taxBad'],
    ['st_vat', (v) => !v || (typeof vatIdValid !== 'function' || vatIdValid(v.toUpperCase())), 'hz.vatBad'], ['st_mail', (v) => !v || mailOk(v), 'hz.mailBad'],
  ] : [['s_name', (v) => !!v, 'hz.nameMiss'], ['s_mail', (v) => !v || mailOk(v), 'hz.mailBad']];
  for (const [id, ok, msg] of chk) {
    if (!document.getElementById(id)) continue;
    if (!ok(val(id).trim())) { e.stopImmediatePropagation(); e.preventDefault(); fieldErr(id, t(msg)); return; }
  }
}, true);
