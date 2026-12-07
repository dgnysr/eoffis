// Roboter-Prüfung (Cloudflare Turnstile) für einen Testlauf vorübergehend aus- und wieder einschalten.
// MODUS=aus  → Supabase Bot Protection aus, Site Key in config.js leer, Merkdatei mit Zeitstempel.
// MODUS=an   → Site Key zurück, Supabase Bot Protection mit TURNSTILE_SECRET an, Merkdatei weg.
// MODUS=auto → (Zeitplan) schaltet von selbst wieder an, wenn die Prüfung länger als MAX_STUNDEN aus ist.
// Benötigt SUPABASE_ACCESS_TOKEN, für „an“ zusätzlich TURNSTILE_SECRET.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const env = process.env;
const CONFIG = env.CONFIG_PATH || path.join(root, 'config.js');
const MARK = env.MARK_PATH || path.join(root, '.github', 'roboter_pruefung_aus.txt');
const API = env.SUPABASE_API || 'https://api.supabase.com';
const SITE_KEY = '0x4AAAAAAGV8f45y0AS5zOJs'; // öffentlicher Site Key (steht ohnehin in der App)
const MAX_STUNDEN = Number(env.MAX_STUNDEN || 36);
const log = (...a) => console.log(...a);
const fail = (m) => { console.log('FEHLER: ' + m); process.exit(1); };

let modus = (env.MODUS || '').trim();
if (!['aus', 'an', 'auto'].includes(modus)) fail('MODUS muss aus, an oder auto sein.');
let cfg = fs.readFileSync(CONFIG, 'utf8');
const ref = (cfg.match(/supabaseUrl:\s*'https:\/\/([a-z0-9]+)\.supabase\.co/) || [])[1];
if (!ref) fail('config.js: supabaseUrl fehlt.');

if (modus === 'auto') {
  if (!fs.existsSync(MARK)) { log('Roboter-Prüfung ist an – nichts zu tun.'); process.exit(0); }
  const seit = new Date(fs.readFileSync(MARK, 'utf8').trim());
  const stunden = (Date.now() - seit.getTime()) / 36e5;
  if (!(stunden >= MAX_STUNDEN) && !Number.isNaN(stunden)) { log(`Roboter-Prüfung seit ${stunden.toFixed(1)} Std. aus – bleibt bis ${MAX_STUNDEN} Std. aus.`); process.exit(0); }
  log(`Roboter-Prüfung seit ${Number.isNaN(stunden) ? '?' : stunden.toFixed(1)} Std. aus → wird automatisch wieder eingeschaltet.`);
  modus = 'an';
}
if (!env.SUPABASE_ACCESS_TOKEN) fail('SUPABASE_ACCESS_TOKEN fehlt.');
if (modus === 'an' && !env.TURNSTILE_SECRET) fail('TURNSTILE_SECRET fehlt – Einschalten nicht möglich.');

async function patchAuth(body) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(`${API}/v1/projects/${ref}/config/auth`, { method: 'PATCH', headers: { authorization: 'Bearer ' + env.SUPABASE_ACCESS_TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) return;
    if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 3000 * (i + 1))); continue; }
    fail(`Supabase antwortet ${r.status}`);
  }
  fail('Supabase nicht erreichbar.');
}
const setKey = (k) => { cfg = cfg.replace(/turnstileSiteKey:\s*'[^']*'/, `turnstileSiteKey: '${k}'`); fs.writeFileSync(CONFIG, cfg); };

if (modus === 'aus') {
  // Erst den Server lockern (App schickt weiter Tokens, die ignoriert werden), dann die App
  await patchAuth({ security_captcha_enabled: false });
  setKey('');
  fs.writeFileSync(MARK, new Date().toISOString() + '\n');
  log(`Roboter-Prüfung AUS (schaltet sich nach ${MAX_STUNDEN} Std. von selbst wieder ein).`);
} else {
  await patchAuth({ security_captcha_enabled: true, security_captcha_provider: 'turnstile', security_captcha_secret: env.TURNSTILE_SECRET });
  setKey(SITE_KEY);
  try { fs.unlinkSync(MARK); } catch { /* war nicht da */ }
  log('Roboter-Prüfung AN.');
}
