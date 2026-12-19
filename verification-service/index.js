const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const multer = require('multer');

const PORT = process.env.VERIFICATION_PORT || 3005;
const INTERNAL_KEY = process.env.INTERNAL_KEY;
const SIGNING_URL = `http://localhost:${process.env.SIGNING_PORT || 3003}`;
if (!INTERNAL_KEY) {
  console.error('INTERNAL_KEY wajib diisi di file .env');
  process.exit(1);
}

// 30 MB agar berkas unduhan ZIP semua format (PDF + PNG + DOCX) tetap dapat diperiksa.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 30 * 1024 * 1024 } });
const app = express();

const TOKEN = /^[A-Za-z0-9_-]{6,64}$/;
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const httpErr = (status, message) => Object.assign(new Error(message), { status });

async function signing(pathname, options = {}) {
  let res;
  try {
    res = await fetch(`${SIGNING_URL}${pathname}`, {
      ...options,
      headers: { 'x-internal-key': INTERNAL_KEY, ...(options.headers || {}) },
    });
  } catch {
    throw httpErr(503, 'Layanan verifikasi belum siap. Coba lagi sebentar lagi.');
  }
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

app.get('/health', (req, res) => res.json({ service: 'verification-service', status: 'ok' }));

// GET /:token  (publik, lewat Gateway: GET /api/verify/:token)
app.get('/:token', wrap(async (req, res) => {
  const token = String(req.params.token || '');
  if (!TOKEN.test(token)) {
    return res.status(404).json({
      status: 'invalid',
      token: token.slice(0, 64),
      message: 'Token verifikasi tidak dikenali',
    });
  }
  const { status, data } = await signing(`/internal/verify/${encodeURIComponent(token)}`);
  if (status === 404) {
    return res.status(404).json(
      data || { status: 'invalid', token, message: 'Token verifikasi tidak dikenali' }
    );
  }
  if (status >= 400) {
    throw httpErr(status >= 500 ? 502 : status, data?.message || 'Gagal memeriksa dokumen.');
  }
  res.json(data);
}));

// POST /:token/check-file  (publik): unggah file, hitung SHA-256, cocokkan hash tersimpan di server
app.post('/:token/check-file', upload.single('file'), wrap(async (req, res) => {
  const token = String(req.params.token || '');
  if (!req.file) throw httpErr(400, 'File wajib diunggah');
  const hash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');

  if (!TOKEN.test(token)) {
    return res.status(404).json({
      authentic: false,
      status: 'invalid',
      uploaded_hash: hash,
      message: 'Token verifikasi tidak dikenali',
    });
  }
  const { status, data } = await signing(`/internal/verify/${encodeURIComponent(token)}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hash }),
  });
  if (status === 404) {
    return res.status(404).json(
      data || { authentic: false, status: 'invalid', uploaded_hash: hash, message: 'Token verifikasi tidak dikenali' }
    );
  }
  if (status >= 400) {
    throw httpErr(status >= 500 ? 502 : status, data?.message || 'Gagal memeriksa keaslian file.');
  }
  res.json(data);
}));

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      message: err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran berkas pemeriksaan maksimal 30 MB.' : err.message,
    });
  }
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Terjadi kesalahan pada server' });
});

function start() {
  return new Promise((resolve) => {
    const server = app.listen(PORT, '127.0.0.1', () => {
      console.log(`[verification-service] jalan di http://localhost:${PORT}`);
      resolve(server);
    });
  });
}

if (require.main === module) start();
module.exports = { app, start };
