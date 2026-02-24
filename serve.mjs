import { createServer } from 'http';
import { readFile, writeFile } from 'fs/promises';
import { extname, join } from 'path';
import { fileURLToPath } from 'url';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const PORT = 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css',
  '.js':   'application/javascript',
  '.json': 'application/json',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff2':'font/woff2',
  '.woff': 'font/woff',
  '.ttf':  'font/ttf',
};

/* ── Session management ───────────────────────────────────────────────────── */
const SESSION_TTL = 24 * 60 * 60 * 1000; // 24 hours
const sessions = new Map(); // token → { expiresAt }

function newSession() {
  const token = randomBytes(32).toString('hex');
  sessions.set(token, { expiresAt: Date.now() + SESSION_TTL });
  return token;
}

function validateSession(token) {
  if (!token) return false;
  const s = sessions.get(token);
  if (!s) return false;
  if (Date.now() > s.expiresAt) { sessions.delete(token); return false; }
  return true;
}

function destroySession(token) { if (token) sessions.delete(token); }

function parseCookies(req) {
  const result = {};
  for (const part of (req.headers['cookie'] || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k) result[k.trim()] = decodeURIComponent(v.join('='));
  }
  return result;
}

function getSessionToken(req) { return parseCookies(req)['session'] || null; }

/* ── Auth utilities ───────────────────────────────────────────────────────── */
const AUTH_FILE = join(__dirname, 'auth.json');
let authData;

function hashPassword(password, salt) {
  return createHash('sha256').update(salt + password).digest('hex');
}

function timingSafeStringEqual(a, b) {
  const aLen = Buffer.byteLength(a, 'utf8');
  const bLen = Buffer.byteLength(b, 'utf8');
  const maxLen = Math.max(aLen, bLen);
  const aBuf = Buffer.alloc(maxLen);
  const bBuf = Buffer.alloc(maxLen);
  aBuf.write(a, 'utf8');
  bBuf.write(b, 'utf8');
  return timingSafeEqual(aBuf, bBuf) && aLen === bLen;
}

function verifyPassword(input, salt, storedHash) {
  return timingSafeStringEqual(hashPassword(input, salt), storedHash);
}

async function loadAuth() {
  try {
    return JSON.parse(await readFile(AUTH_FILE, 'utf-8'));
  } catch {
    const salt = randomBytes(16).toString('hex');
    const hash = hashPassword('admin', salt);
    const data = { username: 'admin', salt, hash };
    await writeFile(AUTH_FILE, JSON.stringify(data, null, 2), 'utf-8');
    console.warn('\n⚠️  auth.json לא נמצא — נוצר עם ברירות מחדל: admin / admin');
    console.warn('⚠️  הרץ: node setup-admin.mjs  לשינוי הסיסמה\n');
    return data;
  }
}

/* ── Helpers ──────────────────────────────────────────────────────────────── */
function json(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => { resolve(body); });
    req.on('error', reject);
  });
}

/* ── Server ───────────────────────────────────────────────────────────────── */
const server = createServer(async (req, res) => {
  const { method, url } = req;
  const path = url.split('?')[0];

  /* ── CORS preflight ── */
  if (method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    return res.end();
  }

  /* ── Block direct access to auth.json ── */
  if (path === '/auth.json') {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    return res.end('Forbidden');
  }

  /* ── GET /admin/login ── */
  if (method === 'GET' && path === '/admin/login') {
    try {
      const data = await readFile(join(__dirname, 'login.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(data);
    } catch {
      res.writeHead(404); return res.end('login.html not found');
    }
  }

  /* ── POST /admin/login ── */
  if (method === 'POST' && path === '/admin/login') {
    const body = await readBody(req);
    const params = new URLSearchParams(body);
    const inputUser = params.get('username') || '';
    const inputPass = params.get('password') || '';
    const userOk = timingSafeStringEqual(inputUser, authData.username);
    const passOk = verifyPassword(inputPass, authData.salt, authData.hash);
    if (userOk && passOk) {
      const token = newSession();
      res.writeHead(302, {
        'Set-Cookie': `session=${token}; HttpOnly; SameSite=Strict; Path=/`,
        'Location': '/admin',
      });
      return res.end();
    }
    res.writeHead(302, { 'Location': '/admin/login?error=1' });
    return res.end();
  }

  /* ── GET /admin/logout ── */
  if (method === 'GET' && path === '/admin/logout') {
    destroySession(getSessionToken(req));
    res.writeHead(302, {
      'Set-Cookie': 'session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0',
      'Location': '/admin/login',
    });
    return res.end();
  }

  /* ── POST /admin/change-credentials ── */
  if (method === 'POST' && path === '/admin/change-credentials') {
    if (!validateSession(getSessionToken(req))) {
      return json(res, 401, { error: 'Unauthorized' });
    }
    const body = await readBody(req);
    let data;
    try { data = JSON.parse(body); } catch { return json(res, 400, { error: 'Invalid JSON' }); }

    const { currentPassword, newUsername, newPassword, confirmPassword } = data;

    if (!verifyPassword(currentPassword || '', authData.salt, authData.hash)) {
      return json(res, 403, { error: 'הסיסמה הנוכחית שגויה' });
    }
    if (newPassword) {
      if (newPassword.length < 4) {
        return json(res, 400, { error: 'הסיסמה החדשה קצרה מדי (מינימום 4 תווים)' });
      }
      if (newPassword !== confirmPassword) {
        return json(res, 400, { error: 'הסיסמאות החדשות אינן תואמות' });
      }
    }

    const updatedUsername = (newUsername || '').trim() || authData.username;
    let updatedSalt = authData.salt;
    let updatedHash = authData.hash;
    if (newPassword) {
      updatedSalt = randomBytes(16).toString('hex');
      updatedHash = hashPassword(newPassword, updatedSalt);
    }

    authData = { username: updatedUsername, salt: updatedSalt, hash: updatedHash };
    await writeFile(AUTH_FILE, JSON.stringify(authData, null, 2), 'utf-8');
    return json(res, 200, { ok: true });
  }

  /* ── Admin panel (requires auth) ── */
  if (path === '/admin' || path === '/admin/') {
    if (!validateSession(getSessionToken(req))) {
      res.writeHead(302, { 'Location': '/admin/login' });
      return res.end();
    }
    try {
      const data = await readFile(join(__dirname, 'admin.html'));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(data);
    } catch {
      res.writeHead(404); return res.end('admin.html not found');
    }
  }

  /* ── GET /api/content (public) ── */
  if (method === 'GET' && path === '/api/content') {
    try {
      const data = await readFile(join(__dirname, 'content.json'), 'utf-8');
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      return res.end(data);
    } catch {
      return json(res, 404, { error: 'content.json not found' });
    }
  }

  /* ── POST /api/content (requires auth) ── */
  if (method === 'POST' && path === '/api/content') {
    if (!validateSession(getSessionToken(req))) {
      return json(res, 401, { error: 'Unauthorized' });
    }
    try {
      const body = await readBody(req);
      JSON.parse(body);
      await writeFile(join(__dirname, 'content.json'), body, 'utf-8');
      return json(res, 200, { ok: true });
    } catch (e) {
      return json(res, 400, { error: 'Invalid JSON: ' + e.message });
    }
  }

  /* ── Static files ── */
  const filePath = join(__dirname, decodeURIComponent(path === '/' ? '/index.html' : path));
  const ext = extname(filePath).toLowerCase();
  try {
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
  }
});

/* ── Boot ─────────────────────────────────────────────────────────────────── */
loadAuth().then(data => {
  authData = data;
  server.listen(PORT, () => {
    console.log(`✅  Serving at http://localhost:${PORT}`);
    console.log(`🎛️  Admin panel at http://localhost:${PORT}/admin`);
  });
});
