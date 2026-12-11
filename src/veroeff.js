/* =================== Veröffentlichungsreife (11.12.2026) =================== */
/* Pflichtpunkt 2 (Dogans Ja 11.12.2026): Kunden können eine einzelne Unterlage endgültig löschen (Art. 17 DSGVO).
   Gelöscht werden Dokument, alle Seitenbilder, zugehörige Fristen/Aufgaben und Antwortschreiben – im Konto und damit auf allen Geräten.
   Inventar-Einträge bleiben, verlieren nur den Verweis auf die Unterlage. Vorher Rückfrage mit Hinweis auf die Aufbewahrungspflicht. */
const VR_TEXT = {
  de: { delForever: 'Endgültig löschen',
    delConfirm: 'Diese Unterlage endgültig löschen? Gelöscht werden das Dokument, alle Seitenbilder, die zugehörigen Fristen und Antwortschreiben – im Konto und auf allen Geräten. Das lässt sich nicht rückgängig machen. Achtung: Unterlagen mit gesetzlicher Aufbewahrungspflicht (z. B. Rechnungen und Buchungsbelege 8 Jahre, Handelsbriefe 6 Jahre) dürfen Sie vor Ablauf der Frist nicht löschen – laden Sie sie im Zweifel vorher herunter. Bereits verschickte Freigabe-Links sperren Sie unter „Aktive Freigabe-Links“.',
    delRetain: 'Diese Unterlage ist archiviert und bis {{date}} aufbewahrungspflichtig.', delDone: 'Unterlage endgültig gelöscht.' },
  tr: { delForever: 'Kalıcı olarak sil',
    delConfirm: 'Bu belge kalıcı olarak silinsin mi? Belge, tüm sayfa görüntüleri, ilgili süreler ve cevap yazıları silinir – hesapta ve tüm cihazlarda. Bu işlem geri alınamaz. Dikkat: Yasal saklama yükümlülüğü olan belgeleri (ör. faturalar ve muhasebe belgeleri 8 yıl, ticari yazışmalar 6 yıl) süre dolmadan silmemelisiniz – emin değilseniz önce indirin. Gönderilmiş paylaşım linklerini „Aktif paylaşım linkleri“ altında kapatabilirsiniz.',
    delRetain: 'Bu belge arşivlenmiştir ve {{date}} tarihine kadar saklanmalıdır.', delDone: 'Belge kalıcı olarak silindi.' },
  pl: { delForever: 'Usuń na stałe',
    delConfirm: 'Usunąć ten dokument na stałe? Zostaną usunięte dokument, wszystkie obrazy stron, powiązane terminy i pisma z odpowiedzią – na koncie i na wszystkich urządzeniach. Tej operacji nie można cofnąć. Uwaga: dokumentów objętych ustawowym obowiązkiem przechowywania (np. faktury i dowody księgowe 8 lat, korespondencja handlowa 6 lat) nie wolno usuwać przed upływem terminu – w razie wątpliwości najpierw je pobierz. Wysłane już linki udostępniania można zablokować w „Aktywne linki“.',
    delRetain: 'Ten dokument jest zarchiwizowany i podlega obowiązkowi przechowywania do {{date}}.', delDone: 'Dokument usunięty na stałe.' },
  ru: { delForever: 'Удалить навсегда',
    delConfirm: 'Удалить этот документ навсегда? Будут удалены документ, все изображения страниц, связанные сроки и письма-ответы – в аккаунте и на всех устройствах. Это нельзя отменить. Внимание: документы с установленным законом сроком хранения (например, счета и бухгалтерские документы 8 лет, деловая переписка 6 лет) нельзя удалять до окончания срока – при сомнении сначала скачайте их. Уже отправленные ссылки можно заблокировать в разделе «Активные ссылки».',
    delRetain: 'Этот документ в архиве и подлежит хранению до {{date}}.', delDone: 'Документ удалён навсегда.' },
  ar: { delForever: 'حذف نهائي',
    delConfirm: 'هل تريد حذف هذا المستند نهائيًا؟ سيُحذف المستند وجميع صور الصفحات والمواعيد المرتبطة به وخطابات الرد – في الحساب وعلى جميع الأجهزة. لا يمكن التراجع عن ذلك. تنبيه: المستندات التي يلزم القانون بحفظها (مثل الفواتير ومستندات المحاسبة 8 سنوات والمراسلات التجارية 6 سنوات) لا يجوز حذفها قبل انتهاء المدة – عند الشك قم بتنزيلها أولًا. يمكنك إيقاف روابط المشاركة المرسلة مسبقًا من „روابط المشاركة النشطة“.',
    delRetain: 'هذا المستند مؤرشف ويجب حفظه حتى {{date}}.', delDone: 'تم حذف المستند نهائيًا.' },
  ro: { delForever: 'Șterge definitiv',
    delConfirm: 'Ștergeți definitiv acest document? Se șterg documentul, toate imaginile paginilor, termenele asociate și scrisorile de răspuns – în cont și pe toate dispozitivele. Acțiunea nu poate fi anulată. Atenție: documentele cu obligație legală de păstrare (de ex. facturi și documente contabile 8 ani, corespondență comercială 6 ani) nu au voie să fie șterse înainte de termen – dacă aveți dubii, descărcați-le mai întâi. Linkurile de partajare deja trimise le puteți bloca la „Linkuri active“.',
    delRetain: 'Acest document este arhivat și trebuie păstrat până la {{date}}.', delDone: 'Document șters definitiv.' },
};
if (!ICON.trash) ICON.trash = '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>';
for (const l of Object.keys(VR_TEXT)) { I18N[l] = I18N[l] || {}; I18N[l].vr = Object.assign({}, I18N[l].vr || {}, VR_TEXT[l]); }

/** Unterlage samt Seitenbildern, Fristen und Antwortschreiben löschen. Das Dokument selbst zuletzt: bricht etwas ab, bleibt es sichtbar
 *  und der Kunde kann erneut löschen – es bleiben keine unsichtbaren Reste zurück. */
async function vrDeleteDoc(d) {
  for (const pg of await store.where('pages', 'docId', d.id)) await store.del('pages', pg.id);
  for (const x of (S.tasks || []).filter((k) => k.document_id === d.id)) { await store.del('tasks', x.id); S.tasks = S.tasks.filter((k) => k.id !== x.id); }
  for (const r of (S.replies || []).filter((k) => k.docId === d.id)) { await store.del('replies', r.id); S.replies = S.replies.filter((k) => k.id !== r.id); }
  for (const a of (S.assets || []).filter((k) => (k.doc_ids || []).includes(d.id))) {
    upsertLocal('assets', await saveVersioned('assets', Object.assign({}, a, { doc_ids: a.doc_ids.filter((i) => i !== d.id) }), t('vr.delForever')));
  }
  await store.del('docs', d.id);
  S.docs = S.docs.filter((k) => k.id !== d.id);
}
{
  const docRender = VIEWS.doc.render;
  VIEWS.doc.render = function () {
    const h = docRender.apply(this, arguments);
    if (h.indexOf('data-a="toggleFields"') < 0 || !getDoc(S.params.id)) return h;
    return h.replace(/(<button class="btn ghost" data-a="toggleFields")/, `<button class="btn ghost" data-a="vrDelDoc">${ico('trash')}${esc(t('vr.delForever'))}</button>\n    $1`);
  };
}
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-a=vrDelDoc]');
  if (!a || a.disabled) return;
  const d = getDoc(S.params.id); if (!d) return;
  const msg = (d.archived && d.retain_until ? t('vr.delRetain', { date: fmtDate(d.retain_until) }) + ' ' : '') + t('vr.delConfirm');
  if (!(await ask(msg, t('vr.delForever'), true))) return;
  await guard(async () => { await vrDeleteDoc(d); S.docUi = null; S.replyUi = null; toast(t('vr.delDone')); back(); });
});
