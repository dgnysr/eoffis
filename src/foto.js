
/* =================== Fotoqualität (Foto-Härtetest 07.12.2026) ===================
   Kunden fotografieren Briefe oft schlecht: dunkel, verwackelt, mit Schatten, Blitz-Spiegelung oder viel zu klein.
   1) fotoQuality(canvas) prüft beim Aufnehmen ohne KI, ob ein Foto voraussichtlich nicht sicher lesbar ist → freundlicher Hinweis
      auf der Scan-Seite mit „Neu aufnehmen“ (Weitermachen bleibt möglich).
   2) fotoEnhance(canvas) gleicht vor dem Senden an die KI Schatten und Dunkelheit aus (Papier wird gleichmäßig hell, Schrift bleibt dunkel).
      Gespeichert bleibt immer das unveränderte Foto; nur die Kopie für die KI wird aufbereitet. */
const FOTO = { maxSide: 1000, dark: 120, glareHot: 252, glareGap: 30, small: 700, blur: 0.40 };
function fotoGray(canvas, maxSide) {
  const s = Math.min(1, maxSide / Math.max(canvas.width, canvas.height, 1));
  const w = Math.max(1, Math.round(canvas.width * s)), h = Math.max(1, Math.round(canvas.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(canvas, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, out = new Float32Array(w * h);
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return { L: out, w, h };
}
/** Helligkeit des Papiers je Feld (90. Perzentil – Schrift ist dunkel, Papier hell), geglättet. Raster n×m. */
function fotoBackground(L, w, h, cells, passes = 2) {
  const bw = Math.max(4, Math.ceil(w / cells)), bh = Math.max(4, Math.ceil(h / Math.round(cells * h / w || 1)));
  const nx = Math.ceil(w / bw), ny = Math.ceil(h / bh), bg = new Float32Array(nx * ny), hist = new Uint32Array(256);
  for (let by = 0; by < ny; by++) for (let bx = 0; bx < nx; bx++) {
    hist.fill(0); let n = 0;
    for (let y = by * bh; y < Math.min(h, (by + 1) * bh); y++) for (let x = bx * bw; x < Math.min(w, (bx + 1) * bw); x++) { hist[L[y * w + x] | 0]++; n++; }
    let k = 0, acc = 0; const want = n * 0.9; while (k < 255 && acc + hist[k] < want) acc += hist[k++];
    bg[by * nx + bx] = k;
  }
  // 3×3 glätten (einzelne Felder mit großem Bild/Logo nicht überbewerten)
  for (let r = 0; r < passes; r++) {
    const src = bg.slice();
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      let s = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < nx && yy < ny) { s += src[yy * nx + xx]; c++; } }
      bg[y * nx + x] = s / c;
    }
  }
  return { bg, nx, ny, bw, bh };
}
function fotoPct(arr, p) { const a = Array.from(arr).sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.max(0, Math.floor(p * (a.length - 1))))]; }
/** Kennzahlen eines Fotos (auch für Tests): Papierhelligkeit, Spiegelung, Schärfe, Größe */
function fotoMetrics(canvas) {
  const { L, w, h } = fotoGray(canvas, FOTO.maxSide);
  const B = fotoBackground(L, w, h, 16);
  // Papier = hellere Hälfte der Felder (Tisch/Rand zählt nicht); dunkelste 10 % der Pixel = Schrift
  const paper = fotoPct(B.bg, 0.75), hot = fotoPct(B.bg, 0.995), med = fotoPct(B.bg, 0.5);
  let hotCells = 0; for (const v of B.bg) if (v >= FOTO.glareHot) hotCells++;
  // Schärfe: wie steil sind die Kanten (99,5. Perzentil des Helligkeitsgefälles) im Verhältnis zum Kontrast Papier↔Schrift
  const grad = new Float32Array(Math.max(1, (w - 2) * (h - 2))); let gi = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; grad[gi++] = Math.max(Math.abs(L[i + 1] - L[i - 1]), Math.abs(L[i + w] - L[i - w])) / 2; }
  const sample = new Float32Array(Math.min(gi, 60000)); const step = gi / sample.length;
  for (let k = 0; k < sample.length; k++) sample[k] = grad[Math.floor(k * step)];
  const lsample = new Float32Array(Math.min(L.length, 60000)); const ls = L.length / lsample.length;
  for (let k = 0; k < lsample.length; k++) lsample[k] = L[Math.floor(k * ls)];
  const ink = fotoPct(lsample, 0.01), contrast = Math.max(1, paper - ink);
  const sharp = fotoPct(sample, 0.995) / contrast;
  return { paper, med, hot, hotCells, ink, contrast, sharp, minSide: Math.min(canvas.width, canvas.height) };
}
/** null = Foto in Ordnung, sonst Grund: small | dark | glare | blur (der wichtigste zuerst) */
function fotoQuality(canvas) {
  try {
    if (!canvas || canvas.width < 2 || canvas.height < 2) return null;
    const m = fotoMetrics(canvas);
    if (m.minSide < FOTO.small) return 'small';
    if (m.paper < FOTO.dark) return 'dark';
    // Spiegelung: ein überstrahlter Fleck (weiß, ohne Schrift), deutlich heller als das übrige Papier
    if (m.hot >= FOTO.glareHot && m.hot - m.med >= FOTO.glareGap && m.hotCells >= 2) return 'glare';
    if (m.contrast > 40 && m.sharp < FOTO.blur) return 'blur';
    return null;
  } catch (e) { console.warn(e); return null; }
}
/** Kopie für die KI: Schatten/Dunkelheit ausgleichen (Teilen durch die geschätzte Papierhelligkeit), dann Kontrast strecken */
function fotoEnhance(canvas) {
  const w = canvas.width, h = canvas.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(canvas, 0, 0);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  const sm = fotoGray(canvas, 800), B = fotoBackground(sm.L, sm.w, sm.h, 56, 1);
  const sx = sm.w / w, sy = sm.h / h;
  const bgAt = (x, y) => { // bilinear im Feldraster
    const fx = Math.min(B.nx - 1, Math.max(0, (x * sx) / B.bw - 0.5)), fy = Math.min(B.ny - 1, Math.max(0, (y * sy) / B.bh - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(B.nx - 1, x0 + 1), y1 = Math.min(B.ny - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
    const a = B.bg[y0 * B.nx + x0], b = B.bg[y0 * B.nx + x1], cc = B.bg[y1 * B.nx + x0], dd = B.bg[y1 * B.nx + x1];
    return (a * (1 - ax) + b * ax) * (1 - ay) + (cc * (1 - ax) + dd * ax) * ay;
  };
  const hist = new Uint32Array(256);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, k = Math.min(3.2, Math.max(0.95, 242 / Math.max(35, bgAt(x, y))));
      const r = Math.min(255, d[i] * k), gg = Math.min(255, d[i + 1] * k), b = Math.min(255, d[i + 2] * k);
      d[i] = r; d[i + 1] = gg; d[i + 2] = b;
      hist[(0.299 * r + 0.587 * gg + 0.114 * b) | 0]++;
    }
  }
  // Schwarzpunkt: dunkelstes 0,5 % → schwarz (bei aufgehellten Fotos ist die Schrift sonst grau)
  let acc = 0, bp = 0; const want = w * h * 0.005; while (bp < 200 && acc + hist[bp] < want) acc += hist[bp++];
  if (bp > 25) { const f = 255 / (250 - bp); for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = Math.max(0, Math.min(255, (d[i + j] - bp) * f)); }
  g.putImageData(img, 0, 0);
  return c;
}
/** Seite (gespeichertes JPEG) → aufbereitete JPEG-Kopie als Blob für die KI; bei Fehlern die unveränderte Seite */
async function fotoForAi(dataUrl) {
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
    return dataUrlToBlob(fotoEnhance(c).toDataURL('image/jpeg', 0.85));
  } catch (e) { console.warn(e); return dataUrlToBlob(dataUrl); }
}

/* ---------- Hinweise im bestehenden Scan-Ablauf und am Beleg (keine neue Oberfläche) ---------- */
const FOTO_TEXT = {
  de: { tip: 'Für ein genaues Ergebnis: Brief flach hinlegen, bei gutem Licht ohne Blitz, ganzes Blatt im Bild, Handy ruhig halten.', q_small: 'Das Bild ist sehr klein. Gehen Sie näher an das Blatt heran oder senden Sie das Foto in voller Größe.', q_dark: 'Das Foto ist sehr dunkel. Für ein sicheres Ergebnis bitte bei mehr Licht neu aufnehmen.', q_glare: 'Eine Lichtspiegelung verdeckt einen Teil des Blatts. Bitte ohne Blitz und leicht schräg neu aufnehmen.', q_blur: 'Das Foto ist unscharf. Bitte das Handy ruhig halten und neu aufnehmen.', q_page: 'Seite {{n}}:', retake: 'Neu aufnehmen', anyway: 'Sie können auch so weitermachen. Bitte prüfen Sie dann Beträge und Fristen besonders genau.', docHint: 'Nicht alles war sicher lesbar: {{what}} Bitte prüfen Sie die Angaben mit dem Brief oder fotografieren Sie ihn noch einmal (gutes Licht, ohne Blitz, ganzes Blatt im Bild).', docHintPoor: 'Das Foto ist kaum lesbar. Die erkannten Angaben können falsch oder unvollständig sein. Bitte fotografieren Sie den Brief noch einmal (gutes Licht, ohne Blitz, ganzes Blatt im Bild).', docRetake: 'Neu fotografieren', forDoc: 'Neues Foto für „{{title}}“. Das bisherige Foto wird ersetzt und der Brief neu ausgewertet.', cancel: 'Abbrechen', replaced: 'Foto ersetzt' },
  tr: { tip: 'Doğru sonuç için: Mektubu düz bir yere koyun, flaşsız ve iyi ışıkta, kâğıdın tamamı görüntüde olsun, telefonu sabit tutun.', q_small: 'Görüntü çok küçük. Kâğıda daha yaklaşın veya fotoğrafı tam boyutta gönderin.', q_dark: 'Fotoğraf çok karanlık. Güvenilir bir sonuç için lütfen daha fazla ışıkta yeniden çekin.', q_glare: 'Bir ışık yansıması kâğıdın bir kısmını kapatıyor. Lütfen flaşsız ve hafif eğik açıyla yeniden çekin.', q_blur: 'Fotoğraf bulanık. Lütfen telefonu sabit tutup yeniden çekin.', q_page: 'Sayfa {{n}}:', retake: 'Yeniden çek', anyway: 'Böyle de devam edebilirsiniz. O zaman tutarları ve süreleri özellikle dikkatli kontrol edin.', docHint: 'Her şey güvenle okunamadı: {{what}} Lütfen bilgileri mektupla karşılaştırın veya mektubun fotoğrafını yeniden çekin (iyi ışık, flaşsız, kâğıdın tamamı görüntüde).', docHintPoor: 'Fotoğraf neredeyse okunamıyor. Tanınan bilgiler yanlış veya eksik olabilir. Lütfen mektubun fotoğrafını yeniden çekin (iyi ışık, flaşsız, kâğıdın tamamı görüntüde).', docRetake: 'Yeniden fotoğrafla', forDoc: '„{{title}}“ için yeni fotoğraf. Önceki fotoğraf değiştirilir ve mektup yeniden değerlendirilir.', cancel: 'İptal', replaced: 'Fotoğraf değiştirildi' },
  pl: { tip: 'Aby wynik był dokładny: położyć list płasko, przy dobrym świetle bez lampy błyskowej, cała kartka w kadrze, telefon trzymać nieruchomo.', q_small: 'Obraz jest bardzo mały. Proszę podejść bliżej do kartki lub wysłać zdjęcie w pełnym rozmiarze.', q_dark: 'Zdjęcie jest bardzo ciemne. Aby uzyskać pewny wynik, proszę zrobić je ponownie przy lepszym świetle.', q_glare: 'Odblask światła zasłania część kartki. Proszę zrobić zdjęcie ponownie bez lampy błyskowej i lekko pod kątem.', q_blur: 'Zdjęcie jest nieostre. Proszę trzymać telefon nieruchomo i zrobić zdjęcie ponownie.', q_page: 'Strona {{n}}:', retake: 'Zrób ponownie', anyway: 'Można też kontynuować. Wtedy proszę szczególnie dokładnie sprawdzić kwoty i terminy.', docHint: 'Nie wszystko udało się pewnie odczytać: {{what}} Proszę sprawdzić dane z listem lub sfotografować go ponownie (dobre światło, bez lampy błyskowej, cała kartka w kadrze).', docHintPoor: 'Zdjęcie jest prawie nieczytelne. Rozpoznane dane mogą być błędne lub niepełne. Proszę sfotografować list ponownie (dobre światło, bez lampy błyskowej, cała kartka w kadrze).', docRetake: 'Sfotografuj ponownie', forDoc: 'Nowe zdjęcie dla „{{title}}“. Poprzednie zdjęcie zostanie zastąpione, a list oceniony ponownie.', cancel: 'Anuluj', replaced: 'Zdjęcie zastąpione' },
  ru: { tip: 'Для точного результата: положите письмо ровно, хороший свет без вспышки, весь лист в кадре, держите телефон неподвижно.', q_small: 'Изображение очень маленькое. Подойдите ближе к листу или отправьте фото в полном размере.', q_dark: 'Фото очень тёмное. Для надёжного результата сделайте снимок заново при лучшем освещении.', q_glare: 'Блик закрывает часть листа. Сфотографируйте заново без вспышки и слегка под углом.', q_blur: 'Фото нечёткое. Держите телефон неподвижно и сделайте снимок заново.', q_page: 'Страница {{n}}:', retake: 'Снять заново', anyway: 'Можно продолжить и так. Тогда особенно внимательно проверьте суммы и сроки.', docHint: 'Не всё удалось надёжно прочитать: {{what}} Сверьте данные с письмом или сфотографируйте его ещё раз (хороший свет, без вспышки, весь лист в кадре).', docHintPoor: 'Фото почти не читается. Распознанные данные могут быть неверными или неполными. Сфотографируйте письмо ещё раз (хороший свет, без вспышки, весь лист в кадре).', docRetake: 'Сфотографировать заново', forDoc: 'Новое фото для «{{title}}». Прежнее фото будет заменено, письмо будет обработано заново.', cancel: 'Отмена', replaced: 'Фото заменено' },
  ar: { tip: 'للحصول على نتيجة دقيقة: ضع الرسالة بشكل مستوٍ، في إضاءة جيدة بدون فلاش، الورقة كاملة في الصورة، وثبّت الهاتف.', q_small: 'الصورة صغيرة جدًا. اقترب من الورقة أو أرسل الصورة بحجمها الكامل.', q_dark: 'الصورة مظلمة جدًا. للحصول على نتيجة موثوقة يرجى التصوير من جديد في إضاءة أفضل.', q_glare: 'انعكاس الضوء يغطي جزءًا من الورقة. يرجى التصوير من جديد بدون فلاش وبزاوية مائلة قليلًا.', q_blur: 'الصورة غير واضحة. يرجى تثبيت الهاتف والتصوير من جديد.', q_page: 'الصفحة {{n}}:', retake: 'التقاط من جديد', anyway: 'يمكنك المتابعة هكذا أيضًا. في هذه الحالة تحقق من المبالغ والمواعيد بعناية خاصة.', docHint: 'لم تكن كل المعلومات مقروءة بشكل مؤكد: {{what}} يرجى مقارنة البيانات بالرسالة أو تصويرها من جديد (إضاءة جيدة، بدون فلاش، الورقة كاملة في الصورة).', docHintPoor: 'الصورة تكاد تكون غير مقروءة. قد تكون البيانات المستخرجة خاطئة أو ناقصة. يرجى تصوير الرسالة من جديد (إضاءة جيدة، بدون فلاش، الورقة كاملة في الصورة).', docRetake: 'تصوير من جديد', forDoc: 'صورة جديدة لـ „{{title}}“. سيتم استبدال الصورة السابقة وتقييم الرسالة من جديد.', cancel: 'إلغاء', replaced: 'تم استبدال الصورة' },
  ro: { tip: 'Pentru un rezultat exact: așezați scrisoarea plat, la lumină bună fără blitz, toată foaia în imagine, țineți telefonul nemișcat.', q_small: 'Imaginea este foarte mică. Apropiați-vă de foaie sau trimiteți fotografia la dimensiune completă.', q_dark: 'Fotografia este foarte întunecată. Pentru un rezultat sigur, refaceți-o la mai multă lumină.', q_glare: 'O reflexie de lumină acoperă o parte din foaie. Refaceți fotografia fără blitz și ușor înclinat.', q_blur: 'Fotografia este neclară. Țineți telefonul nemișcat și refaceți-o.', q_page: 'Pagina {{n}}:', retake: 'Refaceți poza', anyway: 'Puteți continua și așa. Atunci verificați cu atenție deosebită sumele și termenele.', docHint: 'Nu totul a putut fi citit sigur: {{what}} Verificați datele cu scrisoarea sau fotografiați-o din nou (lumină bună, fără blitz, toată foaia în imagine).', docHintPoor: 'Fotografia este aproape ilizibilă. Datele recunoscute pot fi greșite sau incomplete. Fotografiați scrisoarea din nou (lumină bună, fără blitz, toată foaia în imagine).', docRetake: 'Fotografiați din nou', forDoc: 'Fotografie nouă pentru „{{title}}”. Fotografia anterioară este înlocuită, iar scrisoarea este evaluată din nou.', cancel: 'Anulare', replaced: 'Fotografie înlocuită' },
};
for (const l of Object.keys(FOTO_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].foto = Object.assign({}, I18N[l].foto || {}, FOTO_TEXT[l]); }

{
  // Scan-Seite: Hinweis bei schlechtem Foto (erste betroffene Seite) mit „Neu aufnehmen“; „Neues Foto für …“ beim Ersetzen
  const scanRender = VIEWS.scan.render;
  VIEWS.scan.render = function () {
    let h = scanRender.apply(this, arguments);
    const sc = S.scan, R = S.fotoRetake && getDoc(S.fotoRetake);
    if (sc && !S.crop && !S.busy) {
      const i = sc.items.findIndex((x) => x.quality);
      if (i >= 0) {
        const q = sc.items[i].quality;
        const box = `<div class="banner warn" id="fotoQ">${sc.items.length > 1 ? esc(t('foto.q_page', { n: i + 1 })) + ' ' : ''}${esc(t('foto.q_' + q))}
          <label class="btn sm sec pick" style="width:auto;margin:8px 0 4px">${ico('camera')}${esc(t('foto.retake'))}<input id="fotoReIn" class="vh" type="file" accept="image/*" capture="environment" data-i="${i}"></label>
          <span class="small" style="display:block">${esc(t('foto.anyway'))}</span></div>`;
        h = h.replace('<button class="btn" data-a="finishAnalyze"', box + '<button class="btn" data-a="finishAnalyze"');
      }
    }
    // Foto-Tipp direkt unter „Foto aufnehmen“ (Wunsch Dogan 07.12.2026)
    h = h.replace('<p class="muted small" style="text-align:center">', `<p class="small" id="fotoTip" style="text-align:center;margin:6px 0 2px">${esc(t('foto.tip'))}</p><p class="muted small" style="text-align:center">`);
    if (R) h = `<div class="banner">${esc(t('foto.forDoc', { title: R.title }))} <button class="btn sm ghost" data-a="fotoRetakeCancel" style="width:auto;margin:6px 0 0">${esc(t('foto.cancel'))}</button></div>${h}`;
    return h;
  };
  const scanAfter = VIEWS.scan.after;
  VIEWS.scan.after = function () {
    const r = scanAfter ? scanAfter.apply(this, arguments) : undefined;
    const inp = $('#fotoReIn');
    if (inp) inp.onchange = async () => {
      const f = inp.files && inp.files[0]; const i = Number(inp.dataset.i); inp.value = '';
      if (!f) return;
      if (!IMG_KINDS.includes(await sniffKind(f))) return typeBad(f);
      const [x] = S.scan.items.splice(i, 1);
      await guard(async () => { if (x) await store.del('pages', x.id); await persistDraft(); });
      S.fotoInsertAt = i;
      try { const img = await loadImage(f); S.crop = initCrop(img, f); render(); } catch { S.fotoInsertAt = null; toast(t('web.imageFail')); render(); }
    };
    return r;
  };
  // Neu aufgenommene Seite an die Stelle der schlechten setzen
  const useCropOrig = useCrop;
  useCrop = async function () {
    const at = S.fotoInsertAt; S.fotoInsertAt = null;
    await useCropOrig.apply(this, arguments);
    if (at != null && S.scan && S.scan.items.length > 1 && at < S.scan.items.length - 1) {
      const it = S.scan.items.pop(); S.scan.items.splice(at, 0, it); await guard(persistDraft); render();
    }
  };
  // Beleg: Hinweis, wenn die KI nicht alles sicher lesen konnte
  const docRender = VIEWS.doc.render;
  VIEWS.doc.render = function () {
    const h = docRender.apply(this, arguments);
    const d = getDoc(S.params.id);
    if (!d || !(d.legibility === 'partial' || d.legibility === 'poor') || (S.docUi && S.docUi.analyzing)) return h;
    const txt = d.legibility === 'poor' ? t('foto.docHintPoor') : t('foto.docHint', { what: d.unreadable_parts || '' }).replace(/:\s+(?=\S)/, d.unreadable_parts ? ': ' : '. ');
    const box = `<div class="banner warn" id="fotoDoc">${esc(txt)}${d.page_count && !d.archived && d.file_kind !== 'xml' ? `<button class="btn sm sec" data-a="fotoRetakeDoc" style="width:auto;margin:8px 0 0">${ico('camera')}${esc(t('foto.docRetake'))}</button>` : ''}</div>`;
    return h.includes('<nav class="wsteps"') ? h.replace('<nav class="wsteps"', box + '<nav class="wsteps"') : box + h;
  };
  // „Neu fotografieren“: nächster Scan ersetzt die Seiten dieses Belegs (gleicher Beleg, keine Doppelten), dann neu auswerten
  const finishOrig = finishScan;
  finishScan = async function (mode) {
    const d = S.fotoRetake && getDoc(S.fotoRetake);
    if (!d || d.archived) { S.fotoRetake = null; return finishOrig.apply(this, arguments); }
    const items = S.scan.items;
    if (!items.length || draftProblem(items) || items.some((x) => x.kind === 'xml')) return finishOrig.apply(this, arguments);
    S.busy = t('scan.uploading'); render();
    await guard(async () => {
      let src = '';
      const old = await store.where('pages', 'docId', d.id);
      for (const [i, it] of items.entries()) { const pg = await store.one('pages', it.id); if (!pg) continue; pg.docId = d.id; pg.idx = i; src += pg.dataUrl || ''; await store.put('pages', pg); }
      for (const pg of old) await store.del('pages', pg.id);
      // automatisch angelegte, noch offene und unveränderte Fristen dieses Belegs entfernen – die neue Auswertung legt sie richtig an
      for (const k of S.tasks.filter((x) => x.document_id === d.id && x.status === 'open' && !x.notes && !x.duty_id)) { await store.del('tasks', k.id); S.tasks = S.tasks.filter((x) => x.id !== k.id); }
      await persistDoc(getDoc(d.id), { page_count: items.length, sha256: await sha256(src), sources: items.map((x) => x.name).slice(0, 60), size_bytes: Math.round(items.reduce((s, x) => s + (x.size || 0), 0)),
        analyzed_at: null, legibility: null, unreadable_parts: '' }, t('foto.replaced'));
      S.scan.items = []; await persistDraft(); S.scan = null; S.fotoRetake = null;
      S.busy = null; S.docUi = { step: 1 };
      go('doc', mode === 'save' ? { id: d.id } : { id: d.id, analyze: 1 }, { replace: true });
    });
    S.busy = null; if (S.view === 'scan') render();
  };
  const goOrig = go;
  go = function (view) { if (S.fotoRetake && view !== 'scan') S.fotoRetake = null; return goOrig.apply(this, arguments); };
}
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a]');
  if (!a || a.disabled || !/^foto/.test(a.dataset.a)) return;
  if (a.dataset.a === 'fotoRetakeCancel') { S.fotoRetake = null; return render(); }
  if (a.dataset.a === 'fotoRetakeDoc') {
    const d = getDoc(S.params.id); if (!d || d.archived) return;
    S.scan = null; S.crop = null; go('scan'); S.fotoRetake = d.id; render();
  }
});
