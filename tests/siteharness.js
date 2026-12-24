// Test-Harness für die eigenständige Web-App (site/): echter host.js-Code, Supabase-Schnittstelle simuliert
// (gleiche Filter-/Sortier-/Rechte-Logik wie die SQL-Tabelle kv), KI-Edge-Function simuliert.
const fs = require('fs');
const path = require('path');
const { FakeDB, chromium, DOC_CAP } = require('./harness');
const SITE = process.env.APPBUERO_SITE || (fs.existsSync(path.join(__dirname, '..', '..', 'site', 'index.html')) ? path.join(__dirname, '..', '..', 'site') : path.join(__dirname, '..'));
const BLANK = fs.readFileSync(path.join(__dirname, 'blank.b64'), 'utf8');
const H = fs.readFileSync(path.join(__dirname, 'harness.js'), 'utf8');
const JSPDF_STUB = eval(H.match(/const JSPDF_STUB = (`[\s\S]*?`);/)[1]);
const PDFJS_STUB = eval(H.match(/const PDFJS_STUB = (`[\s\S]*?`);/)[1]);
const AI_SRC = H.match(/const AI = \(prompt\) => \{[\s\S]*?\n  \};/)[0];

/** Speicher wie Tabelle public.kv + kv_lease mit RLS (nur eigener Pfad data/users/<uid>/…) */
class KvStore {
  constructor() {
    this.rows = new Map(); this.leases = new Map(); this.calls = 0; this.account = {}; this.aboRequests = 0; this.suggestions = [];
    this.industries = [['alle', null], ['einzelhandel', null], ['juwelier', 'einzelhandel'], ['immobilienmakler', null], ['friseur', null], ['gastro', null], ['sonstiges', null]]
      .map(([key, parent], i) => ({ key, parent, names: { de: key }, aliases: key === 'friseur' ? ['Barbier'] : [], sort: i }));
    const T = (id, industry, recur, due_rule, conditions, title, extra) => Object.assign({ id, industry, recur, due_rule, conditions, title: { de: title }, description: { de: 'Beschreibung ' + title }, category: 'arbeitsschutz', every_months: null, proof: 'Nachweis ' + title, legal_ref: 'Gesetz', source_url: 'https://www.gesetze-im-internet.de/x.html', priority: 2, version: 1 }, extra || {});
    this.templates = [
      T('alle.steuer', 'alle', 'yearly', { month: 7, day: 31 }, {}, 'Steuererklärung', { category: 'steuer', priority: 1 }),
      T('alle.gbu', 'alle', 'yearly', { days: 30 }, { min_employees: 1 }, 'Gefährdungsbeurteilung'),
      T('alle.elektro', 'alle', 'every_n_months', { days: 60 }, { min_employees: 1 }, 'Elektrische Geräte prüfen', { every_months: 12 }),
      T('alle.kasse', 'alle', 'once', { days: 30 }, { facts: { has_cash_register: true } }, 'Kasse melden'),
      T('einzelhandel.waage', 'einzelhandel', 'every_n_months', { days: 30 }, { facts: { sells_by_weight: true } }, 'Waage eichen', { every_months: 24 }),
      T('juwelier.goaml', 'juwelier', 'once', { days: 14 }, {}, 'goAML registrieren', { priority: 1 }),
      T('juwelier.ident', 'juwelier', 'event', {}, {}, 'Kunden identifizieren'),
      T('juwelier.risiko', 'juwelier', 'yearly', { days: 30 }, {}, 'Risikoanalyse'),
      T('immobilienmakler.weiterbildung', 'immobilienmakler', 'every_n_months', { days: 90 }, {}, 'Weiterbildung', { every_months: 36 }),
      T('friseur.preise', 'friseur', 'yearly', { month: 1, day: 31 }, {}, 'Preisverzeichnis'),
      T('gastro.reinigung', 'gastro', 'monthly', { day: 7 }, {}, 'Monatliche Kontrolle'),
    ];
  }
  /** Kontostatus wie public.appbuero_account (Probezeit, Speicher); Tests setzen this.account.state / quota / used */
  acct(uid, anon) {
    const used = this.account.used != null ? this.account.used : [...this.rows.values()].filter((r) => r.owner === uid).reduce((n, r) => n + r.path.length + Buffer.byteLength(JSON.stringify(r.data)), 0);
    const day = 86400000, start = Date.now() - (this.account.day || 1) * day;
    return { state: this.account.state === 'active' ? 'active' : this.account.abo_requested ? 'requested' : this.account.state || 'trial', anon: !!anon, has_email: !anon, trial_start: new Date(start).toISOString(),
      warn_at: new Date(start + 28 * day).toISOString(), trial_end: new Date(start + 35 * day).toISOString(), delete_at: new Date(start + 65 * day).toISOString(),
      used_bytes: used, quota_bytes: this.account.quota || (anon ? 20 : 200) * 1048576, abo_requested: !!this.account.abo_requested,
      // Dogan 18.12.2026: Anfrage gilt 30 Tage (Server liefert request_until)
      request_until: this.account.abo_requested ? new Date(Date.now() + 30 * day).toISOString() : null,
      // Pflichtpunkt 12: zahlender Kunde nach Vertragsende (account.contract = Tage seit Vertragsende)
      ...(this.account.contract != null ? { contract: true, paid_until: new Date(Date.now() - this.account.contract * day).toISOString(), trial_end: new Date(Date.now() - this.account.contract * day).toISOString(), delete_at: new Date(Date.now() + (90 - this.account.contract) * day).toISOString() } : {}) };
  }
  mine(uid, p) { const s = p.split('/'); return s[0] === 'data' && s[1] === 'users' && s[2] === uid; }
  val(row, col) { if (col === 'path') return row.path; if (col === 'parent') return row.parent; const m = col.match(/^data->>(.+)$/); if (m) { const v = row.data[m[1]]; return v === undefined || v === null ? null : typeof v === 'object' ? JSON.stringify(v) : String(v); } throw new Error('col ' + col); }
  op(uid, a) {
    this.calls++;
    if (!uid) return { error: { message: 'JWT expired' } };
    // P2: Tabelle public.consents (nur eigene lesen, nur anfügen, Zeit vom Server, Fassung je Art nur einmal)
    if (a.kind === 'c_sel') return { data: (this.consents || []).filter((c) => c.owner === uid).map((c) => ({ kind: c.kind, version: c.version, accepted_at: c.accepted_at })) };
    if (a.kind === 'c_ins') {
      if (this.consentFail) return { error: { message: 'Failed to fetch' } };
      this.consents = this.consents || [];
      for (const r of [].concat(a.row)) { if (this.consents.some((c) => c.owner === uid && c.kind === r.kind && c.version === r.version)) return { error: { code: '23505', message: 'duplicate key' } }; }
      for (const r of [].concat(a.row)) this.consents.push({ owner: uid, kind: r.kind, version: r.version, via: r.via, accepted_at: new Date().toISOString() });
      return { data: null };
    }
    // Herztest 24.12.2026: ai_usage (Zeilen { day, calls, usd }) und subscriptions (Paket) – nur lesen, nur eigene
    if (a.kind === 't_sel') { const rows = a.table === 'ai_usage' ? this.aiUsage : this.account.plan ? [{ plan: this.account.plan }] : []; if (!rows) return { error: { message: 'table' } }; return { data: a.single ? rows[0] || null : rows }; }
    // P3: Einladungscodes wie in schema.sql (nur wenn ein Test this.invite setzt)
    if (a.kind === 'rpc' && /^invite_/.test(a.fn) && this.invite) {
      const I = this.invite; I.red = I.red || {}; I.fails = I.fails || {};
      if (a.fn === 'invite_status') return { data: { required: true, redeemed: !!I.red[uid] } };
      if (a.fn === 'invite_redeem') {
        if (I.red[uid]) return { data: { ok: true } };
        if ((I.fails[uid] || 0) >= 5) return { data: { ok: false, reason: 'locked' } };
        const c = String(a.args.p_code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (I.codes[c] > 0) { I.codes[c]--; I.red[uid] = true; return { data: { ok: true } }; }
        if (c in I.codes) return { data: { ok: false, reason: 'used' } };
        I.fails[uid] = (I.fails[uid] || 0) + 1; return { data: { ok: false, reason: 'invalid', left: 5 - I.fails[uid] } };
      }
      if (a.fn === 'invite_is_operator') return { data: !!I.operator };
      if (a.fn === 'invite_create') { if (!I.operator) return { error: { message: 'not_operator' } }; const out = []; for (let i = 0; i < a.args.p_count; i++) { const c = 'TEST' + String(Object.keys(I.codes).length + 1).padStart(6, '0'); I.codes[c] = a.args.p_max_uses; (I.list = I.list || []).unshift({ label: a.args.p_label, uses: 0, max_uses: a.args.p_max_uses, expires_at: null }); out.push(c.slice(0, 5) + '-' + c.slice(5)); } return { data: out }; }
      if (a.fn === 'invite_list') return { data: I.list || [] };
    }
    if (a.kind === 'upsert' && this.invite && !(this.invite.red || {})[uid]) return { error: { message: 'appbuero_invite_required', code: 'P0001' } };
    if (a.kind === 'rpc' && a.fn === 'account_info') return { data: this.account.missing ? null : this.acct(uid, a.anon) };
    if (a.kind === 'rpc' && a.fn === 'industry_list') return this.dutyFail ? { error: { message: 'down' } } : { data: JSON.parse(JSON.stringify(this.industries)) };
    if (a.kind === 'rpc' && a.fn === 'industry_suggest') { this.suggestions.push(a.args); return { data: null }; }
    if (a.kind === 'rpc' && a.fn === 'duty_list') {
      // wie public.duty_list: allgemeine + gewählte Branchen + Oberbranchen, applies nach Mitarbeiterzahl/Merkmalen
      if (this.dutyFail) return { error: { message: 'down' } };
      const par = new Map(this.industries.map((i) => [i.key, i.parent])), chain = new Set(['alle']);
      for (const k of a.args.p_industries || []) { let c = k; while (c && par.has(c) && !chain.has(c)) { chain.add(c); c = par.get(c); } }
      const f = a.args.p_facts || {};
      return { data: this.templates.filter((x) => chain.has(x.industry)).map((x) => Object.assign({}, x, { applies: (x.conditions.min_employees || 0) <= (f.employees || 0) && Object.entries(x.conditions.facts || {}).every(([k, v]) => f[k] === v) })).map((x) => { const y = Object.assign({}, x); delete y.conditions; return y; }) };
    }
    if (a.kind === 'rpc' && a.fn === 'abo_request') { this.aboRequests++; this.account.abo_requested = true; return { data: this.acct(uid, a.anon) }; }
    if (a.kind === 'rpc') {
      if (a.fn !== 'kv_acquire') return { error: { message: 'unknown rpc' } };
      if (!this.mine(uid, a.args.p_path)) return { error: { message: 'not allowed' } };
      const now = Date.now(), l = this.leases.get(a.args.p_path);
      if (l && l.until > now && l.holder !== a.args.p_holder) return { data: { acquired: false, expiresAt: new Date(l.until).toISOString() } };
      const until = now + Math.min(600000, Math.max(1000, a.args.p_ttl_ms || 30000));
      this.leases.set(a.args.p_path, { holder: a.args.p_holder, until });
      return { data: { acquired: true, holder: a.args.p_holder, expiresAt: new Date(until).toISOString() } };
    }
    if (a.kind === 'upsert') {
      const r = a.row; if (!this.mine(uid, r.path)) return { error: { message: 'new row violates row-level security policy for table "kv"' } };
      if (Buffer.byteLength(JSON.stringify(r.data)) > 262144) return { error: { message: 'new row for relation "kv" violates check constraint "kv_size"' } };
      const st = this.account.state; if ((st === 'readonly' || st === 'expired') && !this.account.abo_requested) return { error: { message: 'appbuero_read_only', code: 'P0001' } };
      const A = this.acct(uid, a.anon), old = this.rows.get(r.path), delta = r.path.length + Buffer.byteLength(JSON.stringify(r.data)) - (old ? old.path.length + Buffer.byteLength(JSON.stringify(old.data)) : 0);
      if (delta > 0 && A.used_bytes + delta > A.quota_bytes) return { error: { message: 'appbuero_quota', code: 'P0001' } };
      if (!this.rows.has(r.path) && this.rows.size >= (this.cap || 1e9)) return { error: { message: 'quota' } };
      this.rows.set(r.path, { path: r.path, owner: uid, parent: r.path.replace(/\/[^/]+$/, ''), data: JSON.parse(JSON.stringify(r.data)) });
      return { data: null };
    }
    let rows = [...this.rows.values()].filter((r) => r.owner === uid && this.mine(uid, r.path));
    for (const [col, op, v] of a.filters) rows = rows.filter((r) => { const x = this.val(r, col); if (x === null) return false; const y = String(v); return op === 'eq' ? x === y : op === 'gte' ? x >= y : op === 'gt' ? x > y : op === 'lte' ? x <= y : op === 'lt' ? x < y : false; });
    if (a.kind === 'delete') { rows.forEach((r) => this.rows.delete(r.path)); return { data: null }; }
    const ord = a.order || [];
    rows.sort((p, q) => { for (const [col, asc] of ord) { const x = this.val(p, col), y = this.val(q, col); if (x === y) continue; if (x === null) return 1; if (y === null) return -1; return (x < y ? -1 : 1) * (asc ? 1 : -1); } return 0; });
    if (a.limit) rows = rows.slice(0, a.limit);
    const out = rows.map((r) => ({ path: r.path, data: JSON.parse(JSON.stringify(r.data)) }));
    if (a.single) { if (out.length > 1) return { error: { message: 'multiple rows' } }; return { data: out[0] ? { data: out[0].data } : null }; }
    return { data: out };
  }
}

// Im Browser: supabase-js-Ersatz mit derselben Aufruf-Form, wie host.js sie nutzt
const SBMOCK = `(() => {
  const KEY = 'appbuero.auth';
  const subs = [];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  const store = (s) => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch {} };
  const emit = (ev, s) => subs.forEach((f) => setTimeout(() => f(ev, s), 0));
  const cfg = window.__sbcfg || {};
  const mk = (email, anon) => ({ access_token: 'tok-' + Math.random().toString(36).slice(2), refresh_token: 'rt-' + Math.random().toString(36).slice(2), user: { id: cfg.uid, email: anon ? null : email, is_anonymous: !!anon } });
  const auth = {
    getSession: async () => ({ data: { session: load() }, error: null }),
    onAuthStateChange: (f) => { subs.push(f); return { data: { subscription: { unsubscribe() {} } } }; },
    signInWithPassword: async ({ email, password }) => { if (password !== 'richtig123') return { data: {}, error: { message: 'Invalid login credentials' } }; const s = mk(email); store(s); emit('SIGNED_IN', s); return { data: { session: s }, error: null }; },
    signUp: async ({ email }) => ({ data: { session: null, user: { email } }, error: null }),
    signInAnonymously: async (o) => { window.__anonOpts = o || null; if (cfg.captcha && !(o && o.options && o.options.captchaToken)) return { data: {}, error: { message: 'captcha verification process failed' } }; if (cfg.noAnon) return { data: {}, error: { message: 'Anonymous sign-ins are disabled' } }; const s = mk(null, true); store(s); emit('SIGNED_IN', s); return { data: { session: s }, error: null }; },
    resetPasswordForEmail: async (email, o) => { (window.__resets = window.__resets || []).push({ email, o }); return window.__resetErr ? { data: {}, error: { message: window.__resetErr } } : { data: {}, error: null }; },
    updateUser: async (attrs) => { window.__updateUser = attrs; if (attrs && attrs.email) { if (attrs.email === 'vergeben@example.com') return { data: {}, error: { message: 'A user with this email address has already been registered' } }; const s = load(); if (s) { s.user.new_email = attrs.email; store(s); emit('USER_UPDATED', s); } } return { data: {}, error: null }; },
    linkIdentity: async (o) => { window.__linked = o.provider; return { data: {}, error: null }; },
    signInWithOAuth: async (o) => { window.__oauth = o.provider; return { data: {}, error: null }; },
    // wie supabase-js: Sitzung aus gemerktem Refresh-Token wiederherstellen (window.__rtDead = Token ungültig)
    refreshSession: async (o) => { if (window.__rtDead || !o || !o.refresh_token) return { data: {}, error: { message: 'Invalid Refresh Token' } }; const s = mk(null, true); store(s); emit('SIGNED_IN', s); return { data: { session: s }, error: null }; },
    signOut: async () => { store(null); emit('SIGNED_OUT', null); return { error: null }; },
    // P7: Zwei-Faktor wie supabase-js (Zustand in localStorage „mock.mfa“, richtiger Code 123456)
    mfa: (() => {
      const M = () => { try { return JSON.parse(localStorage.getItem('mock.mfa') || '{"f":[]}'); } catch { return { f: [] }; } };
      const W = (m) => localStorage.setItem('mock.mfa', JSON.stringify(m));
      return {
        getAuthenticatorAssuranceLevel: async () => { const s = load(); const v = M().f.some((x) => x.status === 'verified'); return { data: { currentLevel: (s && s.aal) || 'aal1', nextLevel: v ? 'aal2' : 'aal1' }, error: null }; },
        listFactors: async () => { const f = M().f; return { data: { all: f, totp: f.filter((x) => x.status === 'verified') }, error: null }; },
        enroll: async () => { const m = M(); const id = 'f' + (m.f.length + 1) + Math.random().toString(36).slice(2, 6); m.f.push({ id, status: 'unverified' }); W(m); return { data: { id, totp: { qr_code: 'data:image/svg+xml;utf-8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/AppBuero' } }, error: null }; },
        challengeAndVerify: async ({ factorId, code }) => { window.__mfaTries = (window.__mfaTries || 0) + 1; if (code !== '123456') return { data: null, error: { message: 'Invalid TOTP code entered', status: 422 } }; const m = M(); m.f.forEach((x) => { if (x.id === factorId) x.status = 'verified'; }); W(m); const s = load(); if (s) { s.aal = 'aal2'; store(s); emit('MFA_CHALLENGE_VERIFIED', s); } return { data: {}, error: null }; },
        unenroll: async ({ factorId }) => { const m = M(); m.f = m.f.filter((x) => x.id !== factorId); W(m); return { data: {}, error: null }; },
      };
    })(),
  };
  const call = (a) => { const s = load(); return window.__sb(s ? s.user.id : null, Object.assign({ anon: !!(s && s.user.is_anonymous) }, a)); };
  function builder(table) {
    const st = { filters: [], order: [], limit: 0 };
    let kind = 'select', row = null, single = false;
    const b = {
      select() { return b; },
      eq(c, v) { st.filters.push([c, 'eq', v]); return b; }, gte(c, v) { st.filters.push([c, 'gte', v]); return b; }, gt(c, v) { st.filters.push([c, 'gt', v]); return b; },
      lte(c, v) { st.filters.push([c, 'lte', v]); return b; }, lt(c, v) { st.filters.push([c, 'lt', v]); return b; },
      order(c, o) { st.order.push([c, !o || o.ascending !== false]); return b; },
      limit(n) { st.limit = n; return b; },
      maybeSingle() { single = true; return b; },
      upsert(r) { kind = 'upsert'; row = r; return b; },
      insert(r) { kind = 'insert'; row = r; return b; },
      delete() { kind = 'delete'; return b; },
      then(res, rej) { if (table === 'consents') return call({ kind: kind === 'insert' ? 'c_ins' : 'c_sel', row }).then((r) => ({ data: r.data, error: r.error || null })).then(res, rej); if (table === 'ai_usage' || table === 'subscriptions') return call({ kind: 't_sel', table, single }).then((r) => ({ data: r.data === undefined ? null : r.data, error: r.error || null })).then(res, rej); if (table !== 'kv') return Promise.resolve({ data: null, error: { message: 'table' } }).then(res, rej); return call(Object.assign({ kind, row, single }, st)).then((r) => ({ data: r.data === undefined ? null : r.data, error: r.error || null })).then(res, rej); },
    };
    return b;
  }
  window.supabase = { createClient: () => ({ auth, from: (t) => builder(t), rpc: (fn, args) => call({ kind: 'rpc', fn, args }).then((r) => ({ data: r.data, error: r.error || null })) }) };
})();`;

// Downloads im Browser mitschneiden (wie __mock.saved der Claude-Variante)
const CAPTURE = (cfg) => {
  window.__sbcfg = cfg;
  window.__mock = { saved: [], ai: [] };
  const blobs = new Map();
  const orig = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (b) => { const u = orig(b); blobs.set(u, b); return u; };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) {
      const b = blobs.get(this.href); const filename = this.download;
      window.__lastBlob = b;
      const rec = { filename, size: b ? b.size : 0, text: null };
      window.__mock.saved.push(rec);
      if (b && /\.(ics|xml|csv|txt)$/.test(filename)) b.text().then((t) => { rec.text = t; });
      return;
    }
    return click.call(this);
  };
};

async function newPage(browser, store, cfg) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 400, height: 860 }, permissions: ['clipboard-read', 'clipboard-write'] }, cfg.ua ? { userAgent: cfg.ua } : {}, cfg.dpr ? { deviceScaleFactor: cfg.dpr } : {}, cfg.dark ? { colorScheme: 'dark' } : {}, cfg.locale ? { locale: cfg.locale } : {}));
  const page = await ctx.newPage();
  // Ältere Tests scannen absichtlich mehrmals dasselbe Bild: die Rückfrage „schon gespeichert“ dort automatisch bestätigen
  // (paket7.js prüft die Rückfrage selbst und schaltet das mit window.__noAutoDup ab).
  await page.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const l = document.getElementById('layer'); if (!l) return;
    new MutationObserver(() => { if (window.__noAutoDup || !/schon gespeichert|already saved/.test(l.textContent)) return; const b = [...l.querySelectorAll('button')].find((x) => /Speichern/.test(x.textContent)); if (b) b.click(); }).observe(l, { childList: true, subtree: true }); }); });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  // Service Worker (sw.js) lässt sich im Testnetz nicht laden – diese Meldung ist erwartet
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|fetching the script|ServiceWorker/.test(m.text())) errors.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await page.route(/pdf-lib/, (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '..', 'vendor', 'pdf-lib.min.js')), contentType: 'text/javascript' }));
  await page.route(/jszip/, (r) => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '..', 'vendor', 'jszip.min.js')), contentType: 'text/javascript' }));
  await page.route(/jspdf/, (r) => r.fulfill({ body: JSPDF_STUB, contentType: 'text/javascript' }));
  await page.route(/pdf\.js\/|pdf\.min\.m?js/, (r) => r.fulfill({ body: PDFJS_STUB, contentType: 'text/javascript' }));
  await page.route(/supabase-js/, (r) => r.fulfill({ body: SBMOCK, contentType: 'text/javascript' }));
  await page.route('https://appbuero.test/**', (r) => {
    const u = new URL(r.request().url()); let f = u.pathname.replace(/^\//, '') || 'index.html';
    if (f.startsWith('vendor/')) {
      const n = f.slice(7), js = (b) => r.fulfill({ body: b, contentType: 'text/javascript' });
      if (n === 'supabase.min.js') return js(SBMOCK);
      if (n === 'pdf.min.js' || n === 'pdf.min.mjs') return js(PDFJS_STUB);
      if (n === 'jspdf.umd.min.js') return js(JSPDF_STUB);
      if (n === 'jszip.min.js') return js(fs.readFileSync(path.join(__dirname, '..', 'vendor', 'jszip.min.js')));
      if (n === 'pdf-lib.min.js') return js(fs.readFileSync(path.join(__dirname, '..', 'vendor', 'pdf-lib.min.js')));
      if (n === 'qrcode.min.js') return js(fs.readFileSync(path.join(__dirname, '..', 'vendor', 'qrcode.min.js')));
      return js('');
    }
    if (f.endsWith('.html') && !cfg.realLibs) {
      const html = fs.readFileSync(path.join(SITE, f), 'utf8').replace(/ integrity="[^"]+"/g, '').replace(/"integrity": "[^"]+"/g, '"integrity": ""').replace(/https:\/\/[a-z0-9-]+\.supabase\.co/g, 'https://proj.supabase.test').replace(/wss:\/\/[a-z0-9-]+\.supabase\.co/g, 'wss://proj.supabase.test');
      return r.fulfill({ body: html, contentType: 'text/html' });
    }
    if (f === 'config.js') return r.fulfill({ body: cfg.noConfig ? '' : "window.APPBUERO_CONFIG={supabaseUrl:'https://proj.supabase.test',supabaseAnonKey:'anon'" + (cfg.oauth ? ",oauth:" + JSON.stringify(cfg.oauth) : '') + (cfg.captcha ? ",turnstileSiteKey:'1x00000000000000000000AA'" : '') + (cfg.legal ? ',legal:' + JSON.stringify(cfg.legal) : '') + (cfg.showGoogle !== undefined ? ',showGoogle:' + JSON.stringify(cfg.showGoogle) : '') + (cfg.inviteOnly ? ',inviteOnly:true' : '') + "};", contentType: 'text/javascript' });
    const p = path.join(SITE, f); if (!fs.existsSync(p)) return r.fulfill({ status: 404, body: 'nf' });
    const type = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'text/html';
    r.fulfill({ body: fs.readFileSync(p), contentType: type });
  });
  const AI = eval(`(${AI_SRC.replace('const AI = ', '').replace(/;\s*$/, '').replace('window.__mock.ai.push(prompt.slice(0, 80));', '')})`);
  await page.route(/^https:\/\/proj\.supabase\.test\/functions\/v1\/ai\?forceFunctionRegion=eu-central-1$/ /* P1: nur Frankfurt */, async (r) => {
    const body = JSON.parse(r.request().postData() || '{}');
    const auth = r.request().headers()['authorization'] || '';
    if (!/Bearer tok-/.test(auth)) return r.fulfill({ status: 401, body: JSON.stringify({ error: 'Nicht angemeldet', code: 'not_granted' }), contentType: 'application/json' });
    if (cfg.aiFail) return r.fulfill({ status: cfg.aiFail === 'rate_limited' ? 429 : 503, body: JSON.stringify({ error: cfg.aiFail === 'not_configured' ? 'Die KI-Auswertung ist gerade nicht verfügbar.' : 'Tageslimit erreicht', code: cfg.aiFail }), contentType: 'application/json' });
    (store.aiLog || (store.aiLog = [])).push({ images: (body.images || []).length, json: body.json, len: body.prompt.length });
    if (body.prompt.length > 100000 || (body.images || []).length > 20 || (body.images || []).some((i) => (i.data || '').length > 1500000)) { (store.aiTooLarge = (store.aiTooLarge || 0) + 1); return r.fulfill({ status: 413, body: JSON.stringify({ error: 'Anfrage zu groß', code: 'too_large' }), contentType: 'application/json' }); }
    if (cfg.aiAnonLimit || store.aiAnonLimit) return r.fulfill({ status: 429, body: JSON.stringify({ error: 'Ohne E-Mail sind 5 KI-Auswertungen pro Tag möglich. Mit Ihrer E-Mail-Adresse nutzen Sie den vollen Umfang.', code: 'rate_limited', anon: true }), contentType: 'application/json' });
    if (store.account && (store.account.state === 'readonly' || store.account.state === 'expired')) return r.fulfill({ status: 403, body: JSON.stringify({ error: 'Ihre Probezeit ist abgelaufen.', code: 'read_only' }), contentType: 'application/json' });
    const out = body.json ? { value: AI.call({ cfg }, body.prompt) } : { text: 'Übersetzung: Dies ist eine Testübersetzung.' };
    if (store.aiQuota) { const q = store.aiQuota; if (q.left > 0) q.left--; out.quota = { used: q.limit - q.left, limit: q.limit, plan: 'komplett' }; }
    r.fulfill({ body: JSON.stringify(out), contentType: 'application/json' });
  });
  await page.exposeBinding('__sb', async (_s, uid, a) => store.op(uid, a));
  await page.addInitScript(CAPTURE, { uid: cfg.uid, noAnon: !!cfg.noAnon });
  if (!cfg.onb) await page.addInitScript(() => { try { localStorage.setItem('appbuero.onbOff', '1'); } catch { /* egal */ } });
  return { ctx, page, errors };
}
/** Seite laden; ist niemand angemeldet, über die Anmeldeseite anmelden */
async function loadApp(page, _html, opts = {}) {
  await page.goto('https://appbuero.test/index.html');
  await page.waitForFunction(() => document.getElementById('eoAuth') || (typeof S !== 'undefined' && S.loaded), null, { timeout: 30000 });
  // Start „35 Tage kostenlos testen“ (05.12.2026): Anmelden ist ein eigener Schritt
  if (await page.$('#eoA-toLogin') && !opts.stayOnLogin) await page.click('#eoA-toLogin');
  if (await page.$('#eoA-login') && !opts.stayOnLogin) {
    await page.fill('#eoA-mail', 'test@example.com'); await page.fill('#eoA-pw', 'richtig123'); await page.click('#eoA-login');
  }
  if (!opts.stayOnLogin) await page.waitForFunction(() => typeof S !== 'undefined' && S.loaded, null, { timeout: 60000 });
  // Schneller Start (13.12.2026): Bibliotheken werden nach dem ersten Bild nachgeladen – Tests warten darauf wie ein Kunde nach ein paar Sekunden
  if (!opts.stayOnLogin) await page.evaluate(() => (typeof libsReady === 'function' ? libsReady() : null)).catch(() => {});
}
// FakeDB-Ersatz mit gleicher Erzeugung (functional.js ruft new FakeDB(latenz))
class SiteDB extends KvStore { constructor() { super(); this.docs = { has: (p) => this.rows.has(p), get: (p) => (this.rows.get(p) || {}).data, get size() { return 0; } }; } }
/** Testbild mit Inhalt (seit Blindtest 07.12.2026 erkennt die App ganz leere Bilder und fragt dann nicht die KI) – i macht es unterscheidbar */
async function testPng(page, i = 0) {
  const b64 = await page.evaluate((n) => { const c = document.createElement('canvas'); c.width = 400 + n; c.height = 560 + n; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#222'; g.font = 'bold 28px Arial'; g.fillText('Rechnung ' + n, 4, 30); g.fillRect(4, 40 + n % 50, 200, 6);
    return c.toDataURL('image/png').split(',')[1]; }, i);
  return Buffer.from(b64, 'base64');
}
module.exports = { FakeDB: SiteDB, KvStore, newPage, loadApp, chromium, DOC_CAP, testPng };
