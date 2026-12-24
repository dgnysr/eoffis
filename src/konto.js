/* =================== Paket B (08.11.2026): Probezeit, Speicher, Konto sichern, „AppBüro weiter nutzen“ =================== */
// Ablauf (05.12.2026, für alle gleich): 35 Tage Test (Hinweis ab Tag 28) → 30 Tage nur lesen + „Alles herunterladen“ → Löschung (außer Anfrage „AppBüro weiter nutzen“).
// Die Regeln selbst stehen in der Datenbank (supabase/schema.sql: appbuero_plan, appbuero_account); hier nur Anzeige und Hinweise.
const KTO_TEXT = {
  de: {
    trialLeft: 'Kostenloser Test · noch {{n}} Tage', trialLeft1: 'Kostenloser Test · noch 1 Tag', secure: 'Konto sichern', anonDel: 'Ihr Testzugang wird in {{n}} Tagen gelöscht ({{date}}). Möchten Sie AppBüro weiter nutzen? Dann sichern Sie jetzt Ihr Konto – alles bleibt erhalten.', anonDel1: 'Ihr Testzugang wird morgen gelöscht. Möchten Sie AppBüro weiter nutzen? Sichern Sie heute Ihr Konto – alles bleibt erhalten.', anonDel0: 'Ihr Testzugang wird heute gelöscht. Sichern Sie jetzt Ihr Konto, damit alles erhalten bleibt.',
    
    
    quotaWarn: 'Speicher zu {{p}} % belegt ({{used}} von {{max}} MB)', quotaMore: 'Mehr Speicher', aiLeft: 'Noch {{n}} KI-Auswertungen heute.', aiLeft1: 'Noch 1 KI-Auswertung heute.', aiLeft0: 'Heute keine KI-Auswertung mehr übrig. Morgen geht es weiter.', aiLeftM: 'Noch {{n}} KI-Auswertungen in diesem Monat.', aiLeftM1: 'Noch 1 KI-Auswertung in diesem Monat.', aiLeftM0: 'In diesem Monat keine KI-Auswertung mehr übrig.', aiCustomer: 'Kunde werden', aiIntro: 'Einführungspreis bei Anmeldung bis {{date}}: Start {{s}}, Komplett {{k}} netto im Monat.', aiFrom: 'Als Kunde ab {{p}} netto im Monat.',
    secureTitle: 'Unterlagen sichern', secureText: 'Mit Ihrer E-Mail-Adresse erinnern wir Sie an Fristen, Ihre Unterlagen bleiben gesichert und Sie können AppBüro auch auf anderen Geräten nutzen. Alles, was Sie bisher gescannt haben, bleibt erhalten.',
    secureFrist: 'AppBüro hat eine Frist erkannt. Sollen wir Sie per E-Mail daran erinnern?',
    secureAi: 'Ohne E-Mail sind 5 KI-Auswertungen pro Tag möglich. Mit Ihrer E-Mail-Adresse nutzen Sie den vollen Umfang.',
    emailLabel: 'E-Mail-Adresse', sendLink: 'Bestätigungslink senden', or: 'oder',
    linkSent: 'Fast geschafft: Wir haben einen Link an {{mail}} geschickt. Nach dem Bestätigen ist Ihr Konto gesichert.',
    emailBad: 'Bitte eine gültige E-Mail-Adresse eingeben.', emailTaken: 'Für diese E-Mail-Adresse gibt es schon ein Konto. Melden Sie sich dort an oder nehmen Sie eine andere Adresse.',
    later: 'Später', google: 'Mit Google sichern', apple: 'Mit Apple sichern',
    
    
    
    
    stTrial: 'Kostenlose Probezeit bis {{date}}', stRo: 'Nur lesen bis {{date}} – danach werden die Unterlagen gelöscht', 
    storage: 'Speicher: {{used}} von {{max}} MB', anonAccount: 'Testzugang ohne E-Mail', pending: 'Bestätigung ausstehend: {{mail}}',
    roTitle: 'Nur noch lesen', 
    
    quotaTitle: 'Speicher voll', quotaText: 'Ihr Speicher ({{max}} MB) ist voll. Löschen Sie nicht mehr benötigte Unterlagen oder erweitern Sie Ihren Speicher.',
    quotaAnon: 'Ohne E-Mail stehen 20 MB zur Verfügung. Mit Ihrer E-Mail-Adresse bekommen Sie 200 MB.', quotaFree: 'Platz freimachen', 
  },
  tr: {
    trialLeft: 'Ücretsiz deneme · {{n}} gün kaldı', trialLeft1: 'Ücretsiz deneme · 1 gün kaldı', secure: 'Hesabı güvenceye al', anonDel: 'Deneme erişiminiz {{n}} gün içinde silinecek ({{date}}). AppBüro’yu kullanmaya devam etmek ister misiniz? Hesabınızı şimdi güvenceye alın – her şey korunur.', anonDel1: 'Deneme erişiminiz yarın silinecek. AppBüro’yu kullanmaya devam etmek ister misiniz? Hesabınızı bugün güvenceye alın – her şey korunur.', anonDel0: 'Deneme erişiminiz bugün silinecek. Her şeyin korunması için hesabınızı şimdi güvenceye alın.',
    
    
    quotaWarn: 'Depolama %{{p}} dolu ({{used}} / {{max}} MB)', quotaMore: 'Daha fazla alan', aiLeft: 'Bugün {{n}} yapay zekâ değerlendirmesi kaldı.', aiLeft1: 'Bugün 1 yapay zekâ değerlendirmesi kaldı.', aiLeft0: 'Bugün yapay zekâ değerlendirmesi kalmadı. Yarın devam edebilirsiniz.', aiLeftM: 'Bu ay {{n}} yapay zekâ değerlendirmesi kaldı.', aiLeftM1: 'Bu ay 1 yapay zekâ değerlendirmesi kaldı.', aiLeftM0: 'Bu ay yapay zekâ değerlendirmesi kalmadı.', aiCustomer: 'Müşteri ol', aiIntro: '{{date}} tarihine kadar kayıtta tanıtım fiyatı: Start {{s}}, Komplett {{k}} (KDV hariç) aylık.', aiFrom: 'Müşteri olarak aylık {{p}} (KDV hariç) başlayan fiyatlarla.',
    secureTitle: 'Belgelerinizi güvenceye alın', secureText: 'E-posta adresinizle size süreleri hatırlatırız, belgeleriniz güvende kalır ve AppBüro’yu başka cihazlarda da kullanabilirsiniz. Şimdiye kadar taradığınız her şey korunur.',
    secureFrist: 'AppBüro bir süre tespit etti. Size e-postayla hatırlatalım mı?',
    secureAi: 'E-posta olmadan günde 5 yapay zekâ değerlendirmesi mümkün. E-posta adresinizle tüm kapsamı kullanırsınız.',
    emailLabel: 'E-posta adresi', sendLink: 'Onay bağlantısı gönder', or: 'veya',
    linkSent: 'Neredeyse tamam: {{mail}} adresine bir bağlantı gönderdik. Onayladıktan sonra hesabınız güvende.',
    emailBad: 'Lütfen geçerli bir e-posta adresi girin.', emailTaken: 'Bu e-posta adresiyle zaten bir hesap var. Oradan giriş yapın veya başka bir adres kullanın.',
    later: 'Sonra', google: 'Google ile güvenceye al', apple: 'Apple ile güvenceye al',
    
    
    
    
    stTrial: 'Ücretsiz deneme süresi {{date}} tarihine kadar', stRo: '{{date}} tarihine kadar yalnızca okuma – sonra belgeler silinir', 
    storage: 'Depolama: {{used}} / {{max}} MB', anonAccount: 'E-postasız deneme hesabı', pending: 'Onay bekleniyor: {{mail}}',
    roTitle: 'Yalnızca okuma', 
    
    quotaTitle: 'Depolama dolu', quotaText: 'Depolama alanınız ({{max}} MB) dolu. Gereksiz belgeleri silin veya alanınızı genişletin.',
    quotaAnon: 'E-posta olmadan 20 MB kullanılabilir. E-posta adresinizle 200 MB alırsınız.', quotaFree: 'Yer aç', 
  },
  pl: {
    trialLeft: 'Bezpłatny test · zostało {{n}} dni', trialLeft1: 'Bezpłatny test · został 1 dzień', secure: 'Zabezpiecz konto', anonDel: 'Dostęp testowy zostanie usunięty za {{n}} dni ({{date}}). Czy chcą Państwo dalej korzystać z AppBüro? Proszę zabezpieczyć teraz konto – wszystko zostanie zachowane.', anonDel1: 'Dostęp testowy zostanie jutro usunięty. Czy chcą Państwo dalej korzystać z AppBüro? Proszę zabezpieczyć dziś konto – wszystko zostanie zachowane.', anonDel0: 'Dostęp testowy zostanie dziś usunięty. Proszę zabezpieczyć teraz konto, aby wszystko zachować.',
    
    
    quotaWarn: 'Pamięć zajęta w {{p}} % ({{used}} z {{max}} MB)', quotaMore: 'Więcej miejsca', aiLeft: 'Pozostałe analizy AI dziś: {{n}}.', aiLeft1: 'Dziś pozostała 1 analiza AI.', aiLeft0: 'Na dziś nie ma już analiz AI. Jutro można kontynuować.', aiLeftM: 'Pozostałe analizy AI w tym miesiącu: {{n}}.', aiLeftM1: 'W tym miesiącu pozostała 1 analiza AI.', aiLeftM0: 'W tym miesiącu nie ma już analiz AI.', aiCustomer: 'Zostań klientem', aiIntro: 'Cena wprowadzająca przy rejestracji do {{date}}: Start {{s}}, Komplett {{k}} netto miesięcznie.', aiFrom: 'Jako klient od {{p}} netto miesięcznie.',
    secureTitle: 'Zabezpiecz dokumenty', secureText: 'Dzięki adresowi e-mail przypomnimy Państwu o terminach, Państwa dokumenty pozostaną bezpieczne i mogą Państwo używać AppBüro także na innych urządzeniach. Wszystko, co dotąd zostało zeskanowane, zostaje zachowane.',
    secureFrist: 'AppBüro rozpoznał termin. Czy przypomnieć Państwu o nim e-mailem?',
    secureAi: 'Bez e-maila możliwych jest 5 analiz AI dziennie. Z adresem e-mail mogą Państwo korzystać z pełnego zakresu.',
    emailLabel: 'Adres e-mail', sendLink: 'Wyślij link potwierdzający', or: 'lub',
    linkSent: 'Prawie gotowe: wysłaliśmy link na {{mail}}. Po potwierdzeniu Państwa konto jest zabezpieczone.',
    emailBad: 'Proszę podać prawidłowy adres e-mail.', emailTaken: 'Dla tego adresu istnieje już konto. Proszę zalogować się tam lub użyć innego adresu.',
    later: 'Później', google: 'Zabezpiecz przez Google', apple: 'Zabezpiecz przez Apple',
    
    
    
    
    stTrial: 'Bezpłatny okres próbny do {{date}}', stRo: 'Tylko odczyt do {{date}} – potem dokumenty zostaną usunięte', 
    storage: 'Pamięć: {{used}} z {{max}} MB', anonAccount: 'Dostęp testowy bez e-maila', pending: 'Oczekuje na potwierdzenie: {{mail}}',
    roTitle: 'Tylko odczyt', 
    
    quotaTitle: 'Pamięć pełna', quotaText: 'Państwa pamięć ({{max}} MB) jest pełna. Proszę usunąć niepotrzebne dokumenty lub rozszerzyć pamięć.',
    quotaAnon: 'Bez e-maila dostępne jest 20 MB. Z adresem e-mail otrzymają Państwo 200 MB.', quotaFree: 'Zwolnij miejsce', 
  },
  ru: {
    trialLeft: 'Бесплатный тест · осталось {{n}} дн.', trialLeft1: 'Бесплатный тест · остался 1 день', secure: 'Сохранить аккаунт', anonDel: 'Тестовый доступ будет удалён через {{n}} дн. ({{date}}). Хотите и дальше пользоваться AppBüro? Сохраните аккаунт сейчас – всё останется.', anonDel1: 'Тестовый доступ будет удалён завтра. Хотите и дальше пользоваться AppBüro? Сохраните аккаунт сегодня – всё останется.', anonDel0: 'Тестовый доступ будет удалён сегодня. Сохраните аккаунт сейчас, чтобы всё осталось.',
    
    
    quotaWarn: 'Память занята на {{p}} % ({{used}} из {{max}} МБ)', quotaMore: 'Больше памяти', aiLeft: 'Сегодня осталось ИИ-анализов: {{n}}.', aiLeft1: 'Сегодня остался 1 ИИ-анализ.', aiLeft0: 'На сегодня ИИ-анализов больше нет. Завтра можно продолжить.', aiLeftM: 'В этом месяце осталось ИИ-анализов: {{n}}.', aiLeftM1: 'В этом месяце остался 1 ИИ-анализ.', aiLeftM0: 'В этом месяце ИИ-анализов больше нет.', aiCustomer: 'Стать клиентом', aiIntro: 'Вводная цена при регистрации до {{date}}: Start {{s}}, Komplett {{k}} в месяц без НДС.', aiFrom: 'Для клиентов от {{p}} в месяц без НДС.',
    secureTitle: 'Сохраните документы', secureText: 'С вашим e-mail мы напомним о сроках, документы будут в безопасности, и AppBüro можно использовать на других устройствах. Всё, что вы уже отсканировали, сохранится.',
    secureFrist: 'AppBüro нашёл срок. Напомнить вам о нём по e-mail?',
    secureAi: 'Без e-mail доступно 5 ИИ-анализов в день. С e-mail – полный объём.',
    emailLabel: 'Адрес e-mail', sendLink: 'Отправить ссылку', or: 'или',
    linkSent: 'Почти готово: мы отправили ссылку на {{mail}}. После подтверждения аккаунт сохранён.',
    emailBad: 'Введите корректный адрес e-mail.', emailTaken: 'Для этого адреса уже есть аккаунт. Войдите в него или укажите другой адрес.',
    later: 'Позже', google: 'Сохранить через Google', apple: 'Сохранить через Apple',
    
    
    
    
    stTrial: 'Бесплатный пробный доступ до {{date}}', stRo: 'Только чтение до {{date}} – затем документы будут удалены', 
    storage: 'Память: {{used}} из {{max}} МБ', anonAccount: 'Пробный доступ без e-mail', pending: 'Ожидает подтверждения: {{mail}}',
    roTitle: 'Только чтение', 
    
    quotaTitle: 'Память заполнена', quotaText: 'Ваша память ({{max}} МБ) заполнена. Удалите ненужные документы или расширьте память.',
    quotaAnon: 'Без e-mail доступно 20 МБ. С e-mail вы получите 200 МБ.', quotaFree: 'Освободить место', 
  },
  ar: {
    trialLeft: 'تجربة مجانية · الأيام المتبقية: {{n}}', trialLeft1: 'تجربة مجانية · متبقٍ يوم واحد', secure: 'تأمين الحساب', anonDel: 'سيُحذف وصولك التجريبي بعد {{n}} من الأيام ({{date}}). هل تريد مواصلة استخدام AppBüro؟ أمّن حسابك الآن – وسيُحفظ كل شيء.', anonDel1: 'سيُحذف وصولك التجريبي غدًا. هل تريد مواصلة استخدام AppBüro؟ أمّن حسابك اليوم – وسيُحفظ كل شيء.', anonDel0: 'سيُحذف وصولك التجريبي اليوم. أمّن حسابك الآن ليُحفظ كل شيء.',
    
    
    quotaWarn: 'التخزين ممتلئ بنسبة {{p}} % ({{used}} من {{max}} ميغابايت)', quotaMore: 'مساحة أكبر', aiLeft: 'التحليلات المتبقية بالذكاء الاصطناعي اليوم: {{n}}.', aiLeft1: 'تبقّى تحليل واحد بالذكاء الاصطناعي اليوم.', aiLeft0: 'لم يتبقَّ أي تحليل بالذكاء الاصطناعي اليوم. يمكنك المتابعة غدًا.', aiLeftM: 'التحليلات المتبقية بالذكاء الاصطناعي هذا الشهر: {{n}}.', aiLeftM1: 'تبقّى تحليل واحد بالذكاء الاصطناعي هذا الشهر.', aiLeftM0: 'لم يتبقَّ أي تحليل بالذكاء الاصطناعي هذا الشهر.', aiCustomer: 'كن عميلًا', aiIntro: 'سعر الإطلاق عند التسجيل حتى {{date}}: Start {{s}}، Komplett {{k}} شهريًا دون ضريبة.', aiFrom: 'للعملاء ابتداءً من {{p}} شهريًا دون ضريبة.',
    secureTitle: 'تأمين مستنداتك', secureText: 'مع بريدك الإلكتروني نذكّرك بالمواعيد، وتبقى مستنداتك محفوظة ويمكنك استخدام AppBüro على أجهزة أخرى. كل ما مسحته يبقى محفوظًا.',
    secureFrist: 'اكتشف AppBüro موعدًا نهائيًا. هل نذكّرك به عبر البريد الإلكتروني؟',
    secureAi: 'بدون بريد إلكتروني: 5 تحليلات ذكاء اصطناعي يوميًا. مع بريدك تحصل على الاستخدام الكامل.',
    emailLabel: 'البريد الإلكتروني', sendLink: 'إرسال رابط التأكيد', or: 'أو',
    linkSent: 'اقتربنا: أرسلنا رابطًا إلى {{mail}}. بعد التأكيد يصبح حسابك مؤمَّنًا.',
    emailBad: 'يرجى إدخال بريد إلكتروني صالح.', emailTaken: 'يوجد حساب بهذا البريد بالفعل. سجّل الدخول إليه أو استخدم بريدًا آخر.',
    later: 'لاحقًا', google: 'التأمين عبر Google', apple: 'التأمين عبر Apple',
    
    
    
    
    stTrial: 'فترة تجريبية مجانية حتى {{date}}', stRo: 'قراءة فقط حتى {{date}} – بعدها تُحذف المستندات', 
    storage: 'التخزين: {{used}} من {{max}} ميغابايت', anonAccount: 'حساب تجريبي بدون بريد', pending: 'بانتظار التأكيد: {{mail}}',
    roTitle: 'قراءة فقط', 
    
    quotaTitle: 'التخزين ممتلئ', quotaText: 'مساحة التخزين ({{max}} ميغابايت) ممتلئة. احذف المستندات غير المطلوبة أو وسّع المساحة.',
    quotaAnon: 'بدون بريد إلكتروني تتوفر 20 ميغابايت. مع بريدك تحصل على 200 ميغابايت.', quotaFree: 'إفراغ مساحة', 
  },
  ro: {
    trialLeft: 'Test gratuit · zile rămase: {{n}}', trialLeft1: 'Test gratuit · mai aveți 1 zi', secure: 'Securizează contul', anonDel: 'Accesul de test va fi șters la data de {{date}} (zile rămase: {{n}}). Doriți să folosiți în continuare AppBüro? Securizați acum contul – totul rămâne păstrat.', anonDel1: 'Accesul de test va fi șters mâine. Doriți să folosiți în continuare AppBüro? Securizați astăzi contul – totul rămâne păstrat.', anonDel0: 'Accesul de test va fi șters astăzi. Securizați acum contul ca să păstrați totul.',
    
    
    quotaWarn: 'Spațiu ocupat {{p}} % ({{used}} din {{max}} MB)', quotaMore: 'Mai mult spațiu', aiLeft: 'Analize AI rămase azi: {{n}}.', aiLeft1: 'Mai aveți 1 analiză AI azi.', aiLeft0: 'Azi nu mai aveți analize AI. Mâine puteți continua.', aiLeftM: 'Analize AI rămase luna aceasta: {{n}}.', aiLeftM1: 'Mai aveți 1 analiză AI luna aceasta.', aiLeftM0: 'Luna aceasta nu mai aveți analize AI.', aiCustomer: 'Devino client', aiIntro: 'Preț de lansare la înregistrare până la {{date}}: Start {{s}}, Komplett {{k}} net pe lună.', aiFrom: 'Ca client de la {{p}} net pe lună.',
    secureTitle: 'Securizează documentele', secureText: 'Cu adresa dumneavoastră de e-mail vă amintim de termene, documentele rămân în siguranță și puteți folosi AppBüro și pe alte dispozitive. Tot ce ați scanat până acum rămâne păstrat.',
    secureFrist: 'AppBüro a găsit un termen. Să vă amintim prin e-mail?',
    secureAi: 'Fără e-mail sunt posibile 5 analize AI pe zi. Cu adresa dumneavoastră de e-mail folosiți tot.',
    emailLabel: 'Adresă de e-mail', sendLink: 'Trimite link de confirmare', or: 'sau',
    linkSent: 'Aproape gata: am trimis un link la {{mail}}. După confirmare, contul dumneavoastră este securizat.',
    emailBad: 'Introduceți o adresă de e-mail validă.', emailTaken: 'Există deja un cont pentru această adresă. Autentificați-vă acolo sau folosiți altă adresă.',
    later: 'Mai târziu', google: 'Securizează cu Google', apple: 'Securizează cu Apple',
    
    
    
    
    stTrial: 'Perioadă de probă gratuită până la {{date}}', stRo: 'Doar citire până la {{date}} – apoi documentele sunt șterse', 
    storage: 'Spațiu: {{used}} din {{max}} MB', anonAccount: 'Acces de test fără e-mail', pending: 'Confirmare în așteptare: {{mail}}',
    roTitle: 'Doar citire', 
    
    quotaTitle: 'Spațiu plin', quotaText: 'Spațiul dumneavoastră ({{max}} MB) este plin. Ștergeți documentele de care nu mai aveți nevoie sau extindeți spațiul.',
    quotaAnon: 'Fără e-mail aveți 20 MB. Cu adresa de e-mail primiți 200 MB.', quotaFree: 'Eliberează spațiu', 
  },
};
for (const l of Object.keys(KTO_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].kto = Object.assign({}, I18N[l].kto || {}, KTO_TEXT[l]); }

const KH = () => (window.APPBUERO_HOST && window.APPBUERO_HOST.account ? window.APPBUERO_HOST : null);
const ktoMb = (b) => Math.max(0, Math.round((Number(b) || 0) / 1048576));
// F-23: Kalendertage in Ortszeit – am letzten Tag 0 („endet heute“), am Tag davor 1 („endet morgen“)
const ktoDays = (iso) => (iso && !isNaN(new Date(iso)) ? Math.max(0, daysUntil(toISO(new Date(iso)))) : 0);
const ktoState = () => (S.acct && S.acct.state) || 'unknown';
// Zustand in einer Zeile (Einstellungen, „Ihr Konto“) – Test mit verbleibenden Tagen, nach Anfrage: alles nutzbar
const ktoStLine = (A) => (!A || !A.state ? '' : A.state === 'active' ? ktoPlanLine(A) : A.state === 'requested' ? (A.request_until ? t('lu.stReqUntil', { date: fmtDate(A.request_until) }) : t('lu.stReq'))
  : A.state === 'readonly' || A.state === 'expired' ? t('kto.stRo', { date: fmtDate(A.delete_at) })
  : A.trial_end ? (ktoDays(A.trial_end) <= 0 ? t('hf.stTrial0') : ktoDays(A.trial_end) === 1 ? t('lu.stTrial1', { date: fmtDate(A.trial_end) }) : t('lu.stTrialN', { n: ktoDays(A.trial_end), date: fmtDate(A.trial_end) })) : '');
// Speicher mit einer Nachkommastelle, damit kleine Mengen nicht als „0 MB“ erscheinen
const ktoMbStr = (b) => { const m = (Number(b) || 0) / 1048576; return m >= 10 ? String(Math.round(m)) : m.toLocaleString('de-DE', { maximumFractionDigits: 1 }); };
const ktoRO = () => ktoState() === 'readonly' || ktoState() === 'expired';
const ktoAnon = () => !!(KH() && KH().isDemo());
const ktoPct = () => (S.acct && S.acct.quota_bytes ? Math.min(100, Math.round((S.acct.used_bytes / S.acct.quota_bytes) * 100)) : 0);
// KI-Rest vom letzten Aufruf merken (host.js meldet den Monatsverbrauch der Server-Funktion „ai“)
window.addEventListener('appbuero-ai-quota', (ev) => {
  const q = (ev && ev.detail) || {}, lim = Number(q.limit) || 0, left = lim - (Number(q.used) || 0);
  setTimeout(aiQuotaLoad, 0); // F-38/F-58: genauer Stand vom Server (auch Tagesgrenze ohne E-Mail)
  if (!lim || left < 0 || (ktoAnon() && left > lim * 0.2)) return; // ohne E-Mail zählt sonst die Tagesgrenze (aiQuotaLoad)
  try { localStorage.setItem('appbuero.aiQuota', JSON.stringify({ at: new Date().toISOString().slice(0, 10), left, limit: lim, period: 'month' })); } catch { /* egal */ }
});
// KI-Rest (s. o.); gilt nur für denselben Tag bzw. Monat (Serverzeit UTC). Hinweis ab 80 % verbraucht, mindestens bei 2 übrigen.
const ktoAiQuota = () => {
  let q = null; try { q = JSON.parse(localStorage.getItem('appbuero.aiQuota') || 'null'); } catch { return null; }
  if (!q || typeof q.left !== 'number' || !(q.limit > 0)) return null;
  const now = new Date().toISOString(), cur = q.period === 'month' ? now.slice(0, 7) === String(q.at || '').slice(0, 7) : now.slice(0, 10) === q.at;
  return cur && q.left <= Math.max(2, Math.ceil(q.limit * 0.2)) ? q : null;
};
const ktoLS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { return null; } return null; };

async function kontoRefresh() {
  const H = KH(); if (!H) return;
  try {
    const a = await H.account.info();
    // Blindtest EO-BT-13 (Dogan 07.12.): nach „Unverbindlich anfragen“ sofort alles nutzbar. Seit 18.12. (Dogan) 30 Tage lang –
    // den Zustand bestimmt allein der Server (requested → danach Lesemodus/Löschung wie beim Test)
    if (a) S.acct = a;
    await aiQuotaLoad();
  } catch (e) { console.warn(e); }
}
let KTO_TIMER = null;
// Nur den Stand merken – nie im Hintergrund neu zeichnen (sonst gehen halb ausgefüllte Formulare verloren); die Hinweise erscheinen beim nächsten Seitenwechsel
const kontoRefreshSoon = () => { clearTimeout(KTO_TIMER); KTO_TIMER = setTimeout(kontoRefresh, 2500); };
const ktoSafeRender = () => { const el = document.activeElement; if (S.loaded && !$('#layer').innerHTML && !(el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) render(); };

// Kontostatus mit den Unterlagen laden; nach dem Speichern Belegung aktualisieren
{
  const orig = reloadAll;
  reloadAll = async function () { const r = await orig.apply(this, arguments); await kontoRefresh(); return r; };
  const put = store.put.bind(store);
  store.put = async function () { const r = await put(...arguments); if (KH()) kontoRefreshSoon(); return r; };
}
window.addEventListener('appbuero-account', async () => { await kontoRefresh(); ktoSafeRender(); });

/* ---------- Hinweise oben ---------- */
{
  const orig = banners;
  banners = function () {
    let h = orig.apply(this, arguments);
    const A = S.acct; if (!A || !KH()) return h;
    const st = A.state;
    // Regel 05.12.2026 (für alle gleich): Tag 1–35 Test, ab Tag 28 Hinweis; danach 30 Tage nur lesen + „Alles herunterladen“, dann Löschung.
    // Ältere Regel (Testzugang ohne E-Mail am Testende gelöscht) erkennt die App an delete_at ≤ trial_end und warnt dann vor der Löschung.
    const oldAnonRule = ktoAnon() && A.delete_at && A.trial_end && new Date(A.delete_at) <= new Date(A.trial_end);
    // F-24: ab dem 28. Kalendertag (Starttag = 1), nicht erst 28 × 24 Stunden später
    const warn = st === 'trial' && todayISO() >= addDays(toISO(new Date(A.warn_at)), -1);
    if (oldAnonRule && (st === 'readonly' || st === 'expired' || warn)) {
      const n = st === 'trial' ? ktoDays(A.trial_end) : 0;
      h = `<div class="banner warn kto-b kto-anon"><span>${esc(n <= 0 ? t('kto.anonDel0') : n === 1 ? t('kto.anonDel1') : t('kto.anonDel', { n, date: fmtDate(A.trial_end) }))}</span><button class="btn sm" data-a="ktoSecure">${esc(t('kto.secure'))}</button></div>` + h;
    } else if (st === 'readonly' || st === 'expired') {
      // Pflichtpunkt 12: nach Vertragsende eigener Text (Dogan 11.12.) und Knopf „Ich möchte AppBüro weiter nutzen“
      h = `<div class="banner warn kto-b kto-ro${A.contract ? ' kto-contract' : ''}"><span>${esc(ktoRoText(A))}</span><button class="btn sm" data-go="abo">${esc(t(A.contract ? 'vr.cGo' : 'kto.aboBtn'))}</button>${ktoAnon() ? `<button class="btn sm sec" data-a="ktoSecure">${esc(t('kto.secure'))}</button>` : ''}</div>` + h;
    } else if (warn && !hfHidden('trial')) {
      // ab Tag 28 auf jeder Seite: ohne E-Mail „Konto sichern“, mit E-Mail „AppBüro weiter nutzen“
      const n = ktoDays(A.trial_end), msg = n <= 0 ? t('wn.soon0') : n === 1 ? t('wn.soon1') : t('wn.soon', { n, date: fmtDate(A.trial_end) });
      h = `<div class="banner warn kto-b kto-soon"><span>${esc(msg + (ktoAnon() ? ' ' + t('wn.secureAdd') : ''))}</span>${ktoAnon() ? `<button class="btn sm" data-a="ktoSecure">${esc(t('kto.secure'))}</button>` : `<button class="btn sm" data-go="abo">${esc(t('kto.aboBtn'))}</button>`}<button class="btn sm ghost" data-a="hfHide" data-v="trial">${esc(t('hf.hide'))}</button></div>` + h;
    } else if (st === 'trial' && ktoAnon() && (S.view === 'home' || S.view === 'more')) {
      const n = ktoDays(A.trial_end);
      h = `<div class="demo-line kto-line"><span data-go="abo" role="button" tabindex="0" style="cursor:pointer">${ico('spark')}${esc(n <= 1 ? t('kto.trialLeft1') : t('kto.trialLeft', { n }))}</span><button data-a="ktoSecure">${esc(t('kto.secure'))}</button></div>` + h;
    }
    // Vorwarnung KI (Dogan 16.12.2026): an derselben Stelle wie der Speicher-Hinweis, sobald nur noch wenige Auswertungen übrig sind
    const q = ktoAiQuota();
    if (q && (S.view === 'home' || S.view === 'docs' || S.view === 'scan' || S.view === 'more')) {
      const m = q.period === 'month' ? 'M' : '', msg = q.left <= 0 ? t('kto.aiLeft' + m + '0') : q.left === 1 ? t('kto.aiLeft' + m + '1') : m ? t('wn.aiLeft', { n: q.left, limit: q.limit }) : t('kto.aiLeft', { n: q.left });
      // „Kunde werden“ führt zur unverbindlichen Anfrage (Seite „AppBüro weiter nutzen“) – kassiert nichts; nach einer Anfrage oder als Kunde nur der Hinweis
      const btn = st === 'active' || st === 'requested' ? '' : `<button class="btn sm" data-go="abo">${esc(t('kto.aiCustomer'))}</button>`;
      // Dogan 16.12.: werbend, aber nur mit dem, was stimmt – Preis aus EO_PRICES (weiter.js), Einführungspreis für Anmeldungen bis EO_PRICES.introUntil; „dauerhaft“ erst nach Bestätigung durch den Rechts-Chat
      const intro = wnIntro(), offer = btn ? ' ' + (intro ? t('kto.aiIntro', { date: fmtDate(EO_PRICES.introUntil), s: wnEur(EO_PRICES.start.intro), k: wnEur(EO_PRICES.komplett.intro) }) : t('kto.aiFrom', { p: wnEur(EO_PRICES.start.reg) })) : '';
      h = `<div class="banner ${q.left <= 0 ? 'warn' : ''} kto-b kto-ai"><span>${esc(msg + offer)}</span>${btn}</div>` + h;
    }
    const p = ktoPct();
    if (p >= 80 && (S.view === 'home' || S.view === 'docs' || S.view === 'scan' || S.view === 'more')) {
      h = `<div class="banner ${p >= 95 ? 'warn' : ''} kto-b"><span>${esc(t('kto.quotaWarn', { p, used: ktoMb(A.used_bytes), max: ktoMb(A.quota_bytes) }))}</span><button class="btn sm" data-a="ktoQuota">${esc(t('kto.quotaMore'))}</button></div>` + h;
    }
    return h;
  };
}

/* ---------- Konto sichern (E-Mail oder Apple/Google) – Daten bleiben erhalten ---------- */
function ktoSecure(reason) {
  const H = KH(); if (!H) return;
  if (reason) ktoLS('appbuero.askMail', String(Date.now()));
  const why = reason === 'frist' ? t('kto.secureFrist') : reason === 'ai' ? t('kto.secureAi') : reason === 'quota' ? t('kto.quotaAnon') : reason === 'abo' ? t('kto.aboNeedMail') : '';
  const prov = H.account.providers || [];
  const sent = S.hzOther ? null : S.ktoSent || (H.pendingEmail && H.pendingEmail()) || null; // Herztest EO-CL-18: auch nach Neuladen zeigen, dass die Bestätigung unterwegs ist
  $('#layer').innerHTML = `<div class="modal" role="dialog" aria-modal="true" id="modalBg"><div class="card kto-sheet">
    <h2>${esc(t('kto.secureTitle'))}</h2>
    ${why ? `<p class="banner">${esc(why)}</p>` : ''}
    <p class="small">${esc(t('kto.secureText'))}</p>
    ${sent ? `<p class="banner" role="status">${esc(t('kto.linkSent', { mail: sent }))}</p><button class="btn sm ghost" data-a="hzOtherMail">${esc(t('hz.otherMail'))}</button>` : `
      <label class="f" for="kto_mail">${esc(t('kto.emailLabel'))}<input class="in" id="kto_mail" type="email" inputmode="email" autocomplete="email"></label>
      <p class="small kto-err" id="kto_err" role="alert"></p>
      <button class="btn" data-a="ktoSend">${esc(t('kto.sendLink'))}</button>
      ${prov.length ? `<p class="muted small" style="text-align:center">${esc(t('kto.or'))}</p>${prov.map((p) => `<button class="btn sec" data-a="ktoOAuth" data-v="${p}">${esc(t('kto.' + p))}</button>`).join('')}` : ''}`}
    <button class="btn ghost" data-a="ktoLater">${esc(sent ? t('common.close') : t('kto.later'))}</button></div></div>`;
  const m = $('#kto_mail'); if (m) m.focus();
}
// Im passenden Moment fragen: wenn AppBüro die erste Frist erkannt hat (höchstens alle 3 Tage, nie während eines Dialogs)
function ktoMaybeAsk() {
  if (!ktoAnon() || ktoRO() || S.ktoAsked || !S.loaded || $('#layer').innerHTML) return;
  const last = Number(ktoLS('appbuero.askMail') || 0); if (Date.now() - last < 3 * 86400000) return;
  if (S.view === 'doc' && S.params && S.tasks.some((x) => x.document_id === S.params.id && x.due_date)) { S.ktoAsked = true; setTimeout(() => ktoSecure('frist'), 600); }
}

/* ---------- Seite „AppBüro weiter nutzen“: VIEWS.abo steht in weiter.js ---------- */

/* ---------- Nur lesen / Speicher voll: verständlich erklären statt Fehlermeldung ---------- */
function ktoBlocked(code) {
  const A = S.acct || {};
  if (code === 'read_only') {
    showModal(`<h2>${esc(t('kto.roTitle'))}</h2><p>${esc(t(A.contract ? 'vr.cText' : 'kto.roText', { date: fmtDate(A.delete_at) }))}</p><button class="btn" data-go="abo">${esc(t(A.contract ? 'vr.cGo' : 'kto.aboBtn'))}</button>`);
  } else {
    showModal(`<h2>${esc(t('kto.quotaTitle'))}</h2><p>${esc(t('kto.quotaText', { max: ktoMb(A.quota_bytes) || (ktoAnon() ? 20 : 200) }))}</p>
      ${ktoAnon() ? `<p class="banner">${esc(t('kto.quotaAnon'))}</p><button class="btn" data-a="ktoSecureQ">${esc(t('kto.secure'))}</button>` : `<p class="small muted">${esc(t('kto.quotaSoon'))}</p>`}
      <button class="btn sec" data-go="docs">${esc(t('kto.quotaFree'))}</button>`);
  }
  kontoRefresh();
}
{
  const orig = guard;
  guard = async function (fn) {
    try { return await fn(); } catch (e) {
      if (e && (e.code === 'read_only' || e.code === 'quota')) { console.warn(e); return ktoBlocked(e.code); }
      return orig(() => { throw e; });
    }
  };
  const origAi = aiError;
  aiError = function (e) {
    if (e && e.code === 'read_only') { setTimeout(() => ktoBlocked('read_only'), 200); return t(S.acct && S.acct.contract ? 'vr.cAi' : 'kto.roAi'); }
    if (e && e.code === 'rate_limited' && e.anon) { setTimeout(() => ktoSecure('ai'), 400); return e.message || t('kto.secureAi'); }
    return origAi(e);
  };
}
// Navigation aus einem Dialog heraus schließt den Dialog
document.addEventListener('click', (e) => { if (e.target.closest('#layer [data-go]')) setTimeout(() => { $('#layer').innerHTML = ''; }, 0); }, true);
// Nach Ablauf: Scannen gar nicht erst beginnen
document.addEventListener('click', (e) => {
  if (!ktoRO()) return;
  const g = e.target.closest('[data-go="scan"]');
  if (g) { e.preventDefault(); e.stopImmediatePropagation(); ktoBlocked('read_only'); }
}, true);

/* ---------- Einstellungen: Konto, Testzeitraum, Speicher ---------- */
{
  const orig = VIEWS.settings.render;
  VIEWS.settings.render = function () {
    let h = orig.apply(this, arguments);
    const H = KH(), A = S.acct; if (!H) return h;
    const lines = [];
    if (A) {
      lines.push(ktoStLine(A));
      lines.push(t('kto.storage', { used: ktoMbStr(A.used_bytes), max: ktoMb(A.quota_bytes) }));
    }
    const pend = H.pendingEmail && H.pendingEmail();
    if (pend) lines.push(t('kto.pending', { mail: pend }));
    const extra = `${lines.map((l) => `<p class="small muted">${esc(l)}</p>`).join('')}
      ${ktoAnon() ? `<button class="btn" data-a="ktoSecure">${esc(t('kto.secure'))}</button>` : ''}
      ${A && A.state !== 'active' ? `<button class="btn sec" data-go="abo">${esc(t('kto.aboBtn'))}</button>` : ''}`;
    h = h.replace(esc(t('web.demoAccount')), esc(t('kto.anonAccount')));
    return h.replace(/(<div class="sec-h">[^<]*<\/div><div class="card"><p class="small">[^<]*<\/p>)/, `$1${extra}`);
  };
}

/* ---------- Start: ?tarif=1 (früher ?abo=1, bleibt gültig) aus Nachricht/E-Mail öffnet „AppBüro weiter nutzen“; danach im passenden Moment nach der E-Mail fragen ---------- */
{
  const orig = render;
  let opened = false;
  render = function () {
    if (!opened && S.loaded && S.profile) {
      opened = true;
      if (/[?&](tarif|abo)=1\b/.test(location.search)) { try { history.replaceState(null, '', location.pathname); } catch { /* egal */ } return go('abo'); }
    }
    const r = orig.apply(this, arguments);
    if (KH()) ktoMaybeAsk();
    return r;
  };
}

/* ---------- Aktionen ---------- */
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a]');
  if (!a || a.disabled || !/^kto/.test(a.dataset.a)) return;
  const H = KH(); if (!H) return;
  switch (a.dataset.a) {
    case 'ktoSecure': return ktoSecure();
    case 'ktoSecureQ': return ktoSecure('quota');
    case 'ktoLater': $('#layer').innerHTML = ''; S.ktoSent = S.ktoSent || null; return render();
    case 'ktoQuota': return ktoBlocked('quota');
    case 'ktoSend': {
      const mail = val('kto_mail').trim(), err = $('#kto_err');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail) || !mailLenOk(mail)) { err.textContent = t('kto.emailBad'); $('#kto_mail').focus(); return; }
      a.disabled = true;
      try {
        await H.account.linkEmail(mail); S.ktoSent = mail; S.hzOther = false;
        // Wollte der Testzugang „AppBüro weiter nutzen“ anfragen: Anfrage jetzt gleich mit absenden (Herztest EO-CL-18)
        if (S.hzAboWant) { S.hzAboWant = false; try { const r = await H.account.aboRequest(); if (r) S.acct = r; S.ktoAboDone = true; } catch (x2) { console.warn(x2); } $('#layer').innerHTML = ''; render(); toast(t('hz.reqPending', { mail })); return; }
        ktoSecure();
      }
      catch (x) { err.textContent = x.code === 'email_taken' ? t('kto.emailTaken') : t('web.saveFailed', { msg: errText(x) }); a.disabled = false; }
      return;
    }
    case 'ktoOAuth': return guard(() => H.account.linkOAuth(a.dataset.v));
    case 'ktoAbo': {
      // Testzugang: Anfrage braucht eine E-Mail-Adresse (für die Antwort). Ist sie schon eingetragen (Bestätigung unterwegs), geht die Anfrage sofort durch.
      if (ktoAnon() && !(S.ktoSent || (H.pendingEmail && H.pendingEmail()))) { S.hzAboWant = true; return ktoSecure('abo'); }
      return guard(async () => { const r = await H.account.aboRequest(); if (r) S.acct = r; S.ktoAboDone = true; render(); if (ktoAnon()) toast(t('hz.reqPending', { mail: S.ktoSent || H.pendingEmail() })); });
    }
  }
});

/* ---------- Kontoanzeige oben rechts (20.11.2026): Testzugang oder eigenes Konto auf einen Blick, Abmelden mit Schutz ---------- */
const KTO_ACC = {
  de: { accTest: 'Testzugang', accTitle: 'Ihr Konto', accAnon: 'Sie nutzen AppBüro ohne Konto (Testzugang nur auf diesem Gerät). Sichern Sie Ihr Konto mit Ihrer E-Mail-Adresse, damit Ihre Unterlagen nicht verloren gehen.', accMail: 'Angemeldet als {{mail}}', accWarn: 'Achtung: Ihr Testzugang ist nicht gesichert. Nach dem Abmelden kommen Sie nicht mehr an Ihre Unterlagen. Wirklich abmelden?', accYes: 'Trotzdem abmelden', accLogin: 'Ich habe schon ein Konto – anmelden', accSafe: '✓ Konto gesichert – Ihre Unterlagen sind mit Ihrer E-Mail-Adresse verbunden.' },
  tr: { accTest: 'Deneme', accTitle: 'Hesabınız', accAnon: 'AppBüro’yu hesapsız kullanıyorsunuz (deneme yalnızca bu cihazda). Belgeleriniz kaybolmasın diye hesabınızı e-posta adresinizle güvenceye alın.', accMail: '{{mail}} olarak giriş yapıldı', accWarn: 'Dikkat: Deneme erişiminiz güvencede değil. Çıkış yaptıktan sonra belgelerinize ulaşamazsınız. Gerçekten çıkış yapılsın mı?', accYes: 'Yine de çıkış yap', accLogin: 'Zaten hesabım var – giriş yap', accSafe: '✓ Hesap güvende – belgeleriniz e-posta adresinize bağlı.' },
  pl: { accTest: 'Test', accTitle: 'Państwa konto', accAnon: 'Korzystają Państwo z AppBüro bez konta (test tylko na tym urządzeniu). Proszę zabezpieczyć konto adresem e-mail, aby nie stracić dokumentów.', accMail: 'Zalogowano jako {{mail}}', accWarn: 'Uwaga: Państwa dostęp testowy nie jest zabezpieczony. Po wylogowaniu stracą Państwo dostęp do dokumentów. Na pewno wylogować?', accYes: 'Mimo to wyloguj', accLogin: 'Mam już konto – zaloguj', accSafe: '✓ Konto zabezpieczone – dokumenty są powiązane z Państwa adresem e-mail.' },
  ru: { accTest: 'Тест', accTitle: 'Ваш аккаунт', accAnon: 'Вы пользуетесь AppBüro без аккаунта (тест только на этом устройстве). Сохраните аккаунт с e-mail, чтобы не потерять документы.', accMail: 'Вход выполнен: {{mail}}', accWarn: 'Внимание: тестовый доступ не сохранён. После выхода документы будут недоступны. Всё равно выйти?', accYes: 'Всё равно выйти', accLogin: 'У меня уже есть аккаунт – войти', accSafe: '✓ Аккаунт сохранён – документы привязаны к вашему e-mail.' },
  ar: { accTest: 'تجربة', accTitle: 'حسابك', accAnon: 'أنت تستخدم AppBüro بدون حساب (تجربة على هذا الجهاز فقط). احفظ حسابك ببريدك الإلكتروني حتى لا تضيع مستنداتك.', accMail: 'تم تسجيل الدخول باسم {{mail}}', accWarn: 'تنبيه: وصولك التجريبي غير محفوظ. بعد تسجيل الخروج لن تصل إلى مستنداتك. هل تريد الخروج فعلًا؟', accYes: 'الخروج رغم ذلك', accLogin: 'لدي حساب بالفعل – تسجيل الدخول', accSafe: '✓ الحساب محفوظ – مستنداتك مرتبطة ببريدك الإلكتروني.' },
  ro: { accTest: 'Test', accTitle: 'Contul dumneavoastră', accAnon: 'Folosiți AppBüro fără cont (test doar pe acest dispozitiv). Asigurați-vă contul cu adresa de e-mail ca să nu pierdeți documentele.', accMail: 'Conectat ca {{mail}}', accWarn: 'Atenție: accesul de test nu este asigurat. După deconectare nu mai ajungeți la documente. Sigur vă deconectați?', accYes: 'Deconectează oricum', accLogin: 'Am deja cont – conectare', accSafe: '✓ Cont asigurat – documentele sunt legate de adresa dumneavoastră de e-mail.' },
};
for (const l of Object.keys(KTO_ACC)) { I18N[l] = I18N[l] || {}; I18N[l].kto = Object.assign({}, I18N[l].kto || {}, KTO_ACC[l]); }
const KTO_USER_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
{
  const origTop = renderTop;
  renderTop = function () {
    const r = origTop.apply(this, arguments);
    const H = KH(), top = $('#top');
    if (!H || !top || !S.loaded) return r;
    const anon = ktoAnon(), mail = H.email() || '';
    const label = anon ? t('kto.accTest') : (mail.split('@')[0] || t('web.account'));
    const btn = `<button class="accbtn ${anon ? 'anon' : 'ok'}" data-a="ktoAccount" aria-label="${esc(t('kto.accTitle'))}: ${esc(anon ? t('kto.accTest') : mail)}">${KTO_USER_SVG}<span class="an">${esc(label)}</span></button>`;
    const lb = top.querySelector('.langbtn');
    if (lb) lb.insertAdjacentHTML('beforebegin', btn); else top.insertAdjacentHTML('beforeend', btn);
    return r;
  };
}
function ktoAccount() {
  const H = KH(); if (!H) return;
  const A = S.acct || {}, anon = ktoAnon(), pend = H.pendingEmail && H.pendingEmail();
  const st = ktoStLine(A);
  showModal(`<h2>${esc(t('kto.accTitle'))}</h2>
    <p>${esc(anon ? t('kto.accAnon') : t('kto.accMail', { mail: H.email() || '' }))}</p>
    ${!anon ? `<p class="small">${esc(t('kto.accSafe'))}</p>` : ''}
    ${pend ? `<p class="small">${esc(t('kto.pending', { mail: pend }))}</p>` : ''}
    ${st ? `<p class="small muted">${esc(st)}</p>` : ''}
    ${A.quota_bytes ? `<p class="small muted">${esc(t('kto.storage', { used: ktoMbStr(A.used_bytes), max: ktoMb(A.quota_bytes) }))}</p>` : ''}
    ${anon ? `<button class="btn" data-a="ktoSecure">${esc(t('kto.secure'))}</button>` : ''}
    ${anon ? `<button class="btn sec" data-a="logout">${esc(t('web.demoLeave'))}</button>
    <p class="small" style="margin-top:10px"><a href="#" data-a="logout">${esc(t('kto.accLogin'))}</a></p>` : `<button class="btn sec" data-a="logout">${esc(t('web.logout'))}</button>`}`);
}
// Abmelden aus einem ungesicherten Testzugang: erst warnen (sonst sind die Unterlagen weg)
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-a="logout"],[data-a="leaveDemo"]');
  if (!a || !KH() || !ktoAnon() || a.dataset.sure) return;
  e.stopImmediatePropagation(); e.preventDefault();
  showModal(`<h2>${esc(t('web.logout'))}</h2><p>${esc(t('kto.accWarn'))}</p>
    <button class="btn" data-a="ktoSecure">${esc(t('kto.secure'))}</button>
    <button class="btn sec" data-a="logout" data-sure="1">${esc(t('kto.accYes'))}</button>`);
}, true);
document.addEventListener('click', (e) => { if (e.target.closest('[data-a="ktoAccount"]')) ktoAccount(); });

/* ---------- Archiv, „Alles herunterladen“ und Löschen auf Wunsch (27.11.2026) ----------
   Nach der Probezeit 12 Monate Archiv (nur lesen), Erinnerungen, letzte Warnung 30 Tage vorher, dann Löschung (Server).
   Jederzeit: alles als ZIP herunterladen (Datenübertragbarkeit) und – nach Hinweis auf die Aufbewahrungspflicht und
   ausdrücklicher Bestätigung – Konto samt Unterlagen sofort löschen. */
const KTO_DEL = {
  de: { dlAll: 'Alles herunterladen', dlBusy: 'Ihr Paket wird erstellt …', dlTitle: 'Alle Unterlagen herunterladen',
    retention: 'Gesetzliche Aufbewahrungspflicht: Rechnungen und Buchungsbelege müssen in der Regel 8 Jahre, Bücher, Jahresabschlüsse und bestimmte weitere Unterlagen 10 Jahre aufbewahrt werden (§ 147 AO, § 257 HGB). Die Aufbewahrung liegt in Ihrer Verantwortung – laden Sie deshalb alles herunter und bewahren Sie es sicher auf.',
    dlText: 'Sie erhalten eine ZIP-Datei mit allen Unterlagen als PDF (nach Ordner und Jahr sortiert), einer Übersicht als Tabelle und allen Daten (Fristen, Inventar, Pflichten, Verträge) zum Weiterverwenden.',
    delBtn: 'Konto und alle Unterlagen löschen', delTitle: 'Konto endgültig löschen',
    delText: 'Damit werden Ihr Konto und alle Unterlagen sofort und endgültig gelöscht. Das lässt sich nicht rückgängig machen.',
    delAck: 'Ich habe meine Unterlagen heruntergeladen oder muss sie nicht mehr aufbewahren.', delWord: 'LÖSCHEN', delType: 'Zur Bestätigung bitte {{w}} eingeben:',
    delGo: 'Endgültig löschen', cancel: 'Abbrechen', delFail: 'Löschen hat nicht geklappt: {{msg}}', delDone: 'Ihr Konto und alle Unterlagen wurden gelöscht.',
    readme: 'AppBüro – alle Ihre Unterlagen, Stand {{date}}\r\n\r\nUnterlagen/  Ihre Schreiben und Belege als PDF bzw. E-Rechnung (XML), nach Ordner und Jahr sortiert\r\nUebersicht.csv  Liste aller Unterlagen (öffnen mit Excel, Numbers oder LibreOffice)\r\nDaten/appbuero_daten.json  alle Daten (Fristen, Inventar, Pflichten, Verträge, Einstellungen) zum Weiterverwenden\r\n\r\n{{ret}}\r\n\r\nHinweis: Keine Rechtsberatung. Fragen zur Aufbewahrung klären Sie bitte mit Ihrem Steuerberater.' },
  tr: { dlAll: 'Her şeyi indir', dlBusy: 'Paketiniz hazırlanıyor …', dlTitle: 'Tüm belgeleri indir',
    retention: 'Yasal saklama yükümlülüğü (Almanya): Faturalar ve muhasebe belgeleri genellikle 8 yıl, defterler, yıllık mali tablolar ve bazı diğer belgeler 10 yıl saklanmalıdır (§ 147 AO, § 257 HGB). Saklama sizin sorumluluğunuzdadır – bu yüzden her şeyi indirip güvenli bir yerde saklayın.',
    dlText: 'Tüm belgeleri PDF olarak (klasör ve yıla göre), bir tablo halinde genel bakışı ve tüm verileri (süreler, envanter, yükümlülükler, sözleşmeler) içeren bir ZIP dosyası alırsınız.',
    delBtn: 'Hesabı ve tüm belgeleri sil', delTitle: 'Hesabı kalıcı olarak sil', delText: 'Hesabınız ve tüm belgeleriniz hemen ve kalıcı olarak silinir. Bu geri alınamaz.',
    delAck: 'Belgelerimi indirdim veya artık saklamam gerekmiyor.', delWord: 'SİL', delType: 'Onaylamak için {{w}} yazın:',
    delGo: 'Kalıcı olarak sil', cancel: 'Vazgeç', delFail: 'Silme başarısız: {{msg}}', delDone: 'Hesabınız ve tüm belgeleriniz silindi.',
    readme: 'AppBüro – tüm belgeleriniz, tarih {{date}}\r\n\r\nUnterlagen/  Mektuplarınız ve belgeleriniz PDF veya e-fatura (XML) olarak, klasör ve yıla göre sıralı\r\nUebersicht.csv  Tüm belgelerin listesi (Excel, Numbers veya LibreOffice ile açın)\r\nDaten/appbuero_daten.json  tüm veriler (süreler, envanter, yükümlülükler, sözleşmeler, ayarlar), başka yerde kullanmak için\r\n\r\n{{ret}}\r\n\r\nNot: Hukuki danışmanlık değildir. Saklamayla ilgili sorularınızı lütfen mali müşavirinizle netleştirin.' },
  pl: { dlAll: 'Pobierz wszystko', dlBusy: 'Paczka jest przygotowywana …', dlTitle: 'Pobierz wszystkie dokumenty',
    retention: 'Ustawowy obowiązek przechowywania (Niemcy): faktury i dowody księgowe zwykle 8 lat, księgi, sprawozdania roczne i niektóre inne dokumenty 10 lat (§ 147 AO, § 257 HGB). Za przechowywanie odpowiadają Państwo – dlatego proszę pobrać wszystko i bezpiecznie przechowywać.',
    dlText: 'Otrzymają Państwo plik ZIP ze wszystkimi dokumentami w PDF (wg folderu i roku), zestawieniem w tabeli i wszystkimi danymi (terminy, inwentarz, obowiązki, umowy).',
    delBtn: 'Usuń konto i wszystkie dokumenty', delTitle: 'Trwale usuń konto', delText: 'Konto i wszystkie dokumenty zostaną natychmiast i trwale usunięte. Tego nie można cofnąć.',
    delAck: 'Pobrałem/-am dokumenty lub nie muszę ich już przechowywać.', delWord: 'USUŃ', delType: 'Aby potwierdzić, proszę wpisać {{w}}:',
    delGo: 'Usuń trwale', cancel: 'Anuluj', delFail: 'Usuwanie nie powiodło się: {{msg}}', delDone: 'Konto i wszystkie dokumenty zostały usunięte.',
    readme: 'AppBüro – wszystkie Państwa dokumenty, stan {{date}}\r\n\r\nUnterlagen/  Państwa pisma i dokumenty jako PDF lub e-faktura (XML), posortowane wg folderu i roku\r\nUebersicht.csv  lista wszystkich dokumentów (do otwarcia w Excelu, Numbers lub LibreOffice)\r\nDaten/appbuero_daten.json  wszystkie dane (terminy, inwentarz, obowiązki, umowy, ustawienia) do dalszego wykorzystania\r\n\r\n{{ret}}\r\n\r\nUwaga: to nie jest porada prawna. Pytania dotyczące przechowywania proszę wyjaśnić z doradcą podatkowym.' },
  ru: { dlAll: 'Скачать всё', dlBusy: 'Пакет создаётся …', dlTitle: 'Скачать все документы',
    retention: 'Законная обязанность хранения (Германия): счета и бухгалтерские документы, как правило, 8 лет, книги, годовые отчёты и некоторые другие документы 10 лет (§ 147 AO, § 257 HGB). За хранение отвечаете вы – поэтому скачайте всё и надёжно сохраните.',
    dlText: 'Вы получите ZIP-файл со всеми документами в PDF (по папкам и годам), обзором в виде таблицы и всеми данными (сроки, инвентарь, обязанности, договоры).',
    delBtn: 'Удалить аккаунт и все документы', delTitle: 'Удалить аккаунт навсегда', delText: 'Ваш аккаунт и все документы будут удалены сразу и навсегда. Отменить это нельзя.',
    delAck: 'Я скачал(а) документы или мне больше не нужно их хранить.', delWord: 'УДАЛИТЬ', delType: 'Для подтверждения введите {{w}}:',
    delGo: 'Удалить навсегда', cancel: 'Отмена', delFail: 'Не удалось удалить: {{msg}}', delDone: 'Ваш аккаунт и все документы удалены.',
    readme: 'AppBüro – все ваши документы, на {{date}}\r\n\r\nUnterlagen/  ваши письма и документы в PDF или электронный счёт (XML), по папкам и годам\r\nUebersicht.csv  список всех документов (открывается в Excel, Numbers или LibreOffice)\r\nDaten/appbuero_daten.json  все данные (сроки, инвентарь, обязанности, договоры, настройки) для дальнейшего использования\r\n\r\n{{ret}}\r\n\r\nПримечание: это не юридическая консультация. Вопросы о хранении уточните, пожалуйста, у налогового консультанта.' },
  ar: { dlAll: 'تنزيل الكل', dlBusy: 'جارٍ إعداد الملف …', dlTitle: 'تنزيل جميع المستندات',
    retention: 'واجب الحفظ القانوني (ألمانيا): تُحفظ الفواتير ومستندات المحاسبة عادةً 8 سنوات، والدفاتر والحسابات الختامية وبعض المستندات الأخرى 10 سنوات (§ 147 AO، § 257 HGB). الحفظ مسؤوليتك – لذلك نزّل كل شيء واحفظه بأمان.',
    dlText: 'ستحصل على ملف ZIP يضم جميع المستندات بصيغة PDF (حسب المجلد والسنة) وجدولًا عامًا وجميع البيانات (المواعيد، الجرد، الالتزامات، العقود).',
    delBtn: 'حذف الحساب وجميع المستندات', delTitle: 'حذف الحساب نهائيًا', delText: 'سيُحذف حسابك وجميع مستنداتك فورًا ونهائيًا. لا يمكن التراجع عن ذلك.',
    delAck: 'لقد نزّلت مستنداتي أو لم أعد ملزمًا بحفظها.', delWord: 'حذف', delType: 'للتأكيد اكتب {{w}}:',
    delGo: 'حذف نهائي', cancel: 'إلغاء', delFail: 'تعذّر الحذف: {{msg}}', delDone: 'تم حذف حسابك وجميع المستندات.',
    readme: 'AppBüro – جميع مستنداتك، بتاريخ {{date}}\r\n\r\nUnterlagen/  رسائلك ومستنداتك بصيغة PDF أو فاتورة إلكترونية (XML)، مرتبة حسب المجلد والسنة\r\nUebersicht.csv  قائمة بجميع المستندات (تُفتح بـ Excel أو Numbers أو LibreOffice)\r\nDaten/appbuero_daten.json  جميع البيانات (المواعيد، الجرد، الالتزامات، العقود، الإعدادات) لإعادة استخدامها\r\n\r\n{{ret}}\r\n\r\nملاحظة: ليست استشارة قانونية. اتفق على أسئلة الحفظ مع مستشارك الضريبي.' },
  ro: { dlAll: 'Descărcați tot', dlBusy: 'Pachetul se pregătește …', dlTitle: 'Descărcați toate documentele',
    retention: 'Obligația legală de păstrare (Germania): facturile și documentele contabile de regulă 8 ani, registrele, situațiile anuale și alte documente 10 ani (§ 147 AO, § 257 HGB). Păstrarea este responsabilitatea dumneavoastră – de aceea descărcați tot și păstrați în siguranță.',
    dlText: 'Primiți un fișier ZIP cu toate documentele în PDF (pe dosare și ani), o listă sub formă de tabel și toate datele (termene, inventar, obligații, contracte).',
    delBtn: 'Ștergeți contul și toate documentele', delTitle: 'Ștergeți definitiv contul', delText: 'Contul și toate documentele vor fi șterse imediat și definitiv. Acest lucru nu poate fi anulat.',
    delAck: 'Am descărcat documentele sau nu mai trebuie să le păstrez.', delWord: 'ȘTERGE', delType: 'Pentru confirmare, introduceți {{w}}:',
    delGo: 'Ștergeți definitiv', cancel: 'Anulare', delFail: 'Ștergerea nu a reușit: {{msg}}', delDone: 'Contul și toate documentele au fost șterse.',
    readme: 'AppBüro – toate documentele dumneavoastră, la {{date}}\r\n\r\nUnterlagen/  scrisorile și documentele dumneavoastră ca PDF sau e-factură (XML), pe dosare și ani\r\nUebersicht.csv  lista tuturor documentelor (se deschide cu Excel, Numbers sau LibreOffice)\r\nDaten/appbuero_daten.json  toate datele (termene, inventar, obligații, contracte, setări) pentru reutilizare\r\n\r\n{{ret}}\r\n\r\nNotă: nu reprezintă consultanță juridică. Întrebările privind păstrarea clarificați-le vă rugăm cu consultantul fiscal.' },
};
for (const l of Object.keys(KTO_DEL)) { I18N[l] = I18N[l] || {}; I18N[l].kto = Object.assign({}, I18N[l].kto || {}, KTO_DEL[l]); }

/** Alles als ZIP: Unterlagen/<Ordner>/<Jahr>/…, Uebersicht.csv, Daten/appbuero_daten.json, LIESMICH.txt */
async function ktoExportAll() {
  await libsReady();
  if (S.ktoDl) return; S.ktoDl = true; toast(t('kto.dlBusy'));
  try {
    const zip = new JSZip(), data = { exported_at: new Date().toISOString(), profile: await store.getProfile() };
    for (const c of COLS) if (c !== 'pages') data[c] = await store.all(c);
    // P2: bestätigte Vereinbarungen (Art, Fassung, Zeitpunkt) gehören zu den eigenen Daten
    try { const H = window.APPBUERO_HOST; if (H && H.account && H.account.consents) data.consents = await H.account.consents(); } catch { /* ohne Server: ohne */ }
    const cell = (v) => `"${csvSafe(v).replace(/"/g, '""')}"`, nf = (n) => (n == null || n === '' || isNaN(Number(n)) ? '' : Number(n).toFixed(2).replace('.', ','));
    const rows = [['Nr', 'Ordner', 'Datei', 'Titel', 'Art', 'Absender', 'Rechnungsnr', 'Netto', 'USt', 'Brutto', 'Währung', 'Fällig', 'Bezahlt', 'Erfasst', 'Archiviert', 'SHA-256'].map(cell).join(';')];
    const docs = (data.docs || []).slice().sort((a, b) => String(a.folder || '').localeCompare(String(b.folder || '')) || String(a.created_at || '').localeCompare(String(b.created_at || '')));
    const used = new Set();
    for (const [i, d] of docs.entries()) {
      let file = '', sum = '';
      if (d.page_count || d.file_kind === 'xml') {
        const pages = (await store.where('pages', 'docId', d.id)).sort((a, b) => a.idx - b.idx);
        if (pages.length) {
          const year = (String(d.document_date || d.created_at || '').match(/^\d{4}/) || ['ohne_Jahr'])[0];
          const folder = safeName(t('docs.folder_' + d.folder) || d.folder || 'Sonstiges') || 'Sonstiges';
          // E-Rechnung (20.12.2026): das unveränderte Original (XML bzw. ZUGFeRD-PDF); fehlt es, wie bisher die Kopie
          const om = typeof origMain === 'function' ? origMain(d) : null, of = om ? await origFile(d) : null;
          file = `Unterlagen/${folder}/${year}/${String(i + 1).padStart(4, '0')}_${safeName(d.title || 'Dokument') || 'Dokument'}.${of ? origExt(om) : d.file_kind === 'xml' ? 'xml' : 'pdf'}`;
          while (used.has(file)) file = file.replace(/(\.\w+)$/, '_2$1');
          used.add(file);
          // Ein kaputtes Seitenbild darf das Gesamtpaket nicht verhindern: Datei auslassen, in der Übersicht vermerken
          try {
            if (of) {
              zip.file(file, of); sum = await fileSha(of); // F-48: Prüfsumme der gelieferten Datei
              // XML-Rechnung mit mitgeschickter Ansicht (Beleg-Postfach): Seitenbilder zusätzlich als PDF-Kopie
              if (origExt(om) === 'xml' && pages.some((x) => x.dataUrl)) zip.file(file.replace(/\.xml$/, '_Ansicht.pdf'), pagesToPdf(pages));
            } else { const out = d.file_kind === 'xml' ? (pages[0] && pages[0].xml) || '' : pagesToPdf(pages); zip.file(file, out); sum = await fileSha(out); }
          }
          catch (e) { console.warn(e); file = 'FEHLER: ' + file; }
        }
      }
      rows.push([i + 1, t('docs.folder_' + d.folder), file, d.title, d.doc_type, d.sender, d.invoice_number, nf(d.amount_net), nf(d.vat_amount), nf(d.amount_gross), normCur(d.currency) || 'EUR' /* EO-CL-23: immer gefüllt, wie im Steuerberater-ZIP */, fmtDate(d.due_date), d.paid ? 'ja' : 'nein', fmtDate(d.created_at), d.archived ? 'ja' : 'nein', sum].map(cell).join(';'));
    }
    zip.file('Uebersicht.csv', '﻿' + rows.join('\r\n'));
    zip.file('Daten/appbuero_daten.json', JSON.stringify(data, null, 1));
    zip.file('LIESMICH.txt', t('kto.readme', { date: fmtDate(todayISO()), ret: t('kto.retention') }));
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    await saveFile(`AppBuero_Alles_${todayISO()}.zip`, blob);
  } catch (e) { console.error(e); toast(t('web.saveFailed', { msg: errText(e) })); }
  finally { S.ktoDl = false; }
}
function ktoDlDialog() {
  const H = KH();
  showModal(`<h2>${esc(t('kto.dlTitle'))}</h2><p>${esc(t('kto.dlText'))}</p><p class="banner">${esc(t('kto.retention'))}</p>
    <button class="btn" data-a="ktoDl">${esc(t('kto.dlAll'))}</button>
    ${H ? `<button class="btn sec" data-a="ktoDel">${esc(t('kto.delBtn'))}</button>` : ''}`);
}
function ktoDelDialog() {
  showModal(`<h2>${esc(t('kto.delTitle'))}</h2><p>${esc(t('kto.delText'))}</p><p class="banner">${esc(t('kto.retention'))}</p>
    <button class="btn sec" data-a="ktoDl">${esc(t('kto.dlAll'))}</button>
    <label class="small" style="display:flex;gap:8px;align-items:flex-start;margin:12px 0"><input type="checkbox" id="kto_ack"> <span>${esc(t('kto.delAck'))}</span></label>
    <label class="small" for="kto_word">${esc(t('kto.delType', { w: t('kto.delWord') }))}</label>
    <input id="kto_word" autocomplete="off" autocapitalize="characters">
    <p class="small" id="kto_derr" role="alert"></p>
    <button class="btn" data-a="ktoDelGo" style="background:#c62828" disabled aria-disabled="true">${esc(t('kto.delGo'))}</button>
    <button class="btn sec" data-a="ktoClose">${esc(t('kto.cancel'))}</button>`);
}
// EO-CL-31: „Endgültig löschen“ erst aktiv, wenn Häkchen gesetzt UND Wort richtig
// Abacus 20.12.2026: Löschwort tolerant vergleichen – Groß/klein nach App-Sprache, ohne Akzente/Punkte
// (Türkisch „sil“ → „SIL“ = „SİL“, Polnisch „USUN“ = „USUŃ“, Rumänisch Ş/Ș gleich). Seit 24.12.2026 (Herztest F-61) gilt nur das Wort, das im Dialog steht – kein deutsches „LÖSCHEN“ in anderen Sprachen.
const ktoWordNorm = (s) => String(s || '').trim().toLocaleUpperCase(lang).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ktoWordOk = (s) => { const w = ktoWordNorm(s); return !!w && w === ktoWordNorm(t('kto.delWord')); };
function ktoDelOk() {
  return !!($('#kto_ack') && $('#kto_ack').checked) && ktoWordOk(val('kto_word'));
}
['input', 'change'].forEach((ev) => document.addEventListener(ev, (e) => {
  if (!e.target || !['kto_ack', 'kto_word'].includes(e.target.id)) return;
  const b = document.querySelector('[data-a="ktoDelGo"]'); if (!b) return;
  const ok = ktoDelOk(); b.disabled = !ok; b.setAttribute('aria-disabled', String(!ok));
}));
async function ktoDelGo(btn) {
  const H = KH(), err = $('#kto_derr');
  const ack = $('#kto_ack') && $('#kto_ack').checked;
  if (!ack) { err.textContent = t('kto.delAck'); return; }
  if (!ktoWordOk(val('kto_word'))) { err.textContent = t('kto.delType', { w: t('kto.delWord') }); $('#kto_word').focus(); return; }
  btn.disabled = true;
  try {
    await H.fn('appbuero-api', { action: 'account_delete', confirm: 'LÖSCHEN', retention_ack: true });
  } catch (x) { err.textContent = t('kto.delFail', { msg: errText(x) }); btn.disabled = false; return; }
  // Gelöscht: Abmelden kann scheitern, weil das Konto schon weg ist – dann Anmeldedaten im Browser trotzdem entfernen
  $('#layer').innerHTML = ''; toast(t('kto.delDone'));
  try { sessionStorage.setItem('appbuero.gone', t('kto.delDone')); } catch { /* egal */ } // Löschtest C (24.12.2026): Bestätigung bleibt nach dem Neuladen auf der Startseite stehen
  try { await H.logout(); } catch (e) { console.warn(e); try { localStorage.removeItem('appbuero.auth'); } catch { /* egal */ } location.reload(); }
}
// Archiv-Hinweis oben: zusätzlich „Alles herunterladen“
{
  const orig = banners;
  banners = function () {
    const h = orig.apply(this, arguments);
    if (!KH() || !ktoRO()) return h;
    return h.replace(/(<div class="banner warn kto-b kto-ro">[\s\S]*?)(<\/div>)/, `$1<button class="btn sm sec" data-a="ktoDlDlg">${esc(t('kto.dlAll'))}</button>$2`);
  };
  // Konto-Fenster: Herunterladen und Löschen für jedes Konto
  const origAcc = ktoAccount;
  ktoAccount = function () {
    origAcc.apply(this, arguments);
    const m = $('#layer [data-a="logout"]');
    if (m) m.insertAdjacentHTML('beforebegin', `<button class="btn sec" data-a="ktoDlDlg">${esc(t('kto.dlAll'))}</button>`);
    const box = m && m.parentElement;
    if (box) box.insertAdjacentHTML('beforeend', `<p class="small" style="margin-top:14px"><a href="#" data-a="ktoDel">${esc(t('kto.delBtn'))}</a></p>`);
  };
  // Nur-lesen-Hinweis: auch dort herunterladen
  const origBl = ktoBlocked;
  ktoBlocked = function (code) {
    origBl.apply(this, arguments);
    if (code === 'read_only') { const b = $('#layer [data-go="abo"]'); if (b) b.insertAdjacentHTML('afterend', `<button class="btn sec" data-a="ktoDlDlg">${esc(t('kto.dlAll'))}</button>`); }
  };
  // ?export=1 aus der E-Mail öffnet das Herunterladen
  const origR = render;
  let done = false;
  render = function () {
    const r = origR.apply(this, arguments);
    if (!done && S.loaded && S.profile && /[?&]export=1\b/.test(location.search)) {
      done = true; try { history.replaceState(null, '', location.pathname); } catch { /* egal */ }
      setTimeout(ktoDlDialog, 0);
    }
    return r;
  };
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-a]');
  if (!a || a.disabled) return;
  switch (a.dataset.a) {
    case 'ktoDlDlg': e.preventDefault(); return ktoDlDialog();
    case 'ktoDl': e.preventDefault(); return ktoExportAll();
    case 'ktoDel': e.preventDefault(); return ktoDelDialog();
    case 'ktoDelGo': e.preventDefault(); return ktoDelGo(a);
    case 'ktoClose': e.preventDefault(); $('#layer').innerHTML = ''; return undefined;
  }
});
