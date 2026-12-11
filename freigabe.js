/* Freigabe-Link: Belege abrufen und im Browser entschlüsseln */
(function () {
  const CFG = window.APPBUERO_CONFIG || {};
  const msg = document.getElementById('msg'), go = document.getElementById('go');
  const [id, secret] = (location.hash.slice(1) || '').split('.');
  const show = (t, err) => { msg.textContent = t; msg.className = err ? 'err' : 'muted'; };
  if (!id || !secret) { show('Der Link ist unvollständig. Bitte den ganzen Link öffnen.', true); go.disabled = true; return; }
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
    if (!/^\d{6}$/.test(code) && !/^[A-Z0-9]{8}$/.test(code)) return show('Bitte den Code genau so eingeben, wie Sie ihn erhalten haben (8 Zeichen, z. B. K7M4-9PX2).', true);
    go.disabled = true; show('Wird geladen …');
    try {
      if (!data || dataCode !== code) {
        data = null;
        const r = await fetch(CFG.supabaseUrl + '/functions/v1/appbuero-api?forceFunctionRegion=' + encodeURIComponent(CFG.functionRegion || 'eu-central-1') /* P1: immer Frankfurt */, { method: 'POST', headers: { 'content-type': 'application/json', apikey: CFG.supabaseAnonKey }, body: JSON.stringify({ action: 'share_get', id, check: await check(code), check_alt: await check(code, 'eoffis-share:') /* Übergang: Links von vor der Umbenennung, bis 15.12.2026 */ }) });
        meta = await r.json().catch(() => ({}));
        if (!r.ok) { show(meta.error || 'Der Link ist nicht mehr gültig.', true); if (meta.code === 'locked' || meta.code === 'revoked' || meta.code === 'expired') go.disabled = true; return; }
        dataCode = code;
        const f = await fetch(meta.url); if (!f.ok) throw new Error('Download fehlgeschlagen');
        data = new Uint8Array(await f.arrayBuffer());
      }
      if (data[0] !== 1) throw new Error('Unbekanntes Format');
      const salt = data.slice(1, 17), iv = data.slice(17, 29), enc = data.slice(29);
      let plain;
      try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await key(code, salt), enc); }
      catch { data = null; show('Der Code ist falsch. Bitte erneut versuchen.', true); return; }
      const name = meta.filename || 'Belege.zip';
      const url = URL.createObjectURL(new Blob([plain], { type: /\.pdf$/i.test(name) ? 'application/pdf' : /\.zip$/i.test(name) ? 'application/zip' : 'application/octet-stream' }));
      const until = meta.expires_at ? new Date(meta.expires_at).toLocaleDateString('de-DE') : '';
      document.getElementById('box').innerHTML = '<h1>Belege bereit</h1><p class="muted">' + ((meta.count || 1) === 1 ? '1 Beleg' : meta.count + ' Belege') + (until ? ' · Link gültig bis ' + until : '') + '</p>';
      const a = document.createElement('a'); a.className = 'btn'; a.href = url; a.download = name; a.textContent = 'Herunterladen: ' + name;
      document.getElementById('box').appendChild(a); a.click();
      go.dataset.done = '1';
    } catch (err) { show('Fehler: ' + (err && err.message || err), true); }
    finally { if (!/gesperrt|abgelaufen/.test(msg.textContent)) go.disabled = false; }
  });
})();
