// Supabase Edge Function „ai“ (live: smooth-processor) für die AppBüro Web-App – einzige Stelle mit dem KI-Schlüssel.
// KI-Anbieter: NUR Claude über Amazon Bedrock im EU-Verbund (Aufruf eu-north-1 Stockholm, Verarbeitung nur in EU-Regionen).
// Secrets: BEDROCK_API_KEY, BEDROCK_MODEL_ID (EU-Inferenzprofil, z. B. eu.anthropic.claude-sonnet-4-6), optional BEDROCK_REGION (Standard eu-north-1),
// AI_START_MONTH_LIMIT / AI_FULL_MONTH_LIMIT (Standard 120 / 300 je Monat), AI_START_MONTH_USD / AI_FULL_MONTH_USD (Kostenbremse je Konto, 3 / 5 USD),
// AI_DEMO_DAILY_LIMIT (Standard 5, Konten ohne E-Mail), AI_DAY_CAP_USD / AI_MONTH_CAP_USD (Kostenbremse für alle zusammen).
// P1 Sicherheit (11.12.2026): Der frühere Weg zu api.anthropic.com (USA) ist vollständig entfernt – auch kein Notbetrieb.
// Fehlt Bedrock oder fällt es aus, ist nur die KI nicht verfügbar; Unterlagen verlassen dafür nie die EU.
// „Verify JWT“ AUS – die Funktion prüft die Anmeldung selbst (auth.getUser).
// Sicherheit (08.11.2026): KI-Zähler nur über den Service-Schlüssel; Anfragen auf den Bedarf von AppBüro begrenzt;
// nach der Probezeit (nur lesen) keine KI-Auswertungen mehr.
// Kostenbremse (08.12.2026): vor jeder Auswertung Tages-/Monatsdeckel prüfen, danach geschätzte Kosten aus den Token-Angaben buchen
// (AI_PRICE_IN_PER_M / AI_PRICE_OUT_PER_M, Standard 3,30 / 16,50 USD je Mio. Token).
import { createClient } from 'npm:@supabase/supabase-js@2';

const BEDROCK_MODEL = Deno.env.get('BEDROCK_MODEL_ID') ?? '';
const BEDROCK_KEY = Deno.env.get('BEDROCK_API_KEY') ?? '';
const BEDROCK_REGION = Deno.env.get('BEDROCK_REGION') ?? 'eu-north-1';
// Nur EU: Region muss eine EU-Region sein, Modell ein EU-Inferenzprofil (eu.…). Sonst gilt die KI als nicht eingerichtet.
const EU_ONLY = /^eu-[a-z]+-\d$/.test(BEDROCK_REGION) && /^eu\./.test(BEDROCK_MODEL);
const READY = !!BEDROCK_KEY && !!BEDROCK_MODEL && EU_ONLY;
const NOT_SET = !BEDROCK_KEY || !BEDROCK_MODEL ? 'BEDROCK_API_KEY / BEDROCK_MODEL_ID fehlt' : 'nur EU-Region und EU-Modell (eu.…) erlaubt';
const MAX_IMAGES = 20;               // AppBüro wertet höchstens 20 Seiten je Dokument aus
const MAX_PROMPT = 100000;           // Zeichen (E-Rechnung bis 60.000 + Anweisungen)
const MAX_IMAGE_B64 = 1_500_000;     // je Seitenbild (AppBüro speichert Seiten unter 240 KB)
const MAX_TOKENS = 6000;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'content-type': 'application/json' } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const RETRY = new Set([408, 429, 500, 502, 503, 504, 529]);

type Img = { type: string; data: string };
type Cost = { usd: number };
const PRICE_IN = Number(Deno.env.get('AI_PRICE_IN_PER_M') ?? 3.3) / 1e6;
const PRICE_OUT = Number(Deno.env.get('AI_PRICE_OUT_PER_M') ?? 16.5) / 1e6;
const DAY_CAP = Number(Deno.env.get('AI_DAY_CAP_USD') ?? 20);
const MONTH_CAP = Number(Deno.env.get('AI_MONTH_CAP_USD') ?? 50);

async function callClaude(prompt: string, images: Img[], wantJson: boolean, maxTokens: number, cost: Cost = { usd: 0 }): Promise<string> {
  const content: Record<string, unknown>[] = images.map((i) => ({
    type: 'image', source: { type: 'base64', media_type: i.type === 'image/png' ? 'image/png' : 'image/jpeg', data: i.data },
  }));
  content.push({ type: 'text', text: prompt });
  const system = wantJson
    ? 'Du bist der Büroassistent von AppBüro für kleine Betriebe in Deutschland. Antworte ausschließlich mit einem einzigen gültigen JSON-Wert, ohne Erklärtext und ohne Markdown. Innerhalb von Texten nur typografische Anführungszeichen „…“ verwenden, nie gerade (\"). Erfinde keine Angaben; unbekannte Werte sind null. Deutsche Texte für die Nutzer sprechen sie immer mit „Sie“ an.'
    : 'Du bist der Büroassistent von AppBüro für kleine Betriebe in Deutschland. Antworte sachlich, klar und ohne Markdown-Formatierung. Deutsche Texte für die Nutzer sprechen sie immer mit „Sie“ an.';
  const end = Date.now() + 140000;
  let last = 0;
  for (let attempt = 0; attempt < 5 && Date.now() < end - 5000; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), Math.min(90000, end - Date.now()));
    let res: Response;
    try {
      res = await fetch(`https://bedrock-runtime.${BEDROCK_REGION}.amazonaws.com/model/${encodeURIComponent(BEDROCK_MODEL)}/invoke`, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'authorization': `Bearer ${BEDROCK_KEY}`, 'content-type': 'application/json', 'accept': 'application/json' },
        body: JSON.stringify({ anthropic_version: 'bedrock-2023-05-31', max_tokens: maxTokens, system, messages: [{ role: 'user', content }] }),
      });
    } catch {
      clearTimeout(timer); await sleep(1000 * 2 ** attempt); continue;
    }
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const u = data.usage || {};
      cost.usd += (Number(u.input_tokens) || 0) * PRICE_IN + (Number(u.cache_creation_input_tokens) || 0) * PRICE_IN * 1.25
        + (Number(u.cache_read_input_tokens) || 0) * PRICE_IN * 0.1 + (Number(u.output_tokens) || 0) * PRICE_OUT;
      if (data.stop_reason === 'max_tokens') console.error(`KI-Antwort abgeschnitten (Bedrock, max_tokens ${maxTokens})`);
      return (data.content as { type: string; text?: string }[]).filter((b) => b.type === 'text').map((b) => b.text).join('');
    }
    last = res.status;
    const text = await res.text();
    if (!RETRY.has(res.status)) throw new Error(`Bedrock ${res.status}: ${text.slice(0, 200)}`);
    const ra = Number(res.headers.get('retry-after'));
    await sleep(Math.min(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 1000 * 2 ** attempt, Math.max(0, end - Date.now() - 5000)));
  }
  const e = new Error(`KI gerade ausgelastet (${last})`); (e as Error & { code?: string }).code = 'busy'; throw e;
}

/** JSON aus der Antwort lösen (auch wenn das Modell doch Text drumherum schreibt) */
function parseJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(t); } catch { /* weiter */ }
  const a = t.search(/[[{]/), b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  if (a >= 0 && b > a) {
    const cut = t.slice(a, b + 1);
    try { return JSON.parse(cut); } catch { /* weiter */ }
    // Häufigster Modellfehler: echte Zeilenumbrüche/Tabs in Zeichenketten (z. B. mehrzeilige Anschriften) und Kommas vor } oder ].
    try { return JSON.parse(repairJson(cut)); } catch { /* weiter */ }
    // Text nach dem JSON (z. B. Hinweise mit eigenen Klammern): nur den ersten vollständigen JSON-Wert nehmen.
    const first = firstJsonValue(t.slice(a));
    if (first) {
      try { return JSON.parse(first); } catch { /* weiter */ }
      try { return JSON.parse(repairJson(first)); } catch { /* weiter */ }
    }
  }
  let why = '';
  try { JSON.parse(t); } catch (e) { why = (e as Error).message; }
  // Nur Form, keine Inhalte protokollieren (Länge, Fehlerstelle, Zeichen davor/danach als Klassen).
  const m = /position (\d+)/.exec(why); const pos = m ? Number(m[1]) : -1;
  const shape = (x: string) => x.replace(/[A-Za-zÄÖÜäöüß]/g, 'a').replace(/\d/g, '9');
  console.error(`JSON-Fehler: Länge ${text.length}, Start ${shape(t.slice(0, 12))}, Ende ${shape(t.slice(-12))}, ${why.replace(/"[^"]*"/g, "…").slice(0, 80)}${pos >= 0 ? ', Umgebung ' + shape(t.slice(Math.max(0, pos - 25), pos + 25)) : ''}`);
  throw new Error('Antwort war kein JSON');
}
function firstJsonValue(t: string): string | null {
  let depth = 0, inStr = false, esc = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') { depth--; if (depth === 0) return t.slice(0, i + 1); }
  }
  return null;
}
function repairJson(t: string): string {
  // Repariert typische Modellfehler: echte Zeilenumbrüche/Tabs in Zeichenketten, gerade Anführungszeichen mitten im Text
  // (z. B. „Mahnung" statt „Mahnung“ – Sonnet 4.6 über Bedrock, 03.12.2026) und Kommas vor } oder ].
  let out = '', inStr = false, esc = false, deOpen = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inStr) {
      if (esc) { esc = false; out += ch; continue; }
      if (ch === '\\') { esc = true; out += ch; continue; }
      if (ch === '„') deOpen++;
      if (ch === '“' && deOpen > 0) deOpen--;
      if (ch === '"') {
        let j = i + 1; while (j < t.length && /\s/.test(t[j])) j++;
        const next = j < t.length ? t[j] : '';
        if (deOpen > 0) { deOpen--; out += '“'; continue; }          // schließt ein deutsches „…
        if (next && !/[,}\]:]/.test(next)) { out += '\\"'; continue; } // Anführungszeichen im Text
        inStr = false; out += ch; continue;
      }
      out += ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : ch === '\t' ? '\\t' : ch < ' ' ? ' ' : ch;
    } else { if (ch === '"') { inStr = true; deOpen = 0; } out += ch; }
  }
  return out.replace(/,\s*([}\]])/g, '$1');
}

// P7 (12.12.2026): Wer einen zweiten Faktor eingerichtet hat, braucht die höhere Anmeldestufe (aal2) – nur das Passwort reicht dann nicht
function needsMfa(auth: string, user: { factors?: { status: string }[] }) {
  if (!(user.factors || []).some((f) => f.status === 'verified')) return false;
  try { const p = JSON.parse(atob(auth.replace(/^Bearer\s+/i, '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return p.aal !== 'aal2'; } catch { return true; }
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!READY) { console.error('KI nicht eingerichtet: ' + NOT_SET); return json({ error: 'Die KI-Auswertung ist gerade nicht verfügbar.', code: 'not_configured' }, 503); }
  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'Nicht angemeldet', code: 'not_granted' }, 401);
  const supa = createClient(Deno.env.get('SUPABASE_URL')!, (Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY'))!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await supa.auth.getUser();
  if (!u.user) return json({ error: 'Nicht angemeldet', code: 'not_granted' }, 401);
  if (needsMfa(auth, u.user as never)) return json({ error: 'Bitte melden Sie sich mit dem Code aus Ihrer Authenticator-App an.', code: 'mfa_required' }, 403);
  // Zähler und Kontostatus nur mit dem Service-Schlüssel (Nutzer haben darauf keinen Zugriff)
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  let body: { prompt?: unknown; images?: unknown; json?: unknown; max_tokens?: unknown };
  try { body = await req.json(); } catch { return json({ error: 'Ungültige Anfrage' }, 400); }
  if (!body.prompt || typeof body.prompt !== 'string') return json({ error: 'Kein Text' }, 400);
  if (body.prompt.length > MAX_PROMPT) return json({ error: 'Anfrage zu groß', code: 'too_large' }, 413);
  const images: Img[] = [];
  if (body.images !== undefined) {
    if (!Array.isArray(body.images) || body.images.length > MAX_IMAGES) return json({ error: `Höchstens ${MAX_IMAGES} Seiten je Auswertung`, code: 'too_large' }, 413);
    for (const i of body.images as Img[]) {
      if (!i || typeof i.data !== 'string' || !/^image\/(jpeg|png)$/.test(String(i.type || 'image/jpeg'))) return json({ error: 'Nur JPEG- oder PNG-Bilder', code: 'bad_input' }, 400);
      if (i.data.length > MAX_IMAGE_B64) return json({ error: 'Seitenbild zu groß', code: 'too_large' }, 413);
      images.push({ type: String(i.type || 'image/jpeg'), data: i.data });
    }
  }
  const wantJson = body.json === true;
  const maxTokens = Math.max(256, Math.min(MAX_TOKENS, Number(body.max_tokens) || (wantJson ? 6000 : 4000)));

  // P3 (11.12.2026): Testphase nur mit Einladungscode – ohne eingelösten Code keine KI (schließt auch bei Fehlern der Prüfung)
  const { data: inv } = await admin.rpc('invite_ok', { p_owner: u.user.id });
  if (inv !== true) return json({ error: 'Bitte lösen Sie zuerst Ihren Einladungscode ein.', code: 'invite_required' }, 403);
  const { data: acc } = await admin.rpc('appbuero_account', { p_owner: u.user.id });
  if (acc && (acc.state === 'readonly' || acc.state === 'expired')) {
    return json({ error: 'Ihr Test ist beendet. Neue Auswertungen gibt es wieder mit „AppBüro weiter nutzen“.', code: 'read_only' }, 403);
  }
  // Kostenbremse: schützt vor unerwartet hohen KI-Kosten (z. B. Testläufe, Missbrauch). Ist die Prüfung selbst nicht möglich, läuft die KI weiter (AWS-Limit als letzte Sicherung).
  try {
    const { data: bud, error: bErr } = await admin.rpc('ai_budget', { p_day_cap: DAY_CAP, p_month_cap: MONTH_CAP });
    if (bErr) console.error('Kostenbremse nicht prüfbar:', bErr.message);
    else if (bud && bud.ok === false) {
      console.error(`Kostenbremse aktiv: heute ${bud.day} USD (Deckel ${DAY_CAP}), Monat ${bud.month} USD (Deckel ${MONTH_CAP})`);
      return json({ error: 'Die KI-Auswertung ist gerade vorübergehend pausiert. Bitte versuchen Sie es später noch einmal. Ihre Unterlagen sind sicher gespeichert.', code: 'busy' }, 503);
    }
  } catch (e) { console.error('Kostenbremse nicht prüfbar:', (e as Error).message); }
  // KI-Monatsgrenzen je Paket (Dogan 16.12.2026): Start 120 + 3 $, Komplett/Testphase 300 + 5 $ je Monat; ohne E-Mail zusätzlich 5 am Tag.
  const { data: quota, error: qErr } = await admin.rpc('ai_take_month', {
    p_owner: u.user.id,
    p_demo_limit: Number(Deno.env.get('AI_DEMO_DAILY_LIMIT') ?? 5),
    p_start_limit: Number(Deno.env.get('AI_START_MONTH_LIMIT') ?? 120),
    p_full_limit: Number(Deno.env.get('AI_FULL_MONTH_LIMIT') ?? 300),
    p_start_usd: Number(Deno.env.get('AI_START_MONTH_USD') ?? 3),
    p_full_usd: Number(Deno.env.get('AI_FULL_MONTH_USD') ?? 5),
  });
  if (qErr) return json({ error: 'Kontingent nicht prüfbar: ' + qErr.message }, 503);
  if (!quota?.ok) {
    if (quota?.reason === 'day' || quota?.anon) {
      return json({ error: `Ohne E-Mail sind ${quota?.limit} KI-Auswertungen pro Tag möglich. Mit Ihrer E-Mail-Adresse nutzen Sie den vollen Umfang.`, code: 'rate_limited', anon: true }, 429);
    }
    const more = quota?.plan === 'start' ? ' Mit dem Paket Komplett sind mehr Auswertungen möglich.' : '';
    return json({ error: `Ihre KI-Auswertungen für diesen Monat sind aufgebraucht. Ab dem 1. des nächsten Monats geht es weiter. Ihre Unterlagen bleiben vollständig nutzbar.${more}`, code: 'rate_limited', month: true, plan: quota?.plan }, 429);
  }
  const quotaInfo = { used: Number(quota.used) || 0, limit: Number(quota.limit) || 0, plan: quota.plan };

  const cost: Cost = { usd: 0 };
  const book = async () => {
    if (cost.usd <= 0) return;
    const usd = Math.round(cost.usd * 10000) / 10000;
    try { await admin.rpc('ai_spend_add', { p_usd: usd }); } catch { /* egal */ }
    try { await admin.rpc('ai_user_spend_add', { p_owner: u.user.id, p_usd: usd }); } catch { /* egal */ }
  };
  try {
    let provider = 'bedrock';
    let out: { value?: unknown; text?: string };
    let fallbackReason: string | undefined;
    try {
      const text = await callClaude(body.prompt, images, wantJson, maxTokens, cost);
      out = wantJson ? { value: parseJson(text) } : { text };
    } catch (e) {
      // Ausfallsicherung: Scheitert Bedrock (Fehler, Auslastung, kein JSON), wird der Auftrag EINMAL erneut über Bedrock (EU) gestellt.
      // Es gibt keinen Weg außerhalb der EU (Entscheidung 04.12.2026, Code entfernt 11.12.2026).
      console.error('KI-Fehler (bedrock):', (e as Error).message);
      provider = 'bedrock-retry'; fallbackReason = String((e as Error).message || '').slice(0, 300);
      const text = await callClaude(body.prompt, images, wantJson, maxTokens, cost);
      out = wantJson ? { value: parseJson(text) } : { text };
    }
    await book();
    return json({ ...out, provider, quota: quotaInfo, ...(fallbackReason ? { fallback_reason: fallbackReason } : {}) });
  } catch (e) {
    await book();
    try { await admin.rpc('ai_give_back', { p_owner: u.user.id }); } catch { /* egal */ }
    const code = (e as { code?: string }).code;
    return json({ error: (e as Error).message, code: code ?? 'unavailable' }, code === 'busy' ? 503 : 502);
  }
});
