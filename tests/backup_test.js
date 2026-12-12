// Nächtliche Sicherung – seit 11.12.2026 (Pflichtpunkt 3) ganz in Frankfurt: Server-Funktion „appbuero-backup“ liest, verschlüsselt,
// lädt zu bunny hoch, prüft und probt die Wiederherstellung; scripts/backup.mjs (GitHub) stößt nur an und sieht nur Zahlen.
// Getestet gegen nachgebildete Datenbank (postgres) und bunny Storage; die echte Funktion (TypeScript) läuft in Node.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const { execFile } = require('child_process');
const ts = require(fs.existsSync('/opt/npm-tools/node_modules/typescript') ? '/opt/npm-tools/node_modules/typescript' : 'typescript');
let failed = 0;
const ok = (c, m, extra) => { if (c) console.log('PASS ' + m); else { failed++; console.log('FAIL ' + m + (extra ? ' – ' + String(extra).slice(0, 400) : '')); } };
const ROOT = path.join(__dirname, '..');
const KEY = 'ein-langes-test-passwort-123';
const SECRET_MARK = 'GEHEIM-Kundendaten-4711';

(async () => {
  const big = 'x'.repeat(300000);
  const W = {
    db: { 'auth.users': [{ id: 'u1', email: 'a@b.de' }, { id: 'u2', email: 'c@d.de' }], 'public.kv': Array.from({ length: 12 }, (_, i) => ({ path: 'data/users/u' + (i % 2 + 1) + '/main/x' + i, owner: 'u' + (i % 2 + 1), data: { n: i, txt: SECRET_MARK, scan: i === 3 ? big : 'ä€"\n' } })), 'public.subscriptions': [{ owner: 'u1', status: 'trial' }] },
    store: { 'appbuero-2026-10-01.enc': Buffer.from('alt'), 'eoffis-2026-10-02.enc': Buffer.from('alt2'), 'appbuero-2026-12-01.enc': Buffer.from('neu'), 'fremd.txt': Buffer.from('bleibt'),
      'appbuero-2026-10-03/part-0001.enc': Buffer.from('alt3'), 'appbuero-2026-10-03/manifest.json': Buffer.from('{}') },
    breakUpload: false, dropRestore: false,
  };
  /* ---------- Nachbau postgres ---------- */
  function fakePostgres() {
    const probes = {};
    const run = async (q, params) => {
      if (/information_schema\.tables/.test(q)) return Object.keys(W.db).sort().map((n) => ({ n }));
      let m = /from "(\w+)"\."(\w+)" x order by x\.ctid limit (\d+) offset (\d+)/.exec(q);
      if (m) return (W.db[m[1] + '.' + m[2]] || []).slice(+m[4], +m[4] + +m[3]).map((r) => ({ r: JSON.parse(JSON.stringify(r)) }));
      if (/information_schema\.columns/.test(q)) return (W.cols || ['id', 'owner', 'path', 'data', 'status', 'trial_start', 'created_at', 'updated_at', 'parent', 'name', 'value']).map((c) => ({ column_name: c }));
      m = /create temp table "(\w+)" \(like "(\w+)"\."(\w+)" including defaults\) on commit drop/.exec(q); if (m) { probes[m[1]] = []; return []; }
      m = /insert into "(\w+)" \([^)]*\) select .* from jsonb_populate_recordset/.exec(q); if (m) { const rows = JSON.parse(params[0]); probes[m[1]].push(...(W.dropRestore ? rows.slice(1) : rows)); return []; }
      m = /select count\(\*\)::int as n from "(\w+)"\."(\w+)"/.exec(q); if (m) return [{ n: (W.db[m[1] + '.' + m[2]] || []).length }];
      m = /select count\(\*\)::int as n from "(\w+)"/.exec(q); if (m) return [{ n: probes[m[1]].length }];
      throw new Error('unbekannte Abfrage: ' + q.slice(0, 80));
    };
    return { unsafe: run, begin: async (fn) => { const r = await fn({ unsafe: run }); for (const k of Object.keys(probes)) delete probes[k]; return r; } };
  }
  /* ---------- Funktion laden ---------- */
  const src = fs.readFileSync(path.join(ROOT, 'supabase/functions/backup/index.ts'), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const fnEnv = { BACKUP_KEY: KEY, BUNNY_STORAGE_KEY: 'bkey', BUNNY_STORAGE_ZONE: 'zone1', BUNNY_STORAGE_HOST: 'bunny.test', SUPABASE_URL: 'https://abc123.supabase.co', SUPABASE_DB_URL: 'postgres://x', SB_REGION: 'eu-central-1', BACKUP_PART_BYTES: '100000' };
  const bunnyFetch = async (u, o = {}) => {
    const url = new URL(u); if (url.host !== 'bunny.test' || !url.pathname.startsWith('/zone1/')) return new Response('nf', { status: 404 });
    if (o.headers.AccessKey !== 'bkey') return new Response('Unauthorized', { status: 401 });
    const f = decodeURIComponent(url.pathname.slice(7)), m = o.method || 'GET';
    if (m === 'PUT') { if (W.breakUpload) return new Response('x', { status: 500 }); W.store[f] = Buffer.from(o.body); return new Response('{}', { status: 201 }); }
    if (m === 'GET' && (f === '' || f.endsWith('/'))) {
      const pre = f, seen = new Map();
      for (const k of Object.keys(W.store).filter((k) => k.startsWith(pre))) { const rest = k.slice(pre.length), i = rest.indexOf('/'); seen.set(i < 0 ? rest : rest.slice(0, i), i >= 0); }
      return new Response(JSON.stringify([...seen].map(([ObjectName, IsDirectory]) => ({ ObjectName, IsDirectory }))), { status: 200 });
    }
    if (m === 'GET') return W.store[f] ? new Response(W.store[f], { status: 200 }) : new Response('', { status: 404 });
    if (m === 'DELETE') { if (f.endsWith('/')) { for (const k of Object.keys(W.store)) if (k.startsWith(f)) delete W.store[k]; } else delete W.store[f]; return new Response('{}', { status: 200 }); }
    return new Response('', { status: 400 });
  };
  let handler = null;
  vm.runInNewContext(js, {
    require: (m) => { if (m.startsWith('npm:postgres')) return { __esModule: true, default: () => fakePostgres() }; const mod = require(m.replace(/^node:/, '')); return Object.assign({ __esModule: true, default: mod }, mod); },
    exports: {}, module: { exports: {} }, console, URL, Response, Request, Headers, setTimeout, clearTimeout, Promise, JSON, Date, Math, Number, String, Object, Array, Error, Uint8Array, TextEncoder, TextDecoder,
    fetch: bunnyFetch, Deno: { env: { get: (k) => fnEnv[k] }, serve: (h) => { handler = h; } },
  });
  /* ---------- Funktion als HTTP-Server (wie Supabase), Aufrufe mitschreiben ---------- */
  const calls = [];
  const srv = http.createServer((req, res) => { let b = []; req.on('data', (c) => b.push(c)); req.on('end', async () => {
    calls.push({ url: req.url, body: Buffer.concat(b).toString() });
    if (!req.url.startsWith('/functions/v1/appbuero-backup?forceFunctionRegion=eu-central-1')) { res.writeHead(404); return res.end(); }
    const r = await handler(new Request('https://fn.test' + req.url, { method: req.method, headers: req.headers, body: Buffer.concat(b) }));
    const t = await r.text(); calls[calls.length - 1].resp = t; res.writeHead(r.status, { 'content-type': 'application/json' }); res.end(t);
  }); }).listen(0);
  const PROJECT_URL = `http://127.0.0.1:${srv.address().port}`;
  const run = (env, args = []) => new Promise((res) => execFile('node', [path.join(ROOT, 'scripts/backup.mjs'), ...args], { env: { PATH: process.env.PATH, ...env }, maxBuffer: 1 << 26, encoding: 'buffer' }, (e, out) => res({ code: e ? e.code : 0, out })));
  const env = { BACKUP_KEY: KEY, PROJECT_URL, BACKUP_DATE: '2026-12-11' };

  // 1) Normaler Lauf
  let r = await run(env); let o = r.out.toString();
  const parts = Object.keys(W.store).filter((k) => /^appbuero-2026-12-11\/part-\d{4}\.enc$/.test(k)).sort();
  ok(r.code === 0 && /Sicherung erfolgreich: appbuero-2026-12-11/.test(o) && parts.length >= 2, `Lauf grün, Sicherung in ${parts.length} Teilen (große Scans auf mehrere Teile verteilt)`, o);
  ok(/public\.kv 12/.test(o) && /auth\.users 2/.test(o) && /Wiederherstellungs-Probe in Frankfurt bestanden/.test(o), 'Alle Tabellen vollständig, Wiederherstellungs-Probe bestanden', o);
  const allResp = calls.map((c) => c.resp || '').join('\n') + o;
  ok(!allResp.includes(SECRET_MARK) && !allResp.includes('a@b.de') && !allResp.includes('ä€'), 'GitHub-Rechner erhält nur Zahlen – keine Inhalte, keine E-Mail-Adressen in Antworten oder Protokoll');
  ok(calls.every((c) => c.url.includes('forceFunctionRegion=eu-central-1')), 'Alle Aufrufe gehen an die Funktion in Frankfurt');
  ok(parts.every((k) => W.store[k].subarray(0, 11).toString() === 'APPBUEROBK1' && !W.store[k].includes(Buffer.from(SECRET_MARK))), 'Teile bei bunny verschlüsselt (kein Klartext)');
  const man = JSON.parse(W.store['appbuero-2026-12-11/manifest.json'] || '{}');
  ok(man.parts === parts.length && man.counts['public.kv'] === 12 && !JSON.stringify(man).includes(SECRET_MARK) && man.region === 'eu-central-1', 'Übersicht (manifest.json) nur mit Zahlen, Region Frankfurt vermerkt', JSON.stringify(man));
  // 2) Entschlüsseln auf eigenem Rechner: Teile aneinander = bisheriges Format
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-')); const files = parts.map((k, i) => { const f = path.join(dir, `p${i}.enc`); fs.writeFileSync(f, W.store[k]); return f; });
  r = await run({ BACKUP_KEY: KEY }, ['--decrypt', ...files]);
  const lines = r.out.toString().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  ok(r.code === 0 && lines[0].appbuero_backup === 1 && lines[0].tables.length === 3 && lines.filter((l) => l.t === 'public.kv').length === 12 && lines.some((l) => l.r && l.r.data && l.r.data.scan === big) && lines.some((l) => l.r && l.r.data && l.r.data.scan === 'ä€"\n'), 'Entschlüsseln aller Teile ergibt die vollständige Sicherung (Umlaute, Zeilenumbrüche, große Zeilen)', r.out.toString().slice(0, 200));
  r = await run({ BACKUP_KEY: 'falsch-falsch-falsch-1' }, ['--decrypt', files[0]]);
  ok(r.code !== 0 && /falscher BACKUP_KEY/.test(r.out.toString()), 'Falscher Schlüssel: verständliche Meldung');
  // frühere Einzeldatei (bis 10.12.2026) bleibt lesbar
  const { encrypt } = await import(path.join(ROOT, 'scripts/backup.mjs'));
  const oldF = path.join(dir, 'alt.enc'); fs.writeFileSync(oldF, encrypt(Buffer.from('{"appbuero_backup":1}\n'), KEY));
  r = await run({ BACKUP_KEY: KEY }, ['--decrypt', oldF]); ok(r.code === 0 && /appbuero_backup/.test(r.out.toString()), 'Frühere Einzeldatei weiter entschlüsselbar');
  // 3) Aufräumen
  ok(!W.store['appbuero-2026-10-01.enc'] && !W.store['eoffis-2026-10-02.enc'] && !W.store['appbuero-2026-10-03/part-0001.enc'] && !W.store['appbuero-2026-10-03/manifest.json'] && W.store['appbuero-2026-12-01.enc'] && W.store['fremd.txt'], 'Alte Sicherungen (> 30 Tage, Ordner und Einzeldateien) gelöscht, neuere und fremde Dateien bleiben', Object.keys(W.store).join(','));
  // 4) Status für die System-Wache
  const st = JSON.parse(await (await handler(new Request('https://fn.test/', { method: 'POST', headers: { 'x-backup-auth': crypto.createHash('sha256').update('appbuero-backup-trigger:' + KEY).digest('hex') }, body: '{"action":"status"}' }))).text());
  ok(st.day === '2026-12-11' && st.live['public.kv'] === 12 && st.counts['public.kv'] === 12 && st.age_hours < 1, 'Status: neueste vollständige Sicherung mit Zahlen und Live-Zahlen', JSON.stringify(st));
  // 5) Fehlerfälle
  r = await run({ ...env, BACKUP_KEY: 'anderer-schluessel-12345' }); ok(r.code === 1 && /401/.test(r.out.toString()), 'Anderer Schlüssel bei GitHub als in Supabase → rot mit Hinweis');
  let s1 = await handler(new Request('https://fn.test/', { method: 'POST', body: '{"action":"status"}' })); ok(s1.status === 401, 'Ohne Anstoß-Kennwort: 401');
  W.breakUpload = true; r = await run({ ...env, BACKUP_DATE: '2026-12-12' }); W.breakUpload = false;
  ok(r.code === 1 && /Hochladen/.test(r.out.toString()) && !W.store['appbuero-2026-12-12/manifest.json'], 'Hochladen scheitert → rot, keine Übersicht (gilt nicht als Sicherung)', r.out.toString().slice(-300));
  W.dropRestore = true; r = await run({ ...env, BACKUP_DATE: '2026-12-13' }); W.dropRestore = false;
  ok(r.code === 1 && /Wiederherstellungs-Probe/.test(r.out.toString()) && !W.store['appbuero-2026-12-13/manifest.json'], 'Wiederherstellungs-Probe weicht ab → rot, keine Übersicht', r.out.toString().slice(-300));
  const st2 = JSON.parse(await (await handler(new Request('https://fn.test/', { method: 'POST', headers: { 'x-backup-auth': crypto.createHash('sha256').update('appbuero-backup-trigger:' + KEY).digest('hex') }, body: '{"action":"status"}' }))).text());
  ok(st2.day === '2026-12-11', 'Unvollständige Sicherungen (ohne Übersicht) zählen nicht als neueste', JSON.stringify(st2).slice(0, 200));
  r = await run({ PROJECT_URL }); ok(r.code === 1 && /BACKUP_KEY fehlt/.test(r.out.toString()), 'Ohne BACKUP_KEY: klare Meldung');
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/backup.yml'), 'utf8');
  ok(!/SUPABASE_ACCESS_TOKEN|BUNNY_STORAGE_KEY/.test(wf), 'Workflow bekommt weder Datenbank-Zugang noch bunny-Schlüssel');
  srv.close();
  console.log(failed ? `${failed} Fehler` : 'ALLE GRÜN');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL Abbruch: ' + (e && e.stack || e)); process.exit(1); });
