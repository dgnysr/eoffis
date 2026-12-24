/* ===== Blindtest 06./07.12.2026: alle Funde behoben (Dogan: „keine bekannte Lücke stehen lassen“) =====
   EO-BT-05 Doppelklick-Schutz für alle Knöpfe · EO-BT-08 verständliche Hinweise in Formularen · EO-BT-09 Hinweis Sonntag/Feiertag
   EO-BT-12 Browser-/Handy-„Zurück“ bleibt in der App · Lesemodus: Formulare gar nicht erst öffnen · Texte in allen 6 Sprachen */
const LU_TEXT = {
  de: { stReqUntil: 'Anfrage eingegangen – Sie können AppBüro bis {{date}} weiter voll nutzen. Wir melden uns.', page1: '1 Seite', stReq: 'Anfrage eingegangen – Sie können AppBüro weiter voll nutzen. Wir melden uns.', stTrialN: 'Kostenloser Test · noch {{n}} Tage (bis {{date}})', stTrial1: 'Kostenloser Test · noch 1 Tag (bis {{date}})',
    pickFirst: 'Bitte wählen Sie zuerst „Start“ oder „Komplett“.', amountBad: 'Bitte einen gültigen Betrag eingeben, z. B. 1.299,00.', qtyBad: 'Bitte eine Anzahl von 1 bis 9999 eingeben.',
    nameMiss: 'Bitte eine Bezeichnung eingeben.', timeBad: 'Bitte die Uhrzeit als HH:MM eingeben (00:00 bis 23:59).',
    wk: 'Der {{date}} ist {{what}}. Oft gilt dann der nächste Werktag: {{next}}. AppBüro erinnert Sie am eingegebenen Tag.', sun: 'ein Sonntag', sat: 'ein Samstag', hol: 'ein Feiertag',
    blank: 'Die Seite ist leer. Bitte noch einmal scannen oder den Text erneut einfügen.' },
  tr: { stReqUntil: 'Talebiniz alındı – AppBüro’yu {{date}} tarihine kadar tam olarak kullanmaya devam edebilirsiniz. Size döneceğiz.', page1: '1 sayfa', stReq: 'Talebiniz alındı – AppBüro’yu tam olarak kullanmaya devam edebilirsiniz. Size döneceğiz.', stTrialN: 'Ücretsiz deneme · {{n}} gün kaldı ({{date}} tarihine kadar)', stTrial1: 'Ücretsiz deneme · 1 gün kaldı ({{date}} tarihine kadar)',
    pickFirst: 'Lütfen önce „Start“ veya „Komplett“ seçin.', amountBad: 'Lütfen geçerli bir tutar girin, ör. 1.299,00.', qtyBad: 'Lütfen 1 ile 9999 arasında bir adet girin.',
    nameMiss: 'Lütfen bir ad girin.', timeBad: 'Lütfen saati SS:DD olarak girin (00:00 ile 23:59 arası).',
    wk: '{{date}} {{what}}. Genellikle bir sonraki iş günü geçerlidir: {{next}}. AppBüro size girilen günde hatırlatır.', sun: 'bir pazar günü', sat: 'bir cumartesi günü', hol: 'resmî tatil',
    blank: 'Sayfa boş. Lütfen tekrar tarayın veya metni yeniden yapıştırın.' },
  pl: { stReqUntil: 'Zapytanie dotarło – do {{date}} można dalej w pełni korzystać z AppBüro. Odezwiemy się.', page1: '1 strona', stReq: 'Zapytanie dotarło – można dalej w pełni korzystać z AppBüro. Odezwiemy się.', stTrialN: 'Bezpłatny test · zostało dni: {{n}} (do {{date}})', stTrial1: 'Bezpłatny test · został 1 dzień (do {{date}})',
    pickFirst: 'Proszę najpierw wybrać „Start“ lub „Komplett“.', amountBad: 'Proszę podać prawidłową kwotę, np. 1.299,00.', qtyBad: 'Proszę podać liczbę od 1 do 9999.',
    nameMiss: 'Proszę podać nazwę.', timeBad: 'Proszę podać godzinę w formacie GG:MM (00:00 do 23:59).',
    wk: '{{date}} to {{what}}. Często obowiązuje wtedy następny dzień roboczy: {{next}}. AppBüro przypomni w podanym dniu.', sun: 'niedziela', sat: 'sobota', hol: 'dzień świąteczny',
    blank: 'Strona jest pusta. Proszę zeskanować ponownie lub wkleić tekst jeszcze raz.' },
  ru: { stReqUntil: 'Запрос получен – до {{date}} вы можете и дальше полностью пользоваться AppBüro. Мы свяжемся с вами.', page1: '1 страница', stReq: 'Запрос получен – вы можете и дальше полностью пользоваться AppBüro. Мы свяжемся с вами.', stTrialN: 'Бесплатный тест · осталось дней: {{n}} (до {{date}})', stTrial1: 'Бесплатный тест · остался 1 день (до {{date}})',
    pickFirst: 'Пожалуйста, сначала выберите «Start» или «Komplett».', amountBad: 'Пожалуйста, введите правильную сумму, напр. 1.299,00.', qtyBad: 'Пожалуйста, введите количество от 1 до 9999.',
    nameMiss: 'Пожалуйста, введите название.', timeBad: 'Пожалуйста, введите время в формате ЧЧ:ММ (от 00:00 до 23:59).',
    wk: '{{date}} – {{what}}. Часто тогда действует следующий рабочий день: {{next}}. AppBüro напомнит вам в указанный день.', sun: 'воскресенье', sat: 'суббота', hol: 'праздничный день',
    blank: 'Страница пустая. Пожалуйста, отсканируйте ещё раз или вставьте текст заново.' },
  ar: { stReqUntil: 'وصل طلبك – يمكنك متابعة استخدام AppBüro بالكامل حتى {{date}}. سنتواصل معك.', page1: 'صفحة واحدة', stReq: 'وصل طلبك – يمكنك متابعة استخدام AppBüro بالكامل. سنتواصل معك.', stTrialN: 'تجربة مجانية · الأيام المتبقية: {{n}} (حتى {{date}})', stTrial1: 'تجربة مجانية · باقٍ يوم واحد (حتى {{date}})',
    pickFirst: 'يرجى اختيار «Start» أو «Komplett» أولًا.', amountBad: 'يرجى إدخال مبلغ صحيح، مثل 1.299,00.', qtyBad: 'يرجى إدخال عدد من 1 إلى 9999.',
    nameMiss: 'يرجى إدخال اسم.', timeBad: 'يرجى إدخال الوقت بصيغة HH:MM (من 00:00 إلى 23:59).',
    wk: '{{date}} هو {{what}}. غالبًا يسري حينها يوم العمل التالي: {{next}}. يذكّرك AppBüro في اليوم المُدخل.', sun: 'يوم أحد', sat: 'يوم سبت', hol: 'يوم عطلة رسمية',
    blank: 'الصفحة فارغة. يرجى المسح مرة أخرى أو لصق النص من جديد.' },
  ro: { stReqUntil: 'Cererea a fost primită – puteți folosi AppBüro complet până la {{date}}. Revenim în curând.', page1: '1 pagină', stReq: 'Cererea a fost primită – puteți folosi AppBüro în continuare complet. Revenim în curând.', stTrialN: 'Test gratuit · zile rămase: {{n}} (până la {{date}})', stTrial1: 'Test gratuit · mai este 1 zi (până la {{date}})',
    pickFirst: 'Vă rugăm să alegeți mai întâi „Start“ sau „Komplett“.', amountBad: 'Vă rugăm introduceți o sumă validă, de ex. 1.299,00.', qtyBad: 'Vă rugăm introduceți o cantitate între 1 și 9999.',
    nameMiss: 'Vă rugăm introduceți o denumire.', timeBad: 'Vă rugăm introduceți ora ca HH:MM (00:00 până la 23:59).',
    wk: '{{date}} este {{what}}. Adesea se aplică atunci următoarea zi lucrătoare: {{next}}. AppBüro vă amintește în ziua introdusă.', sun: 'o duminică', sat: 'o sâmbătă', hol: 'o zi de sărbătoare',
    blank: 'Pagina este goală. Vă rugăm scanați din nou sau lipiți textul încă o dată.' },
};
for (const l of Object.keys(LU_TEXT)) {
  I18N[l] = I18N[l] || {}; const L = LU_TEXT[l];
  I18N[l].lu = Object.assign({}, I18N[l].lu || {}, L);
  I18N[l].tasks = Object.assign({}, I18N[l].tasks || {}, { nameMiss: L.nameMiss, timeBad: L.timeBad });
  I18N[l].blank = Object.assign({}, I18N[l].blank || {}, { scan: L.blank });
}
// Deutsch: „Testzugang“ statt „Demo“ (Wortwahl Soll-Beschreibung)
I18N.de.web.demoLeave = 'Testzugang verlassen';

/* ---------- Hinweis direkt am Feld (statt kurzer Einblendung, die man übersieht) ---------- */
function fieldErr(id, msg) {
  const el = document.getElementById(id);
  document.querySelectorAll('.lu-err').forEach((x) => x.remove());
  if (el) {
    el.setAttribute('aria-invalid', 'true');
    const p = document.createElement('p'); p.className = 'small lu-err'; p.setAttribute('role', 'alert'); p.textContent = msg; p.style.color = 'var(--stamp)'; p.style.margin = '4px 0 8px';
    (el.closest('label') || el).insertAdjacentElement('afterend', p);
    el.focus();
    el.addEventListener('input', () => { el.removeAttribute('aria-invalid'); p.remove(); }, { once: true });
  }
  toast(msg);
}

/* ---------- Fristen am Sonntag/Feiertag (Dogan 07.12.: Datum bleibt, Hinweis auf nächsten Werktag) ---------- */
function wkText(iso) {
  const d = fromISO(iso), w = d.getDay(), what = holidays(d.getFullYear()).has(iso) ? t('lu.hol') : w === 0 ? t('lu.sun') : t('lu.sat');
  return t('lu.wk', { date: fmtDate(iso), what, next: fmtDate(shiftWork(iso)) });
}
function wkHint(iso) {
  const bad = iso && /^\d{4}-\d\d-\d\d$/.test(iso) && !isWorkday(iso);
  return `<p class="small banner" id="wkHint" role="status" ${bad ? '' : 'hidden'}>${bad ? esc(wkText(iso)) : ''}</p>`;
}
// F-14 (24.12.2026): Der Hinweis schob beim Verlassen des Feldes alles nach unten – der Klick auf „Speichern“ oder „Monatlich“ ging daneben.
// Jetzt erscheint er schon beim Tippen, sobald das Datum vollständig ist; während Maus/Finger gedrückt ist, ändert sich nichts.
let WK_DOWN = false;
const wkShow = () => { const f = $('#t_due'), h = $('#wkHint'); if (!f || !h) return; const n = wkHint(parseDate(f.value)); if (h.outerHTML !== n) h.outerHTML = n; };
document.addEventListener('pointerdown', () => { WK_DOWN = true; }, true);
for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, () => { if (WK_DOWN) { WK_DOWN = false; setTimeout(wkShow, 60); } }, true);
document.addEventListener('input', (e) => { if (e.target && e.target.id === 't_due' && /^\s*(\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}-\d\d-\d\d)?\s*$/.test(e.target.value)) wkShow(); });
document.addEventListener('change', (e) => { if (e.target && e.target.id === 't_due' && !WK_DOWN) wkShow(); });

/* ---------- EO-BT-05: jeder Knopf löst genau eine Aktion aus ---------- */
// 1) Läuft eine Aktion (guard), wird derselbe Knopf bis zum Ende gesperrt. 2) Zweiter Klick auf denselben Anlegen-/Speichern-/Senden-Knopf innerhalb 0,6 s ohne neue Eingabe zählt nicht.
// Zeitsperre nur für Knöpfe, die etwas anlegen, speichern oder senden (Öffnen/Schließen/Löschen-Rückfragen bleiben frei)
const LU_TIMED = /save|send|add|make|create|finish|take|import|transfer|abo|request|apply|submit/i;
const LU_BUSY = new Set(); let LU_CLICK = null, LU_INP = 0;
// Wurde dazwischen etwas eingegeben (z. B. E-Mail korrigiert), zählt der neue Klick immer
document.addEventListener('input', () => { LU_INP = Date.now(); }, true);
document.addEventListener('change', () => { LU_INP = Date.now(); }, true);
document.addEventListener('click', (e) => {
  LU_CLICK = null;
  const a = e.target && e.target.closest && e.target.closest('[data-a]');
  if (!a || /^(INPUT|SELECT|TEXTAREA|LABEL|DETAILS|SUMMARY)$/.test(a.tagName)) return;
  const k = a.dataset.a + '|' + (a.dataset.v || '') + '|' + (a.dataset.id || '') + '|' + (a.dataset.i || '');
  const now = Date.now();
  if (LU_BUSY.has(k) || (a._luT && now - a._luT < 600 && LU_INP < a._luT && LU_TIMED.test(a.dataset.a) && !/del|share|cancel|close/i.test(a.dataset.a))) { e.stopImmediatePropagation(); e.preventDefault(); return; }
  a._luT = now; LU_CLICK = { k, a };
  setTimeout(() => { if (LU_CLICK && LU_CLICK.k === k) LU_CLICK = null; }, 0);
}, true);
{
  const orig = guard;
  guard = async function (fn) {
    const c = LU_CLICK; LU_CLICK = null;
    if (c) { if (LU_BUSY.has(c.k)) return; LU_BUSY.add(c.k); c.a.setAttribute('aria-busy', 'true'); }
    try { return await orig.call(this, fn); } finally { if (c) { LU_BUSY.delete(c.k); c.a.removeAttribute('aria-busy'); } }
  };
}

/* ---------- Lesemodus: Formulare für Neues gar nicht erst öffnen (Blindtest: Nutzer tippten umsonst) ---------- */
document.addEventListener('click', (e) => {
  if (typeof ktoRO !== 'function' || !ktoRO()) return;
  const g = e.target.closest && e.target.closest('[data-go="task"][data-id="new"],[data-a="baAssetNew"],[data-go="erech"],[data-go="invbulk"],[data-go="dutadd"],[data-a="baDwStart"],[data-a="baDwReview"],[data-a="voiceOpen"],[data-a="vdOpen"],[data-a="baDuScan"],[data-a="baDuPick"],[data-a="baDuDone"],[data-a="replyGo"]');
  if (g) { e.preventDefault(); e.stopImmediatePropagation(); ktoBlocked('read_only'); }
}, true);

/* ---------- EO-BT-12: Browser-/Handy-„Zurück“ führt innerhalb der App zurück, statt die Seite zu verlassen ---------- */
let LU_HIST = false;
const luArm = () => { if (LU_HIST || !S.loaded) return; try { history.pushState({ appbuero: 1 }, ''); LU_HIST = true; } catch { /* egal */ } };
{
  const orig = go;
  go = function () { const r = orig.apply(this, arguments); if (S.view !== 'home' || S.stack.length) luArm(); return r; };
}
window.addEventListener('popstate', () => {
  if (!LU_HIST) return;
  LU_HIST = false;
  if ($('#layer') && $('#layer').innerHTML) { $('#layer').innerHTML = ''; luArm(); return; }
  if (S.stack.length) back(); else if (S.view !== 'home') { S.view = 'home'; S.params = {}; render(); }
  if (S.view !== 'home' || S.stack.length) luArm();
});
