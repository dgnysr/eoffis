// „Teilen an AppBüro“: Service Worker (sw.js) in Node mit nachgebildetem self/caches – POST mit Dateien → Zwischenspeicher + Weiterleitung.
const fs = require('fs'), path = require('path');
let failed = 0; const ok = (c, m) => { if (c) console.log('PASS ' + m); else { failed++; console.log('FAIL ' + m); } };
const store = new Map();
const caches = { open: async (n) => { if (!store.has(n)) store.set(n, new Map()); const m = store.get(n); return { put: async (req, res) => m.set(typeof req === 'string' ? req : req.url, res), keys: async () => [...m.keys()] }; }, delete: async (n) => store.delete(n) };
const handlers = {};
const self = { addEventListener: (t, f) => { handlers[t] = f; }, location: new URL('https://dgnysr.github.io/eoffis/sw.js'), registration: { scope: 'https://dgnysr.github.io/eoffis/' }, skipWaiting() {}, clients: {} };
new Function('self', 'caches', fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'))(self, caches);
(async () => {
  const fire = (req) => { let p = null; handlers.fetch({ request: req, respondWith: (x) => { p = x; } }); return p; };
  const fd = new FormData();
  fd.append('files', new File([new Uint8Array([1, 2, 3])], 'Rechnung März.pdf', { type: 'application/pdf' }));
  fd.append('files', new File([new Uint8Array([9])], 'foto.jpg', { type: 'image/jpeg' }));
  fd.append('files', new File([], 'leer.jpg', { type: 'image/jpeg' }));
  const res = await fire(new Request('https://dgnysr.github.io/eoffis/?share=1', { method: 'POST', body: fd }));
  ok(res && res.status === 303 && res.headers.get('location') === 'https://dgnysr.github.io/eoffis/?shared=1', 'Weiterleitung 303 auf ?shared=1');
  const m = store.get('appbuero-share');
  ok(m && m.size === 2, 'zwei Dateien gespeichert, leere verworfen');
  const first = m && m.get('https://dgnysr.github.io/eoffis/__share/0');
  ok(first && decodeURIComponent(first.headers.get('x-name')) === 'Rechnung März.pdf' && first.headers.get('content-type') === 'application/pdf', 'Name mit Umlaut und Typ bleiben erhalten');
  ok(fire(new Request('https://dgnysr.github.io/eoffis/index.html')) === null, 'normale Anfragen werden nicht abgefangen');
  ok(fire(new Request('https://andere.example/?share=1', { method: 'POST', body: 'x' })) === null, 'fremde Adressen werden nicht abgefangen');
  const bad = await fire(new Request('https://dgnysr.github.io/eoffis/?share=1', { method: 'POST', body: 'kaputt', headers: { 'content-type': 'multipart/form-data; boundary=x' } }));
  ok(bad && bad.status === 303, 'kaputte Anfrage → trotzdem Weiterleitung, kein Absturz');
  const man = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.webmanifest'), 'utf8'));
  ok(man.share_target && man.share_target.method === 'POST' && man.share_target.action === './?share=1' && man.share_target.params.files[0].name === 'files', 'Manifest: share_target passt zum Service Worker');
  process.exit(failed ? 1 : 0);
})();
