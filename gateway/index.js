const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { createProxyMiddleware } = require('http-proxy-middleware');

const PORT = process.env.GATEWAY_PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const INTERNAL_KEY = process.env.INTERNAL_KEY;
if (!JWT_SECRET || !INTERNAL_KEY) {
  console.error('JWT_SECRET dan INTERNAL_KEY wajib diisi di file .env');
  process.exit(1);
}

const targets = {
  auth: `http://localhost:${process.env.AUTH_PORT || 3001}`,
  documents: `http://localhost:${process.env.DOCUMENT_PORT || 3002}`,
  signatures: `http://localhost:${process.env.SIGNING_PORT || 3003}`,
  verify: `http://localhost:${process.env.VERIFICATION_PORT || 3005}`,
};

const fs = require('fs');
const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || true }));

app.get('/health', (req, res) => res.json({ service: 'gateway', status: 'ok' }));

// Rute yang boleh diakses tanpa login
const PUBLIC = [
  { method: 'POST', test: (p) => p === '/api/auth/register' },
  { method: 'POST', test: (p) => p === '/api/auth/login' },
  { method: 'GET', test: (p) => /^\/api\/verify\/[^/]+$/.test(p) },
  { method: 'POST', test: (p) => /^\/api\/verify\/[^/]+\/check-file$/.test(p) },
];

// Rute yang tetap diizinkan ketika user wajib mengganti kata sandi awal
const ALLOWED_WHEN_MUST_CHANGE_PW = [
  { method: 'GET', test: (p) => p === '/api/auth/me' },
  { method: 'POST', test: (p) => p === '/api/auth/change-password' },
];

app.use(async (req, res, next) => {
  // Jangan percaya header identitas maupun kunci internal dari luar
  delete req.headers['x-user-id'];
  delete req.headers['x-user-role'];
  delete req.headers['x-user-must-change-password'];
  delete req.headers['x-internal-key'];

  // Rute frontend statis & SPA tidak memerlukan token API
  if (!req.path.startsWith('/api/')) return next();

  // Rute internal antar service tidak boleh lewat gateway (termasuk variasi slash berulang)
  if (/(?:^|\/)internal(?:\/|$)/i.test(req.path)) {
    return res.status(404).json({ message: 'Not found' });
  }

  if (PUBLIC.some((r) => r.method === req.method && r.test(req.path))) return next();

  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Token login diperlukan' });

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Token tidak valid atau kedaluwarsa' });
  }

  // Ambil role, status aktif, dan flag wajib ganti sandi terbaru dari Auth Service
  let userRes;
  try {
    userRes = await fetch(`${targets.auth}/internal/users/${encodeURIComponent(payload.sub)}`, {
      headers: { 'x-internal-key': INTERNAL_KEY },
    });
  } catch {
    return res.status(503).json({ message: 'Auth Service belum jalan' });
  }

  if (userRes.status === 404) {
    return res.status(401).json({ message: 'Akun tidak ditemukan atau sesi tidak valid' });
  }
  if (!userRes.ok) {
    return res.status(502).json({ message: 'Gagal memverifikasi status akun' });
  }

  const user = await userRes.json();
  if (!user.is_active) {
    return res.status(403).json({ message: 'Akun Anda telah dinonaktifkan. Hubungi administrator.' });
  }

  if (
    user.must_change_password &&
    !ALLOWED_WHEN_MUST_CHANGE_PW.some((r) => r.method === req.method && r.test(req.path))
  ) {
    return res.status(403).json({
      message: 'Anda wajib mengganti kata sandi awal sebelum mengakses fitur ini.',
    });
  }

  req.headers['x-user-id'] = user.id;
  req.headers['x-user-role'] = user.role;
  req.headers['x-user-must-change-password'] = String(!!user.must_change_password);
  next();
});

const proxy = (prefix, target, rewrite) =>
  createProxyMiddleware({
    target,
    changeOrigin: true,
    pathFilter: prefix,
    pathRewrite: rewrite,
    on: {
      error: (err, req, res) =>
        res.status(503).json({ message: `Service tujuan belum jalan (${prefix})` }),
    },
  });

app.use(proxy('/api/auth', targets.auth, { '^/api/auth': '' }));
app.use(proxy('/api/documents', targets.documents, { '^/api/documents': '' }));
app.use(proxy('/api/signatures', targets.signatures, { '^/api/signatures': '' }));
app.use(proxy('/api/verify', targets.verify, { '^/api/verify': '' }));

app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));

const distDir = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => res.sendFile(path.join(distDir, 'index.html')));
} else {
  app.use((req, res) => res.status(404).json({ message: 'Frontend belum dibangun. Jalankan npm run build.' }));
}

function start() {
  return new Promise((resolve) => {
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`[gateway] jalan di http://0.0.0.0:${PORT}`);
      resolve(server);
    });
  });
}

if (require.main === module) start();
module.exports = { app, start };
