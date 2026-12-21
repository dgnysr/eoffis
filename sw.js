/* AppBüro Service Worker: tägliche Morgen-Erinnerung (Web Push), „Teilen an AppBüro“ und Start ohne Internet.
   Herztest EO-CL-30 (08.12.2026): App-Hülle (Seite, Skripte, Symbole) wird zwischengespeichert – immer zuerst aus dem Netz
   (so kommt nach jeder Veröffentlichung sofort die neue Version), nur ohne Internet aus dem Zwischenspeicher.
   Ohne Internet und ohne gespeicherte Hülle: verständliche Seite in der Sprache des Geräts statt der Browser-Fehlerseite. */
const SHELL = 'appbuero-shell-v2'; // 21.12.2026: neue Fassung (Kundentest-Fehlerliste) → alter Zwischenspeicher v1 wird beim Aktivieren gelöscht
const SHELL_RX = /^\/?(index\.html|appbuero-app\.js|host\.js|host\.css|config\.js|manifest\.webmanifest|icon[^/]*\.(svg|png)|vendor\/[^/]+\.m?js|freigabe\.(html|js)|setup\.(html|js))?$/;
async function shellPut(req, res) {
  try {
    const c = await caches.open(SHELL), u = new URL(req.url);
    // ältere Fassungen derselben Datei (anderes ?v=) entfernen
    for (const k of await c.keys()) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) await c.delete(k); }
    await c.put(req, res);
  } catch (e) { /* Speicher voll: dann eben ohne */ }
}
self.addEventListener('install', (e) => {
  self.skipWaiting();
  // Hülle gleich beim ersten Besuch sichern (die erste Seite lief noch ohne Service Worker)
  e.waitUntil((async () => {
    try {
      const base = self.registration.scope, r = await fetch(new Request(base, { cache: 'no-cache' }));
      if (!r.ok) return;
      await shellPut(new Request(base), r.clone());
      const html = await r.text();
      const urls = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => new URL(m[1], base).href).filter((u) => SHELL_RX.test(new URL(u).pathname.replace(new URL(base).pathname, '')));
      for (const u of urls) { try { const x = await fetch(u, { cache: 'no-cache' }); if (x.ok) await shellPut(new Request(u), x); } catch { /* weiter */ } }
    } catch { /* offline beim Installieren */ }
  })());
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Übergang Umbenennung (10.12.2026, entfällt mit dem Umzug auf appbuero.de): Zwischenspeicher unter dem früheren
  // App-Namen entfernen. Nur diese – auf derselben Adresse können andere Seiten eigene Zwischenspeicher haben.
  try { for (const k of await caches.keys()) if (/^eoffis-/.test(k)) await caches.delete(k); } catch { /* egal */ }
  // ältere Fassungen der App-Hülle (appbuero-shell-v1 …) entfernen
  try { for (const k of await caches.keys()) if (/^appbuero-shell-/.test(k) && k !== SHELL) await caches.delete(k); } catch { /* egal */ }
  await self.clients.claim();
})()));
const OFFLINE = {
  de: ['Keine Internetverbindung', 'AppBüro braucht für den Start einmal Internet. Bitte prüfen Sie WLAN oder mobile Daten und laden Sie die Seite neu.', 'Neu laden'],
  tr: ['İnternet bağlantısı yok', 'AppBüro’nun açılması için bir kez internet gerekir. Lütfen Wi-Fi’yi veya mobil veriyi kontrol edin ve sayfayı yeniden yükleyin.', 'Yeniden yükle'],
  pl: ['Brak połączenia z internetem', 'Do uruchomienia AppBüro potrzebny jest internet. Proszę sprawdzić Wi-Fi lub dane komórkowe i odświeżyć stronę.', 'Odśwież'],
  ru: ['Нет подключения к интернету', 'Для запуска AppBüro нужен интернет. Пожалуйста, проверьте Wi-Fi или мобильные данные и перезагрузите страницу.', 'Перезагрузить'],
  ar: ['لا يوجد اتصال بالإنترنت', 'يحتاج AppBüro إلى الإنترنت عند التشغيل. يرجى التحقق من الواي فاي أو بيانات الجوال وإعادة تحميل الصفحة.', 'إعادة التحميل'],
  ro: ['Nu există conexiune la internet', 'AppBüro are nevoie de internet la pornire. Vă rugăm verificați Wi-Fi sau datele mobile și reîncărcați pagina.', 'Reîncarcă'],
};
function offlinePage(req) {
  const al = (req.headers.get('accept-language') || '').toLowerCase();
  const l = (al.match(/^[a-z]{2}/) || ['de'])[0], T = OFFLINE[l] || OFFLINE.de;
  const html = `<!DOCTYPE html><html lang="${OFFLINE[l] ? l : 'de'}" dir="${l === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AppBüro</title>
<style>body{font-family:system-ui,sans-serif;background:#f6f7f7;color:#1d2426;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:20px;box-sizing:border-box}
main{max-width:420px;background:#fff;border-radius:16px;padding:24px;box-shadow:0 2px 12px rgba(0,0,0,.08)}b{color:#0a6b5b;font-size:1.1rem}h1{font-size:1.3rem}a{display:block;text-align:center;background:#0a6b5b;color:#fff;border-radius:12px;padding:12px;text-decoration:none;font-weight:700;margin-top:16px}</style>
</head><body><main><b>AppBüro</b><h1>${T[0]}</h1><p>${T[1]}</p><a href="./">${T[2]}</a></main></body></html>`;
  return new Response(html, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url), scope = new URL(self.registration.scope);
  if (u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname) || u.pathname.includes('/__share/')) return;
  const rel = u.pathname.slice(scope.pathname.length);
  const nav = req.mode === 'navigate';
  if (!nav && !SHELL_RX.test(rel)) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(req);
      if (r.ok && r.type === 'basic') await shellPut(nav ? new Request(scope.href + (rel && rel !== 'index.html' ? rel : '')) : req, r.clone());
      return r;
    } catch (err) {
      const c = await caches.open(SHELL);
      const key = scope.href + (rel && rel !== 'index.html' ? rel : '');
      const hit = nav ? await c.match(key, { ignoreSearch: true }) : (await c.match(req)) || (await c.match(req, { ignoreSearch: true }));
      if (hit) return hit;
      if (nav) return offlinePage(req);
      throw err;
    }
  })());
});
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'AppBüro', {
    body: d.body || '', icon: 'icon.svg', badge: 'icon.svg', tag: d.tag || 'appbuero-morgen', renotify: true, lang: d.lang || 'de', data: { url: d.url || './' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
      // Nachricht mit Ziel (z. B. Abo-Seite): geöffnete App dorthin führen
      if (/[?&]abo=1/.test(url) && 'navigate' in c) return c.navigate(url).then((w) => (w || c).focus());
      return c.focus();
    }
    return self.clients.openWindow(url);
  }));
});
/* „Teilen an AppBüro“ (Web Share Target, manifest.webmanifest): geteilte Dateien kurz zwischenspeichern und die App öffnen.
   Nur diese eine POST-Anfrage wird abgefangen, alles andere geht unverändert ins Netz. */
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || u.origin !== self.location.origin || u.searchParams.get('share') !== '1') return;
  e.respondWith((async () => {
    try {
      const form = await e.request.formData();
      const files = form.getAll('files').filter((f) => f && typeof f === 'object' && f.size > 0).slice(0, 20);
      await caches.delete('appbuero-share');
      const c = await caches.open('appbuero-share');
      let i = 0;
      for (const f of files) {
        await c.put(new Request(new URL('__share/' + i++, self.registration.scope).href),
          new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'Geteilt') } }));
      }
    } catch (err) { /* App meldet „keine Datei“ */ }
    return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
  })());
});
