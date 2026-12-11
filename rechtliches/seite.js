/* Rechtliche Seiten (P2, 11.12.2026): füllt Betreiberangaben und Fassung aus config.js (legal) ein.
   So stehen Name, Anschrift usw. nur an EINER Stelle – bei Betreiberwechsel nur config.js ändern. */
(function () {
  var L = (window.APPBUERO_CONFIG || {}).legal || {}, op = L.operator || {}, pages = L.pages || {};
  document.querySelectorAll('[data-op]').forEach(function (el) {
    var k = el.getAttribute('data-op'), v = op[k];
    if (v) el.textContent = v; else if (el.hasAttribute('data-op-optional')) el.parentNode.removeChild(el.closest('[data-op-row]') || el);
  });
  var kind = document.body.getAttribute('data-kind');
  var req = (L.require || []).filter(function (r) { return r.kind === kind; })[0];
  document.querySelectorAll('[data-version]').forEach(function (el) { el.textContent = req ? req.version : el.textContent; });
  // Fußzeile mit allen Rechtstexten (Pfade relativ zu dieser Seite)
  var nav = document.querySelector('nav.recht');
  if (nav) {
    var names = { impressum: 'Impressum', datenschutz: 'Datenschutz', agb: 'AGB', avv: 'Auftragsverarbeitung (AVV)', test: 'Testvereinbarung' };
    Object.keys(names).forEach(function (k) {
      if (!pages[k]) return;
      var a = document.createElement('a'); a.href = '../' + pages[k]; a.textContent = names[k]; nav.appendChild(a);
    });
  }
})();
