/* AppBüro Web-App: Anbindung an Supabase (Anmeldung, Datenbank, KI, Downloads).
   Stellt dieselbe Schnittstelle bereit, die die App sonst in Claude nutzt (window.claude.use),
   damit der geprüfte App-Code unverändert als eigenständige Web-App läuft. */
(function () {
  'use strict';
  /* Schutz gegen Einbetten in fremde Seiten (Clickjacking, ZAP 12.12.2026). GitHub Pages kann die Kopfzeile frame-ancestors nicht
     setzen; nach dem Umzug zu bunny.net kommt sie zusätzlich als Kopfzeile. Eingebettet: nichts anzeigen, nur Link zur echten Seite. */
  if (window.top !== window.self) {
    // nicht anklickbar machen (display:none nimmt keine Klicks an) und die echte Seite oben öffnen, falls erlaubt
    document.documentElement.style.setProperty('display', 'none', 'important');
    try { window.top.location.replace(window.location.href); } catch { /* fremde Seite blockiert das – bleibt unsichtbar */ }
  }
  const CFG = window.APPBUERO_CONFIG || {};
  /* P1 Sicherheit (11.12.2026): eigenes Fehlerprotokoll. Unerwartete Fehler der App gehen an die Tabelle client_errors
     (nur lesbar für den Betreiber; täglicher Lauf mailt eine Kurzfassung, Löschung nach 30 Tagen). Gesendet werden nur
     Fehlertext, eigene Datei/Zeile, App-Version und grobe Geräteart – kein Konto-Bezug; E-Mail-Adressen, Links und
     Ziffernfolgen werden vorher entfernt. Höchstens 5 Meldungen je Seitenaufruf, jede nur einmal. */
  (function errorLog() {
    if (!CFG.supabaseUrl || !CFG.supabaseAnonKey || !window.fetch) return;
    const seen = new Set(); let sent = 0;
    const NOISE = /ResizeObserver loop|^Script error\.?$|AbortError|aborted|NotAllowedError|Failed to fetch|Load failed|NetworkError|Keine Verbindung/i;
    const clean = (t) => String(t || '').replace(/https?:\/\/\S+/g, '[Link]').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[E-Mail]').replace(/\d{4,}/g, '#').replace(/\s+/g, ' ').trim().slice(0, 300);
    const own = (f) => { try { const u = new URL(f, location.href); return u.origin === location.origin ? u.pathname.split('/').pop() : null; } catch { return null; } };
    const ver = () => { const sc = document.querySelector('script[src*="appbuero-app.js?v="]'); return sc ? (sc.getAttribute('src').split('?v=')[1] || '').slice(0, 40) : null; };
    const ua = () => { const u = navigator.userAgent || ''; const os = /iPhone|iPad|iPod/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'anderes';
      const br = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'anderer'; return os + ' ' + br; };
    function report(kind, message, file, line, col) {
      try {
        const msg = clean(message);
        if (!msg || NOISE.test(msg) || sent >= 5) return;
        const f = file ? own(file) : null;
        if (file && !f) return; // Fehler aus Browser-Erweiterungen oder fremden Seiten gehören nicht zu AppBüro
        const src = f ? (f + (line ? ':' + line + ':' + (col || 0) : '')).slice(0, 120) : null;
        const key = kind + msg + src; if (seen.has(key)) return; seen.add(key); sent++;
        fetch(CFG.supabaseUrl + '/rest/v1/client_errors', { method: 'POST', keepalive: true,
          headers: { apikey: CFG.supabaseAnonKey, Authorization: 'Bearer ' + CFG.supabaseAnonKey, 'content-type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ kind, msg, src, ver: ver(), ua: ua() }) }).catch(() => {});
      } catch { /* Fehlerprotokoll darf nie selbst stören */ }
    }
    window.addEventListener('error', (ev) => { if (ev && ev.message) report('error', ev.message, ev.filename, ev.lineno, ev.colno); });
    window.addEventListener('unhandledrejection', (ev) => { const r = ev && ev.reason; report('rejection', r && (r.name && r.message ? r.name + ': ' + r.message : r.message) || String(r)); });
  })();
  /* Fehler aus einem E-Mail-Link (z. B. „Passwort zurücksetzen“: Link abgelaufen oder schon benutzt) VOR dem Start von
     supabase-js aus der Adresse nehmen. Sonst meldet supabase-js ab, die App lädt neu, der Fehler steht wieder in der
     Adresse – die Seite lädt endlos (Fehler vom 30.11.2026). Stattdessen: Hinweis auf der Anmeldeseite. */
  const AUTH_KEYS = ['error', 'error_code', 'error_description', 'sb'];
  const linkError = (() => {
    try {
      const h = new URLSearchParams((location.hash || '').replace(/^#/, '')), q = new URLSearchParams(location.search);
      const get = (k) => h.get(k) || q.get(k) || '';
      if (!get('error') && !get('error_code') && !get('error_description')) return '';
      const code = get('error_code') || get('error') || 'unknown';
      if (!/^[a-z0-9_]{1,60}$/i.test(code)) return 'unknown';
      AUTH_KEYS.forEach((k) => { h.delete(k); q.delete(k); });
      const hs = h.toString(), qs = q.toString();
      history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + (hs ? '#' + hs : ''));
      return code;
    } catch { return ''; }
  })();
  /* Übergang Umbenennung (10.12.2026, entfällt mit dem Umzug auf appbuero.de): Einstellungen, Anmeldung und Testzugang,
     die der Browser noch unter dem früheren App-Namen gespeichert hat, einmalig übernehmen – sonst wäre man abgemeldet.
     Erst schreiben, dann den alten Eintrag löschen; geht das Schreiben nicht (Speicher voll), bleibt der alte erhalten. */
  try {
    for (const st of [localStorage, sessionStorage]) {
      for (const k of Object.keys(st)) {
        if (!/^eoffis\./.test(k)) continue;
        const nk = 'appbuero.' + k.slice(7);
        try { if (st.getItem(nk) === null) st.setItem(nk, st.getItem(k)); if (st.getItem(nk) !== null) st.removeItem(k); } catch { /* bleibt alt */ }
      }
    }
  } catch { /* Speicher gesperrt (z. B. privater Modus) – dann gibt es nichts umzuziehen */ }
  const configured = !!CFG.supabaseUrl && !/DEIN-PROJEKT/.test(CFG.supabaseUrl) && !!CFG.supabaseAnonKey && !/DEIN-ANON/.test(CFG.supabaseAnonKey);
  /* 22.12.2026 (Dogans Android-Handy): Die Anmeldung wird zwischen allen offenen Fenstern der App (installierte App, Browser-Tab)
     mit einer Browser-Sperre abgestimmt. Hält ein im Hintergrund eingefrorenes Fenster diese Sperre, wartete ein neues Fenster
     ohne Ende („Daten werden geladen …“). Jetzt: höchstens 4 s warten, dann ohne Sperre weiter; danach je Aufruf nur kurz. */
  let lockWait = 4000;
  const authLock = async (name, acquireTimeout, run) => {
    if (!navigator.locks || !navigator.locks.request) return run();
    if (acquireTimeout === 0) {
      return navigator.locks.request(name, { mode: 'exclusive', ifAvailable: true }, (l) => {
        if (!l) throw Object.assign(new Error('Anmelde-Sperre belegt'), { isAcquireTimeout: true });
        return run();
      });
    }
    const ac = new AbortController(); let started = false;
    const timer = setTimeout(() => ac.abort(), lockWait);
    try {
      return await navigator.locks.request(name, { mode: 'exclusive', signal: ac.signal }, () => { started = true; clearTimeout(timer); lockWait = 4000; return run(); });
    } catch (e) {
      if (started || !ac.signal.aborted) throw e;
      lockWait = 200;
      return run();
    } finally { clearTimeout(timer); }
  };
  /* Nachtest 24.12.2026 (Server-Antwort 429 beim Erneuern der Anmeldung): supabase-js meldet dann ab, als wäre die Anmeldung ungültig.
     (1) 429 wird wie „Server gerade nicht erreichbar“ (503) behandelt: Sitzung bleibt, später neuer Versuch.
     (2) Ablaufzeit nach der Uhr dieses Geräts (jetzt + Gültigkeitsdauer): geht die Geräteuhr falsch, würde sonst bei jedem Aufruf erneuert → 429. */
  const authFetch = async (input, init) => {
    const res = await fetch(input, init), url = String((input && input.url) || input);
    if (!/\/auth\/v1\/(token|signup|verify)\b/.test(url)) return res;
    if (res.status === 429 && /grant_type=refresh_token/.test(url)) return new Response('{"message":"rate limited"}', { status: 503, headers: { 'content-type': 'application/json' } });
    if (!res.ok) return res;
    try {
      const j = await res.clone().json();
      if (!j || !j.access_token || !(j.expires_in > 0)) return res;
      j.expires_at = Math.floor(Date.now() / 1000) + Number(j.expires_in);
      const headers = new Headers(res.headers); headers.delete('content-length'); headers.delete('content-encoding');
      return new Response(JSON.stringify(j), { status: res.status, statusText: res.statusText, headers });
    } catch { return res; }
  };
  const sb = window.supabase && configured ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'appbuero.auth', lock: authLock },
    global: { fetch: authFetch },
  }) : null;
  let session = null;
  let recovery = false; // true, solange nach dem Link „Passwort zurücksetzen“ das neue Passwort noch fehlt
  let resolveReady;
  const ready = new Promise((r) => { resolveReady = r; });

  /* ---------- Anmeldung ---------- */
  // Start ohne E-Mail („Kostenlos testen“, 4 Wochen voller Umfang); E-Mail wird erst gefragt, wenn sie dem Kunden etwas bringt.
  /* ---------- Anmeldeseiten in 6 Sprachen (20.12.2026, Dogans Ja) ----------
     Gleiche Sprachen wie in der App. Wahl: gespeicherte Sprache (appbuero.lang, auch von der App gesetzt) → Sprache des Browsers → Deutsch.
     Rechtstexte aus config.js (Häkchen-Texte, consentNote) bleiben deutsch – sie kommen aus dem Rechts-Chat. {mail} = Support-Adresse. */
  const ALANGS = ['de', 'tr', 'pl', 'ru', 'ar', 'ro'];
  const ALNAME = { de: 'Deutsch', tr: 'Türkçe', pl: 'Polski', ru: 'Русский', ar: 'العربية', ro: 'Română' };
  const AUTH_TXT = {
    tr: {
      T: {
        title: 'AppBüro’ya hoş geldiniz', sub: 'Dijital büro asistanınız', email: 'E-posta', pw: 'Şifre (en az 8 karakter)',
        trial: 'Ücretsiz deneyin', startTitle: '35 gün ücretsiz deneyin', startSub: 'Mektupları anlayın, son tarihleri takip edin, belgeleri mali müşavire iletin.',
        startMail: 'E-posta adresiniz', startHint: 'Size yalnızca son tarihleriniz ve deneme süresinin bitişi için hatırlatma göndeririz. Reklam yok. Ödeme bilgisi yok.',
        noMailLink: 'E-posta olmadan denemeyi tercih ediyorum', noMailTitle: 'Sorun değil, AppBüro’yu e-posta olmadan da deneyebilirsiniz.',
        noMailNote: 'Lütfen dikkat edin:\n• E-posta olmadan size son tarihleri ve deneme süresinin bitişini hatırlatamayız.\n• Telefonunuz kaybolursa veya tarayıcı verilerini silerseniz belgelerinizi kurtaramayız.\n• E-postanızı daha sonra istediğiniz zaman „Hesabı güvenceye al“ bölümünden ekleyebilirsiniz.',
        noMailGo: 'E-posta olmadan başla', noMailBack: 'Yine de e-posta gir',
        or: 'Zaten müşteri misiniz?', login: 'Giriş yap', signup: 'Yeni hesap oluştur', demo: 'Ücretsiz deneyin', toStart: 'Ücretsiz denemeye geri dön',
        google: 'Google ile devam et', apple: 'Apple ile devam et',
        forgot: 'Şifrenizi mi unuttunuz?', checkMail: 'Neredeyse tamam: Lütfen e-postadaki bağlantıyla adresinizi onaylayın, ardından burada giriş yapın.',
        resetSent: 'Size bir e-posta gönderdik. Lütfen içindeki bağlantıyı açın. Birden fazla e-posta istediyseniz yalnızca en yenisindeki bağlantı geçerlidir.',
        forgotTitle: 'Şifreyi sıfırla', forgotHint: 'E-posta adresinizi girin. Yeni bir şifre belirleyebileceğiniz bir bağlantı göndereceğiz.',
        sendLink: 'Bağlantı gönder', back: 'Girişe geri dön', errMail: 'Lütfen geçerli bir e-posta adresi girin.',
        errRate: 'Yeni bir e-posta istemeden önce lütfen yaklaşık bir dakika bekleyin.', errSend: 'E-posta gönderilemedi. Lütfen daha sonra tekrar deneyin.', newPw: 'Yeni şifre belirle', savePw: 'Şifreyi kaydet',
        setPw: 'Şifre belirle', setPwHint: 'Hesabınız güvencede. Bir şifre ile bundan sonra başka cihazlarda da giriş yapabilirsiniz.', later: 'Daha sonra',
        pwSaved: 'Şifre kaydedildi.', notConfigured: 'Veritabanı bağlantısı yüklenemedi. Lütfen internet bağlantınızı kontrol edin ve sayfayı yeniden yükleyin.',
        errLogin: 'Giriş başarısız. E-postayı veya şifreyi kontrol edin.', errShort: 'Lütfen e-posta ve en az 8 karakterli bir şifre girin.',
        errDemo: 'Deneme başlatılamadı. Lütfen daha sonra tekrar deneyin.', captcha: 'Lütfen robot olmadığınızı kısaca onaylayın.',
        capFail: 'Güvenlik kontrolü bu tarayıcıda çalışmadı. Lütfen sayfayı yeniden yükleyin. Bu işe yaramazsa AppBüro’yu başka bir tarayıcıda (ör. Chrome, Firefox veya Safari) açın ve AppBüro için reklam engelleyicileri kapatın.',
        wait: 'Lütfen bekleyin …', inviteOnly: 'Deneme şu anda yalnızca davetle mümkün. Davet kodunuzu başlattıktan hemen sonra gireceksiniz.',
        linkExpired: 'E-postadaki bağlantının süresi dolmuş veya bağlantı zaten kullanılmış. Lütfen e-posta adresinizi girin, „Şifrenizi mi unuttunuz?“ seçeneğine dokunun ve yalnızca en yeni e-postadaki bağlantıyı açın.',
        samePw: 'Lütfen öncekinden farklı bir şifre seçin.',
        linkError: 'E-postadaki bağlantı çalışmadı. Lütfen yeni bir e-posta isteyin.',
        keepNote: 'Bu cihazda deneme erişiminiz hâlâ duruyor.', keepGo: 'Denemeye devam et',
        keepFail: 'Deneme erişimine devam edilemedi. Oturum kapatılmış veya süresi dolmuş. Yeni bir deneme başlatabilir veya e-posta adresinizle giriş yapabilirsiniz.',
        langLabel: 'Dil',
      },
      TC: {
        title: 'Başlamadan önce', sub: 'Lütfen okuyun ve onaylayın:', newer: 'Yeni bir sürüm var. Lütfen okuyun ve onaylayın:',
        go: 'Kabul et ve devam et', need: 'Lütfen tüm kutuları işaretleyin.', read: 'oku',
        fail: 'Onayınız kaydedilemedi. Lütfen internet bağlantınızı kontrol edin ve tekrar dokunun.',
        out: 'Kabul etme ve çıkış yap',
        codeOnly: 'Lütfen davet kodunuzu girin:', code: 'Davet kodu', codeHint: 'Kodu davetinizle birlikte aldınız. Deneme şu anda yalnızca davetle mümkün.',
        codeMiss: 'Lütfen davet kodunuzu girin.', codeBad: 'Bu kod geçerli değil. Lütfen yazımı kontrol edin. Kalan deneme: {n}.', codeBad1: 'Bu kod geçerli değil. Lütfen yazımı kontrol edin. Kalan deneme: 1.',
        codeUsed: 'Bu kod zaten kullanılmış veya süresi dolmuş. Lütfen yeni bir kod isteyin.',
        codeLocked: 'Çok fazla hatalı deneme. Lütfen 15 dakika sonra tekrar deneyin.',
      },
      TM: {
        title: 'Doğrulama kodu', sub: 'Doğrulama (Authenticator) uygulamanızı açın ve AppBüro için 6 haneli kodu girin.',
        code: 'Uygulamadaki kod', go: 'Onayla', out: 'Çıkış yap', bad: 'Kod doğru değil. Lütfen uygulamadaki güncel kodu girin.',
        rate: 'Çok fazla deneme. Lütfen biraz bekleyin ve sonra tekrar deneyin.', fail: 'Bu şu anda olmadı. Lütfen internet bağlantınızı kontrol edin ve tekrar deneyin.',
        lost: 'Uygulamaya erişiminiz yok mu (ör. telefon kayboldu)? {mail} adresine yazın. Hesabın size ait olup olmadığını kontrol eder ve ikinci adımı kapatırız.',
      },
    },
    pl: {
      T: {
        title: 'Witamy w AppBüro', sub: 'Państwa cyfrowy asystent biurowy', email: 'E-mail', pw: 'Hasło (min. 8 znaków)',
        trial: 'Wypróbuj za darmo', startTitle: '35 dni za darmo', startSub: 'Zrozumiałe pisma, terminy pod kontrolą, dokumenty dla biura rachunkowego.',
        startMail: 'Adres e-mail', startHint: 'Wysyłamy wyłącznie przypomnienia o terminach i o końcu okresu testowego. Bez reklam. Bez danych płatniczych.',
        noMailLink: 'Wolę wypróbować bez e-maila', noMailTitle: 'Nie ma problemu – AppBüro można wypróbować także bez e-maila.',
        noMailNote: 'Prosimy pamiętać:\n• Bez e-maila nie możemy przypominać o terminach ani o końcu okresu testowego.\n• W razie utraty telefonu lub usunięcia danych przeglądarki nie odzyskamy dokumentów.\n• Adres e-mail można w każdej chwili dodać później w „Zabezpiecz konto“.',
        noMailGo: 'Zacznij bez e-maila', noMailBack: 'Jednak podam e-mail',
        or: 'Mają już Państwo konto?', login: 'Zaloguj się', signup: 'Załóż nowe konto', demo: 'Wypróbuj za darmo', toStart: 'Wróć do darmowego testu',
        google: 'Kontynuuj z Google', apple: 'Kontynuuj z Apple',
        forgot: 'Nie pamiętają Państwo hasła?', checkMail: 'Prawie gotowe: proszę potwierdzić adres e-mail linkiem z wiadomości, a następnie zalogować się tutaj.',
        resetSent: 'Wysłaliśmy wiadomość e-mail. Proszę otworzyć zawarty w niej link. Przy kilku wiadomościach ważny jest tylko link z najnowszej.',
        forgotTitle: 'Resetowanie hasła', forgotHint: 'Proszę podać adres e-mail. Wyślemy link do ustawienia nowego hasła.',
        sendLink: 'Wyślij link', back: 'Wróć do logowania', errMail: 'Proszę podać prawidłowy adres e-mail.',
        errRate: 'Proszę odczekać około minuty przed wysłaniem kolejnej wiadomości.', errSend: 'Nie udało się wysłać wiadomości. Proszę spróbować później.', newPw: 'Ustaw nowe hasło', savePw: 'Zapisz hasło',
        setPw: 'Ustaw hasło', setPwHint: 'Konto jest zabezpieczone. Z hasłem można logować się także na innych urządzeniach.', later: 'Później',
        pwSaved: 'Hasło zapisane.', notConfigured: 'Nie udało się nawiązać połączenia z bazą danych. Proszę sprawdzić połączenie z internetem i odświeżyć stronę.',
        errLogin: 'Logowanie nieudane. Proszę sprawdzić e-mail lub hasło.', errShort: 'Proszę podać e-mail i hasło o długości co najmniej 8 znaków.',
        errDemo: 'Nie udało się uruchomić testu. Proszę spróbować później.', captcha: 'Proszę krótko potwierdzić, że nie są Państwo robotem.',
        capFail: 'Kontrola bezpieczeństwa nie zadziałała w tej przeglądarce. Proszę odświeżyć stronę. Jeśli to nie pomoże, proszę otworzyć AppBüro w innej przeglądarce (np. Chrome, Firefox lub Safari) i wyłączyć blokowanie reklam dla AppBüro.',
        wait: 'Proszę czekać …', inviteOnly: 'Test jest obecnie dostępny tylko z zaproszeniem. Kod zaproszenia podają Państwo zaraz po starcie.',
        linkExpired: 'Link z wiadomości wygasł lub został już użyty. Proszę podać adres e-mail, wybrać „Nie pamiętają Państwo hasła?“ i otworzyć tylko link z najnowszej wiadomości.',
        samePw: 'Proszę wybrać hasło inne niż dotychczasowe.',
        linkError: 'Link z wiadomości nie zadziałał. Proszę zamówić nową wiadomość.',
        keepNote: 'Na tym urządzeniu nadal jest Państwa dostęp testowy.', keepGo: 'Kontynuuj test',
        keepFail: 'Nie udało się kontynuować testu. Został wylogowany lub wygasł. Mogą Państwo rozpocząć nowy test lub zalogować się adresem e-mail.',
        langLabel: 'Język',
      },
      TC: {
        title: 'Zanim zaczniemy', sub: 'Proszę przeczytać i potwierdzić:', newer: 'Jest nowa wersja. Proszę przeczytać i potwierdzić:',
        go: 'Akceptuję i dalej', need: 'Proszę zaznaczyć wszystkie pola.', read: 'czytaj',
        fail: 'Nie udało się zapisać zgody. Proszę sprawdzić połączenie z internetem i spróbować ponownie.',
        out: 'Nie akceptuję i wyloguj',
        codeOnly: 'Proszę podać kod zaproszenia:', code: 'Kod zaproszenia', codeHint: 'Kod otrzymali Państwo razem z zaproszeniem. Test jest obecnie dostępny tylko z zaproszeniem.',
        codeMiss: 'Proszę podać kod zaproszenia.', codeBad: 'Ten kod jest nieprawidłowy. Proszę sprawdzić pisownię. Pozostałe próby: {n}.', codeBad1: 'Ten kod jest nieprawidłowy. Proszę sprawdzić pisownię. Pozostała 1 próba.',
        codeUsed: 'Ten kod został już użyty lub wygasł. Proszę poprosić o nowy kod.',
        codeLocked: 'Zbyt wiele błędnych prób. Proszę spróbować ponownie za 15 minut.',
      },
      TM: {
        title: 'Kod weryfikacyjny', sub: 'Proszę otworzyć aplikację uwierzytelniającą i wpisać 6-cyfrowy kod dla AppBüro.',
        code: 'Kod z aplikacji', go: 'Potwierdź', out: 'Wyloguj', bad: 'Kod jest nieprawidłowy. Proszę wpisać aktualny kod z aplikacji.',
        rate: 'Zbyt wiele prób. Proszę chwilę odczekać i spróbować ponownie.', fail: 'Coś poszło nie tak. Proszę sprawdzić połączenie z internetem i spróbować ponownie.',
        lost: 'Brak dostępu do aplikacji (np. zgubiony telefon)? Proszę napisać na {mail}. Sprawdzimy, czy konto należy do Państwa, i wyłączymy drugi krok.',
      },
    },
    ru: {
      T: {
        title: 'Добро пожаловать в AppBüro', sub: 'Ваш цифровой офисный помощник', email: 'Эл. почта', pw: 'Пароль (не менее 8 символов)',
        trial: 'Попробовать бесплатно', startTitle: '35 дней бесплатно', startSub: 'Понятные письма, сроки под контролем, документы для налогового консультанта.',
        startMail: 'Ваш адрес эл. почты', startHint: 'Мы пишем только напоминания о ваших сроках и об окончании теста. Без рекламы. Без платёжных данных.',
        noMailLink: 'Попробовать без эл. почты', noMailTitle: 'Не проблема: AppBüro можно попробовать и без эл. почты.',
        noMailNote: 'Обратите внимание:\n• Без эл. почты мы не сможем напоминать вам о сроках и об окончании теста.\n• Если телефон потеряется или вы удалите данные браузера, мы не сможем восстановить ваши документы.\n• Эл. почту можно в любой момент указать позже в разделе «Защитить аккаунт».',
        noMailGo: 'Начать без эл. почты', noMailBack: 'Всё же указать эл. почту',
        or: 'Уже клиент?', login: 'Войти', signup: 'Создать новый аккаунт', demo: 'Попробовать бесплатно', toStart: 'Назад к бесплатному тесту',
        google: 'Продолжить с Google', apple: 'Продолжить с Apple',
        forgot: 'Забыли пароль?', checkMail: 'Почти готово: подтвердите адрес эл. почты по ссылке из письма, затем войдите здесь.',
        resetSent: 'Мы отправили вам письмо. Откройте ссылку в нём. Если вы запросили несколько писем, действует только ссылка из самого нового.',
        forgotTitle: 'Сброс пароля', forgotHint: 'Введите адрес эл. почты. Мы пришлём ссылку для установки нового пароля.',
        sendLink: 'Отправить ссылку', back: 'Назад ко входу', errMail: 'Пожалуйста, введите действительный адрес эл. почты.',
        errRate: 'Подождите примерно минуту, прежде чем запросить новое письмо.', errSend: 'Не удалось отправить письмо. Попробуйте позже.', newPw: 'Задать новый пароль', savePw: 'Сохранить пароль',
        setPw: 'Задать пароль', setPwHint: 'Ваш аккаунт защищён. С паролем вы сможете входить и на других устройствах.', later: 'Позже',
        pwSaved: 'Пароль сохранён.', notConfigured: 'Не удалось подключиться к базе данных. Проверьте подключение к интернету и обновите страницу.',
        errLogin: 'Не удалось войти. Проверьте эл. почту или пароль.', errShort: 'Введите эл. почту и пароль не короче 8 символов.',
        errDemo: 'Не удалось начать тест. Попробуйте позже.', captcha: 'Пожалуйста, подтвердите, что вы не робот.',
        capFail: 'Проверка безопасности не сработала в этом браузере. Обновите страницу. Если не поможет, откройте AppBüro в другом браузере (например, Chrome, Firefox или Safari) и отключите блокировщик рекламы для AppBüro.',
        wait: 'Подождите …', inviteOnly: 'Тест сейчас доступен только по приглашению. Код приглашения вы введёте сразу после начала.',
        linkExpired: 'Ссылка из письма устарела или уже использована. Введите адрес эл. почты, нажмите «Забыли пароль?» и откройте ссылку только из самого нового письма.',
        samePw: 'Выберите пароль, отличный от прежнего.',
        linkError: 'Ссылка из письма не сработала. Запросите новое письмо.',
        keepNote: 'На этом устройстве сохранён ваш тестовый доступ.', keepGo: 'Продолжить тест',
        keepFail: 'Не удалось продолжить тест: был выполнен выход или срок истёк. Вы можете начать новый тест или войти по адресу эл. почты.',
        langLabel: 'Язык',
      },
      TC: {
        title: 'Перед началом', sub: 'Пожалуйста, прочитайте и подтвердите:', newer: 'Есть новая редакция. Пожалуйста, прочитайте и подтвердите:',
        go: 'Согласиться и продолжить', need: 'Пожалуйста, отметьте все пункты.', read: 'читать',
        fail: 'Не удалось сохранить согласие. Проверьте подключение к интернету и нажмите ещё раз.',
        out: 'Не соглашаться и выйти',
        codeOnly: 'Пожалуйста, введите код приглашения:', code: 'Код приглашения', codeHint: 'Код вы получили вместе с приглашением. Тест сейчас доступен только по приглашению.',
        codeMiss: 'Пожалуйста, введите код приглашения.', codeBad: 'Этот код недействителен. Проверьте написание. Осталось попыток: {n}.', codeBad1: 'Этот код недействителен. Проверьте написание. Осталась 1 попытка.',
        codeUsed: 'Этот код уже использован или устарел. Попросите новый код.',
        codeLocked: 'Слишком много неверных попыток. Попробуйте снова через 15 минут.',
      },
      TM: {
        title: 'Код подтверждения', sub: 'Откройте приложение-аутентификатор и введите 6-значный код для AppBüro.',
        code: 'Код из приложения', go: 'Подтвердить', out: 'Выйти', bad: 'Код неверный. Введите текущий код из приложения.',
        rate: 'Слишком много попыток. Подождите немного и попробуйте снова.', fail: 'Сейчас не получилось. Проверьте подключение к интернету и попробуйте снова.',
        lost: 'Нет доступа к приложению (например, потерян телефон)? Напишите на {mail}. Мы проверим, что аккаунт принадлежит вам, и отключим второй шаг.',
      },
    },
    ar: {
      T: {
        title: 'مرحبًا بكم في AppBüro', sub: 'مساعدكم الرقمي للمكتب', email: 'البريد الإلكتروني', pw: 'كلمة المرور (8 أحرف على الأقل)',
        trial: 'جرّبوا مجانًا', startTitle: 'جرّبوا مجانًا لمدة 35 يومًا', startSub: 'فهم الرسائل، ومتابعة المواعيد، وتسليم المستندات للمستشار الضريبي.',
        startMail: 'عنوان بريدكم الإلكتروني', startHint: 'نرسل لكم فقط تذكيرات بمواعيدكم وبنهاية فترة التجربة. بلا إعلانات. بلا بيانات دفع.',
        noMailLink: 'أفضّل التجربة بدون بريد إلكتروني', noMailTitle: 'لا مشكلة، يمكنكم تجربة AppBüro بدون بريد إلكتروني أيضًا.',
        noMailNote: 'يرجى الانتباه:\n• بدون بريد إلكتروني لا يمكننا تذكيركم بالمواعيد ولا بنهاية فترة التجربة.\n• إذا ضاع هاتفكم أو حذفتم بيانات المتصفح، فلن نستطيع استعادة مستنداتكم.\n• يمكنكم إضافة بريدكم الإلكتروني لاحقًا في أي وقت من خلال „تأمين الحساب“.',
        noMailGo: 'البدء بدون بريد إلكتروني', noMailBack: 'إدخال بريد إلكتروني',
        or: 'هل أنتم عملاء بالفعل؟', login: 'تسجيل الدخول', signup: 'إنشاء حساب جديد', demo: 'جرّبوا مجانًا', toStart: 'العودة إلى التجربة المجانية',
        google: 'المتابعة باستخدام Google', apple: 'المتابعة باستخدام Apple',
        forgot: 'نسيتم كلمة المرور؟', checkMail: 'اقتربنا: يرجى تأكيد عنوان بريدكم الإلكتروني عبر الرابط في الرسالة، ثم تسجيل الدخول هنا.',
        resetSent: 'أرسلنا لكم رسالة. يرجى فتح الرابط الموجود فيها. إذا طلبتم عدة رسائل، فالرابط الصالح هو الموجود في أحدثها فقط.',
        forgotTitle: 'إعادة تعيين كلمة المرور', forgotHint: 'أدخلوا عنوان بريدكم الإلكتروني. سنرسل لكم رابطًا لتعيين كلمة مرور جديدة.',
        sendLink: 'إرسال الرابط', back: 'العودة إلى تسجيل الدخول', errMail: 'يرجى إدخال عنوان بريد إلكتروني صالح.',
        errRate: 'يرجى الانتظار دقيقة تقريبًا قبل طلب رسالة جديدة.', errSend: 'تعذّر إرسال الرسالة. يرجى المحاولة لاحقًا.', newPw: 'تعيين كلمة مرور جديدة', savePw: 'حفظ كلمة المرور',
        setPw: 'تعيين كلمة مرور', setPwHint: 'حسابكم مؤمَّن. بكلمة مرور يمكنكم تسجيل الدخول من أجهزة أخرى أيضًا.', later: 'لاحقًا',
        pwSaved: 'تم حفظ كلمة المرور.', notConfigured: 'تعذّر تحميل الاتصال بقاعدة البيانات. يرجى التحقق من اتصال الإنترنت وإعادة تحميل الصفحة.',
        errLogin: 'فشل تسجيل الدخول. تحققوا من البريد الإلكتروني أو كلمة المرور.', errShort: 'يرجى إدخال البريد الإلكتروني وكلمة مرور من 8 أحرف على الأقل.',
        errDemo: 'تعذّر بدء التجربة. يرجى المحاولة لاحقًا.', captcha: 'يرجى التأكيد بسرعة أنكم لستم روبوتًا.',
        capFail: 'لم ينجح فحص الأمان في هذا المتصفح. يرجى إعادة تحميل الصفحة. إذا لم يساعد ذلك، افتحوا AppBüro في متصفح آخر مثل Chrome أو Firefox أو Safari، وأوقفوا مانع الإعلانات لـ AppBüro.',
        wait: 'يرجى الانتظار …', inviteOnly: 'التجربة متاحة حاليًا بدعوة فقط. ستُدخلون رمز الدعوة مباشرة بعد البدء.',
        linkExpired: 'انتهت صلاحية الرابط في الرسالة أو تم استخدامه بالفعل. يرجى إدخال عنوان بريدكم الإلكتروني، والضغط على „نسيتم كلمة المرور؟“، وفتح الرابط من أحدث رسالة فقط.',
        samePw: 'يرجى اختيار كلمة مرور مختلفة عن السابقة.',
        linkError: 'لم يعمل الرابط في الرسالة. يرجى طلب رسالة جديدة.',
        keepNote: 'لا يزال وصولكم التجريبي موجودًا على هذا الجهاز.', keepGo: 'متابعة التجربة',
        keepFail: 'تعذّرت متابعة الوصول التجريبي، فقد تم تسجيل الخروج أو انتهت صلاحيته. يمكنكم بدء تجربة جديدة أو تسجيل الدخول بعنوان بريدكم الإلكتروني.',
        langLabel: 'اللغة',
      },
      TC: {
        title: 'قبل البدء', sub: 'يرجى القراءة والتأكيد:', newer: 'توجد نسخة جديدة. يرجى القراءة والتأكيد:',
        go: 'موافقة ومتابعة', need: 'يرجى تحديد جميع الخانات.', read: 'قراءة',
        fail: 'تعذّر حفظ موافقتكم. يرجى التحقق من اتصال الإنترنت والضغط مرة أخرى.',
        out: 'عدم الموافقة وتسجيل الخروج',
        codeOnly: 'يرجى إدخال رمز الدعوة:', code: 'رمز الدعوة', codeHint: 'حصلتم على الرمز مع دعوتكم. التجربة متاحة حاليًا بدعوة فقط.',
        codeMiss: 'يرجى إدخال رمز الدعوة.', codeBad: 'هذا الرمز غير صالح. يرجى التحقق من الكتابة. المحاولات المتبقية: {n}.', codeBad1: 'هذا الرمز غير صالح. يرجى التحقق من الكتابة. تبقّت محاولة واحدة.',
        codeUsed: 'تم استخدام هذا الرمز بالفعل أو انتهت صلاحيته. يرجى طلب رمز جديد.',
        codeLocked: 'محاولات خاطئة كثيرة جدًا. يرجى المحاولة مرة أخرى بعد 15 دقيقة.',
      },
      TM: {
        title: 'رمز التأكيد', sub: 'افتحوا تطبيق المصادقة وأدخلوا الرمز المكوّن من 6 أرقام لـ AppBüro.',
        code: 'الرمز من التطبيق', go: 'تأكيد', out: 'تسجيل الخروج', bad: 'الرمز غير صحيح. يرجى إدخال الرمز الحالي من التطبيق.',
        rate: 'محاولات كثيرة جدًا. يرجى الانتظار قليلًا ثم المحاولة مرة أخرى.', fail: 'لم ينجح ذلك الآن. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
        lost: 'لا يمكنكم الوصول إلى التطبيق (مثلًا ضاع الهاتف)؟ اكتبوا إلى {mail}. سنتحقق من أن الحساب لكم ونوقف الخطوة الثانية.',
      },
    },
    ro: {
      T: {
        title: 'Bun venit la AppBüro', sub: 'Asistentul dumneavoastră digital de birou', email: 'E-mail', pw: 'Parolă (min. 8 caractere)',
        trial: 'Testați gratuit', startTitle: 'Testați gratuit 35 de zile', startSub: 'Scrisori pe înțeles, termene sub control, documente pentru consultantul fiscal.',
        startMail: 'Adresa dumneavoastră de e-mail', startHint: 'Vă scriem doar memento-uri despre termenele dumneavoastră și despre sfârșitul testului. Fără reclame. Fără date de plată.',
        noMailLink: 'Prefer să testez fără e-mail', noMailTitle: 'Nicio problemă, puteți testa AppBüro și fără e-mail.',
        noMailNote: 'Vă rugăm să rețineți:\n• Fără e-mail nu vă putem aminti de termene și de sfârșitul testului.\n• Dacă pierdeți telefonul sau ștergeți datele browserului, nu vă putem recupera documentele.\n• Adresa de e-mail o puteți adăuga oricând mai târziu la „Securizați contul“.',
        noMailGo: 'Începe fără e-mail', noMailBack: 'Totuși introduc e-mailul',
        or: 'Sunteți deja client?', login: 'Autentificare', signup: 'Creați un cont nou', demo: 'Testați gratuit', toStart: 'Înapoi la testul gratuit',
        google: 'Continuați cu Google', apple: 'Continuați cu Apple',
        forgot: 'Ați uitat parola?', checkMail: 'Aproape gata: vă rugăm să confirmați adresa de e-mail prin linkul din mesaj, apoi să vă autentificați aici.',
        resetSent: 'V-am trimis un e-mail. Vă rugăm să deschideți linkul din el. Dacă ați solicitat mai multe e-mailuri, este valabil doar linkul din cel mai recent.',
        forgotTitle: 'Resetare parolă', forgotHint: 'Introduceți adresa de e-mail. Vă trimitem un link cu care stabiliți o parolă nouă.',
        sendLink: 'Trimite linkul', back: 'Înapoi la autentificare', errMail: 'Vă rugăm să introduceți o adresă de e-mail validă.',
        errRate: 'Vă rugăm să așteptați aproximativ un minut înainte de a solicita un nou e-mail.', errSend: 'E-mailul nu a putut fi trimis. Vă rugăm să încercați mai târziu.', newPw: 'Stabiliți o parolă nouă', savePw: 'Salvați parola',
        setPw: 'Stabiliți o parolă', setPwHint: 'Contul dumneavoastră este securizat. Cu o parolă vă puteți autentifica și pe alte dispozitive.', later: 'Mai târziu',
        pwSaved: 'Parola a fost salvată.', notConfigured: 'Conexiunea la baza de date nu a putut fi încărcată. Vă rugăm să verificați conexiunea la internet și să reîncărcați pagina.',
        errLogin: 'Autentificare eșuată. Verificați e-mailul sau parola.', errShort: 'Vă rugăm să introduceți e-mailul și o parolă de cel puțin 8 caractere.',
        errDemo: 'Testul nu a putut fi pornit. Vă rugăm să încercați mai târziu.', captcha: 'Vă rugăm să confirmați scurt că nu sunteți un robot.',
        capFail: 'Verificarea de securitate nu a funcționat în acest browser. Vă rugăm să reîncărcați pagina. Dacă nu ajută, deschideți AppBüro în alt browser, de ex. Chrome, Firefox sau Safari, și dezactivați blocarea reclamelor pentru AppBüro.',
        wait: 'Vă rugăm să așteptați …', inviteOnly: 'Testul este momentan posibil doar cu invitație. Codul de invitație îl introduceți imediat după pornire.',
        linkExpired: 'Linkul din e-mail a expirat sau a fost deja folosit. Vă rugăm să introduceți adresa de e-mail, să atingeți „Ați uitat parola?“ și să deschideți doar linkul din cel mai recent e-mail.',
        samePw: 'Vă rugăm să alegeți o parolă diferită de cea anterioară.',
        linkError: 'Linkul din e-mail nu a funcționat. Vă rugăm să solicitați un e-mail nou.',
        keepNote: 'Pe acest dispozitiv există încă accesul dumneavoastră de test.', keepGo: 'Continuați testul',
        keepFail: 'Accesul de test nu a putut fi continuat: a fost deconectat sau a expirat. Puteți porni un test nou sau vă puteți autentifica cu adresa de e-mail.',
        langLabel: 'Limbă',
      },
      TC: {
        title: 'Înainte de a începe', sub: 'Vă rugăm să citiți și să confirmați:', newer: 'Există o versiune nouă. Vă rugăm să citiți și să confirmați:',
        go: 'Accept și continui', need: 'Vă rugăm să bifați toate căsuțele.', read: 'citiți',
        fail: 'Acordul dumneavoastră nu a putut fi salvat. Vă rugăm să verificați conexiunea la internet și să atingeți din nou.',
        out: 'Nu accept și mă deconectez',
        codeOnly: 'Vă rugăm să introduceți codul de invitație:', code: 'Cod de invitație', codeHint: 'Codul l-ați primit odată cu invitația. Testul este momentan posibil doar cu invitație.',
        codeMiss: 'Vă rugăm să introduceți codul de invitație.', codeBad: 'Acest cod nu este valid. Vă rugăm să verificați scrierea. Încercări rămase: {n}.', codeBad1: 'Acest cod nu este valid. Vă rugăm să verificați scrierea. A mai rămas 1 încercare.',
        codeUsed: 'Acest cod a fost deja folosit sau a expirat. Vă rugăm să cereți un cod nou.',
        codeLocked: 'Prea multe încercări greșite. Vă rugăm să încercați din nou peste 15 minute.',
      },
      TM: {
        title: 'Cod de confirmare', sub: 'Deschideți aplicația de autentificare și introduceți codul de 6 cifre pentru AppBüro.',
        code: 'Codul din aplicație', go: 'Confirmați', out: 'Deconectare', bad: 'Codul nu este corect. Vă rugăm să introduceți codul actual din aplicație.',
        rate: 'Prea multe încercări. Vă rugăm să așteptați puțin și să încercați din nou.', fail: 'Nu a funcționat acum. Vă rugăm să verificați conexiunea la internet și să încercați din nou.',
        lost: 'Nu aveți acces la aplicație (de ex. telefon pierdut)? Scrieți la {mail}. Verificăm dacă contul vă aparține și dezactivăm al doilea pas.',
      },
    },
  };
  const LKEY = 'appbuero.lang';
  const pickLang = () => {
    try { const s = localStorage.getItem(LKEY); if (ALANGS.includes(s)) return s; } catch { /* ohne Speicher */ }
    try { for (const l of (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''])) { const k = String(l || '').slice(0, 2).toLowerCase(); if (ALANGS.includes(k)) return k; } } catch { /* egal */ }
    return 'de';
  };
  let alang = pickLang();
  const atx = (part) => (AUTH_TXT[alang] || {})[part] || {};
  const capLang = () => ({ ar: 'ar-eg', ro: 'ro-ro' }[alang] || alang);
  // Sprachwahl: schlichte Zeile mit allen Sprachnamen in eigener Schrift, oben auf jeder Anmeldeseite (wie auf internationalen Seiten üblich)
  const langBar = () => `<nav class="eoA-lang" aria-label="${ALANGS.map((l) => (l === 'de' ? 'Sprache' : (AUTH_TXT[l].T.langLabel))).filter((v, i, a) => a.indexOf(v) === i).join(' / ')}">${ALANGS.map((l) => `<button type="button" class="eoA-lg${l === alang ? ' on' : ''}" data-lang="${l}" lang="${l}"${l === 'ar' ? ' dir="rtl"' : ''}${l === alang ? ' aria-current="true"' : ''}>${ALNAME[l]}</button>`).join('')}</nav>`;
  const langDir = (el) => { el.setAttribute('lang', alang); el.setAttribute('dir', alang === 'ar' ? 'rtl' : 'ltr'); };
  // Klick auf eine Sprache: merken (die App übernimmt sie bei der Einrichtung) und die aktuelle Seite neu zeichnen
  // Ein angezeigter Hinweis (z. B. „Link abgelaufen“) erscheint danach in der neuen Sprache; unbekannte Hinweise entfallen.
  const langWire = (el, note, redraw) => el.querySelectorAll('.eoA-lg').forEach((b) => { b.onclick = () => {
    const l = b.getAttribute('data-lang'); if (!ALANGS.includes(l) || l === alang) return;
    const src = note ? [T, TC, TM].map((d) => [d, Object.keys(d).find((k) => d[k] === note)]).find((x) => x[1]) : null;
    setAuthLang(l); redraw(src ? src[0][src[1]] : '');
  }; });
  function setAuthLang(l) {
    alang = ALANGS.includes(l) ? l : 'de';
    try { localStorage.setItem(LKEY, alang); } catch { /* egal */ }
    Object.assign(T, T_DE, atx('T'));
    Object.assign(TC, TC_DE, atx('TC'));
    Object.assign(TM, TM_DE, atx('TM')); TM.lost = TM.lost.replace('{mail}', SUPPORT);
  }
  const T_DE = {
    title: 'Willkommen bei AppBüro', sub: 'Ihr digitaler Büroassistent', email: 'E-Mail', pw: 'Passwort (mind. 8 Zeichen)',
    trial: 'Kostenlos testen', startTitle: '35 Tage kostenlos testen', startSub: 'Briefe verstehen, Fristen im Blick, Belege ans Steuerbüro.',
    startMail: 'Ihre E-Mail-Adresse', startHint: 'Wir schreiben Ihnen nur Erinnerungen an Ihre Fristen und an das Testende. Keine Werbung. Keine Zahlungsdaten.',
    noMailLink: 'Lieber ohne E-Mail ausprobieren', noMailTitle: 'Kein Problem, Sie können AppBüro auch ohne E-Mail ausprobieren.',
    noMailNote: 'Bitte beachten Sie:\n• Ohne E-Mail können wir Sie nicht an Fristen und an das Testende erinnern.\n• Geht Ihr Handy verloren oder löschen Sie die Browserdaten, können wir Ihre Unterlagen nicht retten.\n• Ihre E-Mail können Sie jederzeit später unter „Konto sichern“ eintragen.',
    noMailGo: 'Ohne E-Mail starten', noMailBack: 'Doch E-Mail eintragen',
    or: 'Bereits Kunde?', login: 'Anmelden', signup: 'Neues Konto registrieren', demo: 'Kostenlos testen', toStart: 'Zurück zum kostenlosen Test',
    google: 'Mit Google fortfahren', apple: 'Mit Apple fortfahren',
    forgot: 'Passwort vergessen?', checkMail: 'Fast geschafft: Bitte bestätigen Sie Ihre E-Mail-Adresse über den Link in der Mail, dann hier anmelden.',
    resetSent: 'Wir haben Ihnen eine Mail geschickt. Bitte öffnen Sie den Link darin. Haben Sie mehrere Mails angefordert, gilt nur der Link aus der neuesten.',
    forgotTitle: 'Passwort zurücksetzen', forgotHint: 'Geben Sie Ihre E-Mail-Adresse ein. Wir schicken Ihnen einen Link, mit dem Sie ein neues Passwort festlegen.',
    sendLink: 'Link senden', back: 'Zurück zur Anmeldung', errMail: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.',
    errRate: 'Bitte warten Sie etwa eine Minute, bevor Sie eine neue Mail anfordern.', errSend: 'Die Mail konnte nicht gesendet werden. Bitte versuchen Sie es später erneut.', newPw: 'Neues Passwort festlegen', savePw: 'Passwort speichern',
    setPw: 'Passwort festlegen', setPwHint: 'Ihr Konto ist gesichert. Mit einem Passwort melden Sie sich künftig auch auf anderen Geräten an.', later: 'Später',
    pwSaved: 'Passwort gespeichert.', notConfigured: 'Die Verbindung zur Datenbank konnte nicht geladen werden. Bitte prüfen Sie Ihre Internetverbindung und laden Sie die Seite neu.',
    errLogin: 'Anmeldung fehlgeschlagen. E-Mail oder Passwort prüfen.', errShort: 'Bitte E-Mail und ein Passwort mit mindestens 8 Zeichen eingeben.',
    errDemo: 'Der Test konnte nicht gestartet werden. Bitte später erneut versuchen.', captcha: 'Bitte kurz bestätigen, dass Sie kein Roboter sind.',
    capFail: 'Die Sicherheitsprüfung hat in diesem Browser nicht geklappt. Bitte laden Sie die Seite neu. Hilft das nicht, öffnen Sie AppBüro in einem anderen Browser, z. B. Chrome, Firefox oder Safari, und schalten Sie Werbeblocker für AppBüro aus.',
    wait: 'Bitte warten …', inviteOnly: 'Der Test ist zurzeit nur mit Einladung möglich. Ihren Einladungscode geben Sie gleich nach dem Start ein.',
    linkExpired: 'Der Link aus der E-Mail ist abgelaufen oder wurde schon benutzt. Bitte geben Sie Ihre E-Mail-Adresse ein, tippen Sie auf „Passwort vergessen?“ und öffnen Sie nur den Link aus der neuesten Mail.',
    samePw: 'Bitte wählen Sie ein anderes Passwort als das bisherige.',
    linkError: 'Der Link aus der E-Mail hat nicht funktioniert. Bitte fordern Sie eine neue Mail an.',
    keepNote: 'Auf diesem Gerät gibt es noch Ihren Testzugang.', keepGo: 'Testzugang fortsetzen',
    keepFail: 'Der Testzugang konnte nicht fortgesetzt werden. Er wurde abgemeldet oder ist abgelaufen. Sie können einen neuen Test starten oder sich mit Ihrer E-Mail-Adresse anmelden.',
  };
  const T = Object.assign({}, T_DE, atx('T'));
  // Herztest (Nebenbefund): Testzugang ohne E-Mail nach Abmeldung durch Ablauf/anderen Tab wieder aufnehmen können
  const KEEP = 'appbuero.anonKeep';
  const keepGet = () => { try { const k = JSON.parse(localStorage.getItem(KEEP) || 'null'); return k && k.rt ? k : null; } catch { return null; } };
  const keepSet = (s) => { try { if (s && s.user && s.user.is_anonymous && s.refresh_token) localStorage.setItem(KEEP, JSON.stringify({ rt: s.refresh_token, at: Date.now() })); else if (s && s.user) localStorage.removeItem(KEEP); } catch { /* egal */ } };
  const keepDrop = () => { try { localStorage.removeItem(KEEP); } catch { /* egal */ } };
  const linkNote = linkError ? (/otp_expired|access_denied/i.test(linkError) ? T.linkExpired : T.linkError) : '';
  /** Bestätigung nach „Konto löschen“ (einmalig, nur in diesem Tab) */
  const goneNote = () => { try { const n = sessionStorage.getItem('appbuero.gone') || ''; sessionStorage.removeItem('appbuero.gone'); return n.slice(0, 200); } catch { return ''; } };
  const showLogin = () => { const gone = goneNote(); overlay(linkNote ? 'login' : 'start', linkNote || gone, !!linkNote); };
  // Pflichtpunkt 10 (Dogan 11.12.2026): EIN Schalter showGoogle in config.js – false blendet „Mit Google …“ überall aus (Anmelden, Konto sichern)
  const OAUTH = (Array.isArray(CFG.oauth) ? CFG.oauth : []).filter((p) => (p === 'google' && CFG.showGoogle !== false) || p === 'apple');
  const here = () => location.origin + location.pathname;
  /* Roboter-Prüfung (Cloudflare Turnstile) – nur aktiv, wenn turnstileSiteKey in config.js steht */
  // capFailed: Prüfung ist gescheitert (Fehler von Cloudflare, Skript blockiert) – dann eine klare Anleitung statt „Verbindung prüfen“ (Blindtest EO-BT-01/03)
  let capToken = '', capWidget = null, capLoading = null, capFailed = false;
  const capFailShow = () => { capFailed = true; const n = document.getElementById('eoA-capErr'); if (n && ![...document.querySelectorAll('#eoAuth .eoA-note')].some((x) => x !== n && x.textContent === T.capFail)) { n.textContent = T.capFail; n.hidden = false; } };
  function captchaMount(box) {
    if (!CFG.turnstileSiteKey || !box) return;
    const draw = () => { if (!window.turnstile) return; capToken = ''; capWidget = window.turnstile.render(box, { sitekey: CFG.turnstileSiteKey, language: capLang(), callback: (tk) => { capToken = tk; }, 'expired-callback': () => { capToken = ''; }, 'error-callback': () => { capToken = ''; capFailShow(); }, 'unsupported-callback': () => { capToken = ''; capFailShow(); } }); };
    if (window.turnstile) return draw();
    if (!capLoading) capLoading = new Promise((res) => { const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.async = true; sc.onload = res; sc.onerror = () => { capFailShow(); res(); }; document.head.appendChild(sc); });
    capLoading.then(draw);
    if (capFailed) setTimeout(capFailShow, 0);
  }
  const capOpts = () => (CFG.turnstileSiteKey ? { captchaToken: capToken } : {});
  const capReset = () => { capToken = ''; try { if (window.turnstile && capWidget !== null) window.turnstile.reset(capWidget); } catch { /* egal */ } };
  const capMissing = () => !!CFG.turnstileSiteKey && !capToken;
  const oauthBtns = (prefix) => OAUTH.map((p) => `<button class="eoA-btn oa ${p}" id="${prefix}-${p}">${p === 'apple' ? '' : '<b>G</b> '}${p === 'apple' ? T.apple : T.google}</button>`).join('');

  let lastMail = ''; // E-Mail bleibt beim Wechsel Anmelden ↔ Passwort zurücksetzen erhalten
  /* Bremse gegen Durchprobieren (Herztest F-44/F-45, 24.12.2026): nach 5 Fehlversuchen wachsende Wartezeit (30 s, 1 min, 2 min … höchstens 15 min) je Gerät
     und Konto. Das bremst das Ausprobieren in der App; wer den Server direkt anspricht, wird von dessen eigenen Grenzen gebremst. */
  const brakeKey = (k) => 'appbuero.try.' + k;
  const brakeGet = (k) => { try { const x = JSON.parse(localStorage.getItem(brakeKey(k)) || 'null'); return x && Date.now() - x.at < 3600000 ? x : { n: 0, at: 0, until: 0 }; } catch { return { n: 0, at: 0, until: 0 }; } };
  const brakeOn = (k) => { const w = brakeGet(k).until - Date.now(); return w > 0 && w <= 900000; };
  const brakeFail = (k) => { const n = brakeGet(k).n + 1, wait = n < 5 ? 0 : Math.min(900, 30 * 2 ** Math.min(n - 5, 6)) * 1000; try { localStorage.setItem(brakeKey(k), JSON.stringify({ n, at: Date.now(), until: Date.now() + wait })); } catch { /* ohne Speicher keine Bremse */ } return wait > 0; };
  const brakeOk = (k) => { try { localStorage.removeItem(brakeKey(k)); } catch { /* egal */ } };
  const isRate = (e) => /rate|429|too many/i.test(String((e && e.message) || '') + ' ' + String((e && e.status) || ''));
  const mailValid = (m) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m) && m.length <= 254 && m.lastIndexOf('@') <= 64; // F-51
  function overlay(mode, note, isError, done) {
    let el = document.getElementById('eoAuth');
    if (!el) { el = document.createElement('div'); el.id = 'eoAuth'; document.body.appendChild(el); }
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const pwMode = mode === 'reset' || mode === 'setpw';
    const forgot = mode === 'forgot';
    el.innerHTML = `<div class="eoA-card" role="dialog" aria-labelledby="eoA-t">${langBar()}
      <div class="eoA-logo"><img src="icon.svg" alt="" width="56" height="56"><span>AppBüro</span></div>
      <h1 id="eoA-t"${mode === 'nomail' ? ' class="eoA-h2"' : ''}>${esc(mode === 'reset' ? T.newPw : mode === 'setpw' ? T.setPw : forgot ? T.forgotTitle : mode === 'start' ? T.startTitle : mode === 'nomail' ? T.noMailTitle : T.title)}</h1>
      ${pwMode ? (mode === 'setpw' ? `<p class="eoA-sub">${esc(T.setPwHint)}</p>` : '') : forgot ? (done ? '' : `<p class="eoA-sub">${esc(T.forgotHint)}</p>`) : mode === 'nomail' ? '' : `<p class="eoA-sub">${esc(mode === 'start' ? T.startSub : T.sub)}</p>`}
      ${note ? `<p class="eoA-note${isError ? ' err' : ''}" role="status">${esc(note)}</p>` : ''}
      ${!sb ? '' : mode === 'start' ? `
        ${keepGet() ? `<p class="eoA-note" role="status">${esc(T.keepNote)}</p><button class="eoA-btn" id="eoA-keep">${esc(T.keepGo)}</button><p class="eoA-or"></p>` : ''}
        <label>${esc(T.startMail)}<input id="eoA-mail" type="email" autocomplete="email" inputmode="email" placeholder="name@beispiel.de" value="${esc(lastMail)}"></label>
        <div id="eoA-cap" class="eoA-cap"></div><p class="eoA-note err" id="eoA-capErr" role="alert" hidden></p>
        <button class="eoA-btn" id="eoA-trial">${esc(T.trial)}</button>
        <p class="eoA-hint">${esc(T.startHint)}</p>
        ${CFG.inviteOnly ? `<p class="eoA-note" id="eoA-invite">${esc(T.inviteOnly)}</p>` : ''}
        <button class="eoA-link" id="eoA-noMail">${esc(T.noMailLink)}</button>
        <p class="eoA-or">${esc(T.or)}</p>
        <button class="eoA-btn sec" id="eoA-toLogin">${esc(T.login)}</button>` : mode === 'nomail' ? `
        <p class="eoA-note eoA-list">${esc(T.noMailNote)}</p>
        <div id="eoA-cap" class="eoA-cap"></div><p class="eoA-note err" id="eoA-capErr" role="alert" hidden></p>
        <button class="eoA-btn" id="eoA-demo">${esc(T.noMailGo)}</button>
        <button class="eoA-btn sec" id="eoA-toStart">${esc(T.noMailBack)}</button>` : forgot ? (done ? `
        <button class="eoA-btn sec" id="eoA-back">${esc(T.back)}</button>` : `
        <label>${esc(T.email)}<input id="eoA-mail" type="email" autocomplete="username" inputmode="email" value="${esc(lastMail)}"></label>
        <div id="eoA-cap" class="eoA-cap"></div><p class="eoA-note err" id="eoA-capErr" role="alert" hidden></p>
        <button class="eoA-btn" id="eoA-send">${esc(T.sendLink)}</button>
        <button class="eoA-link" id="eoA-back">${esc(T.back)}</button>`) : pwMode ? `
        <label>${esc(T.pw)}<input id="eoA-pw" type="password" autocomplete="new-password" minlength="8"></label>
        <button class="eoA-btn" id="eoA-save">${esc(T.savePw)}</button>
        ${mode === 'setpw' ? `<button class="eoA-link" id="eoA-skip">${esc(T.later)}</button>` : ''}` : `
        <div id="eoA-cap" class="eoA-cap"></div><p class="eoA-note err" id="eoA-capErr" role="alert" hidden></p>
        ${oauthBtns('eoA')}
        <label>${esc(T.email)}<input id="eoA-mail" type="email" autocomplete="username" inputmode="email"></label>
        <label>${esc(T.pw)}<input id="eoA-pw" type="password" autocomplete="current-password"></label>
        <button class="eoA-btn sec" id="eoA-login">${esc(T.login)}</button>
        <button class="eoA-btn ghost" id="eoA-signup">${esc(T.signup)}</button>
        <button class="eoA-link" id="eoA-forgot">${esc(T.forgot)}</button>
        <button class="eoA-link" id="eoA-toStart">${esc(T.toStart)}</button>`}
      ${legalLinks()}
    </div>`;
    const $ = (id) => document.getElementById(id);
    langDir(el); langWire(el, note, (n) => { const m = $('eoA-mail'); if (m) lastMail = m.value.trim(); overlay(mode, n, isError, done); });
    captchaMount($('eoA-cap'));
    // F-46: Eingabetaste löst den Hauptknopf der jeweiligen Seite aus
    const main = { login: 'eoA-login', start: 'eoA-trial', forgot: 'eoA-send', reset: 'eoA-save', setpw: 'eoA-save' }[mode];
    for (const id of ['eoA-mail', 'eoA-pw']) if ($(id) && main) $(id).onkeydown = (ev) => { const b = $(main); if (ev.key === 'Enter' && !ev.isComposing && b && !b.disabled) { ev.preventDefault(); if (mode === 'login' && id === 'eoA-mail' && !$('eoA-pw').value) return $('eoA-pw').focus(); b.click(); } };
    const val = () => { const m = ($('eoA-mail') || {}).value?.trim() || ''; if ($('eoA-mail')) lastMail = m; return [m, ($('eoA-pw') || {}).value || '']; };
    if ($('eoA-mail') && !$('eoA-mail').value && lastMail) $('eoA-mail').value = lastMail;
    const busy = async (fn) => { el.querySelectorAll('button').forEach((b) => (b.disabled = true)); try { await fn(); } finally { el.querySelectorAll('button').forEach((b) => (b.disabled = false)); } };
    const needCap = (m) => { if (!capMissing()) return false; overlay(m || 'login', capFailed ? '' : T.captcha, !capFailed); return true; };
    if ($('eoA-login')) $('eoA-login').onclick = () => busy(async () => {
      const [email, password] = val(); if (!email || password.length < 8) return overlay('login', T.errShort, true);
      const bk = 'pw.' + email.toLowerCase();
      if (brakeOn(bk)) return overlay('login', TM.rate, true);
      if (needCap()) return;
      const { error } = await sb.auth.signInWithPassword({ email, password, options: capOpts() }); capReset();
      if (!error) return brakeOk(bk);
      if (/confirm/i.test(error.message)) return overlay('login', T.checkMail, true);
      const wrong = /invalid|credentials|400/i.test(String(error.message) + ' ' + String(error.status || ''));
      overlay('login', isRate(error) || (wrong && brakeFail(bk)) ? TM.rate : T.errLogin, true);
    });
    if ($('eoA-signup')) $('eoA-signup').onclick = () => busy(async () => {
      const [email, password] = val(); if (!email || password.length < 8) return overlay('login', T.errShort, true);
      if (!mailValid(email)) return overlay('login', T.errMail, true);
      if (needCap()) return;
      const { data, error } = await sb.auth.signUp({ email, password, options: Object.assign({ emailRedirectTo: here() }, capOpts()) }); capReset();
      if (error) return overlay('login', error.message, true);
      if (!data.session) overlay('login', T.checkMail);
    });
    // „Passwort vergessen?“: eigene, schlichte Seite nur mit E-Mail-Feld (Wunsch Dogan 30.11.2026)
    if ($('eoA-forgot')) $('eoA-forgot').onclick = () => { val(); overlay('forgot'); setTimeout(() => { const m = $('eoA-mail'); if (m) m.focus(); }, 0); };
    if ($('eoA-back')) $('eoA-back').onclick = () => overlay('login');
    if ($('eoA-send')) $('eoA-send').onclick = () => busy(async () => {
      const [email] = val(); if (!mailValid(email)) return overlay('forgot', T.errMail, true);
      if (needCap('forgot')) return;
      const { error } = await sb.auth.resetPasswordForEmail(email, Object.assign({ redirectTo: here() }, capOpts())); capReset();
      if (error) return overlay('forgot', /rate|after \d+ seconds|429/i.test(error.message + ' ' + (error.status || '')) ? T.errRate : /captcha/i.test(error.message) ? T.capFail : T.errSend, true);
      overlay('forgot', T.resetSent, false, true);
    });
    // Test starten (05.12.2026): sofort loslegen; mit E-Mail wird die Adresse gleich danach angehängt (Bestätigungslink kommt nebenbei)
    const startTrial = (m, mail) => busy(async () => {
      if (needCap(m)) return;
      try { localStorage.removeItem('appbuero.space'); if (mail) localStorage.setItem('appbuero.startMail', mail); else localStorage.removeItem('appbuero.startMail'); } catch { /* egal */ }
      const { error } = await sb.auth.signInAnonymously({ options: capOpts() }); capReset();
      if (error) { try { localStorage.removeItem('appbuero.startMail'); } catch { /* egal */ } overlay(m, /captcha/i.test(error.message) ? T.capFail : T.errDemo, true); }
    });
    if ($('eoA-keep')) $('eoA-keep').onclick = () => busy(async () => {
      const k = keepGet(); if (!k) return overlay('start');
      const { error } = await sb.auth.refreshSession({ refresh_token: k.rt });
      if (error) { keepDrop(); overlay('start', T.keepFail, true); }
    });
    if ($('eoA-demo')) $('eoA-demo').onclick = () => startTrial('nomail', '');
    if ($('eoA-trial')) $('eoA-trial').onclick = () => {
      const [mail] = val(); if (!mailValid(mail)) { overlay('start', T.errMail, true); setTimeout(() => { const i = $('eoA-mail'); if (i) i.focus(); }, 0); return; }
      startTrial('start', mail);
    };
    if ($('eoA-noMail')) $('eoA-noMail').onclick = () => { val(); overlay('nomail'); };
    if ($('eoA-toStart')) $('eoA-toStart').onclick = () => { overlay('start'); setTimeout(() => { const i = $('eoA-mail'); if (i) i.focus(); }, 0); };
    if ($('eoA-toLogin')) $('eoA-toLogin').onclick = () => { val(); overlay('login'); setTimeout(() => { const i = $('eoA-mail'); if (i) i.focus(); }, 0); };
    for (const p of OAUTH) if ($('eoA-' + p)) $('eoA-' + p).onclick = () => busy(async () => {
      const { error } = await sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: here() } });
      if (error) overlay('login', error.message, true);
    });
    if ($('eoA-save')) $('eoA-save').onclick = () => busy(async () => {
      const [, password] = val(); if (password.length < 8) return overlay(mode, T.errShort, true);
      const { error } = await sb.auth.updateUser({ password });
      if (error) overlay(mode, /different from the old|same.*password/i.test(error.message) ? T.samePw : error.message, true); else { recovery = false; try { localStorage.removeItem('appbuero.setpw'); } catch { /* egal */ } hideOverlay(); }
    });
    if ($('eoA-skip')) $('eoA-skip').onclick = () => { try { localStorage.removeItem('appbuero.setpw'); } catch { /* egal */ } hideOverlay(); };
  }
  // E-Mail aus „Kostenlos testen“ an den neuen Testzugang hängen; Ergebnis merkt sich die App (Hinweis „Bestätigungslink“ bzw. „Adresse schon vergeben“)
  async function attachStartMail(s) {
    let mail = ''; try { mail = localStorage.getItem('appbuero.startMail') || ''; localStorage.removeItem('appbuero.startMail'); } catch { /* egal */ }
    if (!mail || !s || !s.user || !s.user.is_anonymous) return;
    let res = 'sent';
    try { await account.linkEmail(mail); } catch (e) { res = e.code === 'email_taken' ? 'taken' : 'failed'; }
    try { localStorage.setItem('appbuero.startMailRes', JSON.stringify({ mail, res })); } catch { /* egal */ }
    window.dispatchEvent(new Event('appbuero-startmail'));
  }
  function hideOverlay() { const el = document.getElementById('eoAuth'); if (el) el.remove(); }

  /* ---------- P2 Rechtliches (11.12.2026) ----------
     Betreiber und Rechtstexte stehen zentral in config.js → legal. Auf jeder Anmeldeseite: Impressum · Datenschutz · AGB.
     Vor der ersten Nutzung (und nach jeder neuen Fassung) bestätigt jedes Konto die Vereinbarungen aus legal.require
     (z. B. Testvereinbarung, AVV). Gespeichert in public.consents: Art, Fassung und Zeitpunkt (Uhr des Servers). */
  const LEGAL = CFG.legal || {}, LPAGES = LEGAL.pages || {};
  const REQ = (Array.isArray(LEGAL.require) ? LEGAL.require : []).filter((r) => r && /^[a-z0-9_]{2,20}$/.test(r.kind) && r.version && r.label);
  const hesc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LNAMES = { impressum: 'Impressum', datenschutz: 'Datenschutz', agb: 'AGB' };
  const legalLinks = () => {
    const a = Object.keys(LNAMES).filter((k) => LPAGES[k]).map((k) => `<a href="${hesc(LPAGES[k])}" target="_blank" rel="noopener">${LNAMES[k]}</a>`);
    return a.length ? `<p class="eoA-legal">${a.join(' · ')}</p>` : '';
  };
  const TC_DE = {
    title: 'Bevor es losgeht', sub: 'Bitte lesen und bestätigen Sie:', newer: 'Es gibt eine neue Fassung. Bitte lesen und bestätigen Sie:',
    go: 'Zustimmen und weiter', need: 'Bitte setzen Sie alle Häkchen.', read: 'lesen',
    fail: 'Ihre Zustimmung konnte nicht gespeichert werden. Bitte prüfen Sie Ihre Internetverbindung und tippen Sie erneut.',
    out: 'Nicht zustimmen und abmelden',
    codeOnly: 'Bitte geben Sie Ihren Einladungscode ein:', code: 'Einladungscode', codeHint: 'Den Code haben Sie mit Ihrer Einladung bekommen. Der Test ist zurzeit nur mit Einladung möglich.',
    codeMiss: 'Bitte geben Sie Ihren Einladungscode ein.', codeBad: 'Dieser Code ist nicht gültig. Bitte prüfen Sie die Schreibweise. Noch {n} Versuche.', codeBad1: 'Dieser Code ist nicht gültig. Bitte prüfen Sie die Schreibweise. Noch 1 Versuch.',
    codeUsed: 'Dieser Code wurde schon verwendet oder ist abgelaufen. Bitte fragen Sie nach einem neuen Code.',
    codeLocked: 'Zu viele falsche Versuche. Bitte versuchen Sie es in 15 Minuten erneut.',
  };
  const TC = Object.assign({}, TC_DE, atx('TC'));
  /* 17.12.2026 (Rechts-Chat): getrennte, nicht vorausgewählte Häkchen für Einträge mit box: true; die übrigen (AVV, Testvereinbarung)
     bestätigt der Satz legal.consentNote unter den Häkchen. Gespeichert wird jede Vereinbarung einzeln (Art + Fassung + Zeitpunkt).
     Ohne consentNote: je Vereinbarung ein Häkchen wie bisher. {test} {avv} {agb} {datenschutz} werden zu Links. */
  const NOTE = typeof LEGAL.consentNote === 'string' && LEGAL.consentNote.trim().length > 0;
  const DOCN = { test: 'Testvereinbarung', avv: 'Auftragsverarbeitungsvereinbarung', agb: 'AGB', datenschutz: 'Datenschutzerklärung' };
  // {avv} → Link mit Standardnamen; {avv:Auftragsverarbeitungsvertrag} → Link mit eigenem Text (19.12.2026, Wortlaut Rechts-Chat)
  const linkify = (txt) => hesc(txt).replace(/\{(test|avv|agb|datenschutz)(?::([^{}]{1,60}))?\}/g, (m, k, t) => (LPAGES[k] ? `<a href="${hesc(LPAGES[k])}" target="_blank" rel="noopener">${t || DOCN[k]}</a>` : (t || DOCN[k])));
  const isBox = (r) => !NOTE || r.box === true;
  const boxLabel = (r) => (/\{(test|avv|agb|datenschutz)(:[^{}]{1,60})?\}/.test(r.label) ? linkify(r.label) : hesc(r.label) + (LPAGES[r.page] && r.read !== false ? ` <a href="${hesc(LPAGES[r.page])}" target="_blank" rel="noopener">(${hesc(TC.read)})</a>` : ''));
  const noteHtml = (miss) => {
    if (!NOTE || !miss.some((r) => !isBox(r))) return '';
    const docs = ['agb', 'datenschutz', 'avv', 'test'].filter((k) => LPAGES[k]).map((k) => `<a href="${hesc(LPAGES[k])}" target="_blank" rel="noopener">${k === 'avv' ? 'AVV' : DOCN[k]}</a>`);
    return `<p class="eoA-hint" id="eoC-note">${linkify(LEGAL.consentNote)}</p>${docs.length ? `<p class="eoA-hint">${hesc(TC.read.charAt(0).toUpperCase() + TC.read.slice(1))}: ${docs.join(' · ')}</p>` : ''}`;
  };
  const CKEY = 'appbuero.consent';
  const want = () => REQ.map((r) => r.kind + '@' + r.version);
  const localOk = (uid) => { try { const m = JSON.parse(localStorage.getItem(CKEY) || '{}'); return want().every((w) => (m[uid] || []).includes(w)); } catch { return false; } };
  const localSet = (uid) => { try { const m = JSON.parse(localStorage.getItem(CKEY) || '{}'); m[uid] = want(); localStorage.setItem(CKEY, JSON.stringify(m)); } catch { /* egal */ } };
  let gateP = null, gateUid = null;
  function consentGate() {
    if (!sb || !session || !session.user) return Promise.resolve();
    const uid = session.user.id;
    if (gateP && gateUid === uid) return gateP;
    gateUid = uid;
    return (gateP = (async () => {
      // P3: Einladungscode nötig? (Server entscheidet; Fehler = Prüfung nicht möglich → Server sperrt trotzdem, die App fragt dann nicht)
      let needCode = false;
      try { const { data: st, error: se } = await sb.rpc('invite_status'); needCode = !se && !!st && st.required === true && st.redeemed !== true; } catch { /* ohne */ }
      let missing = [], older = false;
      if (REQ.length) {
        const { data, error } = await sb.from('consents').select('kind,version');
        // Tabelle (noch) nicht vorhanden → Server noch nicht eingerichtet; ohne Internet gilt die auf diesem Gerät gemerkte Zustimmung
        const skip = error && (/PGRST205|42P01|does not exist|schema cache/i.test(String(error.code || '') + ' ' + String(error.message || '')) || localOk(uid));
        if (!skip) {
          const have = new Set((Array.isArray(data) ? data : []).map((x) => x.kind + '@' + x.version));
          missing = REQ.filter((r) => !have.has(r.kind + '@' + r.version));
          older = missing.some((r) => [...have].some((h) => h.startsWith(r.kind + '@')));
          if (!missing.length) localSet(uid);
        }
      }
      if (!missing.length && !needCode) return;
      await new Promise((resolve) => consentOverlay(missing, older, uid, resolve, '', needCode));
    })());
  }
  function consentOverlay(missing, older, uid, done, note, needCode, codeVal) {
    let el = document.getElementById('eoConsent');
    if (!el) { el = document.createElement('div'); el.id = 'eoConsent'; document.body.appendChild(el); }
    el.innerHTML = `<div class="eoA-card" role="dialog" aria-modal="true" aria-labelledby="eoC-t">${langBar()}
      <div class="eoA-logo"><img src="icon.svg" alt="" width="56" height="56"><span>AppBüro</span></div>
      <h1 id="eoC-t">${hesc(TC.title)}</h1>${missing.length ? `<p class="eoA-sub">${hesc(older ? TC.newer : TC.sub)}</p>` : `<p class="eoA-sub">${hesc(TC.codeOnly)}</p>`}
      ${note ? `<p class="eoA-note err" role="alert">${hesc(note)}</p>` : ''}
      ${needCode ? `<label>${hesc(TC.code)}<input id="eoC-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="XXXXX-XXXXX" value="${hesc(codeVal || '')}"></label><p class="eoA-hint">${hesc(TC.codeHint)}</p>` : ''}
      ${missing.map((r, i) => (isBox(r) ? `<label class="eoA-check"><input type="checkbox" id="eoC-${i}" data-kind="${hesc(r.kind)}"><span>${boxLabel(r)}</span></label>` : '')).join('')}${noteHtml(missing)}
      <button class="eoA-btn" id="eoC-go">${hesc(TC.go)}</button>
      <button class="eoA-link" id="eoC-out">${hesc(TC.out)}</button>
      ${legalLinks()}
    </div>`;
    const go = document.getElementById('eoC-go');
    const again = (n, keep) => consentOverlay(missing, older, uid, done, n, needCode, keep);
    langDir(el); langWire(el, note, (n) => again(n, needCode ? (document.getElementById('eoC-code').value || '') : ''));
    go.onclick = async () => {
      const code = needCode ? (document.getElementById('eoC-code').value || '').trim() : '';
      if (needCode && code.replace(/[^A-Za-z0-9]/g, '').length < 6) return again(TC.codeMiss, code);
      if (missing.some((r, i) => isBox(r) && !document.getElementById('eoC-' + i).checked)) return again(TC.need, code);
      go.disabled = true;
      if (needCode) {
        const { data: rd, error: re } = await sb.rpc('invite_redeem', { p_code: code });
        if (re) return again(TC.fail, code);
        if (!rd || rd.ok !== true) return again(rd && rd.reason === 'locked' ? TC.codeLocked : rd && rd.reason === 'used' ? TC.codeUsed : (rd && rd.left === 1 ? TC.codeBad1 : TC.codeBad.replace('{n}', String(rd && rd.left != null ? rd.left : ''))), rd && rd.reason === 'locked' ? '' : code);
        needCode = false;
      }
      if (missing.length) {
        const { error } = await sb.from('consents').insert(missing.map((r) => ({ kind: r.kind, version: String(r.version).slice(0, 60), via: 'app' })));
        // „schon vorhanden“ (zweiter Tab hat gleichzeitig bestätigt) zählt als bestätigt
        if (error && !/23505|duplicate/i.test(String(error.code || '') + ' ' + String(error.message || ''))) return again(TC.fail, '');
      }
      localSet(uid); el.remove(); done();
    };
    document.getElementById('eoC-out').onclick = async () => { el.remove(); try { localStorage.removeItem('appbuero.space'); } catch { /* egal */ } keepDrop(); await sb.auth.signOut(); };
  }
  /* ---------- P7 Zwei-Faktor-Anmeldung (12.12.2026) ----------
     Freiwillig für Konten mit E-Mail (Einrichten unter Einstellungen). Ist ein zweiter Faktor (Authenticator-App, TOTP) eingerichtet,
     lädt die App erst nach dem 6-stelligen Code. Der Server verlangt dann ebenfalls die höhere Stufe (aal2): Datenbank-Regeln
     public.mfa_ok() und Server-Funktionen (mfa_required) – ein gestohlenes Passwort allein reicht nicht. */
  const SUPPORT = CFG.supportEmail || 'info@appbuero.de';
  const TM_DE = {
    title: 'Bestätigungscode', sub: 'Öffnen Sie Ihre Authenticator-App und geben Sie den 6-stelligen Code für AppBüro ein.',
    code: 'Code aus der App', go: 'Bestätigen', out: 'Abmelden', bad: 'Der Code stimmt nicht. Bitte geben Sie den aktuellen Code aus der App ein.',
    rate: 'Zu viele Versuche. Bitte warten Sie einen Moment und versuchen Sie es dann erneut.', fail: 'Das hat gerade nicht geklappt. Bitte prüfen Sie die Internetverbindung und versuchen Sie es erneut.',
    lost: 'Kein Zugriff auf die App (z. B. Handy verloren)? Schreiben Sie an ' + SUPPORT + '. Wir prüfen, ob das Konto Ihnen gehört, und schalten den zweiten Schritt ab.',
  };
  const TM = Object.assign({}, TM_DE, atx('TM')); TM.lost = TM.lost.replace('{mail}', SUPPORT);
  let mfaP = null, mfaUid = null;
  function mfaGate() {
    if (!sb || !session || !session.user || session.user.is_anonymous) return Promise.resolve();
    const uid = session.user.id;
    if (mfaP && mfaUid === uid) return mfaP;
    mfaUid = uid;
    return (mfaP = (async () => {
      const { data, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error || !data || data.nextLevel !== 'aal2' || data.currentLevel === 'aal2') return;
      const { data: f } = await sb.auth.mfa.listFactors();
      const factor = ((f && f.totp) || []).find((x) => x.status === 'verified');
      if (!factor) return;
      await new Promise((resolve) => mfaOverlay(factor.id, resolve, ''));
    })());
  }
  function mfaOverlay(factorId, done, note) {
    let el = document.getElementById('eoConsent');
    if (!el) { el = document.createElement('div'); el.id = 'eoConsent'; document.body.appendChild(el); }
    el.innerHTML = `<div class="eoA-card" role="dialog" aria-modal="true" aria-labelledby="eoM-t">${langBar()}
      <div class="eoA-logo"><img src="icon.svg" alt="" width="56" height="56"><span>AppBüro</span></div>
      <h1 id="eoM-t">${hesc(TM.title)}</h1><p class="eoA-sub">${hesc(TM.sub)}</p>
      ${note ? `<p class="eoA-note err" role="alert">${hesc(note)}</p>` : ''}
      <label>${hesc(TM.code)}<input id="eoM-code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" pattern="[0-9]*"></label>
      <button class="eoA-btn" id="eoM-go">${hesc(TM.go)}</button>
      <button class="eoA-link" id="eoM-out">${hesc(TM.out)}</button>
      <p class="eoA-hint">${hesc(TM.lost)}</p>
      ${legalLinks()}
    </div>`;
    const inp = document.getElementById('eoM-code'), go = document.getElementById('eoM-go');
    langDir(el); langWire(el, note, (n) => mfaOverlay(factorId, done, n));
    setTimeout(() => inp.focus(), 0);
    inp.onkeydown = (e) => { if (e.key === 'Enter') go.click(); };
    go.onclick = async () => {
      const code = (inp.value || '').replace(/\D/g, '');
      if (code.length !== 6) return mfaOverlay(factorId, done, TM.bad);
      const bk = 'mfa.' + factorId;
      if (brakeOn(bk)) return mfaOverlay(factorId, done, TM.rate);
      go.disabled = true;
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
      const wrong = error && /invalid|code|expired|422|400/i.test(String(error.message) + ' ' + String(error.status || ''));
      if (!error) brakeOk(bk);
      if (error) return mfaOverlay(factorId, done, isRate(error) || (wrong && brakeFail(bk)) ? TM.rate : /invalid|code|expired|422|400/i.test(String(error.message) + ' ' + String(error.status || '')) ? TM.bad : TM.fail);
      const { data: s2 } = await sb.auth.getSession(); if (s2 && s2.session) session = s2.session;
      el.remove(); done();
    };
    document.getElementById('eoM-out').onclick = async () => { el.remove(); try { localStorage.removeItem('appbuero.space'); } catch { /* egal */ } keepDrop(); await sb.auth.signOut(); };
  }
  // Nach dem Bestätigungslink (Konto gesichert): einmal anbieten, ein Passwort festzulegen
  function maybeAskPassword(s) {
    let want = false; try { want = localStorage.getItem('appbuero.setpw') === '1'; } catch { /* egal */ }
    if (want && s && s.user && s.user.email && !s.user.is_anonymous) setTimeout(() => overlay('setpw'), 300);
  }

  /* Ein Grundbaustein (config.js oder supabase) kam nicht an – meist kurz während einer Veröffentlichung oder bei schlechtem Netz
     (Fehler vom 01.12.2026 nach F5). Dann einmal still neu laden; erst wenn es danach immer noch fehlt, Hinweis zeigen. */
  if (!sb) {
    let retry = false;
    try { const last = +sessionStorage.getItem('appbuero.cfgRetry') || 0; if (Date.now() - last > 60000) { sessionStorage.setItem('appbuero.cfgRetry', String(Date.now())); retry = true; } } catch { /* ohne Speicher kein Neuladen (sonst Schleife) */ }
    if (retry) setTimeout(() => location.reload(), 1200);
    else document.addEventListener('DOMContentLoaded', () => overlay('login', T.notConfigured, true));
  }
  else {
    sb.auth.onAuthStateChange((event, s) => {
      if (s) keepSet(s);
      if (event === 'PASSWORD_RECOVERY') {
        // Link „Passwort zurücksetzen“: angemeldet, aber zuerst das neue Passwort festlegen
        recovery = true; if (s) { const first = !session; session = s; if (first) resolveReady(); }
        overlay('reset'); return;
      }
      if (s && !session) { session = s; if (!recovery) { hideOverlay(); maybeAskPassword(s); } resolveReady(); attachStartMail(s); }
      else if (s) { session = s; if (event === 'USER_UPDATED' || event === 'SIGNED_IN') { if (!recovery) maybeAskPassword(s); window.dispatchEvent(new Event('appbuero-account')); } }
      if (event === 'SIGNED_OUT') {
        // Neu laden ohne Anmelde-Reste in der Adresse (sonst Gefahr einer Endlosschleife)
        try { if (location.hash) history.replaceState(history.state, '', location.pathname + location.search); } catch { /* egal */ }
        location.reload();
      }
    });
    sb.auth.getSession().then(({ data }) => {
      if (data.session) { session = data.session; resolveReady(); if (!recovery) maybeAskPassword(data.session); }
      else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => !session && showLogin());
      else showLogin();
    });
  }

  /* ---------- Datenbank (Dokumente je Pfad, wie in der App erwartet) ---------- */
  const fail = (error) => {
    const msg = String((error && error.message) || error);
    const e = new Error(msg);
    e.code = /appbuero_read_only/.test(msg) ? 'read_only' : /appbuero_quota/.test(msg) ? 'quota'
      : /kv_size|too large/i.test(msg) ? 'invalid_argument' : /row-level security|not allowed|permission/i.test(msg) ? 'permission_denied'
      : /Failed to fetch|NetworkError|network/i.test(msg) ? 'unavailable' : 'internal';
    if (e.code === 'invalid_argument') e.message = 'document too large';
    throw e;
  };
  const OPS = { '==': 'eq', '>=': 'gte', '>': 'gt', '<=': 'lte', '<': 'lt' };
  const snap = (path, data) => ({ id: path.split('/').pop(), exists: data != null, data: () => data, metadata: { fromCache: false, hasPendingWrites: false } });
  function docRef(path) {
    return {
      id: path.split('/').pop(), path,
      async get() { const { data, error } = await sb.from('kv').select('data').eq('path', path).maybeSingle(); if (error) fail(error); return snap(path, data ? data.data : null); },
      async set(d) { const { error } = await sb.from('kv').upsert({ path, data: d }, { onConflict: 'path' }); if (error) fail(error); },
      async update(d) { const cur = await this.get(); if (!cur.exists) fail(new Error('not found')); return this.set(Object.assign({}, cur.data(), d)); },
      async delete() { const { error } = await sb.from('kv').delete().eq('path', path); if (error) fail(error); },
      async acquire(o) { const { data, error } = await sb.rpc('kv_acquire', { p_path: path, p_holder: o.holder, p_ttl_ms: o.ttlMs || 30000 }); if (error) fail(error); return data; },
      collection: (c) => colRef(path + '/' + c),
    };
  }
  function query(col, st) {
    return {
      where: (f, op, v) => query(col, Object.assign({}, st, { where: (st.where || []).concat([[f, op, v]]) })),
      orderBy: (f, dir) => query(col, Object.assign({}, st, { orderBy: [f, dir || 'asc'] })),
      limit: (n) => query(col, Object.assign({}, st, { limit: n })),
      async get() {
        let q = sb.from('kv').select('path,data').eq('parent', col);
        for (const [f, op, v] of st.where || []) {
          const m = OPS[op]; if (!m) throw new Error('Operator ' + op);
          q = q[m](`data->>${f}`, v);
        }
        if (st.orderBy) q = q.order(`data->>${st.orderBy[0]}`, { ascending: st.orderBy[1] !== 'desc', nullsFirst: false });
        q = q.order('path', { ascending: true }).limit(Math.min(st.limit || 1000, 1000));
        const { data, error } = await q; if (error) fail(error);
        const docs = (data || []).map((r) => ({ id: r.path.split('/').pop(), exists: true, data: () => r.data }));
        return { docs, size: docs.length, empty: !docs.length };
      },
    };
  }
  function colRef(path) {
    return Object.assign(query(path, {}), {
      path,
      doc: (id) => docRef(path + '/' + (id || Math.random().toString(36).slice(2))),
      add: async (d) => { const r = docRef(path + '/' + Math.random().toString(36).slice(2)); await r.set(d); return r; },
    });
  }
  const db = { doc: docRef, collection: colRef };

  /* ---------- Konto ---------- */
  const user = {
    id: async () => session.user.id,
    me: async () => ({ id: session.user.id }),
    isOwner: () => true, canEdit: () => true, can: () => true,
  };

  /* ---------- KI über die Edge Function „ai“ ---------- */
  const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res({ type: blob.type || 'image/jpeg', data: String(r.result).split(',')[1] }); r.onerror = rej; r.readAsDataURL(blob); });
  // P1 (11.12.2026): Server-Funktionen laufen immer in Frankfurt (eu-central-1), auch wenn jemand aus dem Ausland zugreift.
  // Ohne diese Angabe würde Supabase die Funktion im nächstgelegenen Rechenzentrum starten (z. B. USA). Query-Parameter statt
  // Kopfzeile x-region, weil eine eigene Kopfzeile im Browser eine CORS-Freigabe bräuchte.
  const fnUrl = (name) => CFG.supabaseUrl + '/functions/v1/' + name + '?forceFunctionRegion=' + encodeURIComponent(CFG.functionRegion || 'eu-central-1');
  async function ai(input, opts, wantJson) {
    const prompt = typeof input === 'string' ? input : (input || []).map((m) => m.content).join('\n\n');
    const images = await Promise.all(((opts && opts.images) || []).slice(0, 20).map(toB64));
    const { data: s } = await sb.auth.getSession();
    let res;
    try {
      res = await fetch(fnUrl(CFG.aiFunction || 'ai'), {
        method: 'POST', signal: opts && opts.signal,
        headers: { 'content-type': 'application/json', apikey: CFG.supabaseAnonKey, Authorization: 'Bearer ' + (s.session ? s.session.access_token : '') },
        body: JSON.stringify({ prompt, images, json: wantJson }),
      });
    } catch (err) { const e = new Error('Keine Verbindung zur KI'); e.code = 'unavailable'; throw e; }
    let body = null; try { body = await res.json(); } catch { /* leer */ }
    // P1 (11.12.2026): Kunden sehen keine technischen Einzelheiten (Funktionsnamen, Schlüssel); die App zeigt ihren eigenen Hinweis.
    if (res.status === 404 || (body && body.code === 'not_configured')) { const e = new Error(''); e.code = 'unavailable'; throw e; }
    // KI-Monatsgrenze aufgebraucht: Hinweis „keine KI-Auswertung mehr“ oben zeigen
    if (res.status === 429 && body && body.month) { try { window.dispatchEvent(new CustomEvent('appbuero-ai-quota', { detail: { used: 1, limit: 1 } })); } catch { /* egal */ } }
    if (!res.ok || !body) { const e = new Error((body && body.error) || ('KI-Fehler ' + res.status)); e.code = (body && body.code) || (res.status === 429 ? 'rate_limited' : 'unavailable'); e.anon = !!(body && body.anon); throw e; }
    // KI-Monatsgrenze: Stand an die App melden (Hinweis ab 80 %)
    if (body.quota) { try { window.dispatchEvent(new CustomEvent('appbuero-ai-quota', { detail: body.quota })); } catch { /* egal */ } }
    return body;
  }
  const sample = async (input, opts) => {
    const { text } = await ai(input, opts, false);
    if (opts && opts.onText) opts.onText({ text, delta: text });
    return { text, truncated: false };
  };
  sample.json = async (input, opts) => (await ai(input, opts, true)).value;
  sample.limits = async () => ({ maxPromptBytes: 100000, images: { maxCount: 20, maxInputBytes: 20e6, mediaTypes: ['image/jpeg', 'image/png'] } });

  /* ---------- Dateien speichern (normaler Browser-Download) ---------- */
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data], { type: /\.xml$/i.test(filename) ? 'application/xml' : /\.ics$/i.test(filename) ? 'text/calendar' : 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = filename; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  };

  /* ---------- Eigene Server-Funktionen (z. B. Lexware-Übertragung) ---------- */
  async function fn(name, payload) {
    const { data: s } = await sb.auth.getSession();
    let res;
    try {
      res = await fetch(fnUrl(name), {
        method: 'POST', headers: { 'content-type': 'application/json', apikey: CFG.supabaseAnonKey, Authorization: 'Bearer ' + (s.session ? s.session.access_token : '') },
        body: JSON.stringify(payload || {}),
      });
    } catch (err) { const e = new Error('Keine Verbindung'); e.code = 'unavailable'; throw e; }
    let body = null; try { body = await res.json(); } catch { /* leer */ }
    if (res.status === 404 && (!body || !body.code)) { const e = new Error('Funktion „' + name + '“ ist nicht eingerichtet'); e.code = 'not_configured'; throw e; }
    if (!res.ok || !body) { const e = new Error((body && body.error) || ('Fehler ' + res.status)); e.code = (body && body.code) || 'unavailable'; throw e; }
    return body;
  }

  /* ---------- Morgen-Erinnerung (Web Push, Service Worker sw.js) ---------- */
  const b64u = (str) => { const pad = '='.repeat((4 - (str.length % 4)) % 4); const bin = atob((str + pad).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); };
  const err = (code, msg) => Object.assign(new Error(msg || code), { code });
  let swReg = null;
  if (sb && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then((r) => { swReg = r; }).catch(() => { /* ohne Service Worker keine Erinnerung */ });
  const push = {
    supported: () => !!(sb && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window),
    permission: () => ('Notification' in window ? Notification.permission : 'denied'),
    enabledHere: () => { try { return localStorage.getItem('appbuero.push') === '1' && Notification.permission === 'granted'; } catch { return false; } },
    async enable(lang, space) {
      if (!push.supported()) throw err('unsupported');
      if (!CFG.vapidPublicKey) throw err('not_configured', 'Erinnerung auf dem Server noch nicht eingerichtet');
      // Erst die Erlaubnis (muss direkt nach dem Tippen kommen, sonst blockt Safari), dann anmelden
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw err('denied');
      const reg = swReg || (await navigator.serviceWorker.register('sw.js'));
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CFG.vapidPublicKey) });
      await fn('appbuero-api', { action: 'push_subscribe', sub: sub.toJSON(), lang, space });
      try { localStorage.setItem('appbuero.push', '1'); } catch { /* egal */ }
    },
    async updateLang(lang, space) {
      if (!push.enabledHere()) return;
      const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && (await reg.pushManager.getSubscription());
      if (sub) await fn('appbuero-api', { action: 'push_subscribe', sub: sub.toJSON(), lang, space });
    },
    async disable() {
      const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && (await reg.pushManager.getSubscription());
      if (sub) { try { await fn('appbuero-api', { action: 'push_unsubscribe', endpoint: sub.endpoint }); } catch { /* egal */ } await sub.unsubscribe(); }
      try { localStorage.removeItem('appbuero.push'); } catch { /* egal */ }
    },
    async test(lang) {
      const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && (await reg.pushManager.getSubscription());
      if (!sub) throw err('not_subscribed', 'Erinnerung ist auf diesem Gerät nicht eingeschaltet');
      await fn('appbuero-api', { action: 'push_test', endpoint: sub.endpoint, lang });
    },
  };

  /* ---------- Freigabe-Links (nur verschlüsselte Daten gehen an den Server; Bucket „shares“, Tabelle „shares“) ---------- */
  // Prüfwert: SHA-256 über Link-Kennung und Code (Großbuchstaben, ohne Bindestrich) – gleich in freigabe.js
  async function shareCheck(id, code) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('appbuero-share:' + id + ':' + String(code).toUpperCase().replace(/[^A-Z0-9]/g, '')));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  const share = sb && CFG.shares ? {
    async create({ blob, filename, size, count, expires, days, code }) {
      const { data: s } = await sb.auth.getSession(); const uidv = s.session && s.session.user.id;
      if (!uidv) throw err('auth', 'Bitte anmelden');
      const id = crypto.randomUUID().replace(/-/g, '');
      const path = uidv + '/' + id + '.bin';
      const up = await sb.storage.from('shares').upload(path, blob, { contentType: 'application/octet-stream', upsert: false });
      if (up.error) throw up.error;
      // Prüfwert des Codes (Herztest EO-CL-29): der Server zählt damit Fehlversuche und sperrt nach 5. Entschlüsseln kann er nicht (Schlüssel steht nur im Link).
      const row = { id, owner: uidv, path, filename, size, count, days, expires_at: expires + 'T23:59:59+01:00' };
      if (code) row.code_hash = await shareCheck(id, code);
      let { error } = await sb.from('shares').insert(row);
      if (error && row.code_hash && /code_hash/.test(error.message || '')) ({ error } = await sb.from('shares').insert(Object.assign({}, row, { code_hash: undefined })));
      if (error) { await sb.storage.from('shares').remove([path]); throw error; }
      return { id };
    },
    async list() { let { data, error } = await sb.from('shares').select('id,filename,count,expires_at,revoked_at,created_at,locked_at').order('created_at', { ascending: false }).limit(50);
      if (error && /locked_at/.test(error.message || '')) ({ data, error } = await sb.from('shares').select('id,filename,count,expires_at,revoked_at,created_at').order('created_at', { ascending: false }).limit(50));
      if (error) throw error; return data || []; },
    async revoke(id) {
      const { data } = await sb.from('shares').select('path').eq('id', id).maybeSingle();
      const { error } = await sb.from('shares').update({ revoked_at: new Date().toISOString() }).eq('id', id); if (error) throw error;
      if (data && data.path) await sb.storage.from('shares').remove([data.path]);
    },
  } : null;

  /* ---------- Konto: Probezeit, Speicher, Konto sichern, Abo ---------- */
  const account = {
    providers: OAUTH,
    async info() {
      if (!sb) return null; const { data, error } = await sb.rpc('account_info'); if (error || !data) return null;
      // F-37: Paket (nur eigene Zeile lesbar); fehlt es, gilt Komplett
      if (data.state === 'active') { try { const { data: p } = await sb.from('subscriptions').select('plan').maybeSingle(); if (p) data.plan = p.plan || 'komplett'; } catch { /* dann ohne Paket */ } }
      return data;
    },
    /** Verbrauchte KI-Auswertungen heute und in diesem Monat (Serverzeit UTC, nur eigene Zeilen lesbar) */
    async aiUsage() {
      if (!sb) return null; const day = new Date().toISOString().slice(0, 10);
      const { data, error } = await sb.from('ai_usage').select('day,calls,usd').gte('day', day.slice(0, 8) + '01'); if (error || !Array.isArray(data)) return null;
      const n = (f, k) => data.filter(f).reduce((s, r) => s + (Number(r[k]) || 0), 0);
      return { day: n((r) => r.day === day, 'calls'), month: n(() => true, 'calls'), usd: n(() => true, 'usd') };
    },
    // P3: Einladungscodes – nur für den Betreiber (Server prüft; Codes im Klartext nur direkt nach dem Erzeugen)
    invites: {
      async isOperator() { const { data, error } = await sb.rpc('invite_is_operator'); return !error && data === true; },
      async create(count, label, maxUses, days) { const { data, error } = await sb.rpc('invite_create', { p_count: count, p_label: label, p_max_uses: maxUses, p_days: days }); if (error) throw error; return data || []; },
      async list() { const { data, error } = await sb.rpc('invite_list'); if (error) throw error; return data || []; },
    },
    // P7: Zwei-Faktor-Anmeldung (Authenticator-App) – nur für Konten mit E-Mail
    mfa: {
      async status() {
        if (!sb || !session || !session.user || session.user.is_anonymous || !session.user.email) return { available: false, enabled: false };
        const { data, error } = await sb.auth.mfa.listFactors(); if (error) throw error;
        return { available: true, enabled: ((data && data.totp) || []).some((x) => x.status === 'verified') };
      },
      async enroll() {
        const { data: f } = await sb.auth.mfa.listFactors();
        for (const x of ((f && f.all) || []).filter((y) => y.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: x.id });
        const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'AppBüro', issuer: 'AppBüro' }); if (error) throw error;
        return { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri };
      },
      async verify(factorId, code) {
        const bk = 'mfa.' + factorId; if (brakeOn(bk)) throw Object.assign(new Error('rate'), { code: 'rate' });
        const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: String(code || '').replace(/\D/g, '') });
        if (error) throw Object.assign(new Error(error.message), { code: isRate(error) || brakeFail(bk) ? 'rate' : 'bad_code' });
        brakeOk(bk);
        const { data: s2 } = await sb.auth.getSession(); if (s2 && s2.session) session = s2.session;
      },
      async disable() {
        const { data: f } = await sb.auth.mfa.listFactors();
        for (const x of ((f && f.all) || [])) { const { error } = await sb.auth.mfa.unenroll({ factorId: x.id }); if (error) throw error; }
        await sb.auth.refreshSession();
      },
      support: SUPPORT,
    },
    async consents() { const { data, error } = await sb.from('consents').select('kind,version,accepted_at').order('accepted_at'); if (error) return []; return data || []; },
    async aboRequest() { const { data, error } = await sb.rpc('abo_request'); if (error) throw error; return data; },
    /** E-Mail an den Testzugang hängen: Daten bleiben erhalten, nach dem Bestätigungslink voller Umfang */
    async linkEmail(email) {
      const { error } = await sb.auth.updateUser({ email }, { emailRedirectTo: here() });
      if (error) throw Object.assign(new Error(error.message), { code: /already|registered|exists/i.test(error.message) ? 'email_taken' : 'link_failed' });
      try { localStorage.setItem('appbuero.setpw', '1'); } catch { /* egal */ }
    },
    async linkOAuth(provider) {
      const { error } = await sb.auth.linkIdentity({ provider, options: { redirectTo: here() } });
      if (error) throw Object.assign(new Error(error.message), { code: 'link_failed' });
    },
  };

  /* ---------- Betriebs-Akte: Branchen und Pflichtenlisten (supabase/duties.sql) ---------- */
  const duties = sb ? {
    async industries() { const { data, error } = await sb.rpc('industry_list'); if (error) throw error; return data || []; },
    async list(keys, facts) { const { data, error } = await sb.rpc('duty_list', { p_industries: keys || [], p_facts: facts || {} }); if (error) throw error; return data || []; },
    async suggest(name, note) { const { error } = await sb.rpc('industry_suggest', { p_name: name, p_note: note || null }); if (error) throw error; },
  } : null;

  /* ---------- F1 Beleg-Postfach (02.12.2026): eigene Adresse; per Mail eingegangene Belege abholen und danach löschen ---------- */
  const INBOX_DOM = CFG.inboxDomain || 'belege.appbuero.de';
  // Anhang-Namen wie „Lidl_Kn%C3%B6llchen.pdf“ (Prozent-Kodierung aus der Mail) lesbar machen (03.12.2026)
  const mailFileName = (n) => { let x = String(n || '').trim(); if (/%[0-9a-f]{2}/i.test(x)) { try { x = decodeURIComponent(x); } catch { /* unverändert */ } } return x.replace(/[\u0000-\u001f\/\\]+/g, '_').slice(0, 120) || 'Anhang'; };
  const inbox = sb && CFG.inbox ? {
    async address() { const { data, error } = await sb.rpc('inbox_address'); if (error) throw error; return String(data) + '@' + INBOX_DOM; },
    async list() { const { data, error } = await sb.from('inbox').select('id,received_at,from_addr,subject,body,files').order('received_at', { ascending: true }).limit(50); if (error) throw error; return data || []; },
    async files(row) {
      const out = [];
      for (const f of row.files || []) { const { data, error } = await sb.storage.from('inbox').download(f.path); if (!error && data) out.push(new File([data], mailFileName(f.name), { type: f.type || data.type || '' })); }
      return out;
    },
    async remove(row) {
      const paths = (row.files || []).map((f) => f.path); if (paths.length) await sb.storage.from('inbox').remove(paths);
      const { error } = await sb.from('inbox').delete().eq('id', row.id); if (error) throw error;
    },
  } : null;

  window.APPBUERO_HOST = {
    fn, push, share, account, duties, inbox,
    siteUrl: location.origin + location.pathname,
    logout: async () => { try { localStorage.removeItem('appbuero.space'); } catch { /* egal */ } keepDrop(); await sb.auth.signOut(); },
    email: () => (session && session.user && session.user.email) || null,
    isDemo: () => !!(session && session.user && session.user.is_anonymous),
    pendingEmail: () => (session && session.user && session.user.new_email) || null,
  };
  window.claude = {
    use: async (name) => {
      if (!sb) return null;
      await ready;
      await mfaGate(); // P7: mit eingerichtetem zweitem Faktor erst nach dem Code aus der Authenticator-App
      await consentGate(); // P2: erst nach Zustimmung zu Testvereinbarung/AVV (legal.require) lädt die App Daten
      return { db, user, sample, downloads }[name] || null;
    },
  };
})();
