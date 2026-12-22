/* =================== Kundentest 21.12.2026 (FEHLER_UND_LOESUNGEN.md): Texte in 6 Sprachen + kleine Ergänzungen ===================
   EO-CL-37 Offline-Hinweis statt Einrichtungsassistent · EO-CL-38 Erinnerung mit sichtbarem Ergebnis · EO-CL-35 Spracheingabe-Fehler als Satz ·
   EO-CL-05 Mitarbeiter 0–999 · EO-CL-16 PDF über 50 Seiten abweisen / kaputte PDF · EO-CL-18 Bestätigung ausstehend + „Erneut senden“ ·
   EO-CL-14 Link zur Datenschutzerklärung · EO-CL-17 Knopf „Branche melden“ · EO-CL-06 Pflichten-Assistent nach Neuladen wieder offen */
const FX_TEXT = {
  de: {
    offT: 'Keine Internetverbindung', offX: 'Ihre Daten erscheinen, sobald Sie wieder online sind.', retry: 'Erneut versuchen',
    failT: 'Daten konnten nicht geladen werden', failX: 'Der Server antwortet gerade nicht. Ihre Daten sind nicht verloren. Bitte später erneut versuchen.',
    pushIsOn: '✓ Erinnerung ist an – jeden Morgen zwischen 7 und 8 Uhr.', pushBusy: 'Erinnerung wird eingeschaltet …',
    pushNoAnswer: 'Der Browser hat keine Antwort auf die Frage nach Benachrichtigungen bekommen. Bitte erneut auf „Erinnerungen einschalten“ tippen und „Zulassen“ wählen.',
    pushFail: 'Erinnerungen konnten nicht eingeschaltet werden. Bitte später erneut versuchen.',
    vAudio: 'Kein Mikrofon gefunden. Bitte Mikrofon prüfen oder den Termin eintippen.',
    vNet: 'Die Spracherkennung braucht Internet. Bitte Verbindung prüfen oder den Termin eintippen.',
    vNoSpeech: 'Ich habe nichts gehört. Bitte noch einmal sprechen.',
    vOther: 'Die Spracheingabe hat nicht geklappt. Bitte den Termin eintippen.',
    empBad: 'Bitte eine ganze Zahl von 0 bis 999 eingeben.',
    pdfMany: '„{{name}}“ hat {{total}} Seiten. Höchstens {{max}} Seiten sind möglich – bitte aufteilen.',
    pdfBroken: '„{{name}}“: Die Datei ist beschädigt und kann nicht gelesen werden.',
    privLink: 'Datenschutzerklärung lesen',
    pending: 'Bestätigung ausstehend – bitte die E-Mail an {{mail}} prüfen und den Link darin antippen.', resend: 'Erneut senden', resent: 'Der Link wurde erneut an {{mail}} gesendet.',
    indSend: 'Branche melden',
  },
  tr: {
    offT: 'İnternet bağlantısı yok', offX: 'Tekrar çevrimiçi olduğunuzda verileriniz görünür.', retry: 'Tekrar dene',
    failT: 'Veriler yüklenemedi', failX: 'Sunucu şu anda yanıt vermiyor. Verileriniz kaybolmadı. Lütfen daha sonra tekrar deneyin.',
    pushIsOn: '✓ Hatırlatma açık – her sabah saat 7 ile 8 arasında.', pushBusy: 'Hatırlatma açılıyor …',
    pushNoAnswer: 'Tarayıcı bildirim sorusuna yanıt almadı. Lütfen tekrar “Hatırlatmaları aç”a dokunun ve “İzin ver”i seçin.',
    pushFail: 'Hatırlatmalar açılamadı. Lütfen daha sonra tekrar deneyin.',
    vAudio: 'Mikrofon bulunamadı. Lütfen mikrofonu kontrol edin veya randevuyu yazın.',
    vNet: 'Ses tanıma için internet gerekir. Lütfen bağlantıyı kontrol edin veya randevuyu yazın.',
    vNoSpeech: 'Hiçbir şey duymadım. Lütfen tekrar konuşun.',
    vOther: 'Sesli giriş işe yaramadı. Lütfen randevuyu yazın.',
    empBad: 'Lütfen 0 ile 999 arasında bir tam sayı girin.',
    pdfMany: '“{{name}}” {{total}} sayfa. En fazla {{max}} sayfa mümkündür – lütfen bölün.',
    pdfBroken: '“{{name}}”: Dosya bozuk ve okunamıyor.',
    privLink: 'Gizlilik bildirimini okuyun',
    pending: 'Onay bekleniyor – lütfen {{mail}} adresine gelen e-postayı kontrol edin ve içindeki bağlantıya dokunun.', resend: 'Tekrar gönder', resent: 'Bağlantı {{mail}} adresine tekrar gönderildi.',
    indSend: 'Sektörü bildir',
  },
  pl: {
    offT: 'Brak połączenia z internetem', offX: 'Dane pojawią się, gdy znów będzie połączenie.', retry: 'Spróbuj ponownie',
    failT: 'Nie udało się wczytać danych', failX: 'Serwer w tej chwili nie odpowiada. Dane nie zostały utracone. Proszę spróbować później.',
    pushIsOn: '✓ Przypomnienie włączone – codziennie rano między 7 a 8.', pushBusy: 'Włączanie przypomnienia …',
    pushNoAnswer: 'Przeglądarka nie otrzymała odpowiedzi na pytanie o powiadomienia. Proszę ponownie wybrać „Włącz przypomnienia” i kliknąć „Zezwól”.',
    pushFail: 'Nie udało się włączyć przypomnień. Proszę spróbować później.',
    vAudio: 'Nie znaleziono mikrofonu. Proszę sprawdzić mikrofon lub wpisać termin.',
    vNet: 'Rozpoznawanie mowy wymaga internetu. Proszę sprawdzić połączenie lub wpisać termin.',
    vNoSpeech: 'Nic nie usłyszałem. Proszę powiedzieć jeszcze raz.',
    vOther: 'Wprowadzanie głosowe nie zadziałało. Proszę wpisać termin.',
    empBad: 'Proszę wpisać liczbę całkowitą od 0 do 999.',
    pdfMany: 'Plik „{{name}}” ma {{total}} stron. Możliwe jest najwyżej {{max}} stron – proszę go podzielić.',
    pdfBroken: '„{{name}}”: plik jest uszkodzony i nie można go odczytać.',
    privLink: 'Przeczytaj politykę prywatności',
    pending: 'Oczekuje na potwierdzenie – proszę sprawdzić wiadomość wysłaną na {{mail}} i kliknąć zawarty w niej link.', resend: 'Wyślij ponownie', resent: 'Link został ponownie wysłany na {{mail}}.',
    indSend: 'Zgłoś branżę',
  },
  ru: {
    offT: 'Нет подключения к интернету', offX: 'Ваши данные появятся, как только вы снова будете онлайн.', retry: 'Повторить',
    failT: 'Не удалось загрузить данные', failX: 'Сервер сейчас не отвечает. Ваши данные не потеряны. Пожалуйста, попробуйте позже.',
    pushIsOn: '✓ Напоминание включено – каждое утро с 7 до 8 часов.', pushBusy: 'Напоминание включается …',
    pushNoAnswer: 'Браузер не получил ответа на запрос уведомлений. Пожалуйста, снова нажмите «Включить напоминания» и выберите «Разрешить».',
    pushFail: 'Не удалось включить напоминания. Пожалуйста, попробуйте позже.',
    vAudio: 'Микрофон не найден. Пожалуйста, проверьте микрофон или введите встречу вручную.',
    vNet: 'Для распознавания речи нужен интернет. Пожалуйста, проверьте подключение или введите встречу вручную.',
    vNoSpeech: 'Я ничего не услышал. Пожалуйста, скажите ещё раз.',
    vOther: 'Голосовой ввод не сработал. Пожалуйста, введите встречу вручную.',
    empBad: 'Пожалуйста, введите целое число от 0 до 999.',
    pdfMany: 'В «{{name}}» {{total}} стр. Возможно не более {{max}} стр. – пожалуйста, разделите файл.',
    pdfBroken: '«{{name}}»: файл повреждён и не может быть прочитан.',
    privLink: 'Прочитать политику конфиденциальности',
    pending: 'Ожидает подтверждения – пожалуйста, проверьте письмо на {{mail}} и нажмите на ссылку в нём.', resend: 'Отправить снова', resent: 'Ссылка снова отправлена на {{mail}}.',
    indSend: 'Сообщить отрасль',
  },
  ar: {
    offT: 'لا يوجد اتصال بالإنترنت', offX: 'ستظهر بياناتك بمجرد عودتك إلى الاتصال.', retry: 'إعادة المحاولة',
    failT: 'تعذّر تحميل البيانات', failX: 'الخادم لا يستجيب حاليًا. بياناتك لم تُفقد. يرجى المحاولة لاحقًا.',
    pushIsOn: '✓ التذكير مُفعّل – كل صباح بين الساعة 7 و8.', pushBusy: 'جارٍ تفعيل التذكير …',
    pushNoAnswer: 'لم يتلقَّ المتصفح ردًا على طلب الإشعارات. يرجى الضغط مرة أخرى على „تشغيل التذكيرات“ واختيار „سماح“.',
    pushFail: 'تعذّر تفعيل التذكيرات. يرجى المحاولة لاحقًا.',
    vAudio: 'لم يتم العثور على ميكروفون. يرجى التحقق من الميكروفون أو كتابة الموعد.',
    vNet: 'يحتاج التعرّف على الكلام إلى الإنترنت. يرجى التحقق من الاتصال أو كتابة الموعد.',
    vNoSpeech: 'لم أسمع شيئًا. يرجى التحدث مرة أخرى.',
    vOther: 'لم ينجح الإدخال الصوتي. يرجى كتابة الموعد.',
    empBad: 'يرجى إدخال عدد صحيح من 0 إلى 999.',
    pdfMany: 'الملف „{{name}}“ يحتوي على {{total}} صفحة. الحد الأقصى {{max}} صفحة – يرجى تقسيمه.',
    pdfBroken: '„{{name}}“: الملف تالف ولا يمكن قراءته.',
    privLink: 'قراءة سياسة الخصوصية',
    pending: 'التأكيد قيد الانتظار – يرجى التحقق من الرسالة المرسلة إلى {{mail}} والضغط على الرابط فيها.', resend: 'إرسال مرة أخرى', resent: 'تم إرسال الرابط مرة أخرى إلى {{mail}}.',
    indSend: 'الإبلاغ عن المجال',
  },
  ro: {
    offT: 'Nu există conexiune la internet', offX: 'Datele dumneavoastră apar imediat ce sunteți din nou online.', retry: 'Încercați din nou',
    failT: 'Datele nu au putut fi încărcate', failX: 'Serverul nu răspunde momentan. Datele dumneavoastră nu s-au pierdut. Vă rugăm să încercați mai târziu.',
    pushIsOn: '✓ Mementoul este pornit – în fiecare dimineață între orele 7 și 8.', pushBusy: 'Mementoul se pornește …',
    pushNoAnswer: 'Browserul nu a primit niciun răspuns la întrebarea despre notificări. Vă rugăm să atingeți din nou „Pornește mementourile” și să alegeți „Permite”.',
    pushFail: 'Mementourile nu au putut fi pornite. Vă rugăm să încercați mai târziu.',
    vAudio: 'Nu a fost găsit niciun microfon. Vă rugăm să verificați microfonul sau să introduceți programarea manual.',
    vNet: 'Recunoașterea vocală necesită internet. Vă rugăm să verificați conexiunea sau să introduceți programarea manual.',
    vNoSpeech: 'Nu am auzit nimic. Vă rugăm să vorbiți din nou.',
    vOther: 'Introducerea vocală nu a funcționat. Vă rugăm să introduceți programarea manual.',
    empBad: 'Vă rugăm să introduceți un număr întreg între 0 și 999.',
    pdfMany: '„{{name}}” are {{total}} pagini. Sunt posibile cel mult {{max}} pagini – vă rugăm să îl împărțiți.',
    pdfBroken: '„{{name}}”: fișierul este deteriorat și nu poate fi citit.',
    privLink: 'Citiți politica de confidențialitate',
    pending: 'Confirmare în așteptare – vă rugăm să verificați e-mailul trimis la {{mail}} și să atingeți linkul din el.', resend: 'Trimite din nou', resent: 'Linkul a fost trimis din nou la {{mail}}.',
    indSend: 'Raportați domeniul',
  },
};
for (const l of Object.keys(FX_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].fx = Object.assign({}, I18N[l].fx || {}, FX_TEXT[l]); }

/* ---------- EO-CL-37: ohne Internet kein Einrichtungsassistent ---------- */
VIEWS.offline = {
  title: () => 'AppBüro',
  render() {
    const off = S.fxOffline !== 'server';
    return `<div class="card fx-off" role="alert"><h2>${ico('info')} ${esc(t(off ? 'fx.offT' : 'fx.failT'))}</h2><p>${esc(t(off ? 'fx.offX' : 'fx.failX'))}</p>
      <button class="btn" data-a="fxRetry">${esc(t('fx.retry'))}</button></div>`;
  },
};
/** Laden gescheitert → Hinweis statt „neues Konto“ (der Assistent erscheint nur, wenn der Server wirklich kein Profil liefert) */
function fxLoadFailed(e) {
  S.fxOffline = (typeof navigator !== 'undefined' && navigator.onLine === false) || (e && e.code === 'unavailable') || /fetch|network/i.test(String(e && e.message)) ? 'net' : 'server';
  S.view = 'offline'; S.stack = []; S.params = {};
}
async function fxRetry() {
  S.loaded = false; S.loadError = false; render();
  try { await reloadAll(); S.fxOffline = null; } catch (e) { console.warn(e); S.loadError = true; }
  S.loaded = true;
  if (S.loadError) fxLoadFailed(); else S.view = S.profile ? 'home' : 'setup';
  render();
}
window.addEventListener('online', () => { if (S.loaded && S.view === 'offline') fxRetry(); });
// Start hängt (22.12.2026): Seite neu laden – die Anmeldung ist hier evtl. noch nicht geprüft, deshalb nicht fxRetry
document.addEventListener('click', (e) => { if (e.target.closest('[data-a="fxReload"]')) { e.preventDefault(); e.stopImmediatePropagation(); location.reload(); } }, true);
document.addEventListener('click', (e) => { if (e.target.closest('[data-a="fxRetry"]')) { e.preventDefault(); e.stopImmediatePropagation(); fxRetry(); } }, true);

/* ---------- EO-CL-14: Link zur Datenschutzerklärung unter dem Datenschutz-Text ---------- */
{
  const r = VIEWS.settings.render;
  VIEWS.settings.render = function () {
    const h = r.apply(this, arguments);
    const P = (((window.APPBUERO_CONFIG || {}).legal) || {}).pages || {}, url = P.datenschutz || 'rechtliches/datenschutz.html';
    if (!h) return h;
    const txt = esc(t('web.privacyText'));
    return h.replace(`<p class="small muted">${txt}</p>`, `<p class="small muted">${txt}</p><p class="small"><a href="${esc(url)}" target="_blank" rel="noopener">${esc(t('fx.privLink'))}</a></p>`);
  };
}

/* ---------- EO-CL-18: Bestätigung ausstehend + „Erneut senden“ ---------- */
for (const l of Object.keys(FX_TEXT)) I18N[l].kto = Object.assign({}, I18N[l].kto || {}, { linkSent: FX_TEXT[l].pending });
function fxPendingMail() { const H = window.APPBUERO_HOST; return (typeof ktoAnon === 'function' && ktoAnon() && (S.ktoSent || (H && H.pendingEmail && H.pendingEmail()))) || null; }
{
  const r = VIEWS.abo.render;
  VIEWS.abo.render = function () {
    const h = r.apply(this, arguments), mail = fxPendingMail();
    if (!mail) return h;
    return h + `<p class="banner" role="status">${esc(t('fx.pending', { mail }))}</p><button class="btn sm ghost" data-a="fxResend">${esc(t('fx.resend'))}</button>`;
  };
}
// „Erneut senden“ auch im Fenster „Unterlagen sichern“, sobald eine Bestätigung unterwegs ist
new MutationObserver(() => {
  const L = document.getElementById('layer'); if (!L || L.querySelector('[data-a="fxResend"]')) return;
  const b = L.querySelector('.kto-sheet [data-a="hzOtherMail"]'); if (!b || !fxPendingMail()) return;
  b.insertAdjacentHTML('beforebegin', `<button class="btn sm sec" data-a="fxResend">${esc(t('fx.resend'))}</button>`);
}).observe(document.getElementById('layer') || document.body, { childList: true, subtree: true });
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-a="fxResend"]')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const H = window.APPBUERO_HOST, mail = fxPendingMail(); if (!H || !H.account || !mail) return;
  guard(async () => { await H.account.linkEmail(mail); S.ktoSent = mail; toast(t('fx.resent', { mail })); });
}, true);

/* ---------- EO-CL-17: Knopf „Branche melden“ (vorher „Vorschlag senden“ – nie „Vorschlag“) ---------- */
for (const l of Object.keys(FX_TEXT)) I18N[l].dut = Object.assign({}, I18N[l].dut || {}, { send: FX_TEXT[l].indSend });

/* ---------- EO-CL-06: Pflichten-Assistent nach Neuladen (F5) wieder an derselben Stelle öffnen ---------- */
{
  const r = VIEWS.dutwiz.render;
  VIEWS.dutwiz.render = function () { try { sessionStorage.setItem('appbuero.dwOpen', '1'); } catch { /* egal */ } return r.apply(this, arguments); };
  const g = go;
  go = function (v) { if (v !== 'dutwiz') { try { sessionStorage.removeItem('appbuero.dwOpen'); } catch { /* egal */ } } return g.apply(this, arguments); };
  let tried = false;
  const reopen = () => {
    if (tried || !S.loaded || !S.profile || S.view === 'dutwiz') return;
    tried = true;
    let open = null; try { open = sessionStorage.getItem('appbuero.dwOpen'); } catch { open = null; }
    if (open === '1' && typeof hzDwLoad === 'function' && hzDwLoad() && typeof dwStart === 'function') dwStart();
  };
  const rr = render;
  render = function () { const x = rr.apply(this, arguments); if (!tried && S.loaded) setTimeout(reopen, 0); return x; };
}

/* ---------- Runde 3 (21.12.2026, Dogan): EIN Textbaustein für die Antwortfrist nach „Unverbindlich anfragen“ ----------
   Derselbe Satz in der Bestätigung (wn.done), in der Kontoübersicht (lu.stReq, lu.stReqUntil) und auf der Paketseite (wn.reqSoon). */
const FX_REPLY = {
  de: { reply: 'Wir melden uns innerhalb von 2 Werktagen.', thanks: 'Danke! Ihre Anfrage ist eingegangen.', st: 'Anfrage eingegangen – Sie können AppBüro weiter voll nutzen.', stUntil: 'Anfrage eingegangen – Sie können AppBüro bis {{date}} weiter voll nutzen.', soon: 'Die Online-Bezahlung wird gerade eingerichtet. Tippen Sie auf „Unverbindlich anfragen“ – wir schalten Ihr Konto frei.' },
  tr: { reply: '2 iş günü içinde size döneceğiz.', thanks: 'Teşekkürler! Talebiniz alındı.', st: 'Talebiniz alındı – AppBüro’yu tam olarak kullanmaya devam edebilirsiniz.', stUntil: 'Talebiniz alındı – AppBüro’yu {{date}} tarihine kadar tam olarak kullanmaya devam edebilirsiniz.', soon: 'Çevrimiçi ödeme şu anda kuruluyor. „Bağlayıcı olmadan sor“a dokunun – hesabınızı açarız.' },
  pl: { reply: 'Odezwiemy się w ciągu 2 dni roboczych.', thanks: 'Dziękujemy! Zapytanie dotarło.', st: 'Zapytanie dotarło – można dalej w pełni korzystać z AppBüro.', stUntil: 'Zapytanie dotarło – do {{date}} można dalej w pełni korzystać z AppBüro.', soon: 'Płatność online jest właśnie uruchamiana. Proszę dotknąć „Zapytaj niezobowiązująco” – odblokujemy konto.' },
  ru: { reply: 'Мы свяжемся с вами в течение 2 рабочих дней.', thanks: 'Спасибо! Запрос получен.', st: 'Запрос получен – вы можете и дальше полностью пользоваться AppBüro.', stUntil: 'Запрос получен – до {{date}} вы можете и дальше полностью пользоваться AppBüro.', soon: 'Онлайн-оплата сейчас настраивается. Нажмите «Запросить без обязательств» – мы откроем доступ.' },
  ar: { reply: 'سنتواصل معك خلال يومي عمل.', thanks: 'شكرًا! وصل طلبك.', st: 'وصل طلبك – يمكنك متابعة استخدام AppBüro بالكامل.', stUntil: 'وصل طلبك – يمكنك متابعة استخدام AppBüro بالكامل حتى {{date}}.', soon: 'الدفع الإلكتروني قيد الإعداد. اضغط «استفسار دون التزام» – سنفعّل حسابك.' },
  ro: { reply: 'Revenim în termen de 2 zile lucrătoare.', thanks: 'Mulțumim! Cererea a fost primită.', st: 'Cererea a fost primită – puteți folosi AppBüro în continuare complet.', stUntil: 'Cererea a fost primită – puteți folosi AppBüro complet până la {{date}}.', soon: 'Plata online este în curs de configurare. Atingeți „Întrebați fără obligații” – vă activăm contul.' },
};
for (const l of Object.keys(FX_REPLY)) {
  const R = FX_REPLY[l];
  I18N[l].fx.reply = R.reply;
  I18N[l].wn = Object.assign({}, I18N[l].wn || {}, { done: R.thanks + ' ' + R.reply, reqSoon: R.soon + ' ' + R.reply });
  I18N[l].lu = Object.assign({}, I18N[l].lu || {}, { stReq: R.st + ' ' + R.reply, stReqUntil: R.stUntil + ' ' + R.reply });
}
