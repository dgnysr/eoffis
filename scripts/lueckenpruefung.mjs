// Wöchentliche Lückenprüfung (P1 Sicherheit, 11.12.2026)
// Prüft alle Bibliotheken, die AppBüro ausliefert (vendor/VERSIONS) oder auf dem Server nutzt (npm:-Importe der
// Server-Funktionen), gegen die öffentliche Lückendatenbank von npm (GitHub Advisory Database).
// Rot (Exit 1), wenn eine bekannte Lücke eine dieser Bibliotheken direkt betrifft und nicht begründet in
// .github/luecken_akzeptiert.txt steht. Lücken in Hilfspaketen, die nur unter Node gebraucht und NICHT
// ausgeliefert werden (z. B. canvas/tar bei pdfjs-dist, nur für Node), werden nur als Hinweis genannt.
// Test ohne Netz: AUDIT_JSON=<Datei> nimmt eine gespeicherte Ausgabe von „npm audit --json“.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const log = (s) => console.log(s);

// 1) Welche Pakete in welcher Version?
const pkgs = {};
for (const line of fs.readFileSync(path.join(root, 'vendor/VERSIONS'), 'utf8').split('\n')) {
  const t = line.trim(); if (!t || t.startsWith('#')) continue;
  const spec = t.split(/\s+/)[0]; const at = spec.lastIndexOf('@');
  pkgs[spec.slice(0, at)] = spec.slice(at + 1);
}
const fnDir = path.join(root, 'supabase/functions');
for (const d of fs.existsSync(fnDir) ? fs.readdirSync(fnDir) : []) {
  const f = path.join(fnDir, d, 'index.ts'); if (!fs.existsSync(f)) continue;
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/['"]npm:((?:@[\w.-]+\/)?[\w.-]+)@([^'"/]+)['"]/g)) if (!pkgs[m[1]]) pkgs[m[1]] = m[2];
}
const shipped = new Set(Object.keys(pkgs));

// 2) Akzeptierte (begründete) Lücken
const accFile = process.env.LUECKEN_AKZEPTIERT || path.join(root, '.github/luecken_akzeptiert.txt'); // Test: eigene Datei
const accepted = new Map();
for (const line of fs.existsSync(accFile) ? fs.readFileSync(accFile, 'utf8').split('\n') : []) {
  const t = line.trim(); if (!t || t.startsWith('#')) continue;
  const [id, pkg, ...why] = t.split(/\s+/);
  if (!/^GHSA-/.test(id) || !pkg || !why.length) { log(`FEHLER in luecken_akzeptiert.txt (Format: GHSA-… Paket Begründung): ${t}`); process.exit(2); }
  accepted.set(id + ' ' + pkg, why.join(' '));
}

// 3) npm audit
let audit;
if (process.env.AUDIT_JSON) audit = JSON.parse(fs.readFileSync(process.env.AUDIT_JSON, 'utf8'));
else {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'appbuero-audit-'));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'appbuero-luecken', version: '1.0.0', private: true, dependencies: pkgs }));
  execFileSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund', '--silent'], { cwd: dir, stdio: 'inherit' });
  let out = '';
  try { out = execFileSync('npm', ['audit', '--json'], { cwd: dir, encoding: 'utf8', maxBuffer: 64e6 }); } catch (e) { out = String(e.stdout || ''); } // Exit 1 = Lücken gefunden
  audit = JSON.parse(out || '{}');
}
if (!audit || typeof audit.vulnerabilities !== 'object') { log('FEHLER: keine gültige Antwort von npm audit'); process.exit(2); }

// 4) Auswerten
const open = [], ok = [], info = [], seen = new Set();
for (const [name, v] of Object.entries(audit.vulnerabilities)) {
  const direct = (v.via || []).filter((x) => x && typeof x === 'object');
  if (!shipped.has(name)) { if (direct.length) info.push(`${name} (${v.severity}) – nur Unterpaket für Node, wird von AppBüro nicht ausgeliefert`); continue; }
  for (const a of direct) {
    const id = String(a.url || '').split('/').pop() || String(a.source);
    const key = id + ' ' + name; seen.add(key);
    const line = `${name}@${pkgs[name]}: ${id} (${a.severity}) ${a.title || ''}`.trim();
    if (accepted.has(key)) ok.push(line + ' – akzeptiert: ' + accepted.get(key)); else open.push(line + (v.fixAvailable && v.fixAvailable.version ? ` → behoben in ${v.fixAvailable.name}@${v.fixAvailable.version}` : ''));
  }
}
const stale = [...accepted.keys()].filter((k) => !seen.has(k));

log(`Geprüft: ${Object.entries(pkgs).map(([n, v]) => n + '@' + v).join(', ')}`);
for (const l of ok) log('AKZEPTIERT ' + l);
for (const l of info) log('HINWEIS ' + l);
for (const k of stale) log('HINWEIS nicht mehr gemeldet, Eintrag in luecken_akzeptiert.txt kann weg: ' + k);
for (const l of open) log('OFFEN ' + l);
log(open.length ? `ERGEBNIS: ${open.length} offene Lücke(n) – Bibliothek aktualisieren oder begründet akzeptieren` : 'ERGEBNIS: keine offenen Lücken');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Lückenprüfung der Bibliotheken\n${open.length ? open.map((l) => '- ❌ ' + l).join('\n') : '- ✅ keine offenen Lücken'}\n${ok.map((l) => '- ☑️ ' + l).join('\n')}\n`);
process.exit(open.length ? 1 : 0);
