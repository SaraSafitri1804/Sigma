const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const multer = require('multer');
const libre = require('libreoffice-convert');
const { PDFDocument } = require('pdf-lib');
const pool = require('./db');

const PORT = process.env.DOCUMENT_PORT || 3002;
const INTERNAL_KEY = process.env.INTERNAL_KEY;
const AUTH_URL = `http://localhost:${process.env.AUTH_PORT || 3001}`;
const SIGNING_URL = `http://localhost:${process.env.SIGNING_PORT || 3003}`;
const QRPDF_URL = `http://localhost:${process.env.QRPDF_PORT || 3004}`;
if (!INTERNAL_KEY) {
  console.error('INTERNAL_KEY wajib diisi di file .env');
  process.exit(1);
}

const MAX_PAGES = 30;
const ALLOWED = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg'];
const OFFICE_ALLOWED = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'];
const MAX_CONVERT_BYTES = 15 * 1024 * 1024;
const VALID_STATUSES = ['pending', 'approved', 'signed', 'rejected', 'revoked'];
const H = { 'x-internal-key': INTERNAL_KEY };

const DIRS = ['originals', 'pdf', 'previews', 'letters', 'tmp'].reduce((o, d) => {
  o[d] = path.join(__dirname, 'uploads', d);
  fs.mkdirSync(o[d], { recursive: true });
  return o;
}, {});

const upload = multer({
  storage: multer.diskStorage({
    destination: DIRS.tmp,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).slice(1).toLowerCase();
    cb(
      ALLOWED.includes(ext)
        ? null
        : Object.assign(
            new Error('Format file tidak didukung. Gunakan PDF, Word, Excel, PowerPoint, atau gambar PNG/JPG.'),
            { status: 400 }
          ),
      ALLOWED.includes(ext)
    );
  },
});

const convertUpload = multer({
  storage: multer.diskStorage({
    destination: DIRS.tmp,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: MAX_CONVERT_BYTES },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).slice(1).toLowerCase();
    cb(
      OFFICE_ALLOWED.includes(ext)
        ? null
        : Object.assign(
            new Error('Format file tidak didukung. Gunakan DOC, DOCX, XLS, XLSX, PPT, atau PPTX.'),
            { status: 400 }
          ),
      OFFICE_ALLOWED.includes(ext)
    );
  },
});

function convertOfficeToPdf(buffer, originalName) {
  const sofficeBinaryPaths = [
    process.env.SOFFICE_PATH,
    process.env.LIBRE_OFFICE_EXE,
    'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
    'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
  ].filter(Boolean);

  return new Promise((resolve, reject) => {
    libre.convertWithOptions(
      buffer,
      '.pdf',
      undefined,
      { fileName: path.basename(originalName || 'document.docx'), sofficeBinaryPaths },
      (err, done) => {
        if (err) return reject(err);
        resolve(done);
      }
    );
  });
}

const app = express();
app.use(express.json());

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const httpErr = (status, message) => Object.assign(new Error(message), { status });

const formatFullName = (u) => (u?.title ? `${u.full_name}, ${u.title}` : u?.full_name || '');
const lecturerLabel = (d) =>
  d.lecturer_name
    ? d.lecturer_position
      ? `${d.lecturer_name} — ${d.lecturer_position}`
      : d.lecturer_name
    : null;

const publicDoc = (d) => ({
  id: d.id,
  owner_id: d.owner_id,
  target_lecturer_id: d.target_lecturer_id,
  student_name: d.student_name,
  lecturer_name: d.lecturer_name,
  lecturer_position: d.lecturer_position,
  lecturer_label: lecturerLabel(d),
  name: d.name,
  type: d.type,
  additional_info: d.additional_info,
  field_of_study: d.field_of_study,
  original_format: d.original_format,
  original_filename: d.original_filename,
  page_count: d.page_count,
  file_hash: d.file_hash,
  status: d.status,
  rejection_reason: d.rejection_reason,
  signature_id: d.signature_id,
  verify_token: d.verify_token,
  token: d.verify_token,
  processed_at: d.processed_at,
  created_at: d.created_at,
  updated_at: d.updated_at,
});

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
      return res.status(403).json({ message: 'Anda tidak memiliki hak akses untuk tindakan ini' });
    }
    next();
  };
}

function requireInternal(req, res, next) {
  if (req.headers['x-internal-key'] !== INTERNAL_KEY) {
    return res.status(403).json({ message: 'Akses ditolak' });
  }
  next();
}

async function loadDoc(id) {
  if (!UUID.test(id)) throw httpErr(404, 'Dokumen tidak ditemukan');
  const { rows } = await pool.query('SELECT * FROM documents WHERE id = $1', [id]);
  if (!rows[0]) throw httpErr(404, 'Dokumen tidak ditemukan');
  return rows[0];
}

async function loadOwned(req) {
  const d = await loadDoc(req.params.id);
  if (d.owner_id !== req.userId) throw httpErr(403, 'Anda tidak berhak mengakses dokumen ini');
  return d;
}

async function loadAccessible(req) {
  const d = await loadDoc(req.params.id);
  if (req.userRole === 'admin') return d;
  if (d.owner_id === req.userId) return d;
  if (req.userRole === 'dosen' && d.target_lecturer_id === req.userId) return d;
  throw httpErr(403, 'Anda tidak berhak mengakses dokumen ini');
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const rm = (p) => p && fs.promises.unlink(p).catch(() => {});

async function callJson(url, options = {}, what = 'service') {
  let res;
  try {
    res = await fetch(url, { ...options, headers: { ...H, ...(options.headers || {}) } });
  } catch {
    throw httpErr(503, `${what} belum jalan.`);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const status = res.status >= 400 && res.status < 500 ? res.status : 502;
    throw httpErr(status, data?.message || `Gagal menghubungi ${what}.`);
  }
  return data;
}

async function qrpdf(endpoint, formData) {
  let res;
  try {
    res = await fetch(`${QRPDF_URL}${endpoint}`, { method: 'POST', headers: H, body: formData });
  } catch {
    throw httpErr(503, 'QR & PDF Service belum jalan.');
  }
  if (!res.ok) {
    const d = await res.json().catch(() => null);
    throw httpErr(res.status === 422 ? 422 : 502, d?.message || 'Gagal memproses file.');
  }
  return Buffer.from(await res.arrayBuffer());
}

async function storeUploadedFile(file) {
  const tmp = file.path;
  const ext = path.extname(file.originalname).slice(1).toLowerCase();
  const id = crypto.randomUUID();
  const originalPath = path.join(DIRS.originals, `${id}.${ext}`);
  const pdfPath = path.join(DIRS.pdf, `${id}.pdf`);

  try {
    const original = await fs.promises.readFile(tmp);
    let pdfBuf = original;
    if (ext !== 'pdf') {
      const fd = new FormData();
      fd.append('file', new Blob([original]), file.originalname);
      pdfBuf = await qrpdf('/convert', fd);
    }

    let pageCount;
    try {
      pageCount = (await PDFDocument.load(pdfBuf)).getPageCount();
    } catch {
      throw httpErr(422, 'PDF tidak dapat dibaca (rusak atau terkunci password).');
    }
    if (pageCount > MAX_PAGES) {
      throw httpErr(422, `Dokumen terlalu panjang (${pageCount} halaman). Maksimal ${MAX_PAGES} halaman.`);
    }

    await fs.promises.writeFile(originalPath, original);
    await fs.promises.writeFile(pdfPath, pdfBuf);

    return {
      id,
      ext,
      originalPath,
      pdfPath,
      pageCount,
      fileHash: sha256(original),
      originalFilename: file.originalname,
    };
  } catch (e) {
    await Promise.all([rm(originalPath), rm(pdfPath)]);
    throw e;
  } finally {
    await rm(tmp);
  }
}

/* ------------------------------------------------ routes */
app.get('/health', (req, res) => res.json({ service: 'document-service', status: 'ok' }));

// GET /submissions  -> daftar pengajuan milik mahasiswa sendiri
app.get('/submissions', requireUser, requireRole('mahasiswa'), wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM documents WHERE owner_id = $1 ORDER BY created_at DESC',
    [req.userId]
  );
  res.json(rows.map(publicDoc));
}));

// POST /submissions  -> mahasiswa mengajukan dokumen kepada satu dosen tujuan
app.post('/submissions', requireUser, requireRole('mahasiswa'), upload.single('file'), wrap(async (req, res) => {
  if (!req.file) {
    throw httpErr(400, 'Berkas dokumen wajib diunggah');
  }
  const b = req.body || {};
  const targetLecturerId = String(b.target_lecturer_id || '').trim();
  const docName = String(b.name || '').trim().slice(0, 255);
  const docType = String(b.type || '').trim().slice(0, 100);
  const fieldOfStudy = String(b.field_of_study || '').trim().slice(0, 150);
  const additionalInfo = b.additional_info ? String(b.additional_info).trim() : null;

  const cleanupTmp = () => rm(req.file?.path);
  if (!docName || !docType || !fieldOfStudy) {
    await cleanupTmp();
    throw httpErr(400, 'Nama dokumen, jenis dokumen, dan bidang studi wajib diisi');
  }
  if (!UUID.test(targetLecturerId)) {
    await cleanupTmp();
    throw httpErr(400, 'Penanda tangan tujuan wajib dipilih');
  }

  let lecturer;
  let student;
  try {
    lecturer = await callJson(`${AUTH_URL}/internal/users/${targetLecturerId}`, {}, 'Auth Service');
    student = await callJson(`${AUTH_URL}/internal/users/${req.userId}`, {}, 'Auth Service');
  } catch (e) {
    await cleanupTmp();
    throw e;
  }

  if (lecturer.role !== 'dosen' || !lecturer.is_active) {
    await cleanupTmp();
    throw httpErr(400, 'Penanda tangan tujuan harus merupakan akun dosen yang aktif');
  }

  const stored = await storeUploadedFile(req.file);
  const studentName = formatFullName(student);
  const lectName = formatFullName(lecturer);
  const lectPos = lecturer.position || null;

  try {
    const { rows } = await pool.query(
      `INSERT INTO documents (
         id, owner_id, target_lecturer_id, student_name, lecturer_name, lecturer_position,
         name, type, additional_info, field_of_study,
         original_format, original_filename, original_path, pdf_path, page_count, file_hash, status
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'pending')
       RETURNING *`,
      [
        stored.id, req.userId, targetLecturerId, studentName, lectName, lectPos,
        docName, docType, additionalInfo, fieldOfStudy,
        stored.ext, stored.originalFilename, path.basename(stored.originalPath),
        path.basename(stored.pdfPath), stored.pageCount, stored.fileHash,
      ]
    );

    // Daftarkan permintaan tanda tangan ke Signing Service. Jika gagal, rollback dokumen agar konsisten.
    try {
      await callJson(
        `${SIGNING_URL}/internal/requests`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            document_id: stored.id,
            requester_id: req.userId,
            requester_name: studentName,
            lecturer_id: targetLecturerId,
            lecturer_name: lectName,
            lecturer_position: lectPos,
            doc_name: docName,
            doc_type: docType,
            additional_info: additionalInfo,
            field_of_study: fieldOfStudy,
            original_format: stored.ext,
            page_count: stored.pageCount,
          }),
        },
        'Signing Service'
      );
    } catch (err) {
      await pool.query('DELETE FROM documents WHERE id = $1', [stored.id]).catch(() => {});
      await Promise.all([rm(stored.originalPath), rm(stored.pdfPath)]);
      throw err;
    }

    // Notifikasi ke dosen tujuan
    await pool.query(
      `INSERT INTO notifications (user_id, target_role, category, title, detail, link) VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        targetLecturerId,
        null,
        'incoming_request',
        'Permintaan tanda tangan baru',
        `${studentName} mengajukan "${docName}" (${docType}).`,
        '/permintaan-masuk',
      ]
    ).catch(() => {});

    res.status(201).json(publicDoc(rows[0]));
  } catch (e) {
    await Promise.all([rm(stored.originalPath), rm(stored.pdfPath)]);
    throw e;
  }
}));

// GET /admin/all  -> seluruh dokumen untuk admin (hanya lihat)
app.get('/admin/all', requireUser, requireRole('admin'), wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM documents ORDER BY created_at DESC');
  res.json(rows.map(publicDoc));
}));

// ---- internal (antar service) ----
app.get('/internal/documents/:id', requireInternal, wrap(async (req, res) => {
  const d = await loadDoc(req.params.id);
  res.json(publicDoc(d));
}));

app.get('/internal/documents/:id/pdf', requireInternal, wrap(async (req, res) => {
  const d = await loadDoc(req.params.id);
  res.type('application/pdf').sendFile(path.join(DIRS.pdf, d.pdf_path));
}));

app.patch('/internal/documents/:id/status', requireInternal, wrap(async (req, res) => {
  const d = await loadDoc(req.params.id);
  const { status, rejection_reason, signature_id, verify_token } = req.body || {};
  if (!VALID_STATUSES.includes(status)) {
    throw httpErr(400, 'Status dokumen tidak valid');
  }
  // Status pencabutan bersifat permanen dan tidak boleh dikembalikan ke valid/signed/pending.
  if (d.status === 'revoked' && status !== 'revoked') {
    throw httpErr(409, 'Dokumen yang sudah dicabut tidak dapat diubah statusnya kembali');
  }

  const { rows } = await pool.query(
    `UPDATE documents SET
       status           = $2,
       rejection_reason = CASE WHEN $3::text IS NOT NULL THEN $3::text ELSE rejection_reason END,
       signature_id     = COALESCE($4::uuid, signature_id),
       verify_token     = COALESCE($5::varchar, verify_token),
       processed_at     = NOW(),
       updated_at       = NOW()
     WHERE id = $1 RETURNING *`,
    [
      d.id,
      status,
      rejection_reason !== undefined ? (rejection_reason ? String(rejection_reason).slice(0, 500) : '') : null,
      signature_id && UUID.test(signature_id) ? signature_id : null,
      verify_token ? String(verify_token).slice(0, 64) : null,
    ]
  );
  res.json(publicDoc(rows[0]));
}));

// POST /  -> unggah langsung oleh dosen (kompatibilitas alur lama / pengujian)
app.post('/', requireUser, requireRole('dosen'), upload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw httpErr(400, 'File wajib diunggah');
  const stored = await storeUploadedFile(req.file);
  const b = req.body || {};
  const base = req.file.originalname.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').toUpperCase();
  try {
    const { rows } = await pool.query(
      `INSERT INTO documents (
         id, owner_id, target_lecturer_id, name, type, additional_info, field_of_study,
         original_format, original_filename, original_path, pdf_path, page_count, file_hash, status
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'approved') RETURNING *`,
      [
        stored.id, req.userId, req.userId,
        (b.name || base).trim().slice(0, 255), b.type || null, b.additional_info || null,
        b.field_of_study || null, stored.ext, stored.originalFilename,
        path.basename(stored.originalPath), path.basename(stored.pdfPath),
        stored.pageCount, stored.fileHash,
      ]
    );
    // Notifikasi ke dosen tujuan
    await pool.query(
      `INSERT INTO notifications (user_id, target_role, category, title, detail, link) VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        targetLecturerId,
        null,
        'incoming_request',
        'Permintaan tanda tangan baru',
        `${studentName} mengajukan "${docName}" (${docType}).`,
        '/permintaan-masuk',
      ]
    ).catch(() => {});

    res.status(201).json(publicDoc(rows[0]));
  } catch (e) {
    await Promise.all([rm(stored.originalPath), rm(stored.pdfPath)]);
    throw e;
  }
}));

// GET /  -> daftar dokumen milik sendiri (admin: semua; dosen: milik sendiri atau ditujukan kepadanya)
app.get('/', requireUser, wrap(async (req, res) => {
  let query = 'SELECT * FROM documents WHERE owner_id = $1 ORDER BY created_at DESC';
  let params = [req.userId];
  if (req.userRole === 'admin') {
    query = 'SELECT * FROM documents ORDER BY created_at DESC';
    params = [];
  } else if (req.userRole === 'dosen') {
    query = 'SELECT * FROM documents WHERE owner_id = $1 OR target_lecturer_id = $1 ORDER BY created_at DESC';
  }
  const { rows } = await pool.query(query, params);
  res.json(rows.map(publicDoc));
}));

// ---------- surat masuk & terkirim (letters) ----------
const LETTER_STATUSES = ['draft', 'pending', 'reviewing', 'completed', 'rejected', 'cancelled'];

app.get('/letters/sent', requireUser, requireRole('dosen', 'admin'), wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM letters WHERE sender_id = $1 ORDER BY updated_at DESC',
    [req.userId]
  );
  res.json(rows);
}));

app.get('/letters/incoming', requireUser, wrap(async (req, res) => {
  if (req.userRole === 'admin') {
    const { rows } = await pool.query('SELECT * FROM letters ORDER BY updated_at DESC');
    return res.json(rows);
  }
  const { rows } = await pool.query(
    `SELECT * FROM letters WHERE recipient_id = $1 OR destination_type = 'fakultas' ORDER BY updated_at DESC`,
    [req.userId]
  );
  res.json(rows);
}));

app.post('/letters', requireUser, requireRole('dosen', 'admin'), upload.single('file'), wrap(async (req, res) => {
  const b = req.body || {};
  const destinationType = b.destination_type === 'fakultas' ? 'fakultas' : 'mahasiswa';
  const recipientId = b.recipient_id && UUID.test(String(b.recipient_id)) ? String(b.recipient_id) : null;
  const recipientName = String(b.recipient_name || '').trim().slice(0, 200);
  const letterType = String(b.letter_type || 'Surat Pemberitahuan').trim().slice(0, 100);
  const title = String(b.title || '').trim().slice(0, 255);
  const summary = b.summary ? String(b.summary).trim() : null;
  const status = LETTER_STATUSES.includes(String(b.status || '').toLowerCase())
    ? String(b.status).toLowerCase()
    : 'pending';

  if (!recipientName || !title) {
    if (req.file) await rm(req.file.path);
    throw httpErr(400, 'Tujuan penerima dan judul surat wajib diisi');
  }

  let attachmentName = null;
  let attachmentPath = null;
  let attachmentMime = null;
  if (req.file) {
    const ext = path.extname(req.file.originalname).toLowerCase();
    const filename = `${crypto.randomUUID()}${ext}`;
    const dest = path.join(DIRS.letters, filename);
    await fs.promises.rename(req.file.path, dest);
    attachmentName = req.file.originalname.slice(0, 255);
    attachmentPath = filename;
    attachmentMime = req.file.mimetype || 'application/octet-stream';
  }

  let senderName = 'Dosen';
  let senderPosition = null;
  try {
    const sender = await callJson(`${AUTH_URL}/internal/users/${req.userId}`, {}, 'Auth Service');
    senderName = formatFullName(sender);
    senderPosition = sender.position || null;
  } catch {
    // fallback if auth lookup unavailable
  }

  const { rows } = await pool.query(
    `INSERT INTO letters (
       sender_id, sender_name, sender_position, destination_type,
       recipient_id, recipient_name, letter_type, title, summary,
       attachment_name, attachment_path, attachment_mime, status
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
    [
      req.userId, senderName, senderPosition, destinationType,
      recipientId, recipientName, letterType, title, summary,
      attachmentName, attachmentPath, attachmentMime, status,
    ]
  );

  if (status !== 'draft') {
    await pool.query(
      `INSERT INTO notifications (user_id, target_role, category, title, detail, link) VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        destinationType === 'mahasiswa' ? recipientId : null,
        destinationType === 'fakultas' ? 'mahasiswa' : null,
        'incoming_letter',
        destinationType === 'mahasiswa' ? 'Surat baru diterima' : `Surat fakultas: ${recipientName}`,
        `${senderName} mengirim "${title}".`,
        '/dashboard',
      ]
    ).catch(() => {});
  }

  res.status(201).json(rows[0]);
}));

app.get('/letters/:id/attachment', requireUser, wrap(async (req, res) => {
  if (!UUID.test(req.params.id)) throw httpErr(404, 'Surat tidak ditemukan');
  const found = await pool.query('SELECT * FROM letters WHERE id = $1', [req.params.id]);
  const letter = found.rows[0];
  if (!letter || !letter.attachment_path) throw httpErr(404, 'Lampiran surat tidak ditemukan');
  const allowed =
    req.userRole === 'admin' ||
    letter.sender_id === req.userId ||
    letter.recipient_id === req.userId ||
    letter.destination_type === 'fakultas';
  if (!allowed) throw httpErr(403, 'Anda tidak berhak mengakses lampiran surat ini');
  const fullPath = path.join(DIRS.letters, path.basename(letter.attachment_path));
  if (!fs.existsSync(fullPath)) throw httpErr(404, 'Berkas lampiran tidak ditemukan di server');
  res.download(fullPath, letter.attachment_name || path.basename(fullPath));
}));

app.patch('/letters/:id/status', requireUser, wrap(async (req, res) => {
  if (!UUID.test(req.params.id)) throw httpErr(404, 'Surat tidak ditemukan');
  const nextStatus = String(req.body?.status || '').toLowerCase();
  if (!LETTER_STATUSES.includes(nextStatus)) {
    throw httpErr(400, 'Status proses surat tidak valid');
  }
  const found = await pool.query('SELECT * FROM letters WHERE id = $1', [req.params.id]);
  const letter = found.rows[0];
  if (!letter) throw httpErr(404, 'Surat tidak ditemukan');
  if (req.userRole !== 'admin' && letter.sender_id !== req.userId && letter.recipient_id !== req.userId) {
    throw httpErr(403, 'Anda tidak berhak mengubah status surat ini');
  }

  const { rows } = await pool.query(
    `UPDATE letters SET status = $2, updated_at = NOW() WHERE id = $1 RETURNING *`,
    [req.params.id, nextStatus]
  );

  const notifyUserId = letter.sender_id === req.userId ? letter.recipient_id : letter.sender_id;
  if (notifyUserId) {
    await pool.query(
      `INSERT INTO notifications (user_id, target_role, category, title, detail, link) VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        notifyUserId,
        null,
        'status_update',
        'Status surat diperbarui',
        `Surat "${letter.title}" kini berstatus ${nextStatus}.`,
        '/dashboard',
      ]
    ).catch(() => {});
  }

  res.json(rows[0]);
}));

// ---------- pusat notifikasi ----------
app.get('/notifications', requireUser, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT * FROM notifications WHERE user_id = $1 OR (user_id IS NULL AND target_role = $2) ORDER BY created_at DESC`,
    [req.userId, req.userRole]
  );
  res.json(rows);
}));

app.post('/notifications/read-all', requireUser, wrap(async (req, res) => {
  await pool.query(
    `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 OR (user_id IS NULL AND target_role = $2)`,
    [req.userId, req.userRole]
  );
  res.json({ ok: true });
}));

app.patch('/notifications/:id/read', requireUser, wrap(async (req, res) => {
  if (!UUID.test(req.params.id)) throw httpErr(404, 'Notifikasi tidak ditemukan');
  const { rows } = await pool.query(
    `UPDATE notifications SET is_read = TRUE WHERE id = $1 RETURNING *`,
    [req.params.id]
  );
  if (!rows[0]) throw httpErr(404, 'Notifikasi tidak ditemukan');
  res.json(rows[0]);
}));

// ---------- konversi Office ke PDF (LibreOffice) ----------
app.post('/convert', requireUser, (req, res, next) => {
  convertUpload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({
        message: err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran file maksimal 15 MB.' : err.message,
      });
    }
    if (err) return next(err);
    next();
  });
}, wrap(async (req, res) => {
  if (!req.file) {
    throw httpErr(400, 'File dokumen wajib diunggah pada field file');
  }
  const tmpPath = req.file.path;
  try {
    if (req.file.size === 0) {
      throw httpErr(400, 'File yang diunggah kosong');
    }
    const inputBuf = await fs.promises.readFile(tmpPath);
    if (!inputBuf.length) {
      throw httpErr(400, 'File yang diunggah kosong');
    }
    let pdfBuf;
    try {
      pdfBuf = await convertOfficeToPdf(inputBuf, req.file.originalname);
    } catch (convErr) {
      const msg = String(convErr?.message || '');
      console.error('[document-service:/convert] LibreOffice error:', msg);
      if (/Could not find soffice binary|ENOENT/i.test(msg)) {
        throw httpErr(500, 'LibreOffice (soffice.exe) tidak ditemukan di sistem.');
      }
      throw httpErr(500, 'Gagal mengonversi dokumen ke PDF. Pastikan file tidak rusak atau terkunci password.');
    }

    const baseName = path.basename(req.file.originalname, path.extname(req.file.originalname)) || 'dokumen';
    const outName = `${baseName.replace(/["\r\n]/g, '')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${outName}"`);
    res.status(200).send(pdfBuf);
  } finally {
    await rm(tmpPath);
  }
}));

app.get('/:id', requireUser, wrap(async (req, res) => res.json(publicDoc(await loadAccessible(req)))));

// PUT /:id -> ubah metadata sebelum diproses/ditandatangani (hanya pemilik)
app.put('/:id', requireUser, requireRole('mahasiswa', 'dosen'), wrap(async (req, res) => {
  const d = await loadOwned(req);
  if (['signed', 'rejected', 'revoked'].includes(d.status)) {
    throw httpErr(409, 'Metadata dokumen tidak dapat diubah setelah diproses');
  }
  const { name, type, additional_info, field_of_study } = req.body || {};
  const { rows } = await pool.query(
    `UPDATE documents SET
       name = COALESCE($2, name),
       type = COALESCE($3, type),
       additional_info = COALESCE($4, additional_info),
       field_of_study = COALESCE($5, field_of_study),
       updated_at = NOW()
     WHERE id = $1 RETURNING *`,
    [d.id, name ? String(name).trim().slice(0, 255) : null, type ?? null, additional_info ?? null, field_of_study ?? null]
  );
  res.json(publicDoc(rows[0]));
}));

// GET /:id/preview/:page -> PNG satu halaman (pemilik, dosen tujuan, atau admin)
app.get('/:id/preview/:page', requireUser, wrap(async (req, res) => {
  const d = await loadAccessible(req);
  const page = parseInt(req.params.page, 10);
  if (!(page >= 1 && page <= d.page_count)) throw httpErr(404, 'Halaman tidak ditemukan');
  const cache = path.join(DIRS.previews, `${d.id}-${page}.png`);
  if (!fs.existsSync(cache)) {
    const fd = new FormData();
    fd.append('pdf', new Blob([await fs.promises.readFile(path.join(DIRS.pdf, d.pdf_path))]), 'doc.pdf');
    fd.append('page', String(page));
    await fs.promises.writeFile(cache, await qrpdf('/preview', fd));
  }
  res.type('image/png').sendFile(cache);
}));

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      message: err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran file maksimal 10 MB.' : err.message,
    });
  }
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : 'Terjadi kesalahan pada server' });
});

async function start() {
  try {
    await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    return await new Promise((resolve) => {
      const server = app.listen(PORT, '127.0.0.1', () => {
        console.log(`[document-service] jalan di http://localhost:${PORT}`);
        resolve(server);
      });
    });
  } catch (err) {
    console.error('[document-service] gagal konek / siapkan database:', err.message);
    console.error('Pastikan PostgreSQL jalan, document_db sudah dibuat, dan .env benar.');
    process.exit(1);
  }
}

if (require.main === module) start();
module.exports = { app, start };
