// Server-Funktionen „ai“ und „appbuero-api“ ohne Internet testen: TypeScript übersetzen, Supabase/Claude/Lexware/Brevo/Web-Push nachbauen.
// Prüft u. a.: KI-Zähler nur über den Service-Schlüssel, Größen-Grenzen, „nur lesen“, Lexware-Schlüssel verschlüsselt,
// täglicher Lauf (Nachrichten genau einmal, Löschung), Freigabe-Link.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ts = require(fs.existsSync('/opt/npm-tools/node_modules/typescript') ? '/opt/npm-tools/node_modules/typescript' : 'typescript');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };

/* ---------- Nachbau Supabase (Tabellen im Speicher) ---------- */
function makeSupabase(world) {
  const tables = world.tables;
  function qb(table, role) {
    const st = { f: [], kind: 'select', row: null, single: false, range: null, limit: 0, onConflict: null };
    const rows = () => (tables[table] = tables[table] || []);
    const match = (r) => st.f.every(([c, v, op]) => { const x = c.startsWith('data->>') ? String((r.data || {})[c.slice(7)]) : r[c]; return op === 'lt' ? x < v : op === 'gte' ? x >= v : op === 'neq' ? x !== v : x === v; });
    const run = () => {
      world.log.push(`${role}:${st.kind}:${table}`);
      if (table === 'secrets' && role !== 'service') return { data: null, error: { message: 'permission denied for table secrets' } };
      if (st.kind === 'upsert') {
        const keys = (st.onConflict || 'id').split(',');
        const i = rows().findIndex((r) => keys.every((k) => r[k] === st.row[k]));
        if (i >= 0) rows()[i] = Object.assign({}, rows()[i], st.row); else rows().push(Object.assign({}, st.row));
        return { data: null, error: null };
      }
      if (st.kind === 'update') { rows().filter(match).forEach((r) => Object.assign(r, st.row)); return { data: null, error: null }; }
      if (st.kind === 'delete') { tables[table] = rows().filter((r) => !match(r)); return { data: null, error: null }; }
      let out = rows().filter(match);
      if (st.range) out = out.slice(st.range[0], st.range[1] + 1);
      if (st.limit) out = out.slice(0, st.limit);
      if (st.single) return { data: out[0] ? JSON.parse(JSON.stringify(out[0])) : null, error: null };
      return { data: JSON.parse(JSON.stringify(out)), error: null };
    };
    const b = {
      select() { return b; }, eq(c, v) { st.f.push([c, v]); return b; }, lt(c, v) { st.f.push([c, v, 'lt']); return b; }, gte(c, v) { st.f.push([c, v, 'gte']); return b; }, neq(c, v) { st.f.push([c, v, 'neq']); return b; }, order() { return b; },
      range(a, z) { st.range = [a, z]; return b; }, limit(n) { st.limit = n; return b; }, maybeSingle() { st.single = true; return b; },
      upsert(r, o) { st.kind = 'upsert'; st.row = r; st.onConflict = o && o.onConflict; return b; },
      update(r) { st.kind = 'update'; st.row = r; return b; }, delete() { st.kind = 'delete'; return b; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    return b;
  }
  return {
    createClient(url, key, opts) {
      const auth = opts && opts.global && opts.global.headers && opts.global.headers.Authorization;
      const role = key === 'SERVICE' ? 'service' : 'user';
      const uid = auth && world.tokens[auth.replace('Bearer ', '')];
      return {
        auth: {
          getUser: async () => ({ data: { user: uid ? { id: uid, is_anonymous: !!world.anon[uid], factors: (world.mfa || {})[uid] ? [{ status: 'verified' }] : [] } : null } }),
          admin: { deleteUser: async (id) => { world.deleted.push(id); for (const t of Object.keys(tables)) tables[t] = tables[t].filter((r) => r.owner !== id); return { error: null }; } },
        },
        from: (t) => qb(t, role),
        rpc: async (name, args) => {
          world.log.push(`${role}:rpc:${name}`);
          if (['ai_take', 'ai_take_month', 'ai_user_spend_add', 'ai_give_back', 'appbuero_account', 'appbuero_trial_due', 'appbuero_contract_due'].includes(name) && role !== 'service') return { data: null, error: { message: 'permission denied for function ' + name } };
          return world.rpc[name](args);
        },
        storage: { from: () => ({
          list: async (owner) => ({ data: (world.files[owner] || []).map((n) => ({ name: n })) }),
          remove: async (paths) => { world.removed.push(...paths); return { data: null }; },
          createSignedUrl: async (p) => ({ data: { signedUrl: 'https://signed.test/' + p }, error: null }),
        }) },
      };
    },
  };
}
function load(file, world, env) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', file), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  let handler = null;
  const sandbox = {
    require: (m) => (m.startsWith('npm:@supabase') ? makeSupabase(world) : m.startsWith('npm:web-push') ? { __esModule: true, default: world.webpush } : require(m)),
    exports: {}, module: { exports: {} }, console, crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, URL, Response, Request, Headers, FormData, Blob, AbortController, setTimeout, clearTimeout, Promise, Intl, Date, Math, JSON, Number, String, Array, Object, Set, Map, Uint8Array, Error,
    fetch: (u, o) => world.fetch(String(u), o),
    Deno: { env: { get: (k) => env[k] }, serve: (h) => { handler = h; } },
  };
  vm.runInNewContext(js, sandbox, { filename: file });
  return (body, token, headers = {}) => handler(new Request('https://fn.test/', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}, headers), body: JSON.stringify(body) }));
}
const ENV = { SUPABASE_URL: 'https://p.test', SUPABASE_ANON_KEY: 'ANON', SUPABASE_SERVICE_ROLE_KEY: 'SERVICE', BEDROCK_API_KEY: 'br-test', BEDROCK_MODEL_ID: 'eu.anthropic.claude-test-v1:0', CRON_SECRET: 'cron-geheim',
  APPBUERO_ENC_KEY: 'ein-sehr-langer-zufaelliger-schluessel-123456', BREVO_API_KEY: 'brevo', MAIL_FROM: 'AppBüro <hallo@appbuero.test>', VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' };

(async () => {
  /* ===== KI-Funktion ===== */
  {
    const world = { tables: {}, log: [], tokens: { t1: 'u1', t2: 'u2', tA: 'anon1' }, anon: { anon1: true }, deleted: [], files: {}, removed: [],
      state: { u1: 'trial', u2: 'readonly', anon1: 'trial' }, used: {}, claude: 0, claudeFail: false };
    world.rpc = {
      invite_ok: ({ p_owner }) => ({ data: !(world.noInvite || {})[p_owner], error: null }),
      appbuero_account: ({ p_owner }) => ({ data: { state: world.state[p_owner] }, error: null }),
      ai_take_month: (a) => { const { p_owner, p_demo_limit, p_full_limit } = a; world.takeArgs = a; const anon = !!world.anon[p_owner]; const lim = anon ? p_demo_limit : (world.monthLimit || p_full_limit); world.used[p_owner] = (world.used[p_owner] || 0); if (world.used[p_owner] >= lim) return { data: { ok: false, reason: anon ? 'day' : 'count', limit: lim, anon, plan: world.plan || 'komplett' }, error: null }; world.used[p_owner]++; return { data: { ok: true, used: world.used[p_owner], limit: lim, plan: world.plan || 'komplett' }, error: null }; },
      ai_user_spend_add: (a) => { (world.userSpent = world.userSpent || []).push(a); return { data: null, error: null }; },
      ai_give_back: ({ p_owner }) => { world.used[p_owner]--; return { data: null, error: null }; },
    };
    world.fetch = async (u, o) => { world.claude++; const b = JSON.parse(o.body); world.lastClaude = b; if (world.claudeFail) return new Response('{"error":"x"}', { status: 400 }); return new Response(JSON.stringify({ content: [{ type: 'text', text: b.system.includes('JSON') ? '{"ok":true}' : 'Hallo' }] }), { status: 200 }); };
    const ai = load('ai/index.ts', world, ENV);
    let r = await ai({ prompt: 'x' }); ok(r.status === 401, 'KI: ohne Anmeldung abgelehnt');
    r = await ai({ prompt: 'Hallo' }, 't1'); ok(r.status === 200 && (await r.json()).text === 'Hallo', 'KI: normale Anfrage');
    world.noInvite = { u1: true }; const c0 = world.claude; r = await ai({ prompt: 'Hallo' }, 't1'); ok(r.status === 403 && (await r.json()).code === 'invite_required' && world.claude === c0, 'P3 KI: ohne Einladungscode keine KI (kein Aufruf bei Bedrock)'); world.noInvite = {};
    ok(world.log.includes('service:rpc:ai_take_month') && !world.log.includes('user:rpc:ai_take_month'), 'KI: Zähler nur mit Service-Schlüssel');
    ok(world.takeArgs.p_start_limit === 120 && world.takeArgs.p_full_limit === 300 && world.takeArgs.p_start_usd === 3 && world.takeArgs.p_full_usd === 5 && world.takeArgs.p_demo_limit === 5, 'KI-Monatsgrenzen: Start 120 + 3 $, Komplett 300 + 5 $, ohne E-Mail 5/Tag');
    r = await ai({ prompt: 'x'.repeat(100001) }, 't1'); ok(r.status === 413 && (await r.json()).code === 'too_large', 'KI: Text über 100.000 Zeichen abgelehnt');
    r = await ai({ prompt: 'x', images: Array.from({ length: 21 }, () => ({ type: 'image/jpeg', data: 'AA' })) }, 't1'); ok(r.status === 413, 'KI: mehr als 20 Seiten abgelehnt');
    r = await ai({ prompt: 'x', images: [{ type: 'image/jpeg', data: 'A'.repeat(1500001) }] }, 't1'); ok(r.status === 413, 'KI: übergroßes Seitenbild abgelehnt');
    r = await ai({ prompt: 'x', images: [{ type: 'application/pdf', data: 'AA' }] }, 't1'); ok(r.status === 400, 'KI: falscher Dateityp abgelehnt');
    r = await ai({ prompt: 'x', images: 'kaputt' }, 't1'); ok(r.status === 413, 'KI: kaputte Bilderliste abgelehnt');
    const before = world.claude; r = await ai({ prompt: 'x', json: true, max_tokens: 999999 }, 't1');
    ok(r.status === 200 && world.lastClaude.max_tokens === 6000 && world.claude === before + 1, 'KI: Antwortlänge auf 6000 begrenzt');
    r = await ai({ prompt: 'x' }, 't2'); ok(r.status === 403 && (await r.json()).code === 'read_only', 'KI: nach Probezeit (nur lesen) gesperrt');
    let okc = 0; for (let i = 0; i < 7; i++) { r = await ai({ prompt: 'x' }, 'tA'); if (r.status === 200) okc++; else var last = await r.json(); }
    ok(okc === 5 && last.anon === true && /E-Mail/.test(last.error), 'KI: ohne E-Mail 5 pro Tag, dann Hinweis auf E-Mail');
    world.claudeFail = true; const u0 = world.used.u1; r = await ai({ prompt: 'x' }, 't1');
    ok(r.status === 502 && world.used.u1 === u0 && world.log.includes('service:rpc:ai_give_back'), 'KI: Fehler bei Claude zählt nicht (Rückgabe über Server)');
    world.claudeFail = false; r = await ai({ prompt: 'x' }, 't1'); let jq = await r.json();
    ok(r.status === 200 && jq.quota && jq.quota.limit === 300 && jq.quota.used === world.used.u1, 'KI-Monatsgrenze: Antwort meldet Verbrauch (für Hinweis ab 80 %)');
    world.monthLimit = world.used.u1; world.plan = 'start'; const c1 = world.claude; r = await ai({ prompt: 'x' }, 't1'); jq = await r.json();
    ok(r.status === 429 && jq.code === 'rate_limited' && jq.month === true && /diesen Monat/.test(jq.error) && /Komplett/.test(jq.error) && !jq.anon && world.claude === c1, 'KI-Monatsgrenze erreicht: verständlicher Hinweis, kein Aufruf bei Bedrock');
    world.plan = 'komplett'; r = await ai({ prompt: 'x' }, 't1'); jq = await r.json();
    ok(r.status === 429 && !/Komplett/.test(jq.error), 'KI-Monatsgrenze Komplett: kein Hinweis auf größeres Paket');
    world.monthLimit = 0; world.plan = undefined;
  }

  /* ===== KI über Amazon Bedrock (EU) ===== */
  {
    const world = { tables: {}, log: [], tokens: { t1: 'u1' }, anon: {}, deleted: [], files: {}, removed: [], state: { u1: 'trial' }, used: {}, urls: [] };
    world.rpc = {
      invite_ok: ({ p_owner }) => ({ data: !(world.noInvite || {})[p_owner], error: null }),
      appbuero_account: () => ({ data: { state: 'trial' }, error: null }),
      ai_take_month: () => ({ data: { ok: true, used: 1, limit: 300, plan: 'komplett' }, error: null }),
      ai_give_back: () => ({ data: null, error: null }),
    };
    world.fetch = async (u, o) => { world.urls.push(u); world.last = { u, o, b: JSON.parse(o.body) }; return new Response(JSON.stringify({ content: [{ type: 'text', text: 'Hallo EU' }] }), { status: 200 }); };
    const E = Object.assign({}, ENV, { AI_PROVIDER: 'bedrock', BEDROCK_API_KEY: 'br-test', BEDROCK_MODEL_ID: 'eu.anthropic.claude-test-v1:0' });
    let ai = load('ai/index.ts', world, E);
    let r = await ai({ prompt: 'Hallo' }, 't1'); const j = await r.json();
    ok(r.status === 200 && j.text === 'Hallo EU' && j.provider === 'bedrock', 'Bedrock: normale Anfrage (meldet provider bedrock)');
    ok(world.last.u === 'https://bedrock-runtime.eu-north-1.amazonaws.com/model/eu.anthropic.claude-test-v1%3A0/invoke', 'Bedrock: Stockholm (EU), EU-Modellprofil', world.last.u);
    ok(world.last.o.headers.authorization === 'Bearer br-test' && !('x-api-key' in world.last.o.headers), 'Bedrock: Schlüssel als Bearer, kein Anthropic-Header');
    ok(world.last.b.anthropic_version === 'bedrock-2023-05-31' && !('model' in world.last.b) && world.last.b.max_tokens > 0, 'Bedrock: Anfrageformat (Version, kein model-Feld)');
    ok(world.urls.every((x) => !x.includes('api.anthropic.com')), 'Bedrock: nichts geht an api.anthropic.com');
    { const f0 = world.fetch; world.fetch = async (u, o) => { world.urls.push(u); return u.includes('bedrock') ? new Response('{"message":"ValidationException"}', { status: 400 }) : new Response(JSON.stringify({ content: [{ type: 'text', text: '{"a":1}' }] }), { status: 200 }); };
      const n1 = world.urls.length; r = await ai({ prompt: 'x', json: true }, 't1'); const jf = await r.json();
      ok(r.status !== 200 && world.urls.slice(n1).length >= 2 && world.urls.slice(n1).every((x) => x.includes('bedrock')), 'Bedrock-Fehler: erneuter Versuch nur in der EU, nichts geht an api.anthropic.com (Entscheidung 04.12.2026)', JSON.stringify([r.status, jf, world.urls.slice(n1)]));
      { let k = 0; world.fetch = async (u, o) => { world.urls.push(u); k++; return new Response(JSON.stringify({ content: [{ type: 'text', text: k === 1 ? 'kein json' : '[1]' }] }), { status: 200 }); };
        const n2 = world.urls.length; r = await ai({ prompt: 'x', json: true }, 't1'); const jg = await r.json();
        ok(r.status === 200 && Array.isArray(jg.value) && jg.provider === 'bedrock-retry' && world.urls.slice(n2).every((x) => x.includes('bedrock')), 'Bedrock-Antwort ohne JSON: zweiter Versuch über Bedrock (EU) klappt', JSON.stringify(jg)); }
      { const E2 = Object.assign({}, E, { AI_US_FALLBACK: '1', ANTHROPIC_API_KEY: 'sk-alt', AI_PROVIDER: 'anthropic' }); const ai2 = load('ai/index.ts', world, E2);
        world.fetch = async (u, o) => { world.urls.push(u); return u.includes('bedrock') ? new Response('{"message":"ValidationException"}', { status: 400 }) : new Response(JSON.stringify({ content: [{ type: 'text', text: '{"a":1}' }] }), { status: 200 }); };
        const n3 = world.urls.length; r = await ai2({ prompt: 'x', json: true }, 't1'); const ju = await r.json();
        ok(r.status !== 200 && world.urls.slice(n3).length >= 2 && world.urls.slice(n3).every((x) => x.includes('bedrock-runtime.eu-')), 'P1: alte Schalter (AI_US_FALLBACK, AI_PROVIDER, ANTHROPIC_API_KEY) wirken nicht mehr – nie USA', JSON.stringify(ju)); }
      world.fetch = async (u) => { world.urls.push(u); return new Response(JSON.stringify({ content: [{ type: 'text', text: 'Hier das Ergebnis:\n{"adr":"Hauptstr. 1\n12345 Ort\tDE","l":[1,2,],}' }] }), { status: 200 }); };
      r = await ai({ prompt: 'x', json: true }, 't1'); const jh = await r.json();
      ok(r.status === 200 && jh.provider === 'bedrock' && jh.value?.adr === 'Hauptstr. 1\n12345 Ort\tDE' && jh.value.l.length === 2, 'KI-JSON mit echten Zeilenumbrüchen/Kommas wird repariert (kein Fehler, kein Umweg)', JSON.stringify(jh));
      world.fetch = async (u) => { world.urls.push(u); return new Response(JSON.stringify({ content: [{ type: 'text', text: '```json\n{"t":"a {b}","n":[1]}\n```\n\nHinweis: Felder {x} wurden geschätzt.' }] }), { status: 200 }); };
      r = await ai({ prompt: 'x', json: true }, 't1'); const jt = await r.json();
      ok(r.status === 200 && jt.provider === 'bedrock' && jt.value?.t === 'a {b}' && jt.value.n[0] === 1, 'KI-JSON mit Erklärtext und Klammern danach: erster JSON-Wert wird genommen', JSON.stringify(jt));
      { const bad = '{"title":"Mahnung","explanation":"Sie haben eine „Zahlungserinnerung". Bitte zahlen Sie.","next_steps":["Prüfen Sie „§ 286 BGB Abs. 3". Danach zahlen.","Sagen Sie "Danke" zum Anbieter"],"n":1}';
        world.fetch = async (u) => { world.urls.push(u); return new Response(JSON.stringify({ content: [{ type: 'text', text: bad }] }), { status: 200 }); };
        r = await ai({ prompt: 'x', json: true }, 't1'); const jq = await r.json();
        ok(r.status === 200 && jq.provider === 'bedrock' && jq.value?.explanation === 'Sie haben eine „Zahlungserinnerung“. Bitte zahlen Sie.' && jq.value.next_steps[0] === 'Prüfen Sie „§ 286 BGB Abs. 3“. Danach zahlen.' && jq.value.next_steps[1] === 'Sagen Sie "Danke" zum Anbieter' && jq.value.n === 1, 'KI-JSON mit „Wort" (gerades Schlusszeichen) und "Wort" im Text wird repariert – direkt über Bedrock', JSON.stringify(jq)); }
      { world.spent = []; world.budget = { ok: true, day: 0, month: 0 };
        world.rpc.ai_budget = (a) => { world.budgetArgs = a; return { data: world.budget, error: null }; };
        world.rpc.ai_spend_add = (a) => { world.spent.push(a.p_usd); return { data: null, error: null }; };
        world.fetch = async (u) => { world.urls.push(u); return new Response(JSON.stringify({ content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 10000, output_tokens: 2000 } }), { status: 200 }); };
        r = await ai({ prompt: 'x' }, 't1');
        ok(r.status === 200 && world.spent.length === 1 && Math.abs(world.spent[0] - (10000 * 3.3 + 2000 * 16.5) / 1e6) < 1e-6 && world.budgetArgs.p_day_cap === 20 && world.budgetArgs.p_month_cap === 50, 'Kostenbremse: Kosten aus Token gebucht (Deckel 20 $/Tag, 50 $/Monat)', JSON.stringify([world.spent, world.budgetArgs]));
        world.budget = { ok: false, day: 25.1, month: 40 }; const n2 = world.urls.length; r = await ai({ prompt: 'x' }, 't1'); const jb = await r.json();
        ok(r.status === 503 && jb.code === 'busy' && /vorübergehend pausiert/.test(jb.error) && world.urls.length === n2, 'Kostenbremse: Deckel erreicht → freundliche Meldung, kein KI-Aufruf', JSON.stringify(jb));
        world.rpc.ai_budget = () => { throw new Error('fehlt'); }; r = await ai({ prompt: 'x' }, 't1');
        ok(r.status === 200, 'Kostenbremse nicht prüfbar → KI läuft weiter (AWS-Limit als Sicherung)');
        delete world.rpc.ai_budget; delete world.rpc.ai_spend_add; }
      world.fetch = f0; }
    // P1 (11.12.2026): ohne Bedrock-Modell, mit Nicht-EU-Region oder Nicht-EU-Modell gilt die KI als nicht eingerichtet – kein Aufruf irgendwohin
    for (const [extra, name] of [[{ BEDROCK_MODEL_ID: '' }, 'ohne Modell-ID'], [{ BEDROCK_REGION: 'us-east-1' }, 'mit US-Region'], [{ BEDROCK_MODEL_ID: 'us.anthropic.claude-test' }, 'mit US-Modellprofil'], [{ BEDROCK_MODEL_ID: 'global.anthropic.claude-test' }, 'mit weltweitem Modellprofil']]) {
      ai = load('ai/index.ts', world, Object.assign({}, ENV, { ANTHROPIC_API_KEY: 'sk-alt' }, extra));
      const n0 = world.urls.length; r = await ai({ prompt: 'x' }, 't1'); const jn = await r.json();
      ok(r.status === 503 && jn.code === 'not_configured' && world.urls.length === n0 && !/BEDROCK|ANTHROPIC|Schlüssel/.test(jn.error), 'P1: KI ' + name + ' → nicht verfügbar, kein Aufruf, keine technischen Einzelheiten für Kunden', JSON.stringify(jn));
    }
  }

  /* ===== Server-Funktion appbuero-api ===== */
  const day = 86400000;
  const world = { tables: { push_subs: [], secrets: [], subscriptions: [], kv: [{ path: 'data/users/u4/main', owner: 'u4', data: { language: 'tr' } }], shares: [{ id: 'a'.repeat(32), path: 'u1/a.bin', filename: 'Belege.zip', count: 2, expires_at: new Date(Date.now() + day).toISOString(), revoked_at: null }] },
    log: [], tokens: { t1: 'u1', t2: 'u2' }, anon: {}, deleted: [], files: { u7: ['x.bin', 'y.bin'] }, removed: [], mails: [], pushes: [], lex: [] };
  world.rpc = {
      invite_ok: ({ p_owner }) => ({ data: !(world.noInvite || {})[p_owner], error: null }),
    appbuero_trial_due: () => ({ data: world.due, error: null }),
    // wie public.appbuero_account: Zustand direkt vor dem Löschen (Standard: abgelaufen)
    appbuero_account: ({ p_owner }) => ({ data: { state: (world.acctState || {})[p_owner] || 'expired' }, error: null }),
    appbuero_contract_due: () => ({ data: world.cdue || [], error: null }),
    // wie public.share_attempt in schema.sql
    share_attempt: ({ p_id, p_hash, p_hash_alt }) => {
      world.lastAttempt = { p_id, p_hash, p_hash_alt }; // p_hash_alt: muss seit Phase 2 immer fehlen
      const r = world.tables.shares.find((x) => x.id === p_id);
      if (!r || r.revoked_at) return { data: 'revoked', error: null };
      if (r.locked_at) return { data: 'locked', error: null };
      if (!r.code_hash || (p_hash && p_hash === r.code_hash) || (p_hash_alt && p_hash_alt === r.code_hash)) return { data: 'ok', error: null };
      r.fails = (r.fails || 0) + 1; if (r.fails >= 5) r.locked_at = new Date().toISOString();
      return { data: r.fails >= 5 ? 'locked' : 'wrong:' + (5 - r.fails), error: null };
    },
  };
  world.webpush = { setVapidDetails() {}, sendNotification: async (sub, payload) => { world.pushes.push([sub.endpoint, JSON.parse(payload)]); } };
  world.fetch = async (u, o) => {
    if (u.startsWith('https://api.brevo.com/v3/smtp/statistics')) { world.brevoPing = (world.brevoPing || 0) + 1; return new Response(world.brevoMode === 'blocked' && /event=error/.test(u) ? JSON.stringify({ events: [{ event: 'error', reason: 'Sending has been rejected because the sender you used info@appbuero.de is not valid.' }] }) : '{}', { status: 200 }); }
    if (u.startsWith('https://api.brevo.com')) { if (world.brevoMode === 'reject') return new Response('{"code":"unauthorized"}', { status: 401 }); world.mails.push(JSON.parse(o.body)); return new Response('{}', { status: 201 }); }
    if (u.startsWith('https://api.lexware.io')) { world.lex.push(o.headers.Authorization); return new Response(JSON.stringify({ id: 'lex-' + world.lex.length }), { status: 202 }); }
    return new Response('nf', { status: 404 });
  };
  const api = load('appbuero-api/index.ts', world, ENV);
  world.noInvite = { u1: true };
  { const n0 = world.tables.secrets.length; const r0 = await api({ action: 'lexware_key_set', key: 'lexkey-1234567890abcdef' }, 't1'); const r1 = await api({ action: 'push_subscribe', sub: { endpoint: 'https://push.example/x', keys: { p256dh: 'a', auth: 'b' } } }, 't1');
    ok(r0.status === 403 && r1.status === 403 && (await r0.json()).code === 'invite_required' && world.tables.secrets.length === n0, 'P3 Server: ohne Einladungscode nichts anlegen (Lexware-Schlüssel, Erinnerungs-Gerät)'); }
  world.noInvite = {};
  let r = await api({ action: 'lexware_key_set', key: 'lexkey-1234567890abcdef' }, 't1'); let j = await r.json();
  const sec = world.tables.secrets[0];
  ok(r.status === 200 && j.hint === '…cdef' && sec && sec.owner === 'u1' && sec.value_enc.startsWith('v1:') && !sec.value_enc.includes('lexkey'), 'Lexware: Schlüssel verschlüsselt gespeichert, nur Endung sichtbar');
  ok(!world.log.some((x) => x.startsWith('user:') && x.includes('secrets')), 'Lexware: Schlüssel-Tabelle nur mit Service-Schlüssel');
  r = await api({ action: 'lexware_upload', filename: 'a.pdf', mime: 'application/pdf', data: Buffer.from('%PDF-1.4 test').toString('base64') }, 't1');
  ok(r.status === 200 && world.lex[0] === 'Bearer lexkey-1234567890abcdef', 'Lexware: Übertragung nutzt den entschlüsselten Server-Schlüssel');
  r = await api({ action: 'lexware_upload', filename: 'a.pdf', mime: 'application/pdf', data: Buffer.from('x').toString('base64') }, 't2');
  ok(r.status === 400 && (await r.json()).code === 'bad_key', 'Lexware: anderes Konto kann den Schlüssel nicht nutzen');
  r = await api({ action: 'lexware_key_status' }, 't1'); ok((await r.json()).set === true, 'Lexware: Status „gespeichert“');
  r = await api({ action: 'lexware_key_set', key: 'kurz' }, 't1'); ok(r.status === 400, 'Lexware: zu kurzer Schlüssel abgelehnt');
  const noEnc = load('appbuero-api/index.ts', world, Object.assign({}, ENV, { APPBUERO_ENC_KEY: '' }));
  r = await noEnc({ action: 'lexware_key_set', key: 'lexkey-abcdefghijklmn' }, 't2'); ok(r.status === 503 && (await r.json()).code === 'not_configured', 'Lexware: ohne Server-Schlüssel nichts unverschlüsselt speichern');
  r = await api({ action: 'lexware_key_delete' }, 't1'); ok(!world.tables.secrets.length, 'Lexware: Schlüssel löschen');
  // Täglicher Lauf
  world.tables.push_subs = [{ endpoint: 'https://push/u3', p256dh: 'k', auth: 'a', lang: 'de', space: 'main', owner: 'u3' }, { endpoint: 'https://push/u4', p256dh: 'k', auth: 'a', lang: 'tr', space: 'main', owner: 'u4' }];
  world.due = [{ owner: 'u3', email: 'u3@test.de', anon: false, stage: 'warn' }, { owner: 'u4', email: null, anon: true, stage: 'anon_end', delete_at: '2027-02-08T10:00:00Z' },
    { owner: 'u5', email: 'u5@test.de', anon: false, stage: 'delete_warn', delete_at: '2027-12-01T10:00:00Z' }, { owner: 'u6', email: 'u6@test.de', anon: true, stage: 'anon_delwarn', delete_at: '2027-12-01T10:00:00Z' }, { owner: 'u7', email: 'u7@test.de', anon: false, stage: 'delete' }, { owner: 'u8', email: 'u8@test.de', anon: false, stage: null }];
  r = await api({ action: 'daily' }, null); ok(r.status === 401, 'Täglicher Lauf: ohne Kennwort abgelehnt');
  r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'falsch' }); ok(r.status === 401, 'Täglicher Lauf: falsches Kennwort abgelehnt');
  r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
  ok(j.trial && j.trial.warn === 1 && j.trial.anon_end === 1 && j.trial.delete_warn === 1 && j.trial.anon_delwarn === 1 && j.trial.deleted === 1 && !('remind' in j.trial), 'Täglicher Lauf: Nachrichten und Löschung ' + JSON.stringify(j.trial));
  { // Dogan 18.12.2026: laufende Anfrage (30 Tage) oder Freischaltung → nie löschen, auch wenn die Liste „delete“ meldet
    const due0 = world.due, del0 = world.deleted.length; world.acctState = { u7b: 'requested' };
    world.tables.subscriptions.push({ owner: 'u7c', status: 'active' });
    world.due = [{ owner: 'u7b', email: 'u7b@test.de', anon: false, stage: 'delete' }, { owner: 'u7c', email: 'u7c@test.de', anon: false, stage: 'delete' }];
    const rr = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); const jj = await rr.json();
    ok(jj.trial.deleted === 0 && world.deleted.length === del0 && world.log.includes('service:rpc:appbuero_account'), 'Zweite Prüfung vor dem Löschen: laufende Anfrage und Freischaltung bleiben');
    world.due = due0; world.acctState = {}; world.tables.subscriptions = world.tables.subscriptions.filter((x) => x.owner !== 'u7c');
  }
  const m5 = world.mails.find((m) => m.to[0].email === 'u5@test.de'), m6 = world.mails.find((m) => m.to[0].email === 'u6@test.de');
  ok(m5 && /in 7 Tagen gelöscht/.test(m5.subject) && /01\.12\.2027/.test(m5.textContent) && /Aufbewahrungspflicht/.test(m5.textContent) && /Alles herunterladen/.test(m5.htmlContent) && /\?export=1/.test(m5.htmlContent), 'Letzte Warnung 7 Tage vorher: Datum, Aufbewahrungspflicht, „Alles herunterladen“');
  ok(m6 && /in 7 Tagen gelöscht/.test(m6.subject) && /01\.12\.2027/.test(m6.textContent) && /Konto sichern/.test(m6.textContent) && !/Alles herunterladen<\/a>/.test(m6.htmlContent), 'Testzugang mit E-Mail-Eintrag: letzte Warnung mit „Konto sichern“');
  ok(world.tables.subscriptions.find((s) => s.owner === 'u6').notified_delwarn, 'Letzte Warnung vermerkt');
  ok(!world.mails.some((m) => /Abo/.test(m.subject + m.textContent + m.htmlContent)), 'Kein Wort „Abo“ in den Mails');
  ok(world.mails.length === 3 && world.mails.some((m) => m.to[0].email === 'u3@test.de' && /Noch 7 Tage Test/.test(m.subject) && /AppBüro weiter nutzen/.test(m.htmlContent) && /\?tarif=1/.test(m.htmlContent)), 'E-Mail „Noch 7 Tage Test“ mit Link „AppBüro weiter nutzen“');
  ok(!world.mails.some((m) => m.to[0].email === 'u8@test.de'), 'Keine E-Mail ohne fälligen Schritt');
  ok(world.pushes.some(([e, pl]) => e === 'https://push/u4' && /Denemeniz bitti/.test(pl.title) && pl.url === './'), 'Push ohne E-Mail, in der Sprache des Kunden (Türkisch)');
  ok(world.deleted.includes('u7') && world.removed.includes('u7/x.bin') && world.removed.includes('u7/y.bin'), 'Löschung: Konto und Freigabe-Dateien');
  const sub3 = world.tables.subscriptions.find((s) => s.owner === 'u3'); ok(sub3 && sub3.notified_warn, 'Nachricht als „verschickt“ vermerkt (kein zweites Mal)');
  ok(j.push && typeof j.push.sent === 'number', 'Morgen-Erinnerung läuft im selben Aufruf');
  ok(j.mailKey === 'ok' && world.brevoPing >= 1, 'Brevo-Schlüssel wird täglich genutzt (läuft nicht nach 90 Tagen ab)');
  // Prüfung 09.12.2026: Mail-Ausfall darf Erinnerungen nicht für immer verschlucken
  for (const mode of ['reject', 'blocked']) {
    world.brevoMode = mode; world.mails = []; world.pushes = []; world.tables.push_subs = [];
    world.tables.subscriptions = world.tables.subscriptions.filter((s) => s.owner !== 'u9');
    world.due = [{ owner: 'u9', email: 'u9@test.de', anon: false, stage: 'warn' }];
    r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
    const s9 = world.tables.subscriptions.find((s) => s.owner === 'u9');
    ok(j.trial.mailFailed === 1 && j.trial.mails === 0 && !(s9 && s9.notified_warn), `Mail-Ausfall (${mode === 'reject' ? 'Brevo lehnt sofort ab' : 'Brevo lehnte in den letzten 24 Std. ab'}): Erinnerung NICHT als verschickt vermerkt → nächster Tag erneut`);
    if (mode === 'blocked') ok(!world.mails.length, 'Bei bekannter Brevo-Ablehnung wird gar nicht erst gesendet');
  }
  world.brevoMode = ''; world.mails = [];
  r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
  ok(j.trial.mails === 1 && world.tables.subscriptions.find((s) => s.owner === 'u9')?.notified_warn, 'Nach dem Ausfall: Erinnerung wird nachgeholt und vermerkt');
  // Pflichtpunkt 12 (Dogan 11.12.2026): Hinweise nach Vertragsende, Löschung, Bestätigung
  { const iso = (d) => new Date(Date.now() + d * 864e5).toISOString();
    world.mails = []; world.pushes = []; world.due = []; world.deleted = []; world.brevoMode = '';
    world.tables.push_subs = [{ endpoint: 'https://push/w2', p256dh: 'k', auth: 'a', lang: 'ru', space: 'main', owner: 'w2' }];
    world.tables.kv.push({ path: 'data/users/w1/main', owner: 'w1', data: { language: 'de', company_name: 'Juwelier <Muster>' } },
      { path: 'data/users/w2/main', owner: 'w2', data: { language: 'ar', company_name: 'Salon A' } });
    world.tables.subscriptions.push({ owner: 'w1', status: 'active', paid_until: iso(-1), contract_notified: {} },
      { owner: 'w2', status: 'active', paid_until: iso(-89), contract_notified: { cend: iso(-89) } },
      { owner: 'w3', status: 'active', paid_until: iso(-92), contract_notified: { c2: iso(-3) } },
      { owner: 'w4', status: 'active', paid_until: iso(-92), abo_requested_at: iso(-1), contract_notified: { c2: iso(-3) } });
    world.cdue = [{ owner: 'w1', email: 'w1@test.de', anon: false, stage: 'cend', delete_at: iso(89) }, { owner: 'w2', email: 'w2@test.de', anon: false, stage: 'c2', delete_at: iso(1) },
      { owner: 'w3', email: 'w3@test.de', anon: false, stage: 'c_delete', delete_at: iso(-2) }, { owner: 'w4', email: 'w4@test.de', anon: false, stage: 'c_delete', delete_at: iso(-2) }];
    r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
    const c = j.contract || {};
    ok(c.cend === 1 && c.c2 === 1 && c.deleted === 1 && c.goneMails === 1 && world.deleted.join() === 'w3', 'P12: Hinweise + Löschung nach Vertragsende ' + JSON.stringify(j.contract || j.contractError));
    const m1 = world.mails.find((m) => m.to[0].email === 'w1@test.de'), m2 = world.mails.find((m) => m.to[0].email === 'w2@test.de'), m3 = world.mails.find((m) => m.to[0].email === 'w3@test.de');
    const d89 = new Date(Date.now() + 89 * 864e5).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });
    ok(m1 && m1.subject === 'AppBüro ist jetzt im Lesemodus – Ihre Unterlagen sind sicher' && /Guten Tag Juwelier\s+Muster,/.test(m1.htmlContent) && /wegen Vertragsende ab jetzt nur noch im Lesemodus\. Keine Sorge, Ihre Unterlagen bleiben erhalten\./.test(m1.textContent)
      && m1.textContent.includes('am ' + d89 + ' gelöscht') && /Ich möchte AppBüro weiter nutzen<\/a>/.test(m1.htmlContent) && /\?tarif=1/.test(m1.htmlContent) && /Alles herunterladen<\/a>/.test(m1.htmlContent) && /\?export=1/.test(m1.htmlContent)
      && /rechtliches\/impressum\.html/.test(m1.htmlContent) && !/\{\{|BETREIBER/.test(m1.htmlContent + m1.textContent), 'P12 Mail 1: Dogans Text, Löschdatum, Knopf „Ich möchte AppBüro weiter nutzen“ + „Alles herunterladen“, Impressum/Datenschutz, kein Platzhalter');
    ok(m1 && m1.htmlContent.indexOf('Ich möchte AppBüro weiter nutzen') < m1.htmlContent.indexOf('wenn Sie bis dahin nicht verlängern'), 'P12 Mail 1: Löschdatum-Satz unter den Knöpfen (wie freigegeben)');
    ok(m2 && /dir="rtl"/.test(m2.htmlContent) && /تذكير أخير/.test(m2.subject) && /أريد مواصلة استخدام AppBüro/.test(m2.htmlContent) && /مرحبًا Salon A/.test(m2.textContent), 'P12 Mail 5 in der Sprache des Kunden (Arabisch, von rechts nach links)');
    ok(world.pushes.some(([e, pl]) => e === 'https://push/w2' && /تذكير أخير/.test(pl.title) && pl.url === './?tarif=1'), 'P12: Hinweis zusätzlich als Push');
    const d2 = new Date(Date.now() + 2 * 864e5).toLocaleDateString('ar', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });
    ok(m2 && m2.subject.includes(d2), 'P12 Mail 5: Löschtag frühestens 2 Tage nach der letzten Nachricht (Lauf ausgefallen → späteres Datum statt Überraschung)', m2 && m2.subject);
    ok(m3 && m3.subject === 'Ihre AppBüro-Unterlagen wurden gelöscht' && /Sicherungskopien werden innerhalb von 30 Tagen/.test(m3.textContent) && !/<a href="[^"]*\?tarif=1/.test(m3.htmlContent), 'P12 Mail 6: kurze Bestätigung nach der Löschung, ohne Knopf');
    ok(!world.deleted.includes('w4') && !world.mails.some((m) => m.to[0].email === 'w4@test.de'), 'P12: nach „Ich möchte AppBüro weiter nutzen“ nie gelöscht (zweite Prüfung direkt vor dem Löschen)');
    const s1 = world.tables.subscriptions.find((x) => x.owner === 'w1'), s2 = world.tables.subscriptions.find((x) => x.owner === 'w2');
    ok(s1.contract_notified.cend && s2.contract_notified.cend && s2.contract_notified.c2, 'P12: verschickte Hinweise vermerkt, frühere bleiben');
    ok(!world.mails.some((m) => /\bAbo\b/.test(m.subject + m.textContent + m.htmlContent)), 'P12: kein Wort „Abo“');
    // Mail-Ausfall: nicht vermerken, morgen erneut
    world.brevoMode = 'reject'; world.mails = []; world.tables.push_subs = [];
    world.tables.subscriptions.push({ owner: 'w5', status: 'active', paid_until: iso(-31), contract_notified: {} });
    world.cdue = [{ owner: 'w5', email: 'w5@test.de', anon: false, stage: 'c30', delete_at: iso(59) }];
    r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
    ok(j.contract.mailFailed === 1 && !world.tables.subscriptions.find((x) => x.owner === 'w5').contract_notified.c30, 'P12: Mail-Ausfall → Hinweis nicht vermerkt, nächster Tag erneut');
    world.brevoMode = ''; world.mails = [];
    r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
    const m5b = world.mails.find((m) => m.to[0].email === 'w5@test.de');
    ok(j.contract.c30 === 1 && m5b && m5b.subject === 'Ihre Unterlagen warten auf Sie, noch 60 Tage' && /^Guten Tag,/.test(m5b.textContent), 'P12 Mail 2: nachgeholt; ohne Betriebsnamen „Guten Tag,“');
    // alle 6 Sprachen vollständig
    for (const lang of ['de', 'tr', 'pl', 'ru', 'ar', 'ro']) {
      world.mails = []; world.tables.kv.push({ path: 'data/users/x' + lang + '/main', owner: 'x' + lang, data: { language: lang } });
      world.tables.subscriptions.push({ owner: 'x' + lang, status: 'active', paid_until: iso(-92), contract_notified: { c2: iso(-3) } });
      world.cdue = ['cend', 'c30', 'c14', 'c7', 'c2'].map((st, i) => ({ owner: 'x' + lang, email: `x${lang}${i}@test.de`, anon: false, stage: st, delete_at: iso(5) }));
      r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' });
      world.cdue = [{ owner: 'x' + lang, email: `x${lang}g@test.de`, anon: false, stage: 'c_delete', delete_at: iso(-2) }];
      r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' });
      const subj = world.mails.map((m) => m.subject);
      ok(world.mails.length === 6 && new Set(subj).size === 6 && world.mails.every((m) => !/\{\{|undefined/.test(m.subject + m.textContent)) && world.mails.slice(0, 5).every((m) => /\?tarif=1/.test(m.htmlContent)) && (lang === 'de' || world.mails.every((m) => !/Unterlagen/.test(m.subject))), `P12: alle 6 Mails auf ${lang} vollständig`, subj.join(' | '));
    }
    world.cdue = []; world.mails = []; }
  // P7 (12.12.2026): mit eingerichtetem zweitem Faktor nur mit Code-Anmeldung (aal2)
  { const aal2 = 'h.' + Buffer.from('{"aal":"aal2","sub":"u1"}').toString('base64url') + '.s', aal1 = 'h.' + Buffer.from('{"aal":"aal1","sub":"u1"}').toString('base64url') + '.s';
    world.tokens[aal2] = 'u1'; world.tokens[aal1] = 'u1'; world.mfa = { u1: true };
    let r1 = await api({ action: 'lexware_key_status' }, aal1), j1 = await r1.json();
    let r2 = await api({ action: 'lexware_key_status' }, aal2);
    let r3 = await api({ action: 'account_delete', confirm: 'LÖSCHEN', retention_ack: true }, aal1);
    ok(r1.status === 403 && j1.code === 'mfa_required' && r2.status === 200 && r3.status === 403 && !world.deleted.includes('u1'), 'P7 Server: mit zweitem Faktor nur nach dem Code (Passwort allein: kein Zugriff, kein Löschen)');
    world.mfa = {}; r1 = await api({ action: 'lexware_key_status' }, aal1);
    ok(r1.status === 200, 'P7 Server: ohne eingerichteten Faktor ändert sich nichts');
    const aiF = load('ai/index.ts', world, ENV); world.mfa = { u1: true };
    r1 = await aiF({ prompt: 'x' }, aal1); ok(r1.status === 403 && (await r1.json()).code === 'mfa_required', 'P7 KI: mit zweitem Faktor nur nach dem Code');
    world.mfa = {}; }
  // P1: Fehlerprotokoll – 30 Tage aufbewahren, tägliche Kurzmail an den Betreiber nur wenn Fehler da sind
  { const iso = (d) => new Date(Date.now() - d * 864e5).toISOString();
    world.tables.operators = [{ email: 'chef@appbuero.test' }]; world.mails = []; world.due = []; world.tables.push_subs = [];
    world.tables.client_errors = [{ at: iso(31), msg: 'alt', src: null }, { at: iso(2), msg: 'vorgestern', src: null },
      { at: iso(0.1), msg: 'TypeError: x is undefined', src: 'appbuero-app.js:10:5' }, { at: iso(0.2), msg: 'TypeError: x is undefined', src: 'appbuero-app.js:10:5' }, { at: iso(0.3), msg: 'Netz weg', src: null }];
    r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
    const em = world.mails.find((m) => m.to[0].email === 'chef@appbuero.test');
    ok(j.errors && j.errors.count === 3 && j.errors.mailed === 1 && !world.tables.client_errors.some((e) => e.msg === 'alt') && world.tables.client_errors.length === 4, 'P1 Fehlerprotokoll: älter als 30 Tage gelöscht, Fehler der letzten 24 Std. gezählt ' + JSON.stringify(j.errors));
    ok(em && /3 Fehler in der App/.test(em.subject) && /2× TypeError: x is undefined \(appbuero-app\.js:10:5\)/.test(em.textContent) && /supabase\.com\/dashboard\/project\/p\/editor/.test(em.textContent), 'P1 Fehlerprotokoll: Kurzmail an den Betreiber mit häufigsten Meldungen');
    world.tables.client_errors = [{ at: iso(2), msg: 'vorgestern', src: null }]; world.mails = [];
    r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
    ok(j.errors.count === 0 && !world.mails.some((m) => /Fehler in der App/.test(m.subject)), 'P1 Fehlerprotokoll: ohne neue Fehler keine Mail');
    world.tables.operators = []; world.tables.client_errors = []; }
  // Viele Geräte: Seitenweise und parallel ohne Zeitüberschreitung
  world.tables.push_subs = Array.from({ length: 2500 }, (_, i) => ({ endpoint: 'https://push/x' + i, p256dh: 'k', auth: 'a', lang: 'de', space: 'main', owner: 'v' + i }));
  world.due = []; world.pushes = [];
  const t0 = Date.now(); r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
  ok(j.push.sent === 2500 && world.pushes.length === 2500, `2.500 Geräte vollständig erinnert (${Date.now() - t0} ms)`);
  // Freigabe-Link
  r = await api({ action: 'share_get', id: 'a'.repeat(32) }, null); j = await r.json(); ok(r.status === 200 && /signed\.test/.test(j.url), 'Freigabe-Link öffnet ohne Konto');
  r = await api({ action: 'share_get', id: '../../etc' }, null); ok(r.status === 400, 'Freigabe-Link: ungültige Kennung abgelehnt');
  // Herztest EO-CL-29: Code-Prüfwert, Fehlversuche, Sperre nach 5
  world.tables.shares.push({ id: 'c'.repeat(32), path: 'u1/c.bin', filename: 'C.zip', count: 1, expires_at: new Date(Date.now() + 3 * day).toISOString(), revoked_at: null, code_hash: 'f'.repeat(64), fails: 0 });
  r = await api({ action: 'share_get', id: 'c'.repeat(32), check: 'f'.repeat(64) }, null); ok(r.status === 200, 'Freigabe mit Code: richtiger Prüfwert öffnet');
  // Phase 2 Umbenennung: zweiter Prüfwert älterer Links wird nicht mehr angenommen
  r = await api({ action: 'share_get', id: 'c'.repeat(32), check: '1'.repeat(64), check_alt: 'f'.repeat(64) }, null);
  ok(r.status !== 200 && world.lastAttempt.p_hash_alt === undefined, 'Phase 2: zweiter Prüfwert (check_alt) öffnet keinen Link mehr', r.status);
  world.tables.shares.find((x) => x.id === 'c'.repeat(32)).fails = 0; // Versuch zurücksetzen für die folgenden Zählprüfungen
  r = await api({ action: 'share_get', id: 'c'.repeat(32) }, null); j = await r.json(); ok(r.status === 403 && j.code === 'wrong' && j.left === 4, 'Freigabe mit Code: ohne Prüfwert abgelehnt (noch 4 Versuche)');
  for (let i = 0; i < 3; i++) r = await api({ action: 'share_get', id: 'c'.repeat(32), check: '0'.repeat(64) }, null);
  j = await r.json(); ok(r.status === 403 && j.left === 1 && /Noch 1 Versuch/.test(j.error), 'Freigabe mit Code: Warnung vor dem letzten Versuch');
  r = await api({ action: 'share_get', id: 'c'.repeat(32), check: '0'.repeat(64) }, null); ok(r.status === 423, 'Freigabe mit Code: nach 5 Fehlversuchen gesperrt');
  r = await api({ action: 'share_get', id: 'c'.repeat(32), check: 'f'.repeat(64) }, null); ok(r.status === 423, 'Freigabe mit Code: gesperrt bleibt gesperrt, auch mit richtigem Code');
  world.tables.shares[0].revoked_at = new Date().toISOString(); r = await api({ action: 'share_get', id: 'a'.repeat(32) }, null); ok(r.status === 404, 'Freigabe-Link: gesperrt');
  world.tables.shares.push({ id: 'b'.repeat(32), path: 'u1/alt.bin', filename: 'Alt.zip', count: 1, expires_at: new Date(Date.now() - 3 * day).toISOString(), revoked_at: null });
  world.removed = []; world.due = []; world.tables.push_subs = [];
  r = await api({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
  ok(j.shares && j.shares.removed === 1 && world.removed.includes('u1/alt.bin') && !world.removed.includes('u1/a.bin') && world.tables.shares.find((x) => x.id === 'b'.repeat(32)).path === '', 'Abgelaufene Freigabe: Datei gelöscht, gültige bleibt');
  { const f0 = world.fetch; let br = 0; world.fetch = async (u, o) => { if (u.includes('bedrock-runtime')) { br++; world.brUrl = u; return new Response('{"message":"not available for this account"}', { status: 403 }); } return f0(u, o); };
    const api2 = load('appbuero-api/index.ts', world, Object.assign({}, ENV, { BEDROCK_API_KEY: 'br', BEDROCK_MODEL_ID: 'eu.anthropic.claude-sonnet-4-6' }));
    r = await api2({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
    ok(j.nextModel === 'GESPERRT' && br === 1 && /eu-north-1\.amazonaws\.com\/model\/eu\.anthropic\.claude-sonnet-5-5\/invoke/.test(world.brUrl), 'Täglicher Lauf: prüft, ob Sonnet 5.5 (EU) freigeschaltet ist', JSON.stringify(j.nextModel));
    const api3 = load('appbuero-api/index.ts', world, Object.assign({}, ENV, { BEDROCK_API_KEY: 'br', BEDROCK_MODEL_ID: 'eu.anthropic.claude-sonnet-5-5' }));
    r = await api3({ action: 'daily' }, null, { 'x-cron-secret': 'cron-geheim' }); j = await r.json();
    ok(!('nextModel' in j) && br === 1, 'Täglicher Lauf: keine Modellprüfung mehr, wenn 5.5 schon aktiv');
    world.fetch = f0; }
  // Löschen auf ausdrücklichen Wunsch
  world.deleted = [];
  r = await api({ action: 'account_delete' }, 't2'); ok(r.status === 400 && !world.deleted.length, 'Konto löschen: ohne Bestätigung abgelehnt');
  r = await api({ action: 'account_delete', confirm: 'LÖSCHEN' }, 't2'); ok(r.status === 400 && !world.deleted.length, 'Konto löschen: ohne Hinweis auf Aufbewahrungspflicht abgelehnt');
  r = await api({ action: 'account_delete', confirm: 'LÖSCHEN', retention_ack: true }, null); ok(r.status === 401 && !world.deleted.length, 'Konto löschen: ohne Anmeldung abgelehnt');
  r = await api({ action: 'account_delete', confirm: 'LÖSCHEN', retention_ack: true }, 't2'); ok(r.status === 200 && world.deleted.join() === 'u2', 'Konto löschen: nur das eigene Konto, sofort');
  r = await api({ action: 'unbekannt' }, 't1'); ok(r.status === 400, 'Unbekannte Aktion abgelehnt');
})();
