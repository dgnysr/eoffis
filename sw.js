/* eOffis Service Worker: zeigt die tägliche Morgen-Erinnerung an (Web Push). Bewusst ohne Offline-Zwischenspeicher,
   damit nach jeder Veröffentlichung sofort die neue Version geladen wird. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'eOffis', {
    body: d.body || '', icon: 'icon.svg', badge: 'icon.svg', tag: d.tag || 'eoffis-morgen', renotify: true, lang: d.lang || 'de', data: { url: d.url || './' },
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
/* „Teilen an eOffis“ (Web Share Target, manifest.webmanifest): geteilte Dateien kurz zwischenspeichern und die App öffnen.
   Nur diese eine POST-Anfrage wird abgefangen, alles andere geht unverändert ins Netz. */
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || u.origin !== self.location.origin || u.searchParams.get('share') !== '1') return;
  e.respondWith((async () => {
    try {
      const form = await e.request.formData();
      const files = form.getAll('files').filter((f) => f && typeof f === 'object' && f.size > 0).slice(0, 20);
      await caches.delete('eoffis-share');
      const c = await caches.open('eoffis-share');
      let i = 0;
      for (const f of files) {
        await c.put(new Request(new URL('__share/' + i++, self.registration.scope).href),
          new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'Geteilt') } }));
      }
    } catch (err) { /* App meldet „keine Datei“ */ }
    return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
  })());
});
