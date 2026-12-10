// Nächtliche Sicherung (04.12.2026): liest alle Tabellen, verschlüsselt, lädt hoch, prüft, löscht alte – gegen nachgebildete Supabase-API und bunny Storage.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { execFile } = require('child_process');
let failed = 0;
const ok = (c, m, extra) => { if (c) console.log('PASS ' + m); else { failed++; console.log('FAIL ' + m + (extra ? ' – ' + String(extra).slice(0, 300) : '')); } };
const run = (env, args = []) => new Promise((res) => execFile('node', [path.join(__dirname, '../scripts/backup.mjs'), ...args], { env: { PATH: process.env.PATH, ...env }, maxBuffer: 1 << 26, encoding: 'buffer' }, (e, out) => res({ code: e ? e.code : 0, out })));

(async () => {
  const big = 'x'.repeat(300000);
  const db = { 'public.kv': Array.from({ length: 12 }, (_, i) => ({ path: 'data/users/u' + i + '/main', data: { n: i, scan: i === 3 ? big : 'ä€"\n' } })), 'public.subscriptions': [{ owner: 'u1', status: 'trial' }], 'auth.users': [{ id: 'u1', email: 'a@b.de' }], 'auth.identities': [], 'public.secrets': [{ k: 'enc', v: 'geheim' }] };
  const store = { 'appbuero-2026-10-01.enc': Buffer.from('alt'), 'appbuero-2026-12-01.enc': Buffer.from('neu'), 'fremd.txt': Buffer.from('bleibt'),
    // Übergang Umbenennung: Sicherungen von vor dem 10.12.2026 mit früherem Namen
    'eoffis-2026-10-02.enc': Buffer.from('alt2'), 'eoffis-2026-12-02.enc': Buffer.from('neu2') };
  let breakUpload = false, queries = 0;
  const srv = http.createServer((req, res) => {
    let body = []; req.on('data', (c) => body.push(c)); req.on('end', () => {
      body = Buffer.concat(body);
      if (req.url.startsWith('/v1/projects/abc123/database/query')) {
        queries++;
        if (req.headers.authorization !== 'Bearer tok') { res.writeHead(401); return res.end('{}'); }
        const q = JSON.parse(body).query;
        if (/information_schema/.test(q)) { res.writeHead(200); return res.end(JSON.stringify(Object.keys(db).map((k) => ({ s: k.split('.')[0], t: k.split('.')[1] })))); }
        const m = /from "(\w+)"\."(\w+)" x order by x\.ctid limit (\d+) offset (\d+)/.exec(q);
        const rows = (db[m[1] + '.' + m[2]] || []).slice(+m[4], +m[4] + +m[3]).map((r) => ({ r }));
        res.writeHead(200); return res.end(JSON.stringify(rows));
      }
      if (req.url.startsWith('/zone1/')) {
        if (req.headers.accesskey !== 'bkey') { res.writeHead(401); return res.end('Unauthorized'); }
        const f = decodeURIComponent(req.url.slice(7));
        if (req.method === 'PUT') { if (breakUpload) { res.writeHead(500); return res.end('x'); } store[f] = body; res.writeHead(201); return res.end('{}'); }
        if (req.method === 'GET' && !f) { res.writeHead(200); return res.end(JSON.stringify(Object.keys(store).map((ObjectName) => ({ ObjectName })))); }
        if (req.method === 'GET') { if (!store[f]) { res.writeHead(404); return res.end(); } res.writeHead(200); return res.end(store[f]); }
        if (req.method === 'DELETE') { delete store[f]; res.writeHead(200); return res.end('{}'); }
      }
      res.writeHead(404); res.end();
    });
  }).listen(0);
  const port = srv.address().port;
  const cfg = path.join(os.tmpdir(), 'bk_cfg.js'); fs.writeFileSync(cfg, "supabaseUrl: 'https://abc123.supabase.co',");
  const env = { SUPABASE_ACCESS_TOKEN: 'tok', BACKUP_KEY: 'ein-langes-test-passwort-123', BUNNY_STORAGE_KEY: 'bkey', BUNNY_STORAGE_ZONE: 'zone1', SUPABASE_API: `http://127.0.0.1:${port}`, CONFIG_PATH: cfg, BACKUP_DATE: '2026-12-04', KEEP_DAYS: String(Math.ceil((Date.now() - Date.parse('2026-11-01')) / 86400000)) };
  // Hostname mit http: Storage-Adresse wird als https gebaut → für den Test über einen kleinen Umweg: Host = 127.0.0.1:port und Schema-Ersatz
  const shim = path.join(os.tmpdir(), 'bk_shim.mjs');
  fs.writeFileSync(shim, `const f = globalThis.fetch; globalThis.fetch = (u, o) => f(String(u).replace('https://127.0.0.1', 'http://127.0.0.1'), o); await import(${JSON.stringify(path.join(__dirname, '../scripts/backup.mjs'))});`);
  const runS = (e, args = []) => new Promise((res) => execFile('node', [shim, ...args], { env: { PATH: process.env.PATH, ...e }, maxBuffer: 1 << 26, encoding: 'buffer' }, (err, out) => res({ code: err ? err.code : 0, out: out.toString() })));
  const E = { ...env, BUNNY_STORAGE_HOST: `127.0.0.1:${port}` };

  let r = await runS(E);
  ok(r.code === 0 && /Sicherung erfolgreich: appbuero-2026-12-04\.enc/.test(r.out), 'Sicherung läuft durch, lädt hoch und prüft', r.out);
  const enc = store['appbuero-2026-12-04.enc'];
  ok(enc && !enc.includes(Buffer.from('geheim')) && !enc.includes(Buffer.from('a@b.de')), 'Hochgeladene Datei ist verschlüsselt (kein Klartext)');
  ok(/public\.kv 12/.test(r.out) && queries > 4, 'Große Tabelle seitenweise vollständig gelesen', r.out);
  ok(!store['appbuero-2026-10-01.enc'] && store['appbuero-2026-12-01.enc'] && store['fremd.txt'], 'Alte Sicherung gelöscht, neue und fremde Dateien bleiben', Object.keys(store).join(','));
  ok(!store['eoffis-2026-10-02.enc'] && store['eoffis-2026-12-02.enc'], 'Übergang: alte Sicherung mit früherem Namen ebenfalls nach 30 Tagen gelöscht, jüngere bleibt', Object.keys(store).join(','));
  const fp = path.join(os.tmpdir(), 'bk_test.enc'); fs.writeFileSync(fp, enc);
  r = await run({ BACKUP_KEY: env.BACKUP_KEY }, ['--decrypt', fp]);
  let lines = []; try { lines = r.out.toString().split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch (e) { lines = [{}]; }
  const kv = lines.filter((l) => l.t === 'public.kv');
  ok(r.code === 0 && lines[0].appbuero_backup === 1 && kv.length === 12 && kv[3].r.data.scan.length === 300000 && kv[0].r.data.scan === 'ä€"\n' && lines.some((l) => l.t === 'auth.users' && l.r.email === 'a@b.de'), 'Wiederherstellen: Entschlüsseln liefert alle Daten unverändert (Umlaute, große Scans, Konten)');
  // Übergang: Sicherung mit früherer Kennung (EOFFISBK1, 9 Zeichen) bleibt lesbar
  const oldFp = path.join(os.tmpdir(), 'bk_test_alt.enc'); fs.writeFileSync(oldFp, Buffer.concat([Buffer.from('EOFFISBK1'), enc.subarray(Buffer.from('APPBUEROBK1').length)]));
  r = await run({ BACKUP_KEY: env.BACKUP_KEY }, ['--decrypt', oldFp]);
  ok(r.code === 0 && /"public\.kv"/.test(r.out.toString()), 'Übergang: Sicherung mit früherer Kennung lässt sich wiederherstellen', r.out.toString().slice(0, 200));
  fs.writeFileSync(oldFp, Buffer.concat([Buffer.from('XXXXXXBK1'), enc.subarray(11)]));
  r = await run({ BACKUP_KEY: env.BACKUP_KEY }, ['--decrypt', oldFp]); ok(r.code !== 0, 'Fremde Datei ohne Kennung wird abgelehnt');
  r = await run({ BACKUP_KEY: 'falsches-passwort-xyz' }, ['--decrypt', fp]);
  ok(r.code !== 0, 'Falscher Schlüssel: nicht lesbar');
  r = await runS({ ...E, BACKUP_KEY: 'kurz' }); ok(r.code !== 0 && /BACKUP_KEY/.test(r.out), 'Zu kurzer Schlüssel wird abgelehnt');
  r = await runS({ ...E, BUNNY_STORAGE_KEY: 'falsch' }); ok(r.code !== 0 && /Hochladen zu bunny\.net → 401/.test(r.out), 'Falsches Storage-Passwort: verständlicher Fehler, Lauf rot', r.out);
  breakUpload = true; r = await runS({ ...E, BACKUP_DATE: '2026-12-05' }); breakUpload = false;
  ok(r.code !== 0 && !store['appbuero-2026-12-05.enc'], 'Server-Fehler beim Hochladen: Lauf rot, nichts halb gespeichert');
  srv.close();
  process.exit(failed ? 1 : 0);
})();
