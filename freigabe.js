/* Freigabe-Link: Belege abrufen und im Browser entschlüsseln (Meldungen in 6 Sprachen, Sprache des Browsers, sonst Deutsch) */
(function () {
  const CFG = window.APPBUERO_CONFIG || {};
  const TX = {
    de: { title: 'AppBüro – Belege abrufen', h: 'Belege abrufen', intro: 'Diese Belege wurden Ihnen verschlüsselt freigegeben. Bitte geben Sie den Code ein, den Sie getrennt erhalten haben (z. B. K7M4-9PX2). Nach 5 falschen Versuchen wird der Link gesperrt.', open: 'Öffnen', code: 'Code', note: 'Die Dateien werden erst in Ihrem Browser entschlüsselt. Weder AppBüro noch der Server können sie lesen.',
      incomplete: 'Der Link ist unvollständig. Bitte den ganzen Link öffnen.', fmt: 'Bitte den Code genau so eingeben, wie Sie ihn erhalten haben (8 Zeichen, z. B. K7M4-9PX2).', loading: 'Wird geladen …', invalid: 'Link ungültig.', db: 'Der Server ist gerade nicht erreichbar. Bitte später erneut versuchen.', revoked: 'Dieser Link wurde gesperrt oder existiert nicht.', expired: 'Dieser Link ist abgelaufen.', locked: 'Zu viele falsche Codes – dieser Link ist jetzt gesperrt. Bitte beim Absender einen neuen Link anfordern.', wrong1: 'Der Code ist falsch. Noch 1 Versuch, dann wird der Link gesperrt.', wrongN: 'Der Code ist falsch. Noch {n} Versuche.', missing: 'Datei nicht gefunden.', bad: 'Der Code ist falsch. Bitte erneut versuchen.', gone: 'Der Link ist nicht mehr gültig.', ready: 'Belege bereit', one: '1 Beleg', many: '{n} Belege', until: 'Link gültig bis {d}', dl: 'Herunterladen: {f}', err: 'Fehler beim Laden. Bitte später erneut versuchen.' },
    tr: { title: 'AppBüro – Belgeleri al', h: 'Belgeleri al', intro: 'Bu belgeler sizinle şifreli olarak paylaşıldı. Lütfen ayrıca aldığınız kodu girin (ör. K7M4-9PX2). 5 yanlış denemeden sonra bağlantı kilitlenir.', open: 'Aç', code: 'Kod', note: 'Dosyaların şifresi yalnızca tarayıcınızda çözülür. Ne AppBüro ne de sunucu bunları okuyabilir.',
      incomplete: 'Bağlantı eksik. Lütfen bağlantının tamamını açın.', fmt: 'Lütfen kodu aldığınız şekilde girin (8 karakter, ör. K7M4-9PX2).', loading: 'Yükleniyor …', invalid: 'Bağlantı geçersiz.', db: 'Sunucuya şu anda ulaşılamıyor. Lütfen daha sonra tekrar deneyin.', revoked: 'Bu bağlantı kilitlendi veya mevcut değil.', expired: 'Bu bağlantının süresi doldu.', locked: 'Çok fazla yanlış kod – bu bağlantı artık kilitli. Lütfen gönderenden yeni bir bağlantı isteyin.', wrong1: 'Kod yanlış. 1 deneme hakkınız kaldı, sonra bağlantı kilitlenir.', wrongN: 'Kod yanlış. {n} deneme hakkınız kaldı.', missing: 'Dosya bulunamadı.', bad: 'Kod yanlış. Lütfen tekrar deneyin.', gone: 'Bağlantı artık geçerli değil.', ready: 'Belgeler hazır', one: '1 belge', many: '{n} belge', until: 'Bağlantı {d} tarihine kadar geçerli', dl: 'İndir: {f}', err: 'Yükleme hatası. Lütfen daha sonra tekrar deneyin.' },
    pl: { title: 'AppBüro – Pobierz dokumenty', h: 'Pobierz dokumenty', intro: 'Te dokumenty udostępniono Panu/Pani w formie zaszyfrowanej. Proszę wpisać kod otrzymany oddzielnie (np. K7M4-9PX2). Po 5 błędnych próbach link zostanie zablokowany.', open: 'Otwórz', code: 'Kod', note: 'Pliki są odszyfrowywane dopiero w Państwa przeglądarce. Ani AppBüro, ani serwer nie mogą ich odczytać.',
      incomplete: 'Link jest niepełny. Proszę otworzyć cały link.', fmt: 'Proszę wpisać kod dokładnie tak, jak został otrzymany (8 znaków, np. K7M4-9PX2).', loading: 'Wczytywanie …', invalid: 'Nieprawidłowy link.', db: 'Serwer jest obecnie niedostępny. Proszę spróbować później.', revoked: 'Ten link został zablokowany lub nie istnieje.', expired: 'Ten link wygasł.', locked: 'Zbyt wiele błędnych kodów – link jest teraz zablokowany. Proszę poprosić nadawcę o nowy link.', wrong1: 'Kod jest błędny. Pozostała 1 próba, potem link zostanie zablokowany.', wrongN: 'Kod jest błędny. Pozostałe próby: {n}.', missing: 'Nie znaleziono pliku.', bad: 'Kod jest błędny. Proszę spróbować ponownie.', gone: 'Link nie jest już ważny.', ready: 'Dokumenty gotowe', one: '1 dokument', many: 'Dokumenty: {n}', until: 'Link ważny do {d}', dl: 'Pobierz: {f}', err: 'Błąd wczytywania. Proszę spróbować później.' },
    ru: { title: 'AppBüro – Получить документы', h: 'Получить документы', intro: 'Эти документы переданы вам в зашифрованном виде. Введите код, полученный отдельно (например, K7M4-9PX2). После 5 неверных попыток ссылка будет заблокирована.', open: 'Открыть', code: 'Код', note: 'Файлы расшифровываются только в вашем браузере. Ни AppBüro, ни сервер не могут их прочитать.',
      incomplete: 'Ссылка неполная. Откройте ссылку целиком.', fmt: 'Введите код точно так, как вы его получили (8 символов, например, K7M4-9PX2).', loading: 'Загрузка …', invalid: 'Ссылка недействительна.', db: 'Сервер сейчас недоступен. Попробуйте позже.', revoked: 'Эта ссылка заблокирована или не существует.', expired: 'Срок действия ссылки истёк.', locked: 'Слишком много неверных кодов – ссылка заблокирована. Запросите у отправителя новую ссылку.', wrong1: 'Код неверный. Осталась 1 попытка, затем ссылка будет заблокирована.', wrongN: 'Код неверный. Осталось попыток: {n}.', missing: 'Файл не найден.', bad: 'Код неверный. Попробуйте ещё раз.', gone: 'Ссылка больше не действительна.', ready: 'Документы готовы', one: '1 документ', many: 'Документов: {n}', until: 'Ссылка действительна до {d}', dl: 'Скачать: {f}', err: 'Ошибка загрузки. Попробуйте позже.' },
    ar: { title: 'AppBüro – استلام المستندات', h: 'استلام المستندات', intro: 'تمت مشاركة هذه المستندات معك بشكل مشفّر. يُرجى إدخال الرمز الذي استلمته بشكل منفصل (مثلًا K7M4-9PX2). بعد 5 محاولات خاطئة يُقفل الرابط.', open: 'فتح', code: 'الرمز', note: 'لا يتم فك تشفير الملفات إلا في متصفحك. لا يستطيع AppBüro ولا الخادم قراءتها.',
      incomplete: 'الرابط غير مكتمل. يُرجى فتح الرابط كاملًا.', fmt: 'يُرجى إدخال الرمز كما استلمته تمامًا (8 أحرف، مثلًا K7M4-9PX2).', loading: 'جارٍ التحميل …', invalid: 'الرابط غير صالح.', db: 'الخادم غير متاح حاليًا. يُرجى المحاولة لاحقًا.', revoked: 'هذا الرابط مقفل أو غير موجود.', expired: 'انتهت صلاحية هذا الرابط.', locked: 'رموز خاطئة كثيرة – هذا الرابط مقفل الآن. يُرجى طلب رابط جديد من المرسل.', wrong1: 'الرمز خاطئ. بقيت محاولة واحدة، ثم يُقفل الرابط.', wrongN: 'الرمز خاطئ. المحاولات المتبقية: {n}.', missing: 'لم يتم العثور على الملف.', bad: 'الرمز خاطئ. يُرجى المحاولة مرة أخرى.', gone: 'الرابط لم يعد صالحًا.', ready: 'المستندات جاهزة', one: 'مستند واحد', many: 'عدد المستندات: {n}', until: 'الرابط صالح حتى {d}', dl: 'تنزيل: {f}', err: 'خطأ في التحميل. يُرجى المحاولة لاحقًا.' },
    ro: { title: 'AppBüro – Preluare documente', h: 'Preluare documente', intro: 'Aceste documente v-au fost partajate criptat. Vă rugăm să introduceți codul primit separat (de ex. K7M4-9PX2). După 5 încercări greșite linkul se blochează.', open: 'Deschide', code: 'Cod', note: 'Fișierele sunt decriptate doar în browserul dvs. Nici AppBüro, nici serverul nu le pot citi.',
      incomplete: 'Linkul este incomplet. Vă rugăm să deschideți linkul întreg.', fmt: 'Vă rugăm să introduceți codul exact cum l-ați primit (8 caractere, de ex. K7M4-9PX2).', loading: 'Se încarcă …', invalid: 'Link nevalid.', db: 'Serverul nu este disponibil momentan. Vă rugăm să încercați mai târziu.', revoked: 'Acest link a fost blocat sau nu există.', expired: 'Acest link a expirat.', locked: 'Prea multe coduri greșite – linkul este acum blocat. Vă rugăm să cereți expeditorului un link nou.', wrong1: 'Codul este greșit. Mai aveți 1 încercare, apoi linkul se blochează.', wrongN: 'Codul este greșit. Mai aveți {n} încercări.', missing: 'Fișierul nu a fost găsit.', bad: 'Codul este greșit. Vă rugăm să încercați din nou.', gone: 'Linkul nu mai este valabil.', ready: 'Documente pregătite', one: '1 document', many: '{n} documente', until: 'Link valabil până la {d}', dl: 'Descarcă: {f}', err: 'Eroare la încărcare. Vă rugăm să încercați mai târziu.' },
  };
  const LOC = { de: 'de-DE', tr: 'tr-TR', pl: 'pl-PL', ru: 'ru-RU', ar: 'ar', ro: 'ro-RO' };
  const want = [new URLSearchParams(location.search).get('lang')].concat(navigator.languages || [navigator.language]).filter(Boolean).map((l) => String(l).slice(0, 2).toLowerCase());
  const L = want.find((l) => TX[l]) || 'de', T = TX[L];
  const tx = (k, v) => String(T[k] || TX.de[k]).replace(/\{(\w)\}/g, (_, x) => (v && v[x] != null ? v[x] : ''));
  document.documentElement.lang = L; document.documentElement.dir = L === 'ar' ? 'rtl' : 'ltr'; document.title = tx('title');
  [['t_h', 'h'], ['t_intro', 'intro'], ['t_note', 'note'], ['go', 'open']].forEach(([id, k]) => { const el = document.getElementById(id); if (el) el.textContent = tx(k); });
  const codeEl = document.getElementById('code'); if (codeEl) codeEl.setAttribute('aria-label', tx('code'));
  let stop = false;
  const msg = document.getElementById('msg'), go = document.getElementById('go');
  const [id, secret] = (location.hash.slice(1) || '').split('.');
  const show = (t, err) => { msg.textContent = t; msg.className = err ? 'err' : 'muted'; };
  if (!id || !secret) { show(tx('incomplete'), true); go.disabled = true; return; }
  const b64u = (s) => s; // Schlüsselmaterial wird als Text verwendet (wie in der App)
  async function key(code, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(b64u(secret) + ':' + code), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }
  // Prüfwert wie in host.js: der Server zählt damit Fehlversuche (Sperre nach 5), entschlüsselt wird nur hier im Browser
  async function check(code, prefix = 'appbuero-share:') {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prefix + id + ':' + code));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  let meta = null, data = null, dataCode = '';
  document.getElementById('f').addEventListener('submit', async (e) => {
    e.preventDefault();
    // Neue Links: 8 Zeichen (z. B. K7M4-9PX2, Groß-/Kleinschreibung egal); ältere Links: 6 Ziffern
    const raw = document.getElementById('code').value.toUpperCase().replace(/[\s-]/g, '');
    const code = /^\d{6}$/.test(raw) ? raw : raw.replace(/O/g, '0').replace(/[IL]/g, '1');
    if (!/^\d{6}$/.test(code) && !/^[A-Z0-9]{8}$/.test(code)) return show(tx('fmt'), true);
    go.disabled = true; show(tx('loading'));
    try {
      if (!data || dataCode !== code) {
        data = null;
        const r = await fetch(CFG.supabaseUrl + '/functions/v1/appbuero-api?forceFunctionRegion=' + encodeURIComponent(CFG.functionRegion || 'eu-central-1') /* P1: immer Frankfurt */, { method: 'POST', headers: { 'content-type': 'application/json', apikey: CFG.supabaseAnonKey }, body: JSON.stringify({ action: 'share_get', id, check: await check(code) }) });
        meta = await r.json().catch(() => ({}));
        if (!r.ok) {
          const c = meta.code;
          show(c === 'wrong' ? (Number(meta.left) === 1 ? tx('wrong1') : tx('wrongN', { n: Number(meta.left) || 0 })) : ['invalid', 'db', 'revoked', 'expired', 'locked', 'missing'].includes(c) ? tx(c) : tx('gone'), true);
          if (c === 'locked' || c === 'revoked' || c === 'expired') { stop = true; go.disabled = true; }
          return;
        }
        dataCode = code;
        const f = await fetch(meta.url); if (!f.ok) throw new Error('download');
        data = new Uint8Array(await f.arrayBuffer());
      }
      if (data[0] !== 1) throw new Error('format');
      const salt = data.slice(1, 17), iv = data.slice(17, 29), enc = data.slice(29);
      let plain;
      try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await key(code, salt), enc); }
      catch { data = null; show(tx('bad'), true); return; }
      const name = meta.filename || 'Belege.zip';
      const url = URL.createObjectURL(new Blob([plain], { type: /\.pdf$/i.test(name) ? 'application/pdf' : /\.zip$/i.test(name) ? 'application/zip' : 'application/octet-stream' }));
      const until = meta.expires_at ? new Date(meta.expires_at).toLocaleDateString(LOC[L]) : '';
      const box = document.getElementById('box'); box.textContent = '';
      const h = document.createElement('h1'); h.textContent = tx('ready'); const pm = document.createElement('p'); pm.className = 'muted';
      pm.textContent = ((meta.count || 1) === 1 ? tx('one') : tx('many', { n: meta.count })) + (until ? ' · ' + tx('until', { d: until }) : ''); box.append(h, pm);
      const a = document.createElement('a'); a.className = 'btn'; a.href = url; a.download = name; a.textContent = tx('dl', { f: name });
      document.getElementById('box').appendChild(a); a.click();
      go.dataset.done = '1';
    } catch (err) { console.error('freigabe', err); show(tx('err'), true); }
    finally { if (!stop) go.disabled = false; }
  });
})();
