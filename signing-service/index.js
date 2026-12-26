const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const pool = require('./db');

const PORT = process.env.SIGNING_PORT || 3003;
const INTERNAL_KEY = process.env.INTERNAL_KEY;
const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
const AUTH_URL = `http://localhost:${process.env.AUTH_PORT || 3001}`;
const DOCUMENT_URL = `http://localhost:${process.env.DOCUMENT_PORT || 3002}`;
const QRPDF_URL = `http://localhost:${process.env.QRPDF_PORT || 3004}`;
if (!INTERNAL_KEY) {
  console.error('INTERNAL_KEY wajib diisi di file .env');
  process.exit(1);
}

const STORAGE = path.join(__dirname, 'storage');
fs.mkdirSync(STORAGE, { recursive: true });

const app = express();
app.use(express.json());

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const httpErr = (status, message) => Object.assign(new Error(message), { status });
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const H = { 'x-internal-key': INTERNAL_KEY };

function requireUser(req, res, next) {
  const id = req.headers['x-user-id'];
  if (!id || !UUID.test(id)) return res.status(401).json({ message: 'Tidak terautentikasi' });
  req.userId = id;
  req.userRole = req.headers['x-user-role'] || null;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.userRole || !roles.includes(req.userRole)) {
      return res.status(403).json({ message: 'Anda tidak memiliki hak akses untuk fitur penandatanganan' });
    }
    next();
  };
}

function requireInternal(req, res, next) {
  if (req.headers['x-internal-key'] !== INTERNAL_KEY) return res.status(403).json({ message: 'Akses ditolak' });
  next();
}

/* ------------------------------------------------ panggilan ke service lain */
async function call(url, options = {}, what = 'service') {
  let res;
  try {
    res = await fetch(url, { ...options, headers: { ...H, ...(options.headers || {}) } });
  } catch {
    throw httpErr(503, `${what} belum jalan. Pastikan semua service aktif (npm run dev).`);
  }
  return res;
}

async function getJson(url, what, notFound) {
  const res = await call(url, {}, what);
  if (res.status === 404) throw httpErr(404, notFound);
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    const status = res.status >= 400 && res.status < 500 ? res.status : 502;
    throw httpErr(status, d?.message || `Gagal menghubungi ${what}.`);
  }
  return res.json();
}

async function getBuffer(url, what, notFound) {
  const res = await call(url, {}, what);
  if (res.status === 404) throw httpErr(404, notFound);
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    const status = res.status >= 400 && res.status < 500 ? res.status : 502;
    throw httpErr(status, d?.message || `Gagal menghubungi ${what}.`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function postQr(endpoint, fd) {
  const res = await call(`${QRPDF_URL}${endpoint}`, { method: 'POST', body: fd }, 'QR & PDF Service');
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    throw httpErr(res.status === 422 ? 422 : 502, d?.message || 'Gagal membuat dokumen bertanda tangan.');
  }
  return res;
}

async function syncDocumentStatus(documentId, body) {
  const res = await call(
    `${DOCUMENT_URL}/internal/documents/${documentId}/status`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    'Document Service'
  );
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    console.warn(`[signing-service] Gagal sinkron status dokumen ${documentId}:`, d?.message || res.status);
  }
}

function resolvePublicUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  if (req?.headers?.origin) return String(req.headers.origin).replace(/\/$/, '');
  if (req?.headers?.['x-forwarded-host']) {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    return `${proto}://${req.headers['x-forwarded-host']}`.replace(/\/$/, '');
  }
  return PUBLIC_URL;
}

/* ------------------------------------------------ pemetaan data */
const toApi = (r, req) => ({
  id: r.id,
  document_id: r.document_id,
  requester_id: r.requester_id,
  name: r.doc_name,
  type: r.doc_type,
  additional_info: r.additional_info,
  field_of_study: r.field_of_study,
  status: r.status,
  signed_at: r.signed_at,
  revoked_at: r.revoked_at,
  revoke_reason: r.revoke_reason,
  token: r.token,
  verify_url: `${resolvePublicUrl(req)}/verify/${r.token}`,
  signer_name: r.signer_name,
  signer_position: r.signer_position,
  original_format: r.original_format,
  page_count: r.page_count,
  label: r.label,
  sig_x: r.sig_x ?? r.qr_x,
  sig_y: r.sig_y ?? r.qr_y,
  qr_page: r.qr_page,
  qr_x: r.qr_x,
  qr_y: r.qr_y,
});

const toRequestApi = (r) => ({
  id: r.id,
  document_id: r.document_id,
  requester_id: r.requester_id,
  student_name: r.requester_name,
  requester_name: r.requester_name,
  lecturer_id: r.lecturer_id,
  lecturer_name: r.lecturer_name,
  lecturer_position: r.lecturer_position,
  doc_name: r.doc_name,
  name: r.doc_name,
  doc_type: r.doc_type,
  type: r.doc_type,
  additional_info: r.additional_info,
  field_of_study: r.field_of_study,
  original_format: r.original_format,
  page_count: r.page_count,
  status: r.status,
  rejection_reason: r.rejection_reason,
  signature_id: r.signature_id,
  created_at: r.created_at,
  processed_at: r.processed_at,
});

const safeName = (s) =>
  String(s || 'dokumen').normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'dokumen';

async function loadSignature(id) {
  if (!UUID.test(id)) throw httpErr(404, 'Tanda tangan tidak ditemukan');
  const { rows } = await pool.query('SELECT * FROM signatures WHERE id = $1', [id]);
  if (!rows[0]) throw httpErr(404, 'Tanda tangan tidak ditemukan');
  return rows[0];
}

async function loadOwned(req) {
  const s = await loadSignature(req.params.id);
  if (s.signer_id !== req.userId) throw httpErr(403, 'Anda tidak berhak mengakses tanda tangan ini');
  return s;
}

async function loadRequestForLecturer(req) {
  if (!UUID.test(req.params.id)) throw httpErr(404, 'Permintaan tidak ditemukan');
  const { rows } = await pool.query('SELECT * FROM signing_requests WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw httpErr(404, 'Permintaan tidak ditemukan');
  if (rows[0].lecturer_id !== req.userId) {
    throw httpErr(403, 'Anda bukan dosen tujuan untuk permintaan ini');
  }
  return rows[0];
}

/* ------------------------------------------------ routes */
app.get('/health', (req, res) => res.json({ service: 'signing-service', status: 'ok' }));

/* ---- Permintaan masuk dosen (signing_requests) ---- */
app.get('/requests/incoming', requireUser, requireRole('dosen'), wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM signing_requests WHERE lecturer_id = $1 ORDER BY created_at DESC',
    [req.userId]
  );
  res.json(rows.map(toRequestApi));
}));

app.post('/requests/:id/approve', requireUser, requireRole('dosen'), wrap(async (req, res) => {
  const r = await loadRequestForLecturer(req);
  if (r.status === 'approved') {
    return res.json(toRequestApi(r));
  }
  if (r.status !== 'pending') {
    throw httpErr(409, 'Permintaan ini sudah diproses dan tidak dapat diterima ulang');
  }
  const { rows } = await pool.query(
    `UPDATE signing_requests SET status = 'approved', processed_at = NOW()
     WHERE id = $1 RETURNING *`,
    [r.id]
  );
  await syncDocumentStatus(r.document_id, { status: 'approved' });
  res.json(toRequestApi(rows[0]));
}));

app.post('/requests/:id/reject', requireUser, requireRole('dosen'), wrap(async (req, res) => {
  const r = await loadRequestForLecturer(req);
  if (!['pending', 'approved'].includes(r.status)) {
    throw httpErr(409, 'Permintaan ini sudah diproses dan tidak dapat ditolak');
  }
  const reason = req.body?.reason ? String(req.body.reason).trim().slice(0, 500) : null;
  const { rows } = await pool.query(
    `UPDATE signing_requests SET status = 'rejected', rejection_reason = $2, processed_at = NOW()
     WHERE id = $1 RETURNING *`,
    [r.id, reason]
  );
  await syncDocumentStatus(r.document_id, { status: 'rejected', rejection_reason: reason || '' });
  res.json(toRequestApi(rows[0]));
}));

/* ---- Internal: buat permintaan tanda tangan dari Document Service ---- */
app.post('/internal/requests', requireInternal, wrap(async (req, res) => {
  const b = req.body || {};
  if (!UUID.test(String(b.document_id)) || !UUID.test(String(b.requester_id)) || !UUID.test(String(b.lecturer_id))) {
    throw httpErr(400, 'ID dokumen, pengaju, dan dosen tujuan wajib berupa UUID valid');
  }
  if (!b.doc_name || !b.requester_name || !b.lecturer_name) {
    throw httpErr(400, 'Informasi dokumen, pengaju, dan dosen wajib diisi');
  }
  const { rows } = await pool.query(
    `INSERT INTO signing_requests (
       document_id, requester_id, requester_name, lecturer_id, lecturer_name, lecturer_position,
       doc_name, doc_type, additional_info, field_of_study, original_format, page_count, status
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'pending')
     RETURNING *`,
    [
      b.document_id, b.requester_id, b.requester_name, b.lecturer_id, b.lecturer_name,
      b.lecturer_position || null, b.doc_name, b.doc_type || null, b.additional_info || null,
      b.field_of_study || null, b.original_format || null, Number(b.page_count || 1),
    ]
  );
  res.status(201).json(toRequestApi(rows[0]));
}));

/* ---- Dokumen bertanda tangan ---- */
// GET /  -> daftar tanda tangan milik dosen sendiri
app.get('/', requireUser, requireRole('dosen'), wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM signatures WHERE signer_id = $1 ORDER BY signed_at DESC', [req.userId]);
  res.json(rows.map((r) => toApi(r, req)));
}));

// POST /  -> tanda tangani dokumen (khusus dosen tujuan)
app.post('/', requireUser, requireRole('dosen'), wrap(async (req, res) => {
  const { document_id, label } = req.body || {};
  const page = parseInt(req.body?.page, 10);
  const x = Number(req.body?.x);
  const y = Number(req.body?.y);
  const rawWidth = req.body?.width !== undefined ? Number(req.body?.width) : null;
  const sigWidth = rawWidth !== null && Number.isFinite(rawWidth) ? rawWidth : null;
  const hasSeparateQr = req.body?.qr_x !== undefined || req.body?.qr_y !== undefined;
  const qrPage = req.body?.qr_page !== undefined ? parseInt(req.body.qr_page, 10) : page;
  const qrX = hasSeparateQr ? Number(req.body?.qr_x) : x;
  const qrY = hasSeparateQr ? Number(req.body?.qr_y) : y;
  if (!UUID.test(String(document_id))) throw httpErr(400, 'document_id tidak valid');
  if (!Number.isInteger(page) || page < 1) throw httpErr(400, 'page harus bilangan bulat >= 1');
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) throw httpErr(400, 'x dan y harus antara 0 dan 1');
  if (sigWidth !== null && (sigWidth < 0.22 || sigWidth > 0.9)) {
    throw httpErr(400, 'width blok tanda tangan harus antara 0.22 dan 0.9');
  }
  if (hasSeparateQr) {
    if (!Number.isInteger(qrPage) || qrPage < 1) throw httpErr(400, 'qr_page harus bilangan bulat >= 1');
    if (!(qrX >= 0 && qrX <= 1 && qrY >= 0 && qrY <= 1)) throw httpErr(400, 'qr_x dan qr_y harus antara 0 dan 1');
  }

  // 1. dokumen & validasi dosen tujuan
  const doc = await getJson(`${DOCUMENT_URL}/internal/documents/${document_id}`, 'Document Service', 'Dokumen tidak ditemukan');

  const reqQuery = await pool.query('SELECT * FROM signing_requests WHERE document_id = $1', [doc.id]);
  const signReq = reqQuery.rows[0] || null;

  if (signReq || doc.target_lecturer_id) {
    const targetId = signReq?.lecturer_id || doc.target_lecturer_id;
    if (targetId !== req.userId) {
      throw httpErr(403, 'Anda bukan dosen tujuan untuk dokumen ini');
    }
    const st = signReq?.status || doc.status;
    if (st === 'rejected') throw httpErr(409, 'Pengajuan ini telah ditolak dan tidak dapat ditandatangani');
    if (st === 'signed') throw httpErr(409, 'Dokumen ini sudah ditandatangani');
    if (st === 'revoked') throw httpErr(409, 'Tanda tangan dokumen ini telah dicabut');
  } else if (doc.owner_id !== req.userId) {
    throw httpErr(403, 'Anda tidak berhak menandatangani dokumen ini');
  }

  if (page > doc.page_count || qrPage > doc.page_count) throw httpErr(400, `Dokumen hanya memiliki ${doc.page_count} halaman`);
  if (!doc.name || !doc.type || !doc.field_of_study) {
    throw httpErr(400, 'Nama dokumen, jenis dokumen, dan bidang studi wajib diisi');
  }

  // 2. penanda tangan
  const user = await getJson(`${AUTH_URL}/internal/users/${req.userId}`, 'Auth Service', 'Akun tidak ditemukan');
  if (!user.has_signature) throw httpErr(400, 'Unggah gambar tanda tangan di menu Profil terlebih dahulu');
  const signatureImg = await getBuffer(`${AUTH_URL}/internal/users/${req.userId}/signature`, 'Auth Service', 'Gambar tanda tangan tidak ditemukan');
  const pdfBuf = await getBuffer(`${DOCUMENT_URL}/internal/documents/${document_id}/pdf`, 'Document Service', 'File dokumen tidak ditemukan');

  // 3. buat PDF bertanda tangan
  const id = crypto.randomUUID();
  // Token acak 96-bit (24 karakter hex) -> tidak mudah ditebak dan tidak menyimpan metadata dokumen
  const token = 'sigma-' + crypto.randomBytes(12).toString('hex');
  const signedAt = new Date();
  const signerName = user.title ? `${user.full_name}, ${user.title}` : user.full_name;
  const verifyUrl = `${resolvePublicUrl(req)}/verify/${token}`;

  const fd = new FormData();
  fd.append('pdf', new Blob([pdfBuf]), 'doc.pdf');
  fd.append('signature', new Blob([signatureImg]), 'signature');
  const renderFields = {
    label: label || (user.position ? `Mengetahui, ${user.position}` : 'Mengetahui'),
    page, x, y, verify_url: verifyUrl, token,
    signer_name: signerName, signer_position: user.position || '',
    signed_at: signedAt.toISOString(),
    name: doc.name, type: doc.type, additional_info: doc.additional_info || '', field_of_study: doc.field_of_study,
  };
  if (sigWidth !== null) renderFields.width = sigWidth;
  if (hasSeparateQr) {
    renderFields.qr_page = qrPage;
    renderFields.qr_x = qrX;
    renderFields.qr_y = qrY;
  }
  Object.entries(renderFields).forEach(([k, v]) => fd.append(k, String(v)));
  const signedPdf = Buffer.from(await (await postQr('/render', fd)).arrayBuffer());

  // 4. format lain: PNG per halaman, DOCX, ZIP
  const fd2 = new FormData();
  fd2.append('pdf', new Blob([signedPdf]), 'signed.pdf');
  const fm = await (await postQr('/formats', fd2)).json();

  // 5. simpan file + catat di database (satu transaksi)
  const dir = path.join(STORAGE, id);
  await fs.promises.mkdir(dir, { recursive: true });
  const files = [{ format: 'pdf', page: null, name: 'signed.pdf', buf: signedPdf }];
  fm.pngs.forEach((b, i) => files.push({ format: 'png', page: i + 1, name: `page-${i + 1}.png`, buf: Buffer.from(b, 'base64') }));
  if (fm.pngZip) files.push({ format: 'pngzip', page: null, name: 'pages.zip', buf: Buffer.from(fm.pngZip, 'base64') });
  files.push({ format: 'docx', page: null, name: 'signed.docx', buf: Buffer.from(fm.docx, 'base64') });
  files.push({ format: 'zip', page: null, name: 'all.zip', buf: Buffer.from(fm.zip, 'base64') });

  const requesterId = signReq?.requester_id || doc.owner_id || null;
  const client = await pool.connect();
  try {
    for (const f of files) await fs.promises.writeFile(path.join(dir, f.name), f.buf);
    await client.query('BEGIN');
    const ins = await client.query(
      `INSERT INTO signatures (
         id, document_id, requester_id, signer_id, token, doc_name, doc_type, additional_info, field_of_study,
         original_format, page_count, signer_name, signer_position, label, qr_page, qr_x, qr_y, signed_at, sig_x, sig_y, sig_width
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) RETURNING *`,
      [
        id, doc.id, requesterId, req.userId, token, doc.name, doc.type, doc.additional_info, doc.field_of_study,
        doc.original_format, doc.page_count, signerName, user.position || null, label || null, qrPage, qrX, qrY, signedAt, x, y, sigWidth,
      ]
    );
    for (const f of files) {
      await client.query(
        'INSERT INTO signed_files (signature_id, format, page, file_path, file_hash, size_bytes) VALUES ($1,$2,$3,$4,$5,$6)',
        [id, f.format, f.page, f.name, sha256(f.buf), f.buf.length]
      );
    }
    if (signReq) {
      await client.query(
        `UPDATE signing_requests SET status = 'signed', signature_id = $2, processed_at = NOW() WHERE id = $1`,
        [signReq.id, id]
      );
    }
    await client.query('COMMIT');
    await syncDocumentStatus(doc.id, { status: 'signed', signature_id: id, verify_token: token });
    res.status(201).json(toApi(ins.rows[0], req));
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}));

// POST /:id/revoke (khusus dosen penanda tangan, permanen)
app.post('/:id/revoke', requireUser, requireRole('dosen'), wrap(async (req, res) => {
  const s = await loadOwned(req);
  if (s.status === 'revoked') throw httpErr(409, 'Tanda tangan ini sudah dicabut');
  const reason = req.body?.reason ? String(req.body.reason).trim().slice(0, 500) : null;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE signatures SET status = 'revoked', revoked_at = NOW(), revoke_reason = $2 WHERE id = $1 RETURNING *`,
      [s.id, reason]
    );
    await client.query(
      `UPDATE signing_requests SET status = 'revoked', processed_at = NOW() WHERE signature_id = $1`,
      [s.id]
    );
    await client.query('COMMIT');
    await syncDocumentStatus(s.document_id, { status: 'revoked' });
    res.json(toApi(rows[0], req));
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}));

// GET /:id/download?format=pdf|png|docx|zip (dosen penanda tangan, mahasiswa pengaju, atau admin read-only)
app.get('/:id/download', requireUser, wrap(async (req, res) => {
  const s = await loadSignature(req.params.id);
  const canDownload =
    req.userRole === 'admin' ||
    (req.userRole === 'dosen' && s.signer_id === req.userId) ||
    (req.userRole === 'mahasiswa' && s.requester_id === req.userId);
  if (!canDownload) {
    throw httpErr(403, 'Anda tidak berhak mengunduh dokumen ini');
  }

  const want = String(req.query.format || 'pdf').toLowerCase();
  const key = { pdf: 'pdf', docx: 'docx', zip: 'zip', png: s.page_count > 1 ? 'pngzip' : 'png' }[want];
  if (!key) throw httpErr(400, 'Format tidak dikenal. Gunakan pdf, png, docx, atau zip.');
  const { rows } = await pool.query(
    'SELECT * FROM signed_files WHERE signature_id = $1 AND format = $2 ORDER BY page NULLS FIRST LIMIT 1',
    [s.id, key]
  );
  const f = rows[0];
  if (!f) throw httpErr(404, 'File tidak ditemukan');
  const ext = { pdf: 'pdf', png: 'png', pngzip: 'zip', docx: 'docx', zip: 'zip' }[key];
  const suffix = { pdf: 'bertanda-tangan', png: 'gambar', pngzip: 'gambar', docx: 'bertanda-tangan', zip: 'semua-format' }[key];
  const filename = `${safeName(s.doc_name)}_${suffix}.${ext}`;
  const type = {
    pdf: 'application/pdf',
    png: 'image/png',
    pngzip: 'application/zip',
    zip: 'application/zip',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  }[key];
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
  res.sendFile(path.join(STORAGE, s.id, f.file_path));
}));

// GET /internal/signatures/:id/pdf -> dipakai Document Service untuk unduhan surat resmi oleh mahasiswa penerima
app.get('/internal/signatures/:id/pdf', requireInternal, wrap(async (req, res) => {
  const s = await loadSignature(req.params.id);
  const { rows } = await pool.query(
    `SELECT * FROM signed_files WHERE signature_id = $1 AND format = 'pdf' LIMIT 1`,
    [s.id]
  );
  if (!rows[0]) throw httpErr(404, 'File PDF bertanda tangan tidak ditemukan');
  res.setHeader('Content-Type', 'application/pdf');
  res.sendFile(path.join(STORAGE, s.id, rows[0].file_path));
}));

/* ------------------------------------------------ internal: dipakai Verification Service */
function hashesEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(x) || !/^[0-9a-f]{64}$/.test(y)) return false;
  return crypto.timingSafeEqual(Buffer.from(x, 'hex'), Buffer.from(y, 'hex'));
}

async function findByToken(token) {
  const { rows } = await pool.query('SELECT * FROM signatures WHERE token = $1', [String(token).slice(0, 64)]);
  return rows[0];
}

async function resolveVerificationStatus(s) {
  let status = s.status; // valid | revoked
  let sha256Pdf = null;
  try {
    const { rows } = await pool.query(
      "SELECT file_path, file_hash FROM signed_files WHERE signature_id = $1 AND format = 'pdf' LIMIT 1",
      [s.id]
    );
    if (rows[0]) {
      sha256Pdf = rows[0].file_hash.trim();
      if (status === 'valid') {
        const buf = await fs.promises.readFile(path.join(STORAGE, s.id, rows[0].file_path));
        if (!hashesEqual(sha256(buf), sha256Pdf)) status = 'invalid';
      }
    } else if (status === 'valid') {
      status = 'invalid';
    }
  } catch {
    if (status === 'valid') status = 'invalid';
  }
  return { status, sha256Pdf };
}

// GET /internal/verify/:token
app.get('/internal/verify/:token', requireInternal, wrap(async (req, res) => {
  const s = await findByToken(req.params.token);
  if (!s) {
    return res.status(404).json({
      status: 'invalid',
      token: String(req.params.token).slice(0, 64),
      message: 'Token verifikasi tidak dikenali',
    });
  }

  const { status, sha256Pdf } = await resolveVerificationStatus(s);
  res.json({
    status,
    token: s.token,
    name: s.doc_name,
    type: s.doc_type,
    additional_info: s.additional_info,
    approved_by: s.signer_name,
    approved_at: s.signed_at,
    signed_by: s.signer_name,
    signer_position: s.signer_position,
    field_of_study: s.field_of_study,
    revoked_at: s.revoked_at,
    revoke_reason: s.status === 'revoked' ? s.revoke_reason : null,
    sha256_pdf: sha256Pdf,
  });
}));

// POST /internal/verify/:token/check  { hash }
app.post('/internal/verify/:token/check', requireInternal, wrap(async (req, res) => {
  const s = await findByToken(req.params.token);
  const hash = String(req.body?.hash || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) throw httpErr(400, 'Hash tidak valid');
  if (!s) {
    return res.status(404).json({
      authentic: false,
      status: 'invalid',
      uploaded_hash: hash,
      message: 'Token verifikasi tidak dikenali',
    });
  }

  const { status } = await resolveVerificationStatus(s);
  const { rows } = await pool.query(
    'SELECT format, page, file_hash FROM signed_files WHERE signature_id = $1',
    [s.id]
  );
  const match = rows.find((row) => hashesEqual(row.file_hash, hash));
  res.json({
    authentic: !!match,
    status,
    uploaded_hash: hash,
    matched_format: match ? match.format : null,
    matched_page: match ? match.page : null,
  });
}));

app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Terjadi kesalahan pada server' });
});

async function start() {
  try {
    await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    return await new Promise((resolve) => {
      const server = app.listen(PORT, '127.0.0.1', () => {
        console.log(`[signing-service] jalan di http://localhost:${PORT}`);
        resolve(server);
      });
    });
  } catch (err) {
    console.error('[signing-service] gagal konek / siapkan database:', err.message);
    console.error('Pastikan PostgreSQL jalan, signing_db sudah dibuat, dan .env benar.');
    process.exit(1);
  }
}

if (require.main === module) start();
module.exports = { app, start };
