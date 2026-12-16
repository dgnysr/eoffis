// Supabase Edge Function „appbuero-api“ – Server-Aufgaben der AppBüro Web-App, die nicht im Browser laufen dürfen/können.
// Paket 1: Beleg an Lexware Office übertragen (Public API, Tarif XL; der Browser darf die Lexware-API nicht direkt aufrufen).
// Paket 2: Morgen-Erinnerung (Web Push): Geräte an-/abmelden, Test, täglicher Versand (Aufruf durch pg_cron mit x-cron-secret).
// Einrichten: Supabase → Edge Functions → Deploy a new function → Via Editor, Name „appbuero-api“, diesen Code einfügen,
// „Verify JWT“ AUSschalten (die Funktion prüft die Anmeldung selbst, wie „ai“).
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (Web Push), VAPID_SUBJECT (mailto:… oder https://…), CRON_SECRET (für den täglichen Aufruf),
//          APPBUERO_ENC_KEY (langer Zufallswert; verschlüsselt den Lexware-Schlüssel – nach dem Festlegen nicht mehr ändern),
//          BREVO_API_KEY + MAIL_FROM (E-Mails zur Probezeit, z. B. „AppBüro <hallo@deine-domain.de>“), SITE_URL (Link der App).
// Paket A/B (08.11.2026): Lexware-Schlüssel nur noch verschlüsselt auf dem Server; täglicher Lauf „daily“ verschickt
// Morgen-Erinnerungen und Probezeit-Nachrichten (Push + E-Mail) und löscht abgelaufene Konten.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'content-type': 'application/json' } });
const LEX_FILES = 'https://api.lexware.io/v1/files';
const MAX_BYTES = 5 * 1024 * 1024; // Lexware nimmt Belegdateien bis 5 MB an
const TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'application/xml', 'text/xml']);

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ---------- Lexware-Schlüssel: verschlüsselt (AES-GCM) in public.secrets, nur mit dem Service-Schlüssel lesbar ---------- */
const enc = new TextEncoder(), dec = new TextDecoder();
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
let aesKey: CryptoKey | null = null;
async function cryptoKey() {
  if (aesKey) return aesKey;
  const secret = Deno.env.get('APPBUERO_ENC_KEY');
  if (!secret || secret.length < 24) return null;
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('appbuero-secrets:' + secret));
  return (aesKey = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']));
}
async function sealSecret(plain: string) {
  const k = await cryptoKey(); if (!k) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(plain)));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return 'v1:' + toB64(out);
}
async function openSecret(sealed: string) {
  const k = await cryptoKey(); if (!k || !sealed.startsWith('v1:')) return null;
  const all = b64ToBytes(sealed.slice(3));
  return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, k, all.slice(12)));
}
async function lexKeySet(admin: ReturnType<typeof createClient>, owner: string, keyRaw: unknown) {
  const key = String(keyRaw || '').trim();
  if (key.length < 10 || key.length > 500) return json({ error: 'API-Schlüssel ungültig', code: 'bad_key' }, 400);
  const sealed = await sealSecret(key);
  if (!sealed) return json({ error: 'Verschlüsselung auf dem Server noch nicht eingerichtet (APPBUERO_ENC_KEY fehlt)', code: 'not_configured' }, 503);
  const hint = '…' + key.slice(-4);
  const { error } = await admin.from('secrets').upsert({ owner, name: 'lexware', value_enc: sealed, hint, updated_at: new Date().toISOString() }, { onConflict: 'owner,name' });
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, hint });
}
async function lexKeyGet(admin: ReturnType<typeof createClient>, owner: string) {
  const { data } = await admin.from('secrets').select('value_enc').eq('owner', owner).eq('name', 'lexware').maybeSingle();
  if (!data) return null;
  try { return await openSecret(String(data.value_enc)); } catch { return null; }
}

async function lexwareUpload(admin: ReturnType<typeof createClient>, owner: string, body: { key?: string; filename?: string; mime?: string; data?: string }) {
  let key = await lexKeyGet(admin, owner);
  // Übergang: ältere App-Stände schicken den Schlüssel noch mit – dann sofort verschlüsselt ablegen
  if (!key && body.key && String(body.key).trim().length >= 10) { key = String(body.key).trim(); await lexKeySet(admin, owner, key); }
  if (!key || key.length < 10) return json({ error: 'API-Schlüssel fehlt', code: 'bad_key' }, 400);
  const mime = TYPES.has(String(body.mime)) ? String(body.mime) : 'application/pdf';
  let bytes: Uint8Array;
  try { bytes = b64ToBytes(String(body.data || '')); } catch { return json({ error: 'Datei unlesbar', code: 'bad_file' }, 400); }
  if (!bytes.length) return json({ error: 'Datei leer', code: 'bad_file' }, 400);
  if (bytes.length > MAX_BYTES) return json({ error: 'Datei größer als 5 MB', code: 'too_large' }, 413);
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: mime === 'text/xml' ? 'application/xml' : mime }), String(body.filename || 'Beleg.pdf').slice(0, 120));
  form.append('type', 'voucher');
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(LEX_FILES, { method: 'POST', headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, body: form });
    const text = await res.text();
    let data: Record<string, unknown> = {};
    try { data = JSON.parse(text); } catch { /* kein JSON */ }
    if (res.ok && data.id) return json({ id: data.id });
    if (res.status === 401 || res.status === 403) return json({ error: 'API-Schlüssel ungültig oder Tarif ohne Public API', code: 'bad_key' }, 401);
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 1200 * (attempt + 1))); continue; }
    return json({ error: `Lexware antwortet ${res.status}: ${String(data.message || text).slice(0, 200)}`, code: 'lexware_error' }, 502);
  }
  return json({ error: 'Lexware ist gerade ausgelastet', code: 'busy' }, 503);
}

/* ---------- Morgen-Erinnerung ---------- */
const PUSH_TEXT: Record<string, { title: string; due: string; overdue: string; week: string; review: string; next: string; none: string }> = {
  de: { title: 'AppBüro – Ihr Tag', due: 'heute fällig', overdue: 'überfällig', week: 'in den nächsten 7 Tagen', review: 'Belege zu prüfen', next: 'Als Nächstes', none: 'Heute ist nichts fällig. Einen guten Tag!' },
  tr: { title: 'AppBüro – günün', due: 'bugün', overdue: 'gecikmiş', week: 'önümüzdeki 7 gün', review: 'kontrol edilecek belge', next: 'Sıradaki', none: 'Bugün vadesi gelen bir şey yok. İyi günler!' },
  pl: { title: 'AppBüro – Twój dzień', due: 'na dziś', overdue: 'po terminie', week: 'w ciągu 7 dni', review: 'dokumenty do sprawdzenia', next: 'Następne', none: 'Dziś nic nie jest pilne. Miłego dnia!' },
  ru: { title: 'AppBüro – ваш день', due: 'на сегодня', overdue: 'просрочено', week: 'в ближайшие 7 дней', review: 'документов на проверку', next: 'Далее', none: 'Сегодня ничего срочного. Хорошего дня!' },
  ar: { title: 'AppBüro – يومك', due: 'مستحق اليوم', overdue: 'متأخر', week: 'خلال 7 أيام', review: 'مستندات للمراجعة', next: 'التالي', none: 'لا شيء مستحق اليوم. يومًا سعيدًا!' },
  ro: { title: 'AppBüro – ziua ta', due: 'scadente azi', overdue: 'depășite', week: 'în următoarele 7 zile', review: 'documente de verificat', next: 'Urmează', none: 'Azi nu e nimic scadent. O zi bună!' },
};
const berlinToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date());
const addDaysIso = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fmtDe = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
let vapidReady = false;
function vapid() {
  if (vapidReady) return true;
  const pub = Deno.env.get('VAPID_PUBLIC_KEY'), priv = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!pub || !priv) return false;
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'https://dgnysr.github.io/eoffis/', pub, priv);
  return (vapidReady = true);
}
type Sub = { endpoint: string; p256dh: string; auth: string; lang: string; space: string; owner: string };
async function summary(admin: ReturnType<typeof createClient>, s: Sub) {
  const L = PUSH_TEXT[s.lang] || PUSH_TEXT.de, today = berlinToday(), week = addDaysIso(today, 7);
  const base = `data/users/${s.owner}/${s.space || 'main'}`;
  const { data: tasks } = await admin.from('kv').select('data').eq('parent', base + '/tasks').limit(1000);
  const { data: docs } = await admin.from('kv').select('data').eq('parent', base + '/docs').eq('data->>status', 'saved').limit(1000);
  const open = (tasks || []).map((r: { data: Record<string, string> }) => r.data).filter((x) => x.status !== 'done' && x.due_date).sort((a, b) => `${a.due_date}${a.due_time || ''}`.localeCompare(`${b.due_date}${b.due_time || ''}`));
  const overdue = open.filter((x) => x.due_date < today).length, dueToday = open.filter((x) => x.due_date === today).length;
  const inWeek = open.filter((x) => x.due_date > today && x.due_date <= week).length, review = (docs || []).length;
  const parts = [dueToday ? `${dueToday} ${L.due}` : '', overdue ? `${overdue} ${L.overdue}` : '', inWeek ? `${inWeek} ${L.week}` : '', review ? `${review} ${L.review}` : ''].filter(Boolean);
  const nx = open.find((x) => x.due_date >= today) || open[0];
  const body = parts.length ? parts.join(' · ') + (nx ? `\n${L.next}: ${nx.title} (${fmtDe(nx.due_date)}${nx.due_time ? ' ' + nx.due_time : ''})` : '') : L.none;
  return { title: L.title, body, lang: s.lang, tag: 'appbuero-morgen-' + today, url: './' };
}
async function sendTo(admin: ReturnType<typeof createClient>, s: Sub, payload: unknown) {
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 6 * 3600, urgency: 'normal' });
    await admin.from('push_subs').update({ last_sent: new Date().toISOString() }).eq('endpoint', s.endpoint);
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await admin.from('push_subs').delete().eq('endpoint', s.endpoint); // Gerät abgemeldet
    return false;
  }
}
const adminClient = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
/** Aufgaben parallel, aber begrenzt abarbeiten (viele Geräte/Konten ohne Zeitüberschreitung) */
async function pool<T>(items: T[], n: number, fnc: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const x = items[i++]; try { await fnc(x); } catch { /* nächster */ } } }));
}
async function pushDaily(admin: ReturnType<typeof createClient>) {
  if (!vapid()) return { sent: 0, failed: 0, skipped: 'VAPID fehlt' };
  let ok = 0, fail = 0, from = 0;
  for (;;) {
    const { data: subs, error } = await admin.from('push_subs').select('endpoint,p256dh,auth,lang,space,owner').order('endpoint').range(from, from + 999);
    if (error) throw error;
    await pool((subs || []) as Sub[], 20, async (s) => { (await sendTo(admin, s, await summary(admin, s))) ? ok++ : fail++; });
    if (!subs || subs.length < 1000) break;
    from += 1000;
  }
  return { sent: ok, failed: fail };
}

/* ---------- Probezeit: Nachrichten (Push + E-Mail) und Löschung ---------- */
type BaseStage = 'warn' | 'end' | 'delete_warn';
type AnonStage = 'anon_warn' | 'anon_end' | 'anon_delwarn';
type Stage = BaseStage | AnonStage;
// Regel 05.12.2026 (für alle gleich): 35 Tage Test (Hinweis an Tag 28), danach 30 Tage nur lesen + „Alles herunterladen“,
// letzte Warnung 7 Tage vor der Löschung. Nie „Abo“ – der Knopf heißt „AppBüro weiter nutzen“. {{date}} = Löschtag.
const TRIAL_BASE: Record<string, Record<BaseStage, [string, string]> & { cta: string; dl: string }> = {
  de: { warn: ['Noch 7 Tage Test', 'Ihr kostenloser Test endet in 7 Tagen. Möchten Sie AppBüro weiter nutzen? Ihre Unterlagen, Fristen und Einstellungen bleiben vollständig erhalten.'],
    end: ['Ihr Test ist beendet', 'Bis {{date}} können Sie alles ansehen und herunterladen, danach werden Ihre Unterlagen gelöscht. Bitte beachten Sie die gesetzliche Aufbewahrungspflicht (meist 8 bzw. 10 Jahre). Mit „AppBüro weiter nutzen“ geht es sofort weiter.'],
    delete_warn: ['Ihre Unterlagen werden in 7 Tagen gelöscht', 'Am {{date}} werden Ihre Unterlagen endgültig gelöscht. Wegen der gesetzlichen Aufbewahrungspflicht (meist 8 bzw. 10 Jahre): Laden Sie jetzt alles herunter oder nutzen Sie AppBüro weiter.'],
    cta: 'AppBüro weiter nutzen', dl: 'Alles herunterladen' },
  tr: { warn: ['Denemenin bitmesine 7 gün', 'Ücretsiz denemeniz 7 gün içinde bitiyor. AppBüro’yu kullanmaya devam etmek ister misiniz? Belgeleriniz, süreleriniz ve ayarlarınız eksiksiz korunur.'],
    end: ['Denemeniz bitti', '{{date}} tarihine kadar her şeyi görüntüleyip indirebilirsiniz, sonra belgeleriniz silinir. Yasal saklama yükümlülüğüne (genellikle 8 veya 10 yıl) dikkat edin. „AppBüro’yu kullanmaya devam et“ ile hemen devam edersiniz.'],
    delete_warn: ['Belgeleriniz 7 gün içinde silinecek', 'Belgeleriniz {{date}} tarihinde kalıcı olarak silinecek. Yasal saklama yükümlülüğü (genellikle 8 veya 10 yıl) nedeniyle: Şimdi her şeyi indirin veya AppBüro’yu kullanmaya devam edin.'],
    cta: 'AppBüro’yu kullanmaya devam et', dl: 'Her şeyi indir' },
  pl: { warn: ['Jeszcze 7 dni testu', 'Bezpłatny test kończy się za 7 dni. Czy chcą Państwo dalej korzystać z AppBüro? Dokumenty, terminy i ustawienia zostaną w całości zachowane.'],
    end: ['Test zakończony', 'Do {{date}} można wszystko przeglądać i pobrać, potem dokumenty zostaną usunięte. Proszę pamiętać o ustawowym obowiązku przechowywania (zwykle 8 lub 10 lat). Z „Korzystaj dalej z AppBüro” działa od razu dalej.'],
    delete_warn: ['Dokumenty zostaną usunięte za 7 dni', 'Dnia {{date}} dokumenty zostaną trwale usunięte. Ze względu na ustawowy obowiązek przechowywania (zwykle 8 lub 10 lat): proszę teraz wszystko pobrać lub dalej korzystać z AppBüro.'],
    cta: 'Korzystaj dalej z AppBüro', dl: 'Pobierz wszystko' },
  ru: { warn: ['Ещё 7 дней теста', 'Ваш бесплатный тест закончится через 7 дней. Хотите и дальше пользоваться AppBüro? Документы, сроки и настройки полностью сохранятся.'],
    end: ['Ваш тест закончился', 'До {{date}} всё можно просматривать и скачать, затем документы будут удалены. Помните о законной обязанности хранения (обычно 8 или 10 лет). С «Продолжить с AppBüro» работа продолжится сразу.'],
    delete_warn: ['Документы будут удалены через 7 дней', '{{date}} ваши документы будут окончательно удалены. Из-за законной обязанности хранения (обычно 8 или 10 лет): скачайте всё сейчас или продолжайте пользоваться AppBüro.'],
    cta: 'Продолжить с AppBüro', dl: 'Скачать всё' },
  ar: { warn: ['متبقٍ 7 أيام من التجربة', 'تنتهي تجربتك المجانية خلال 7 أيام. هل تريد مواصلة استخدام AppBüro؟ تبقى مستنداتك ومواعيدك وإعداداتك محفوظة بالكامل.'],
    end: ['انتهت تجربتك', 'حتى {{date}} يمكنك عرض كل شيء وتنزيله، ثم تُحذف مستنداتك. انتبه إلى واجب الحفظ القانوني (عادةً 8 أو 10 سنوات). مع «مواصلة استخدام AppBüro» تتابع فورًا.'],
    delete_warn: ['ستُحذف مستنداتك خلال 7 أيام', 'في {{date}} ستُحذف مستنداتك نهائيًا. بسبب واجب الحفظ القانوني (عادةً 8 أو 10 سنوات): نزّل كل شيء الآن أو واصل استخدام AppBüro.'],
    cta: 'مواصلة استخدام AppBüro', dl: 'تنزيل الكل' },
  ro: { warn: ['Încă 7 zile de test', 'Testul gratuit se încheie în 7 zile. Doriți să folosiți AppBüro în continuare? Documentele, termenele și setările rămân complet păstrate.'],
    end: ['Testul s-a încheiat', 'Până la {{date}} puteți vedea și descărca totul, apoi documentele vor fi șterse. Țineți cont de obligația legală de păstrare (de obicei 8 sau 10 ani). Cu „Folosiți AppBüro în continuare” mergeți imediat mai departe.'],
    delete_warn: ['Documentele vor fi șterse în 7 zile', 'La {{date}} documentele vor fi șterse definitiv. Din cauza obligației legale de păstrare (de obicei 8 sau 10 ani): descărcați acum tot sau folosiți AppBüro în continuare.'],
    cta: 'Folosiți AppBüro în continuare', dl: 'Descărcați tot' },
};
// Testzugang ohne E-Mail: dieselben Zeitpunkte, nur als Push (keine E-Mail-Adresse); in der App zusätzlich Hinweis mit „Konto sichern“.
const ANON_TEXT: Record<string, Record<AnonStage, [string, string]>> = {
  de: { anon_warn: ['Noch 7 Tage Test', 'Tippen Sie in der App auf „Konto sichern“, damit nichts verloren geht.'],
    anon_end: ['Ihr Test ist beendet', 'Bis {{date}} können Sie alles ansehen und herunterladen. Mit „Konto sichern“ und „AppBüro weiter nutzen“ bleibt alles erhalten.'],
    anon_delwarn: ['Ihre Testdaten werden in 7 Tagen gelöscht', 'Am {{date}} wird alles gelöscht. Laden Sie es vorher herunter oder tippen Sie auf „Konto sichern“.'] },
  tr: { anon_warn: ['Denemenin bitmesine 7 gün', 'Hiçbir şey kaybolmasın diye uygulamada „Hesabı güvenceye al“a dokunun.'],
    anon_end: ['Denemeniz bitti', '{{date}} tarihine kadar her şeyi görüntüleyip indirebilirsiniz. „Hesabı güvenceye al“ ve „AppBüro’yu kullanmaya devam et“ ile her şey korunur.'],
    anon_delwarn: ['Deneme verileriniz 7 gün içinde silinecek', '{{date}} tarihinde her şey silinecek. Önce indirin veya „Hesabı güvenceye al“a dokunun.'] },
  pl: { anon_warn: ['Jeszcze 7 dni testu', 'Proszę dotknąć w aplikacji „Zabezpiecz konto”, aby nic nie przepadło.'],
    anon_end: ['Test zakończony', 'Do {{date}} można wszystko przeglądać i pobrać. Z „Zabezpiecz konto” i „Korzystaj dalej z AppBüro” wszystko zostanie.'],
    anon_delwarn: ['Dane testowe zostaną usunięte za 7 dni', 'Dnia {{date}} wszystko zostanie usunięte. Proszę wcześniej pobrać dane lub dotknąć „Zabezpiecz konto”.'] },
  ru: { anon_warn: ['Ещё 7 дней теста', 'Нажмите в приложении «Сохранить аккаунт», чтобы ничего не потерять.'],
    anon_end: ['Ваш тест закончился', 'До {{date}} всё можно просматривать и скачать. С «Сохранить аккаунт» и «Продолжить с AppBüro» всё сохранится.'],
    anon_delwarn: ['Тестовые данные будут удалены через 7 дней', '{{date}} всё будет удалено. Скачайте заранее или нажмите «Сохранить аккаунт».'] },
  ar: { anon_warn: ['متبقٍ 7 أيام من التجربة', 'اضغط في التطبيق على «تأمين الحساب» حتى لا يضيع شيء.'],
    anon_end: ['انتهت تجربتك', 'حتى {{date}} يمكنك عرض كل شيء وتنزيله. مع «تأمين الحساب» و«مواصلة استخدام AppBüro» يبقى كل شيء.'],
    anon_delwarn: ['ستُحذف بيانات تجربتك خلال 7 أيام', 'في {{date}} سيُحذف كل شيء. نزّله قبل ذلك أو اضغط «تأمين الحساب».'] },
  ro: { anon_warn: ['Încă 7 zile de test', 'Atingeți în aplicație „Securizează contul” ca să nu se piardă nimic.'],
    anon_end: ['Testul s-a încheiat', 'Până la {{date}} puteți vedea și descărca totul. Cu „Securizează contul” și „Folosiți AppBüro în continuare” totul rămâne.'],
    anon_delwarn: ['Datele de test vor fi șterse în 7 zile', 'La {{date}} totul va fi șters. Descărcați înainte sau atingeți „Securizează contul”.'] },
};
const TRIAL_TEXT = Object.fromEntries(Object.keys(TRIAL_BASE).map((l) => [l, { ...TRIAL_BASE[l], ...(ANON_TEXT[l] || ANON_TEXT.de) }])) as Record<string, Record<Stage, [string, string]> & { cta: string; dl: string }>;
const LOCALE: Record<string, string> = { de: 'de-DE', tr: 'tr-TR', pl: 'pl-PL', ru: 'ru-RU', ar: 'ar', ro: 'ro-RO' };
/** Konto samt allem löschen: Freigabe-Dateien zuerst, dann das Konto (alle Tabellen hängen per „on delete cascade“ daran) */
async function deleteAccount(admin: ReturnType<typeof createClient>, owner: string) {
  const { data: files } = await admin.storage.from('shares').list(owner, { limit: 1000 });
  if (files && files.length) await admin.storage.from('shares').remove(files.map((f: { name: string }) => `${owner}/${f.name}`));
  const { data: post } = await admin.from('inbox').select('files').eq('owner', owner).limit(1000);
  const pp = ((post || []) as { files: { path: string }[] }[]).flatMap((r) => (r.files || []).map((f) => f.path));
  if (pp.length) await admin.storage.from('inbox').remove(pp);
  const { error } = await admin.auth.admin.deleteUser(owner);
  return !error;
}
const SITE = () => (Deno.env.get('SITE_URL') || 'https://dgnysr.github.io/eoffis/').replace(/\/?$/, '/');
const escHtml = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
async function sendMail(to: string, subject: string, text: string, cta: string, url: string, cta2?: string, url2?: string) {
  const key = Deno.env.get('BREVO_API_KEY'), from = Deno.env.get('MAIL_FROM');
  if (!key || !from) return false;
  const m = from.match(/^(.*)<(.+)>$/);
  const sender = { name: 'AppBüro', email: (m ? m[2] : from).trim() }; // Anzeigename immer „AppBüro“, Adresse aus MAIL_FROM
  const html = `<div style="font:16px/1.5 system-ui,sans-serif;max-width:520px;margin:auto;padding:24px;color:#1c1c1e"><h2 style="margin:0 0 12px">${escHtml(subject)}</h2><p>${escHtml(text)}</p><p style="margin:24px 0"><a href="${url}" style="background:#0a66d8;color:#fff;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:600">${escHtml(cta)}</a>${cta2 && url2 ? ` &nbsp; <a href="${url2}" style="color:#0a66d8;font-weight:600">${escHtml(cta2)}</a>` : ''}</p><p style="color:#6e6e73;font-size:13px">AppBüro – Ihr digitaler Büroassistent</p></div>`;
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender, to: [{ email: to }], subject, htmlContent: html, textContent: `${text}\n\n${cta}: ${url}${cta2 && url2 ? `\n${cta2}: ${url2}` : ''}` }),
  });
  if (!res.ok) console.error('Brevo lehnt Mail ab:', res.status, (await res.text().catch(() => '')).slice(0, 200));
  return res.ok;
}
/** Prüfung 09.12.2026: Brevo nimmt Mails per API oft erst an und lehnt sie danach ab (07./08.12.: „sender … is not valid“).
 *  Gab es in den letzten 24 Std. solche Ablehnungen, gelten Mails als nicht zustellbar → Erinnerungen werden nicht als verschickt markiert. */
async function mailBlocked() {
  const key = Deno.env.get('BREVO_API_KEY'); if (!key) return false;
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/statistics/events?event=error&days=1&limit=50', { headers: { 'api-key': key, accept: 'application/json' } });
    if (!r.ok) return false;
    const ev = ((await r.json()).events || []) as { reason?: string }[];
    return ev.some((e) => /sender|authenticat|domain|suspend|account/i.test(e.reason || ''));
  } catch { return false; }
}
async function userLang(admin: ReturnType<typeof createClient>, owner: string) {
  const { data } = await admin.from('kv').select('data').eq('path', `data/users/${owner}/main`).maybeSingle();
  const l = data && (data.data as Record<string, string>).language;
  return l && TRIAL_TEXT[l] ? l : 'de';
}
async function trialDaily(admin: ReturnType<typeof createClient>) {
  const { data: due, error } = await admin.rpc('appbuero_trial_due');
  if (error) throw error;
  const rows = ((due || []) as { owner: string; email: string | null; anon: boolean; stage: string | null; delete_at: string | null }[]).filter((r) => r.stage);
  const stats = { warn: 0, end: 0, delete_warn: 0, anon_warn: 0, anon_end: 0, anon_delwarn: 0, deleted: 0, mails: 0, pushes: 0, mailFailed: 0 };
  const blocked = rows.some((r) => r.email && r.stage !== 'delete') ? await mailBlocked() : false;
  if (blocked) console.error('Brevo hat in den letzten 24 Std. Mails abgelehnt – Erinnerungsmails werden morgen wiederholt');
  await pool(rows, 10, async (r) => {
    if (r.stage === 'delete') {
      // Zweite Sicherung (EO-BT-13): direkt vor dem Löschen nochmals prüfen – freigeschaltete oder angefragte Konten nie löschen
      const { data: sub } = await admin.from('subscriptions').select('status, abo_requested_at').eq('owner', r.owner).maybeSingle();
      if (sub && (sub.status === 'active' || sub.abo_requested_at)) return;
      if (await deleteAccount(admin, r.owner)) stats.deleted++;
      return;
    }
    if (!(r.stage in TRIAL_TEXT.de)) return;
    const stage = r.stage as Stage, lang = await userLang(admin, r.owner), T = TRIAL_TEXT[lang];
    const date = r.delete_at ? new Date(r.delete_at).toLocaleDateString(LOCALE[lang] || 'de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' }) : '';
    const anonStage = stage.startsWith('anon_');
    const title = T[stage][0], body = T[stage][1].replace('{{date}}', date), url = SITE() + '?tarif=1';
    const dl = stage === 'warn' || anonStage ? undefined : T.dl, dlUrl = stage === 'warn' || anonStage ? undefined : SITE() + '?export=1';
    const { data: subs } = await admin.from('push_subs').select('endpoint,p256dh,auth,lang,space,owner').eq('owner', r.owner);
    let pushed = 0;
    if (vapid()) for (const s of (subs || []) as Sub[]) { if (await sendTo(admin, s, { title, body, lang, tag: 'appbuero-tarif', url: anonStage ? './' : './?tarif=1' })) { stats.pushes++; pushed++; } }
    // Prüfung 09.12.2026: Hat Brevo die Mail nicht angenommen (und kam auch keine Push an), NICHT als benachrichtigt markieren –
    // der nächste Tageslauf versucht es erneut (vorher ging die Nachricht bei einem Mail-Ausfall für immer verloren).
    if (r.email) {
      let sent = false;
      // Bei bekannter Ablehnung gar nicht erst senden: Annahme durch die API heißt nicht Zustellung (siehe mailBlocked)
      if (!blocked) { try { sent = await sendMail(r.email, title, body, T.cta, url, dl, dlUrl); } catch (e) { console.error('Mail', stage, (e as Error).message); } }
      if (sent) stats.mails++;
      else { console.error(`Mail nicht angenommen (Stufe ${stage}) – Wiederholung beim nächsten Tageslauf`); if (!pushed) { stats.mailFailed++; return; } }
    }
    const col = { warn: 'notified_warn', end: 'notified_end', delete_warn: 'notified_delwarn', anon_warn: 'notified_warn', anon_end: 'notified_end', anon_delwarn: 'notified_delwarn' }[stage];
    await admin.from('subscriptions').upsert({ owner: r.owner, [col]: new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: 'owner' });
    stats[stage]++;
  });
  return stats;
}
/* ---------- Pflichtpunkt 12 (Dogan 11.12.2026): zahlende Kunden nach Vertragsende ----------
   90 Tage nur lesen + „Alles herunterladen“, 5 Hinweise (Vertragsende, +30 Tage, 14/7/2 Tage vor der Löschung), dann Löschung
   und kurze Bestätigung. Texte von Dogan freigegeben am 11.12.2026 (PUNKT12_MAILTEXTE). Wann was fällig ist, entscheidet allein
   die Datenbank (public.appbuero_contract_due). Knopf immer „Ich möchte AppBüro weiter nutzen“, nie „Abo“. {{date}} = Löschtag. */
type CStage = 'cend' | 'c30' | 'c14' | 'c7' | 'c2';
type CMail = { s: string; p: string[]; after?: string[] };
type CLang = Record<CStage | 'gone', CMail> & { hi: string; hi0: string; go: string; dl: string; foot: string; op: string; imp: string; dse: string };
const CONTRACT_TEXT: Record<string, CLang> = {
  de: { hi: 'Guten Tag {{name}},', hi0: 'Guten Tag,', go: 'Ich möchte AppBüro weiter nutzen', dl: 'Alles herunterladen',
    foot: 'Diese Mail erhalten Sie, weil Sie AppBüro genutzt haben.', op: 'Anbieter', imp: 'Impressum', dse: 'Datenschutz',
    cend: { s: 'AppBüro ist jetzt im Lesemodus – Ihre Unterlagen sind sicher',
      p: ['die Dienste von AppBüro sind wegen Vertragsende ab jetzt nur noch im Lesemodus. Keine Sorge, Ihre Unterlagen bleiben erhalten.',
        'In den nächsten 90 Tagen können Sie alles weiter ansehen und jederzeit komplett herunterladen. Neue Unterlagen, Fristen und KI-Auswertungen sind in dieser Zeit nicht möglich.',
        'Möchten Sie weitermachen? Dann ist mit einem Klick alles wieder wie vorher.'],
      after: ['Ihre Unterlagen werden am {{date}} gelöscht, wenn Sie bis dahin nicht verlängern.'] },
    c30: { s: 'Ihre Unterlagen warten auf Sie, noch 60 Tage',
      p: ['Ihr AppBüro ist seit einem Monat im Lesemodus. Ihre Unterlagen sind weiterhin vollständig da.',
        'Sie haben noch 60 Tage, um weiterzumachen oder alles herunterzuladen. Danach löschen wir Ihre Unterlagen, so wie es der Datenschutz verlangt.'] },
    c14: { s: 'In 14 Tagen werden Ihre AppBüro-Unterlagen gelöscht',
      p: ['am {{date}} werden Ihre Unterlagen bei AppBüro gelöscht. Bis dahin können Sie:',
        '• mit einem Klick weitermachen – alles bleibt, wie es ist, oder\n• alles als ZIP herunterladen, damit Sie Ihre Unterlagen selbst aufbewahren.',
        'Bitte denken Sie an Ihre gesetzlichen Aufbewahrungspflichten (z. B. Rechnungen 8 Jahre).'] },
    c7: { s: 'Noch 7 Tage: Ihre Unterlagen sichern oder weitermachen',
      p: ['in einer Woche, am {{date}}, werden Ihre AppBüro-Unterlagen gelöscht.',
        'Wenn Sie weitermachen möchten, genügt ein Klick. Wenn nicht, laden Sie Ihre Unterlagen bitte jetzt herunter.'] },
    c2: { s: 'Letzte Erinnerung: Löschung Ihrer Unterlagen am {{date}}',
      p: ['dies ist unsere letzte Nachricht: Übermorgen, am {{date}}, löschen wir Ihre Unterlagen bei AppBüro endgültig. Danach können wir sie nicht wiederherstellen.',
        'Sie haben noch zwei Möglichkeiten:'],
      after: ['Falls Sie Fragen haben, antworten Sie einfach auf diese Mail.'] },
    gone: { s: 'Ihre AppBüro-Unterlagen wurden gelöscht',
      p: ['wie angekündigt haben wir Ihre Unterlagen und Ihr Konto bei AppBüro heute gelöscht. Es sind keine Daten mehr bei uns gespeichert (Sicherungskopien werden innerhalb von 30 Tagen automatisch überschrieben).',
        'Vielen Dank, dass Sie AppBüro genutzt haben.'] } },
  tr: { hi: 'Merhaba {{name}},', hi0: 'Merhaba,', go: 'AppBüro’yu kullanmaya devam etmek istiyorum', dl: 'Her şeyi indir',
    foot: 'Bu e-postayı AppBüro’yu kullandığınız için alıyorsunuz.', op: 'Sağlayıcı', imp: 'Künye', dse: 'Gizlilik',
    cend: { s: 'AppBüro artık okuma modunda – belgeleriniz güvende',
      p: ['Sözleşmenizin sona ermesi nedeniyle AppBüro hizmetleri bundan sonra yalnızca okuma modunda. Endişelenmeyin, belgeleriniz korunuyor.',
        'Önümüzdeki 90 gün boyunca her şeyi görüntülemeye devam edebilir ve istediğiniz zaman tamamını indirebilirsiniz. Bu süre içinde yeni belge, süre ve yapay zekâ değerlendirmesi mümkün değildir.',
        'Devam etmek ister misiniz? Tek tıkla her şey eskisi gibi olur.'],
      after: ['O zamana kadar uzatmazsanız belgeleriniz {{date}} tarihinde silinecek.'] },
    c30: { s: 'Belgeleriniz sizi bekliyor, 60 gün kaldı',
      p: ['AppBüro’nuz bir aydır okuma modunda. Belgelerinizin tamamı hâlâ yerinde.',
        'Devam etmek veya her şeyi indirmek için 60 gününüz var. Sonrasında, veri korumanın gerektirdiği şekilde belgelerinizi sileceğiz.'] },
    c14: { s: 'AppBüro belgeleriniz 14 gün içinde silinecek',
      p: ['Belgeleriniz {{date}} tarihinde AppBüro’dan silinecek. O zamana kadar şunları yapabilirsiniz:',
        '• tek tıkla devam edin – her şey olduğu gibi kalır, veya\n• belgelerinizi kendiniz saklamak için her şeyi ZIP olarak indirin.',
        'Lütfen yasal saklama yükümlülüklerinizi unutmayın (ör. faturalar 8 yıl).'] },
    c7: { s: '7 gün kaldı: Belgelerinizi kaydedin veya devam edin',
      p: ['Bir hafta sonra, {{date}} tarihinde AppBüro belgeleriniz silinecek.',
        'Devam etmek isterseniz tek bir tık yeterli. İstemiyorsanız lütfen belgelerinizi şimdi indirin.'] },
    c2: { s: 'Son hatırlatma: Belgeleriniz {{date}} tarihinde silinecek',
      p: ['Bu son mesajımız: Öbür gün, {{date}} tarihinde AppBüro’daki belgelerinizi kalıcı olarak sileceğiz. Sonrasında onları geri getiremeyiz.',
        'Hâlâ iki seçeneğiniz var:'],
      after: ['Sorularınız varsa bu e-postayı yanıtlamanız yeterli.'] },
    gone: { s: 'AppBüro belgeleriniz silindi',
      p: ['Duyurduğumuz gibi AppBüro’daki belgelerinizi ve hesabınızı bugün sildik. Artık bizde hiçbir veriniz kayıtlı değil (yedek kopyalar 30 gün içinde otomatik olarak üzerine yazılır).',
        'AppBüro’yu kullandığınız için çok teşekkür ederiz.'] } },
  pl: { hi: 'Dzień dobry {{name}},', hi0: 'Dzień dobry,', go: 'Chcę dalej korzystać z AppBüro', dl: 'Pobierz wszystko',
    foot: 'Otrzymują Państwo tę wiadomość, ponieważ korzystali Państwo z AppBüro.', op: 'Dostawca', imp: 'Nota prawna', dse: 'Ochrona danych',
    cend: { s: 'AppBüro działa teraz tylko do odczytu – Państwa dokumenty są bezpieczne',
      p: ['z powodu zakończenia umowy usługi AppBüro działają od teraz tylko w trybie do odczytu. Spokojnie, Państwa dokumenty pozostają zachowane.',
        'Przez najbliższe 90 dni mogą Państwo nadal wszystko przeglądać i w każdej chwili pobrać w całości. W tym czasie nie można dodawać nowych dokumentów, terminów ani analiz KI.',
        'Chcą Państwo kontynuować? Jednym kliknięciem wszystko będzie jak wcześniej.'],
      after: ['Jeśli nie przedłużą Państwo do tego czasu, dokumenty zostaną usunięte dnia {{date}}.'] },
    c30: { s: 'Państwa dokumenty czekają, jeszcze 60 dni',
      p: ['Państwa AppBüro od miesiąca działa tylko do odczytu. Dokumenty są nadal kompletne.',
        'Mają Państwo jeszcze 60 dni, aby kontynuować lub wszystko pobrać. Potem usuniemy dokumenty, tak jak wymaga tego ochrona danych.'] },
    c14: { s: 'Za 14 dni Państwa dokumenty w AppBüro zostaną usunięte',
      p: ['dnia {{date}} Państwa dokumenty w AppBüro zostaną usunięte. Do tego czasu mogą Państwo:',
        '• jednym kliknięciem kontynuować – wszystko zostaje tak, jak jest, lub\n• pobrać wszystko jako ZIP, aby samodzielnie przechowywać dokumenty.',
        'Proszę pamiętać o ustawowych obowiązkach przechowywania (np. faktury 8 lat).'] },
    c7: { s: 'Jeszcze 7 dni: zabezpieczyć dokumenty lub kontynuować',
      p: ['za tydzień, dnia {{date}}, Państwa dokumenty w AppBüro zostaną usunięte.',
        'Jeśli chcą Państwo kontynuować, wystarczy jedno kliknięcie. Jeśli nie, proszę teraz pobrać dokumenty.'] },
    c2: { s: 'Ostatnie przypomnienie: usunięcie dokumentów dnia {{date}}',
      p: ['to nasza ostatnia wiadomość: pojutrze, dnia {{date}}, trwale usuniemy Państwa dokumenty w AppBüro. Potem nie będziemy mogli ich przywrócić.',
        'Mają Państwo jeszcze dwie możliwości:'],
      after: ['W razie pytań wystarczy odpowiedzieć na tę wiadomość.'] },
    gone: { s: 'Państwa dokumenty w AppBüro zostały usunięte',
      p: ['zgodnie z zapowiedzią usunęliśmy dziś Państwa dokumenty i konto w AppBüro. Nie przechowujemy już żadnych danych (kopie zapasowe są automatycznie nadpisywane w ciągu 30 dni).',
        'Dziękujemy, że korzystali Państwo z AppBüro.'] } },
  ru: { hi: 'Здравствуйте, {{name}}!', hi0: 'Здравствуйте!', go: 'Я хочу и дальше пользоваться AppBüro', dl: 'Скачать всё',
    foot: 'Вы получили это письмо, потому что пользовались AppBüro.', op: 'Поставщик', imp: 'Выходные данные', dse: 'Защита данных',
    cend: { s: 'AppBüro теперь в режиме чтения – ваши документы в безопасности',
      p: ['В связи с окончанием договора сервисы AppBüro теперь доступны только в режиме чтения. Не волнуйтесь, ваши документы сохраняются.',
        'В течение следующих 90 дней вы можете всё просматривать и в любой момент скачать полностью. Новые документы, сроки и анализ ИИ в это время недоступны.',
        'Хотите продолжить? Одним нажатием всё снова будет как раньше.'],
      after: ['Если вы не продлите договор до этого времени, ваши документы будут удалены {{date}}.'] },
    c30: { s: 'Ваши документы ждут вас, осталось 60 дней',
      p: ['Ваш AppBüro уже месяц в режиме чтения. Все ваши документы по-прежнему на месте.',
        'У вас есть ещё 60 дней, чтобы продолжить или всё скачать. После этого мы удалим ваши документы, как того требует защита данных.'] },
    c14: { s: 'Через 14 дней ваши документы в AppBüro будут удалены',
      p: ['{{date}} ваши документы в AppBüro будут удалены. До этого вы можете:',
        '• продолжить одним нажатием – всё останется как есть, или\n• скачать всё в виде ZIP, чтобы хранить документы самостоятельно.',
        'Пожалуйста, помните о законных сроках хранения (например, счета – 8 лет).'] },
    c7: { s: 'Осталось 7 дней: сохраните документы или продолжайте',
      p: ['Через неделю, {{date}}, ваши документы в AppBüro будут удалены.',
        'Если хотите продолжить, достаточно одного нажатия. Если нет, пожалуйста, скачайте документы сейчас.'] },
    c2: { s: 'Последнее напоминание: удаление документов {{date}}',
      p: ['Это наше последнее сообщение: послезавтра, {{date}}, мы окончательно удалим ваши документы в AppBüro. После этого восстановить их будет невозможно.',
        'У вас остаются две возможности:'],
      after: ['Если у вас есть вопросы, просто ответьте на это письмо.'] },
    gone: { s: 'Ваши документы в AppBüro удалены',
      p: ['Как было объявлено, сегодня мы удалили ваши документы и аккаунт в AppBüro. У нас больше не хранится никаких ваших данных (резервные копии автоматически перезаписываются в течение 30 дней).',
        'Спасибо, что пользовались AppBüro.'] } },
  ar: { hi: 'مرحبًا {{name}}،', hi0: 'مرحبًا،', go: 'أريد مواصلة استخدام AppBüro', dl: 'تنزيل الكل',
    foot: 'تصلك هذه الرسالة لأنك استخدمت AppBüro.', op: 'مقدّم الخدمة', imp: 'بيانات الناشر', dse: 'حماية البيانات',
    cend: { s: 'AppBüro الآن في وضع القراءة فقط – مستنداتك في أمان',
      p: ['بسبب انتهاء العقد أصبحت خدمات AppBüro من الآن في وضع القراءة فقط. لا تقلق، تبقى مستنداتك محفوظة.',
        'خلال الأيام الـ 90 القادمة يمكنك مواصلة عرض كل شيء وتنزيله بالكامل في أي وقت. لا يمكن خلال هذه الفترة إضافة مستندات أو مواعيد جديدة أو تحليلات بالذكاء الاصطناعي.',
        'هل تريد المتابعة؟ بنقرة واحدة يعود كل شيء كما كان.'],
      after: ['ستُحذف مستنداتك في {{date}} إذا لم تمدّد حتى ذلك الحين.'] },
    c30: { s: 'مستنداتك بانتظارك، بقي 60 يومًا',
      p: ['AppBüro الخاص بك في وضع القراءة فقط منذ شهر. مستنداتك لا تزال كاملة.',
        'أمامك 60 يومًا للمتابعة أو لتنزيل كل شيء. بعد ذلك نحذف مستنداتك كما تقتضي حماية البيانات.'] },
    c14: { s: 'ستُحذف مستنداتك في AppBüro خلال 14 يومًا',
      p: ['في {{date}} ستُحذف مستنداتك في AppBüro. حتى ذلك الحين يمكنك:',
        '• المتابعة بنقرة واحدة – يبقى كل شيء كما هو، أو\n• تنزيل كل شيء كملف ZIP لتحتفظ بمستنداتك بنفسك.',
        'يرجى تذكّر واجبات الحفظ القانونية (مثل الفواتير 8 سنوات).'] },
    c7: { s: 'بقي 7 أيام: احفظ مستنداتك أو تابع',
      p: ['بعد أسبوع، في {{date}}، ستُحذف مستنداتك في AppBüro.',
        'إذا أردت المتابعة فنقرة واحدة تكفي. وإن لم ترد، فيرجى تنزيل مستنداتك الآن.'] },
    c2: { s: 'تذكير أخير: حذف مستنداتك في {{date}}',
      p: ['هذه رسالتنا الأخيرة: بعد غد، في {{date}}، سنحذف مستنداتك في AppBüro نهائيًا. ولن نتمكن بعد ذلك من استعادتها.',
        'لا يزال أمامك خياران:'],
      after: ['إذا كانت لديك أسئلة، فما عليك إلا الرد على هذه الرسالة.'] },
    gone: { s: 'تم حذف مستنداتك في AppBüro',
      p: ['كما أعلنّا، حذفنا اليوم مستنداتك وحسابك في AppBüro. لم تعد لدينا أي بيانات محفوظة لك (تُستبدل النسخ الاحتياطية تلقائيًا خلال 30 يومًا).',
        'شكرًا جزيلًا لاستخدامك AppBüro.'] } },
  ro: { hi: 'Bună ziua, {{name}},', hi0: 'Bună ziua,', go: 'Doresc să folosesc AppBüro în continuare', dl: 'Descărcați tot',
    foot: 'Primiți acest e-mail deoarece ați folosit AppBüro.', op: 'Furnizor', imp: 'Informații legale', dse: 'Protecția datelor',
    cend: { s: 'AppBüro este acum doar în modul citire – documentele dumneavoastră sunt în siguranță',
      p: ['din cauza încheierii contractului, serviciile AppBüro sunt de acum doar în modul citire. Nu vă faceți griji, documentele dumneavoastră rămân păstrate.',
        'În următoarele 90 de zile puteți vedea în continuare totul și îl puteți descărca complet oricând. În această perioadă nu sunt posibile documente noi, termene sau analize AI.',
        'Doriți să continuați? Cu un singur clic totul este din nou ca înainte.'],
      after: ['Documentele dumneavoastră vor fi șterse la {{date}}, dacă nu prelungiți până atunci.'] },
    c30: { s: 'Documentele vă așteaptă, încă 60 de zile',
      p: ['AppBüro este de o lună în modul citire. Documentele dumneavoastră sunt în continuare complete.',
        'Mai aveți 60 de zile pentru a continua sau a descărca totul. După aceea vom șterge documentele, așa cum cere protecția datelor.'] },
    c14: { s: 'În 14 zile documentele dumneavoastră din AppBüro vor fi șterse',
      p: ['la {{date}} documentele dumneavoastră din AppBüro vor fi șterse. Până atunci puteți:',
        '• continua cu un singur clic – totul rămâne cum este, sau\n• descărca totul ca ZIP, pentru a vă păstra singur documentele.',
        'Vă rugăm să țineți cont de obligațiile legale de păstrare (de ex. facturile 8 ani).'] },
    c7: { s: 'Încă 7 zile: salvați documentele sau continuați',
      p: ['peste o săptămână, la {{date}}, documentele dumneavoastră din AppBüro vor fi șterse.',
        'Dacă doriți să continuați, este suficient un clic. Dacă nu, vă rugăm să descărcați acum documentele.'] },
    c2: { s: 'Ultima reamintire: ștergerea documentelor la {{date}}',
      p: ['acesta este ultimul nostru mesaj: poimâine, la {{date}}, vom șterge definitiv documentele dumneavoastră din AppBüro. După aceea nu le mai putem recupera.',
        'Mai aveți două posibilități:'],
      after: ['Dacă aveți întrebări, răspundeți pur și simplu la acest e-mail.'] },
    gone: { s: 'Documentele dumneavoastră din AppBüro au fost șterse',
      p: ['așa cum am anunțat, am șters astăzi documentele și contul dumneavoastră din AppBüro. Nu mai stocăm niciun fel de date (copiile de siguranță sunt suprascrise automat în 30 de zile).',
        'Vă mulțumim că ați folosit AppBüro.'] } },
};
const C_STAGES: CStage[] = ['cend', 'c30', 'c14', 'c7', 'c2'];
/** Mehrteilige Mail (Absätze, Knöpfe in der Mitte, Fußzeile mit Anbieter + Impressum/Datenschutz) */
async function sendLetter(to: string, lang: string, subject: string, paras: string[], after: string[], buttons: [string, string][]) {
  const key = Deno.env.get('BREVO_API_KEY'), from = Deno.env.get('MAIL_FROM');
  if (!key || !from) return false;
  const T = CONTRACT_TEXT[lang] || CONTRACT_TEXT.de, m = from.match(/^(.*)<(.+)>$/);
  const sender = { name: 'AppBüro', email: (m ? m[2] : from).trim() };
  const op = (Deno.env.get('OPERATOR_NAME') || '').trim(); // Betreiber erst nach Übernahme der UG – bis dahin ohne Namen (kein Platzhalter in echten Mails)
  const imp = SITE() + 'rechtliches/impressum.html', dse = SITE() + 'rechtliches/datenschutz.html';
  const ph = (t: string) => `<p style="margin:0 0 14px">${escHtml(t).replace(/\n/g, '<br>')}</p>`;
  const btn = buttons.map(([l, u], i) => i === 0
    ? `<a href="${u}" style="display:inline-block;background:#0a6b5b;color:#fff;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:600;margin:0 8px 8px 0">${escHtml(l)}</a>`
    : `<a href="${u}" style="display:inline-block;color:#0a6b5b;font-weight:600;padding:14px 4px">${escHtml(l)}</a>`).join('');
  const foot = `${escHtml(T.foot)}${op ? ` ${escHtml(T.op)}: ${escHtml(op)}` : ''} · <a href="${imp}" style="color:#6e6e73">${escHtml(T.imp)}</a> · <a href="${dse}" style="color:#6e6e73">${escHtml(T.dse)}</a>`;
  const html = `<div dir="${lang === 'ar' ? 'rtl' : 'ltr'}" style="font:16px/1.5 system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#1c1c1e"><h2 style="margin:0 0 16px">${escHtml(subject)}</h2>${paras.map(ph).join('')}${btn ? `<p style="margin:20px 0">${btn}</p>` : ''}${after.map(ph).join('')}<p style="color:#6e6e73;font-size:12px;margin-top:28px">${foot}</p></div>`;
  const text = [...paras, ...buttons.map(([l, u]) => `${l}: ${u}`), ...after, '', `${T.foot}${op ? ` ${T.op}: ${op}` : ''}\n${T.imp}: ${imp}\n${T.dse}: ${dse}`].join('\n\n');
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
  });
  if (!res.ok) console.error('Brevo lehnt Mail ab:', res.status, (await res.text().catch(() => '')).slice(0, 200));
  return res.ok;
}
async function userProfile(admin: ReturnType<typeof createClient>, owner: string) {
  const { data } = await admin.from('kv').select('data').eq('path', `data/users/${owner}/main`).maybeSingle();
  const d = (data && data.data) as Record<string, string> | null;
  const lang = d && d.language && CONTRACT_TEXT[d.language] ? d.language : 'de';
  const name = d && typeof d.company_name === 'string' ? d.company_name.replace(/[\r\n<>]/g, ' ').trim().slice(0, 80) : '';
  return { lang, name };
}
function contractLetter(lang: string, name: string, stage: CStage | 'gone', date: string) {
  const T = CONTRACT_TEXT[lang] || CONTRACT_TEXT.de, M = T[stage], fill = (x: string) => x.replace(/\{\{date\}\}/g, date);
  return { subject: fill(M.s), paras: [name ? T.hi.replace('{{name}}', name) : T.hi0, ...M.p.map(fill)], after: (M.after || []).map(fill), first: fill(M.p[0]) };
}
async function contractDaily(admin: ReturnType<typeof createClient>) {
  const { data: due, error } = await admin.rpc('appbuero_contract_due');
  if (error) throw error;
  const rows = ((due || []) as { owner: string; email: string | null; anon: boolean; stage: string | null; delete_at: string | null }[]).filter((r) => r.stage);
  const stats = { cend: 0, c30: 0, c14: 0, c7: 0, c2: 0, deleted: 0, goneMails: 0, mails: 0, pushes: 0, mailFailed: 0 };
  const blocked = rows.some((r) => r.email) ? await mailBlocked() : false;
  if (blocked) console.error('Brevo hat in den letzten 24 Std. Mails abgelehnt – Hinweise nach Vertragsende werden morgen wiederholt');
  const fmt = (iso: number | string, lang: string) => new Date(iso).toLocaleDateString(LOCALE[lang] || 'de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });
  for (const r of rows) {
    const { lang, name } = await userProfile(admin, r.owner);
    if (r.stage === 'c_delete') {
      // Zweite Sicherung direkt vor dem Löschen: Vertrag verlängert, Anfrage „weiter nutzen“ oder 90 Tage noch nicht um → nie löschen
      const { data: sub } = await admin.from('subscriptions').select('status, paid_until, abo_requested_at').eq('owner', r.owner).maybeSingle();
      const pu = sub && sub.paid_until ? Date.parse(sub.paid_until) : NaN;
      if (!sub || sub.status !== 'active' || !(pu + 90 * 86400000 <= Date.now()) || (sub.abo_requested_at && Date.parse(sub.abo_requested_at) >= pu)) continue;
      if (!(await deleteAccount(admin, r.owner))) continue;
      stats.deleted++;
      if (r.email && !blocked) {
        const L = contractLetter(lang, name, 'gone', '');
        try { if (await sendLetter(r.email, lang, L.subject, L.paras, L.after, [])) stats.goneMails++; } catch (e) { console.error('Mail gelöscht', (e as Error).message); }
      }
      continue;
    }
    if (!C_STAGES.includes(r.stage as CStage)) continue;
    const stage = r.stage as CStage;
    // Letzter Hinweis: Löschtag frühestens 2 Tage nach dieser Nachricht (falls der tägliche Lauf ausgefallen war)
    const del = r.delete_at ? Date.parse(r.delete_at) : Date.now();
    const date = fmt(stage === 'c2' ? Math.max(del, Date.now() + 2 * 86400000) : del, lang);
    const L = contractLetter(lang, name, stage, date), T = CONTRACT_TEXT[lang] || CONTRACT_TEXT.de;
    const body = L.first.charAt(0).toUpperCase() + L.first.slice(1);
    const { data: subs } = await admin.from('push_subs').select('endpoint,p256dh,auth,lang,space,owner').eq('owner', r.owner);
    let pushed = 0;
    if (vapid()) for (const s of (subs || []) as Sub[]) { if (await sendTo(admin, s, { title: L.subject, body, lang, tag: 'appbuero-vertrag', url: './?tarif=1' })) { stats.pushes++; pushed++; } }
    if (r.email) {
      let sent = false;
      if (!blocked) { try { sent = await sendLetter(r.email, lang, L.subject, L.paras, L.after, [[T.go, SITE() + '?tarif=1'], [T.dl, SITE() + '?export=1']]); } catch (e) { console.error('Mail', stage, (e as Error).message); } }
      if (sent) stats.mails++;
      else { console.error(`Mail nicht angenommen (Vertrag, Stufe ${stage}) – Wiederholung beim nächsten Tageslauf`); if (!pushed) { stats.mailFailed++; continue; } }
    } // ohne E-Mail (kommt bei zahlenden Kunden praktisch nicht vor): Hinweis steht oben in der App, Ablauf geht weiter
    const { data: cur } = await admin.from('subscriptions').select('contract_notified').eq('owner', r.owner).maybeSingle();
    const notified = Object.assign({}, (cur && cur.contract_notified) || {}, { [stage]: new Date().toISOString() });
    await admin.from('subscriptions').update({ contract_notified: notified, updated_at: new Date().toISOString() }).eq('owner', r.owner);
    stats[stage]++;
  }
  return stats;
}
/** Abgelaufene Freigabe-Links: verschlüsselte Datei löschen (Datensparsamkeit), Eintrag bleibt als „abgelaufen“ sichtbar */
async function sharesCleanup(admin: ReturnType<typeof createClient>) {
  const cutoff = new Date(Date.now() - 86400000).toISOString();
  const { data, error } = await admin.from('shares').select('id,path').lt('expires_at', cutoff).neq('path', '').limit(1000);
  if (error) throw error;
  const rows = (data || []) as { id: string; path: string }[];
  if (!rows.length) return { removed: 0 };
  await admin.storage.from('shares').remove(rows.map((r) => r.path));
  for (const r of rows) await admin.from('shares').update({ path: '' }).eq('id', r.id);
  return { removed: rows.length };
}
/* ---------- F1 Beleg-Postfach (02.12.2026): Brevo „Inbound parsing“ → Anhänge in den privaten Speicher „inbox“ ---------- */
const INBOX_DOMAIN = () => (Deno.env.get('INBOX_DOMAIN') || 'belege.appbuero.de').toLowerCase();
const INBOX_TYPES = /^(application\/pdf|image\/(jpeg|png|heic|heif|webp)|application\/xml|text\/xml)$/i;
const INBOX_MAX_FILE = 10 * 1024 * 1024, INBOX_MAX_FILES = 10, INBOX_PER_DAY = 50;
/** Anhang-Name aus der Mail: Prozent-Kodierung („Kn%C3%B6llchen“) auflösen, Steuerzeichen/Pfadzeichen ersetzen (03.12.2026) */
const mailFileName = (n: unknown) => { let x = String(n || '').trim(); if (/%[0-9a-f]{2}/i.test(x)) { try { x = decodeURIComponent(x); } catch { /* unverändert */ } } return x.replace(/[\u0000-\u001f\/\\]+/g, '_').slice(0, 120) || 'Anhang'; };
const safeFile = (n: string) => (n || 'Anhang').normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '_').slice(-80) || 'Anhang';
type InItem = { To?: { Address?: string }[]; Recipients?: string[]; From?: { Address?: string; Name?: string }; Subject?: string;
  RawTextBody?: string; ExtractedMarkdownMessage?: string; SpamScore?: number; Spam?: { Score?: number };
  Attachments?: { Name?: string; ContentType?: string; ContentLength?: number; DownloadToken?: string }[] };
/** Mail-Text lesbar machen (03.12.2026): Brevo liefert HTML-Mails teils als maskiertes HTML („&lt;html&gt;…“) → Klartext, Links bleiben sichtbar.
 *  Linear (Zerlegen an Tags, keine verschachtelten Suchmuster), damit auch riesige oder kaputte Mails nicht hängen. */
const MAIL_ENT: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ' };
function mailDecode(s: string) {
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,8}|[a-z]{2,6});/gi, (m, e) => {
    const l = e.toLowerCase();
    if (l[0] === '#') { const n = l[1] === 'x' ? parseInt(l.slice(2), 16) : parseInt(l.slice(1), 10); return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : ''; }
    return MAIL_ENT[l] != null ? MAIL_ENT[l] : m;
  });
}
function mailText(raw: unknown) {
  let t = String(raw == null ? '' : raw).slice(0, 200000); // Obergrenze gegen sehr große Mails
  for (let k = 0; k < 3 && /&(amp;)*lt;\/?[a-z!]/i.test(t); k++) t = mailDecode(t);
  if (/<\/?[a-z!][^<>]*>/i.test(t)) {
    const SKIP = ['head', 'style', 'script', 'title'], NL = ['p', 'div', 'tr', 'table', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
    let out = '', skip = '', href = '', at: string | null = null;
    const put = (x: string) => { if (at != null) at += x; else out += x; };
    const endA = () => { if (at == null) return; const x = mailDecode(at.replace(/\s+/g, ' ').trim()), h = mailDecode(href); at = null;
      out += !/^https?:\/\//i.test(h) || !x || x === h ? (x || (/^https?:\/\//i.test(h) ? h : '')) : `${x} (${h})`; };
    for (const p of t.split(/(<[^<>]*>)/)) {
      const m = p[0] === '<' && p.length > 1 && p[p.length - 1] === '>' ? /^<\s*(\/?)\s*([a-z0-9!]+)/i.exec(p) : null;
      if (!m) { if (!skip) put(p); continue; }
      const close = !!m[1], name = m[2].toLowerCase();
      if (skip) { if (close && name === skip) skip = ''; continue; }
      if (name[0] === '!') continue;
      if (!close && SKIP.includes(name)) { if (!/\/>$/.test(p)) skip = name; continue; }
      if (name === 'a') { if (close) endA(); else { endA(); const h = /href\s*=\s*["']?([^"'\s>]+)/i.exec(p); href = h ? h[1] : ''; at = ''; } continue; }
      if (name === 'br' || (close && NL.includes(name))) put('\n');
      else if (!close && name === 'li') put('\n• ');
    }
    endA(); t = out;
  }
  t = mailDecode(t).replace(/\r\n?/g, '\n').replace(/ /g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  return t.trim();
}
async function inboundMail(admin: ReturnType<typeof createClient>, items: InItem[]) {
  const key = Deno.env.get('BREVO_API_KEY'); const dom = INBOX_DOMAIN();
  const stats = { stored: 0, unknown: 0, spam: 0, limited: 0, files: 0 };
  for (const it of (items || []).slice(0, 20)) {
    const spam = Number(it.SpamScore ?? it.Spam?.Score ?? 0);
    if (spam >= 5) { stats.spam++; continue; }
    const rcpts = [...(it.Recipients || []), ...(it.To || []).map((t) => t.Address || '')].map((a) => String(a).toLowerCase().trim());
    const keys = [...new Set(rcpts.filter((a) => a.endsWith('@' + dom)).map((a) => a.split('@')[0]).filter((k) => /^[a-z0-9]{6,16}$/.test(k)))];
    for (const k of keys.slice(0, 3)) {
      const { data: row } = await admin.from('inbox_keys').select('owner').eq('key', k).maybeSingle();
      if (!row) { stats.unknown++; continue; }
      const owner = String(row.owner);
      const { count } = await admin.from('inbox').select('id', { count: 'exact', head: true }).eq('owner', owner).gte('received_at', new Date(Date.now() - 86400000).toISOString());
      if ((count || 0) >= INBOX_PER_DAY) { stats.limited++; continue; }
      const id = crypto.randomUUID(); const files: { name: string; type: string; path: string; size: number }[] = [];
      for (const [i, a] of (it.Attachments || []).entries()) {
        if (files.length >= INBOX_MAX_FILES || !a.DownloadToken || !key) break;
        const type = String(a.ContentType || '').split(';')[0].trim();
        if (!INBOX_TYPES.test(type) || Number(a.ContentLength || 0) > INBOX_MAX_FILE) continue;
        try {
          const r = await fetch('https://api.brevo.com/v3/inbound/attachments/' + encodeURIComponent(a.DownloadToken), { headers: { 'api-key': key } });
          if (!r.ok) continue;
          const bytes = new Uint8Array(await r.arrayBuffer());
          if (!bytes.length || bytes.length > INBOX_MAX_FILE) continue;
          const orig = mailFileName(a.Name), name = safeFile(orig), path = `${owner}/${id}/${i}-${name}`;
          const up = await admin.storage.from('inbox').upload(path, bytes, { contentType: type, upsert: false });
          if (up.error) continue;
          files.push({ name: orig, type, path, size: bytes.length }); stats.files++;
        } catch { /* nächster Anhang */ }
      }
      const body = mailText(it.RawTextBody || it.ExtractedMarkdownMessage || '').slice(0, 30000);
      if (!files.length && body.trim().length < 20) continue; // leere Mail
      const { error } = await admin.from('inbox').insert({ id, owner, from_addr: String(it.From?.Address || '').slice(0, 200), subject: String(it.Subject || '').slice(0, 300), body, files });
      if (error) { if (files.length) await admin.storage.from('inbox').remove(files.map((f) => f.path)); console.error('inbox', error.message); continue; }
      stats.stored++;
    }
  }
  return stats;
}
/** Nicht übernommene Post nach 30 Tagen löschen (Datensparsamkeit) */
async function inboxCleanup(admin: ReturnType<typeof createClient>) {
  const { data, error } = await admin.from('inbox').select('id,files').lt('received_at', new Date(Date.now() - 30 * 86400000).toISOString()).limit(1000);
  if (error) throw error;
  const rows = (data || []) as { id: string; files: { path: string }[] }[];
  const paths = rows.flatMap((r) => (r.files || []).map((f) => f.path));
  if (paths.length) await admin.storage.from('inbox').remove(paths);
  if (rows.length) await admin.from('inbox').delete().in('id', rows.map((r) => r.id));
  return { removed: rows.length };
}
/** P1 Sicherheit (11.12.2026): eigenes Fehlerprotokoll der App (Tabelle client_errors, nur Fehlertext ohne Kundendaten).
 *  Täglich: Einträge älter als 30 Tage löschen; gab es in den letzten 24 Std. Fehler, bekommt der Betreiber eine kurze Mail. */
async function errorsDaily(admin: ReturnType<typeof createClient>) {
  await admin.from('client_errors').delete().lt('at', new Date(Date.now() - 30 * 864e5).toISOString());
  const { data, error } = await admin.from('client_errors').select('msg,src').gte('at', new Date(Date.now() - 864e5).toISOString()).order('at', { ascending: false }).limit(500);
  if (error) throw error;
  const rows = (data || []) as { msg: string; src: string | null }[];
  if (!rows.length) return { count: 0, mailed: 0 };
  const groups = new Map<string, number>();
  for (const r of rows) { const k = String(r.msg || '').slice(0, 160) + (r.src ? ' (' + String(r.src).slice(0, 60) + ')' : ''); groups.set(k, (groups.get(k) || 0) + 1); }
  const top = [...groups.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${n}× ${k}`);
  const ref = (() => { try { return new URL(Deno.env.get('SUPABASE_URL') || '').hostname.split('.')[0]; } catch { return ''; } })();
  const url = 'https://supabase.com/dashboard/project/' + ref + '/editor';
  const count = rows.length >= 500 ? 'Über 500' : String(rows.length);
  const { data: ops } = await admin.from('operators').select('email');
  let mailed = 0;
  for (const o of (ops || []) as { email: string }[]) {
    if (await sendMail(o.email, `AppBüro: ${count} Fehler in der App (letzte 24 Std.)`, `Die App hat Fehler gemeldet (ohne Kundendaten). Häufigste Meldungen: ${top.join(' · ')}`, 'Fehlerprotokoll öffnen (Tabelle client_errors)', url)) mailed++;
  }
  console.log(`Fehlerprotokoll: ${rows.length} Fehler in 24 Std., Mail an Betreiber: ${mailed}`);
  return { count: rows.length, mailed };
}
async function daily() {
  const admin = adminClient();
  const out: Record<string, unknown> = {};
  try { out.shares = await sharesCleanup(admin); } catch (e) { out.sharesError = (e as Error).message; }
  try { out.inbox = await inboxCleanup(admin); } catch (e) { out.inboxError = (e as Error).message; }
  try { out.trial = await trialDaily(admin); } catch (e) { out.trialError = (e as Error).message; }
  try { out.contract = await contractDaily(admin); } catch (e) { out.contractError = (e as Error).message; }
  try { out.push = await pushDaily(admin); } catch (e) { out.pushError = (e as Error).message; }
  try { out.errors = await errorsDaily(admin); } catch (e) { out.errorsError = (e as Error).message; }
  // Brevo schaltet API-Schlüssel nach 90 Tagen ohne Nutzung ab: täglich einmal kurz lesen (zugleich Funktionsprüfung)
  const bk = Deno.env.get('BREVO_API_KEY');
  if (bk) { try { const r = await fetch('https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=1', { headers: { 'api-key': bk, accept: 'application/json' } }); out.mailKey = r.ok ? 'ok' : r.status; } catch (e) { out.mailKey = (e as Error).message; } }
  // KI-Kosten (Kostenbremse) täglich ins Log, damit der Monatsverbrauch ohne AWS-Konsole sichtbar ist
  try { const { data: b } = await admin.rpc('ai_budget', { p_day_cap: 1e9, p_month_cap: 1e9 }); if (b) { out.aiSpend = { day: b.day, month: b.month }; console.log(`KI-Kosten: gestern/heute ${b.day} USD, Monat ${b.month} USD`); } } catch { /* egal */ }
  // Wartet ein neueres KI-Modell auf Freischaltung bei AWS (Standard Sonnet 5.5 EU)? Täglich ein Mini-Testaufruf, Ergebnis im Funktions-Log.
  const brKey = Deno.env.get('BEDROCK_API_KEY'), nextModel = Deno.env.get('BEDROCK_NEXT_MODEL') ?? 'eu.anthropic.claude-sonnet-5-5';
  if (brKey && nextModel && nextModel !== Deno.env.get('BEDROCK_MODEL_ID')) {
    try {
      const r = await fetch(`https://bedrock-runtime.${Deno.env.get('BEDROCK_REGION') ?? 'eu-north-1'}.amazonaws.com/model/${encodeURIComponent(nextModel)}/invoke`, {
        method: 'POST', headers: { authorization: `Bearer ${brKey}`, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ anthropic_version: 'bedrock-2023-05-31', max_tokens: 8, messages: [{ role: 'user', content: 'OK?' }] }),
      });
      out.nextModel = r.ok ? 'FREI' : r.status === 403 ? 'GESPERRT' : 'FEHLER ' + r.status;
    } catch (e) { out.nextModel = 'FEHLER ' + (e as Error).message; }
    console.log(`Modellprüfung ${nextModel}: ${out.nextModel}`);
  }
  return json(out);
}

// P7 (12.12.2026): Wer einen zweiten Faktor eingerichtet hat, braucht die höhere Anmeldestufe (aal2) – nur das Passwort reicht dann nicht
function needsMfa(auth: string, user: { factors?: { status: string }[] }) {
  if (!(user.factors || []).some((f) => f.status === 'verified')) return false;
  try { const p = JSON.parse(atob(auth.replace(/^Bearer\s+/i, '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return p.aal !== 'aal2'; } catch { return true; }
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  // Täglicher Aufruf durch pg_cron (ohne Anmeldung, aber mit geheimem Kennwort)
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (cronSecret && req.headers.get('x-cron-secret') === cronSecret) {
    try { const b = await req.json(); if (b.action === 'daily' || b.action === 'push_daily') return await daily(); } catch { /* weiter */ }
    return json({ error: 'Unbekannte Aktion' }, 400);
  }
  // Beleg-Postfach: Brevo liefert eingegangene Mails (nur mit geheimem Kennwort in der Adresse)
  const inSecret = Deno.env.get('INBOUND_SECRET');
  const inParam = new URL(req.url).searchParams.get('inbound');
  if (inParam !== null) {
    if (!inSecret || inParam !== inSecret) return json({ error: 'Nicht erlaubt' }, 403);
    let b: { items?: InItem[] } = {};
    try { b = await req.json(); } catch { return json({ error: 'Ungültige Anfrage' }, 400); }
    try { return json(await inboundMail(adminClient(), Array.isArray(b.items) ? b.items : [])); } catch (e) { console.error('inbound', (e as Error).message); return json({ error: 'Fehler' }, 500); }
  }
  // Öffentlich: Freigabe-Link öffnen (Steuerberater ohne Konto). Der Server liefert nur verschlüsselte Daten;
  // entschlüsselt wird im Browser mit dem Schlüssel aus dem Link (#…) und dem getrennt mitgeteilten Code.
  let pre: Record<string, unknown> | null = null;
  try { pre = await req.clone().json(); } catch { /* kein JSON */ }
  if (pre && pre.action === 'share_get') {
    const id = String(pre.id || '');
    if (!/^[0-9a-f]{32}$/.test(id)) return json({ error: 'Link ungültig', code: 'invalid' }, 400);
    const admin = adminClient();
    const { data: sh, error: dbErr } = await admin.from('shares').select('path,filename,count,expires_at,revoked_at').eq('id', id).maybeSingle();
    // Datenbankfehler nicht als „gesperrt“ ausgeben (01.12.2026: fehlende Rechte sahen aus wie ein gesperrter Link)
    if (dbErr) { console.error('share_get', dbErr.message); return json({ error: 'Der Server ist gerade nicht erreichbar. Bitte später erneut versuchen.', code: 'db' }, 503); }
    if (!sh || sh.revoked_at) return json({ error: 'Dieser Link wurde gesperrt oder existiert nicht.', code: 'revoked' }, 404);
    if (new Date(sh.expires_at) < new Date()) return json({ error: 'Dieser Link ist abgelaufen.', code: 'expired', expires_at: sh.expires_at }, 410);
    // Herztest EO-CL-29: Code-Prüfwert vergleichen, Fehlversuche zählen, nach 5 sperren (ältere Links ohne Prüfwert: wie bisher)
    const check = typeof pre.check === 'string' && /^[0-9a-f]{64}$/.test(pre.check) ? pre.check : null;
    // check_alt: Übergang Umbenennung – Prüfwert älterer Links (bis spätestens 15.12.2026), zählt als derselbe Versuch
    const checkAlt = typeof pre.check_alt === 'string' && /^[0-9a-f]{64}$/.test(pre.check_alt) ? pre.check_alt : null;
    const { data: att, error: attErr } = await admin.rpc('share_attempt', checkAlt ? { p_id: id, p_hash: check, p_hash_alt: checkAlt } : { p_id: id, p_hash: check });
    if (attErr && !/share_attempt|function/i.test(attErr.message)) { console.error('share_attempt', attErr.message); return json({ error: 'Der Server ist gerade nicht erreichbar. Bitte später erneut versuchen.', code: 'db' }, 503); }
    const res = attErr ? 'ok' : String(att || '');
    if (res === 'revoked') return json({ error: 'Dieser Link wurde gesperrt oder existiert nicht.', code: 'revoked' }, 404);
    if (res === 'locked') return json({ error: 'Zu viele falsche Codes – dieser Link ist jetzt gesperrt. Bitte beim Absender einen neuen Link anfordern.', code: 'locked' }, 423);
    if (res.startsWith('wrong:')) { const left = Number(res.slice(6)); return json({ error: left === 1 ? 'Der Code ist falsch. Noch 1 Versuch, dann wird der Link gesperrt.' : `Der Code ist falsch. Noch ${left} Versuche.`, code: 'wrong', left }, 403); }
    const { data: signed, error } = await admin.storage.from('shares').createSignedUrl(sh.path, 300);
    if (error || !signed) return json({ error: 'Datei nicht gefunden', code: 'missing' }, 404);
    await admin.from('shares').update({ last_opened_at: new Date().toISOString() }).eq('id', id);
    return json({ url: signed.signedUrl, filename: sh.filename, count: sh.count, expires_at: sh.expires_at });
  }
  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'Nicht angemeldet', code: 'not_granted' }, 401);
  const supa = createClient(Deno.env.get('SUPABASE_URL')!, (Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY'))!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await supa.auth.getUser();
  if (!u.user) return json({ error: 'Nicht angemeldet', code: 'not_granted' }, 401);
  if (needsMfa(auth, u.user as never)) return json({ error: 'Bitte melden Sie sich mit dem Code aus Ihrer Authenticator-App an.', code: 'mfa_required' }, 403);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'Ungültige Anfrage' }, 400); }
  // P3 (11.12.2026): Aktionen, die etwas anlegen oder senden, erst mit eingelöstem Einladungscode (Löschen/Abmelden/Status immer)
  if (['lexware_upload', 'lexware_key_set', 'push_subscribe', 'push_test'].includes(String(body.action))) {
    const { data: inv } = await adminClient().rpc('invite_ok', { p_owner: u.user.id });
    if (inv !== true) return json({ error: 'Bitte lösen Sie zuerst Ihren Einladungscode ein.', code: 'invite_required' }, 403);
  }
  try {
    switch (body.action) {
      case 'lexware_upload': return await lexwareUpload(adminClient(), u.user.id, body as never);
      case 'lexware_key_set': return await lexKeySet(adminClient(), u.user.id, body.key);
      case 'lexware_key_delete': { await adminClient().from('secrets').delete().eq('owner', u.user.id).eq('name', 'lexware'); return json({ ok: true }); }
      case 'lexware_key_status': {
        const { data } = await adminClient().from('secrets').select('hint').eq('owner', u.user.id).eq('name', 'lexware').maybeSingle();
        return json({ set: !!data, hint: data ? data.hint : null });
      }
      case 'push_subscribe': {
        const sub = (body.sub || {}) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
        if (!sub.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) return json({ error: 'Ungültiges Gerät' }, 400);
        const lang = ['de', 'tr', 'pl', 'ru', 'ar', 'ro'].includes(String(body.lang)) ? String(body.lang) : 'de';
        const space = body.space === 'demo' ? 'demo' : 'main';
        const { error } = await supa.from('push_subs').upsert({ endpoint: sub.endpoint, owner: u.user.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth, lang, space }, { onConflict: 'endpoint' });
        if (error) return json({ error: error.message }, 500);
        return json({ ok: true });
      }
      case 'push_unsubscribe': {
        await supa.from('push_subs').delete().eq('endpoint', String(body.endpoint || ''));
        return json({ ok: true });
      }
      case 'push_test': {
        if (!vapid()) return json({ error: 'Erinnerung auf dem Server noch nicht eingerichtet (VAPID fehlt)', code: 'not_configured' }, 503);
        const { data: s } = await supa.from('push_subs').select('endpoint,p256dh,auth,lang,space,owner').eq('endpoint', String(body.endpoint || '')).maybeSingle();
        if (!s) return json({ error: 'Gerät nicht angemeldet', code: 'not_subscribed' }, 404);
        const admin = adminClient();
        const ok = await sendTo(admin, s as Sub, await summary(admin, s as Sub));
        return ok ? json({ ok: true }) : json({ error: 'Senden fehlgeschlagen', code: 'push_failed' }, 502);
      }
      case 'account_delete': {
        // Nur auf ausdrücklichen Wunsch: der Kunde tippt das Bestätigungswort und hat den Hinweis auf die Aufbewahrungspflicht bestätigt.
        if (body.confirm !== 'LÖSCHEN' || body.retention_ack !== true) return json({ error: 'Bestätigung fehlt', code: 'confirm_required' }, 400);
        const ok = await deleteAccount(adminClient(), u.user.id);
        return ok ? json({ ok: true }) : json({ error: 'Löschen fehlgeschlagen', code: 'unavailable' }, 502);
      }
      default: return json({ error: 'Unbekannte Aktion', code: 'unknown_action' }, 400);
    }
  } catch (e) {
    return json({ error: (e as Error).message, code: 'unavailable' }, 502);
  }
});
