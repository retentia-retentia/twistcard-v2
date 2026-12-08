// Serveur d'aperçu privé TWIST Card v2.
// Sert le dossier dist/. Les clients se connectent dans l'app, les admins dans /#admin.
// Fenêtre de mot de passe du navigateur (HTTP Basic) : seulement si PREVIEW_BASIC_AUTH=on
// (avec PREVIEW_PASSWORD, 12 caractères min., et PREVIEW_USER, défaut "twist"). Variable : PORT.
// Les routes /api/* sont dans api.mjs (BD + lecture du status server).
// Aucune dépendance : node server.mjs
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { timingSafeEqual, createHash } from 'node:crypto';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi, migrate, apiEnabled } from './api.mjs';
import { startAcSync } from './admin.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'dist');
const PORT = Number(process.env.PORT) || 3100;
const USER = process.env.PREVIEW_USER || 'twist';
const PASSWORD = process.env.PREVIEW_PASSWORD || '';

const BASIC = String(process.env.PREVIEW_BASIC_AUTH || '').toLowerCase() === 'on';
if (BASIC && PASSWORD.length < 12) {
  console.error('PREVIEW_BASIC_AUTH=on mais PREVIEW_PASSWORD manquant ou trop court (12 caractères minimum). Arrêt.');
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

const digest = (s) => createHash('sha256').update(s).digest();
const EXPECTED = digest(`${USER}:${PASSWORD}`);

// Limite simple des essais ratés par IP (10 par 15 minutes).
const fails = new Map();
const WINDOW = 15 * 60 * 1000;
function blocked(ip) {
  const f = fails.get(ip);
  if (!f) return false;
  if (Date.now() - f.since > WINDOW) { fails.delete(ip); return false; }
  return f.count >= 10;
}
function recordFail(ip) {
  const f = fails.get(ip);
  if (!f || Date.now() - f.since > WINDOW) fails.set(ip, { count: 1, since: Date.now() });
  else f.count++;
}

function authorized(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Basic ')) return false;
  const given = Buffer.from(h.slice(6), 'base64').toString('utf8');
  return timingSafeEqual(digest(given), EXPECTED);
}

const SECURITY_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000',
  'Cache-Control': 'no-store',
};

createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  const url = new URL(req.url, 'http://x');

  if (url.pathname === '/healthz') { res.end('ok'); return; }
  // /admin mène à la connexion admin (l'app utilise des routes en #)
  if (/^\/admin\/?$/.test(url.pathname)) { res.statusCode = 302; res.setHeader('Location', '/#admin'); res.end(); return; }
  if (url.pathname === '/robots.txt') { res.setHeader('Content-Type', 'text/plain'); res.end('User-agent: *\nDisallow: /\n'); return; }

  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (blocked(ip)) { res.statusCode = 429; res.end('Trop d\'essais. Réessayez dans 15 minutes.'); return; }
  if (BASIC && !authorized(req)) {
    if (req.headers.authorization) recordFail(ip);
    res.statusCode = 401;
    res.setHeader('WWW-Authenticate', 'Basic realm="TWIST v2 apercu", charset="UTF-8"');
    res.end('Accès réservé.');
    return;
  }
  fails.delete(ip);

  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url, ip);

  if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; res.end(); return; }

  let path = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  if (path.includes('..')) { res.statusCode = 400; res.end(); return; }
  let file = join(ROOT, path || 'index.html');
  try {
    const s = await stat(file);
    if (s.isDirectory()) file = join(file, 'index.html');
  } catch {
    file = join(ROOT, 'index.html'); // l'app utilise des routes en #, on renvoie l'accueil
  }
  try {
    const body = await readFile(file);
    res.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.statusCode = 404; res.end('Introuvable');
  }
}).listen(PORT, () => console.log(`Aperçu TWIST v2 sur le port ${PORT} (API ${apiEnabled ? 'active' : 'désactivée : DATABASE_URL ou STATUS_GET_KEY manquant'})`));

migrate().then(() => { if (apiEnabled) { console.log('Schéma BD à jour'); startAcSync(); } }).catch(e => console.error('Migration BD échouée :', e.message));
