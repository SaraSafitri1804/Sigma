const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const multer = require('multer');
const libre = require('libreoffice-convert');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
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

async function createEmptySubmissionPdf({ docName, docType, fieldOfStudy, studentName, lectName, lectPos, additionalInfo }) {
  const id = crypto.randomUUID();
  const originalPath = path.join(DIRS.originals, `${id}.pdf`);
  const pdfPath = path.join(DIRS.pdf, `${id}.pdf`);

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const { height } = page.getSize();
  const clean = (s = '') => String(s).replace(/[^\n\x20-\x7E\u00A1-\u00FF]/g, '?');

  page.drawText('SURAT PENGAJUAN DOKUMEN', { x: 56, y: height - 76, size: 15, font: bold, color: rgb(0.043, 0.31, 0.62) });
  page.drawLine({ start: { x: 56, y: height - 86 }, end: { x: 539, y: height - 86 }, thickness: 1, color: rgb(0.043, 0.31, 0.62) });

  const rows = [
    ['Nama Dokumen', docName],
    ['Jenis Dokumen', docType],
    ['Bidang Studi', fieldOfStudy],
    ['Diajukan Oleh', studentName],
    ['Penanda Tangan Tujuan', lectPos ? `${lectName} (${lectPos})` : lectName],
    ['Keterangan Tambahan', additionalInfo || '-'],
  ];

  let y = height - 122;
  for (const [k, v] of rows) {
    page.drawText(clean(k), { x: 56, y, size: 10, font: bold, color: rgb(0.25, 0.28, 0.32) });
    page.drawText(`:  ${clean(v).slice(0, 80)}`, { x: 200, y, size: 10, font, color: rgb(0.1, 0.12, 0.16) });
    y -= 24;
  }

  const note = 'Pengajuan ini dikirim tanpa lampiran berkas. Dokumen ini dibuat otomatis sebagai lembar pengajuan.';
  page.drawText(note, { x: 56, y: y - 24, size: 9, font, color: rgb(0.45, 0.48, 0.52) });

  const pdfBuf = Buffer.from(await pdfDoc.save());
  await fs.promises.writeFile(originalPath, pdfBuf);
  await fs.promises.writeFile(pdfPath, pdfBuf);

  return {
    id,
    ext: 'pdf',
    originalPath,
    pdfPath,
    pageCount: 1,
    fileHash: sha256(pdfBuf),
    originalFilename: `${docName.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'pengajuan'}.pdf`,
  };
}

// POST /submissions  -> mahasiswa mengajukan dokumen kepada satu dosen tujuan (berkas opsional)
app.post('/submissions', requireUser, requireRole('mahasiswa'), upload.single('file'), wrap(async (req, res) => {
  const b = req.body || {};
  const targetLecturerId = String(b.target_lecturer_id || '').trim();
  const docName = String(b.name || '').trim().slice(0, 255);
  const docType = String(b.type || '').trim().slice(0, 100);
  const fieldOfStudy = String(b.field_of_study || '').trim().slice(0, 150);
  const additionalInfo = b.additional_info ? String(b.additional_info).trim() : null;

  const cleanupTmp = () => (req.file ? rm(req.file.path) : Promise.resolve());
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

  const studentName = formatFullName(student);
  const lectName = formatFullName(lecturer);
  const lectPos = lecturer.position || null;

  const stored = req.file
    ? await storeUploadedFile(req.file)
    : await createEmptySubmissionPdf({ docName, docType, fieldOfStudy, studentName, lectName, lectPos, additionalInfo });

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

  if (status === 'signed' && signature_id && verify_token) {
    const synced = await pool.query(
      `UPDATE pengajuan_surat SET status = 'Surat Telah Diterbitkan', signature_id = $2, verify_token = $3, updated_at = NOW() WHERE document_id = $1 RETURNING *`,
      [d.id, signature_id, verify_token]
    ).catch(() => ({ rows: [] }));
    if (synced.rows[0]) {
      await pool.query(
        `INSERT INTO notifications (user_id, target_role, category, title, detail, link) VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          synced.rows[0].mahasiswa_id,
          null,
          'status_update',
          'Surat Magang Telah Diterbitkan',
          `Surat pengantar magang untuk ${synced.rows[0].nama_instansi} telah ditandatangani dan siap diunduh.`,
          '/pengajuan-saya',
        ]
      ).catch(() => {});
    }
  }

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
const LETTER_STATUSES = [
  'draft', 'pending', 'reviewing', 'completed', 'rejected', 'cancelled',
  'Draft', 'Menunggu Tanda Tangan', 'Sudah Ditandatangani', 'Terkirim', 'Dibaca', 'Dibatalkan',
];
const LETTER_DEST_TYPES = ['mahasiswa', 'fakultas', 'dekan', 'eksternal'];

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
  const rawDest = String(b.destination_type || 'mahasiswa').toLowerCase();
  const destinationType = LETTER_DEST_TYPES.includes(rawDest) ? rawDest : 'mahasiswa';
  const letterType = String(b.letter_type || 'Surat Resmi').trim().slice(0, 100);
  const title = String(b.title || '').trim().slice(0, 255);
  const summary = b.summary ? String(b.summary).trim() : null;
  const rawStatus = String(b.status || 'pending').trim();
  const status = LETTER_STATUSES.includes(rawStatus)
    ? rawStatus
    : LETTER_STATUSES.includes(rawStatus.toLowerCase())
      ? rawStatus.toLowerCase()
      : 'pending';

  const documentId = b.document_id && UUID.test(String(b.document_id)) ? String(b.document_id) : null;
  const signatureId = b.signature_id && UUID.test(String(b.signature_id)) ? String(b.signature_id) : null;
  const verifyToken = b.verify_token ? String(b.verify_token).trim().slice(0, 64) : null;
  const fileHash = b.file_hash ? String(b.file_hash).trim().slice(0, 64) : null;

  if (status === 'Terkirim' && !signatureId) {
    if (req.file) await rm(req.file.path);
    throw httpErr(400, 'Surat resmi hanya dapat dikirim setelah tanda tangan elektronik selesai.');
  }

  let recipientsList = [];
  if (Array.isArray(b.recipients) && b.recipients.length > 0) {
    recipientsList = b.recipients.map((r) => ({
      recipient_id: r?.id && UUID.test(String(r.id)) ? String(r.id) : null,
      recipient_name: String(r?.name || r?.full_name || '').trim().slice(0, 200),
      recipient_nim: r?.nim || r?.identity_number ? String(r.nim || r.identity_number).trim().slice(0, 60) : null,
      recipient_prodi: r?.program_studi || r?.study_program ? String(r.program_studi || r.study_program).trim().slice(0, 150) : null,
      recipient_email: r?.email ? String(r.email).trim().slice(0, 150) : null,
    })).filter((r) => r.recipient_name);
  } else {
    const recipientName = String(b.recipient_name || '').trim().slice(0, 200);
    if (recipientName) {
      recipientsList = [{
        recipient_id: b.recipient_id && UUID.test(String(b.recipient_id)) ? String(b.recipient_id) : null,
        recipient_name: recipientName,
        recipient_nim: b.recipient_nim ? String(b.recipient_nim).trim().slice(0, 60) : null,
        recipient_prodi: b.recipient_prodi ? String(b.recipient_prodi).trim().slice(0, 150) : null,
        recipient_email: b.recipient_email ? String(b.recipient_email).trim().slice(0, 150) : null,
      }];
    }
  }

  if (!recipientsList.length || !title) {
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

  const isDraft = status.toLowerCase() === 'draft';
  const sentAt = isDraft ? null : new Date().toISOString();
  const createdRows = [];

  for (const r of recipientsList) {
    const { rows } = await pool.query(
      `INSERT INTO letters (
         sender_id, sender_name, sender_position, destination_type,
         recipient_id, recipient_name, letter_type, title, summary,
         attachment_name, attachment_path, attachment_mime, status,
         document_id, signature_id, verify_token, file_hash,
         recipient_nim, recipient_prodi, recipient_email, sent_at
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) RETURNING *`,
      [
        req.userId, senderName, senderPosition, destinationType,
        r.recipient_id, r.recipient_name, letterType, title, summary,
        attachmentName, attachmentPath, attachmentMime, status,
        documentId, signatureId, verifyToken, fileHash,
        r.recipient_nim, r.recipient_prodi, r.recipient_email, sentAt,
      ]
    );
    createdRows.push(rows[0]);

    if (!isDraft) {
      await pool.query(
        `INSERT INTO notifications (user_id, target_role, category, title, detail, link) VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          destinationType === 'mahasiswa' ? r.recipient_id : null,
          destinationType === 'fakultas' ? 'mahasiswa' : null,
          'incoming_letter',
          destinationType === 'mahasiswa' ? 'Surat resmi diterima' : `Surat ${destinationType}: ${r.recipient_name}`,
          `${senderName}${senderPosition ? ` (${senderPosition})` : ''} mengirim "${title}".`,
          '/dashboard',
        ]
      ).catch(() => {});
    }
  }

  res.status(201).json(createdRows.length === 1 ? createdRows[0] : createdRows);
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

app.get('/letters/:id/pdf', requireUser, wrap(async (req, res) => {
  if (!UUID.test(req.params.id)) throw httpErr(404, 'Surat tidak ditemukan');
  const found = await pool.query('SELECT * FROM letters WHERE id = $1', [req.params.id]);
  const letter = found.rows[0];
  if (!letter || !letter.signature_id) throw httpErr(404, 'Dokumen PDF bertanda tangan tidak ditemukan');
  const allowed =
    req.userRole === 'admin' ||
    letter.sender_id === req.userId ||
    letter.recipient_id === req.userId ||
    letter.destination_type === 'fakultas';
  if (!allowed) throw httpErr(403, 'Anda tidak berhak mengunduh surat ini');

  const sigRes = await fetch(`${SIGNING_URL}/internal/signatures/${letter.signature_id}/pdf`, { headers: H });
  if (!sigRes.ok) throw httpErr(sigRes.status === 404 ? 404 : 502, 'Gagal mengambil dokumen PDF bertanda tangan');
  const pdfBuf = Buffer.from(await sigRes.arrayBuffer());
  const filename = `${String(letter.title || 'surat-resmi').replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(pdfBuf);
}));

app.patch('/letters/:id/status', requireUser, wrap(async (req, res) => {
  if (!UUID.test(req.params.id)) throw httpErr(404, 'Surat tidak ditemukan');
  const rawStatus = String(req.body?.status || '').trim();
  const nextStatus = LETTER_STATUSES.includes(rawStatus)
    ? rawStatus
    : LETTER_STATUSES.includes(rawStatus.toLowerCase())
      ? rawStatus.toLowerCase()
      : '';
  if (!nextStatus) {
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

// ---------- pengajuan surat magang (individu / kelompok) ----------
const INTERNSHIP_STATUSES = [
  'Menunggu Persetujuan',
  'Diproses Dosen',
  'Surat Sedang Dibuat',
  'Surat Telah Diterbitkan',
  'Ditolak',
];

async function attachMembers(rows) {
  const out = [];
  for (const r of rows) {
    const m = await pool.query('SELECT * FROM anggota_pengajuan WHERE pengajuan_id = $1', [r.id]);
    out.push({ ...r, anggota: m.rows });
  }
  return out;
}

async function createOfficialInternshipPdf(reqRow, anggotaRows) {
  const id = crypto.randomUUID();
  const originalPath = path.join(DIRS.originals, `${id}.pdf`);
  const pdfPath = path.join(DIRS.pdf, `${id}.pdf`);

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const { width, height } = page.getSize();
  const clean = (s = '') => String(s).replace(/[^\n\x20-\x7E\u00A1-\u00FF]/g, '?');
  const blue = rgb(0.043, 0.31, 0.62);
  const dark = rgb(0.1, 0.12, 0.16);
  const muted = rgb(0.35, 0.38, 0.43);

  let y = height - 62;
  page.drawText('SURAT PENGANTAR MAGANG', { x: 56, y, size: 15, font: bold, color: blue });
  y -= 10;
  page.drawLine({ start: { x: 56, y }, end: { x: width - 56, y }, thickness: 1.5, color: blue });

  y -= 28;
  page.drawText('Kepada Yth.', { x: 56, y, size: 10.5, font, color: dark });
  y -= 15;
  page.drawText(clean(reqRow.nama_penerima), { x: 56, y, size: 10.5, font: bold, color: dark });
  y -= 14;
  page.drawText(clean(reqRow.jabatan_penerima), { x: 56, y, size: 10, font, color: muted });
  y -= 14;
  page.drawText(clean(reqRow.nama_instansi), { x: 56, y, size: 10, font: bold, color: dark });

  y -= 28;
  page.drawText('Dengan hormat,', { x: 56, y, size: 10.5, font, color: dark });
  y -= 18;
  page.drawText(
    'Dengan ini kami mengajukan permohonan pelaksanaan kegiatan magang/praktik kerja bagi mahasiswa berikut:',
    { x: 56, y, size: 10, font, color: dark, maxWidth: width - 112 }
  );

  y -= 30;
  const participants = [
    {
      nama: reqRow.mahasiswa_nama,
      nim: reqRow.mahasiswa_nim || '-',
      program_studi: reqRow.mahasiswa_prodi || '-',
      peran: 'Pemohon Utama',
    },
    ...(anggotaRows || []).map((a) => ({
      nama: a.nama,
      nim: a.nim,
      program_studi: a.program_studi,
      peran: 'Anggota',
    })),
  ];

  const cols = [28, 175, 95, 130, 55];
  let cx = 56;
  const drawCell = (x, yy, w, h, fill) =>
    page.drawRectangle({ x, y: yy - h, width: w, height: h, borderColor: muted, borderWidth: 0.6, color: fill });

  const hh = 22;
  ['No', 'Nama Lengkap', 'NIM', 'Program Studi', 'Peran'].forEach((label, i) => {
    drawCell(cx, y, cols[i], hh, rgb(0.92, 0.94, 0.98));
    page.drawText(label, { x: cx + 5, y: y - 14, size: 9, font: bold, color: dark });
    cx += cols[i];
  });
  y -= hh;

  participants.forEach((p, idx) => {
    cx = 56;
    const rh = 20;
    const vals = [String(idx + 1), clean(p.nama).slice(0, 30), clean(p.nim).slice(0, 18), clean(p.program_studi).slice(0, 22), p.peran];
    vals.forEach((val, i) => {
      drawCell(cx, y, cols[i], rh, undefined);
      page.drawText(val, { x: cx + 5, y: y - 13, size: 8.8, font, color: dark });
      cx += cols[i];
    });
    y -= rh;
  });

  y -= 24;
  page.drawText(`Jenis Pengajuan: ${reqRow.jenis_pengajuan === 'kelompok' ? 'Kelompok' : 'Individu'}`, { x: 56, y, size: 10, font: bold, color: dark });
  y -= 16;
  page.drawText(`Periode Magang: ${reqRow.tanggal_mulai} s.d. ${reqRow.tanggal_selesai}`, { x: 56, y, size: 10, font: bold, color: dark });
  y -= 24;
  page.drawText(
    'Demikian surat pengantar ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.',
    { x: 56, y, size: 10, font, color: dark, maxWidth: width - 112 }
  );

  const pdfBuf = Buffer.from(await pdfDoc.save());
  await fs.promises.writeFile(originalPath, pdfBuf);
  await fs.promises.writeFile(pdfPath, pdfBuf);

  return {
    id,
    ext: 'pdf',
    originalPath,
    pdfPath,
    pageCount: 1,
    fileHash: sha256(pdfBuf),
    originalFilename: `Surat_Magang_${clean(reqRow.nama_instansi).replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`,
  };
}

app.get('/internship-requests/mine', requireUser, requireRole('mahasiswa'), wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM pengajuan_surat WHERE mahasiswa_id = $1 ORDER BY created_at DESC',
    [req.userId]
  );
  res.json(await attachMembers(rows));
}));

app.get('/internship-requests/incoming', requireUser, requireRole('dosen', 'admin'), wrap(async (req, res) => {
  const query = req.userRole === 'admin'
    ? 'SELECT * FROM pengajuan_surat ORDER BY created_at DESC'
    : 'SELECT * FROM pengajuan_surat WHERE target_lecturer_id = $1 ORDER BY created_at DESC';
  const params = req.userRole === 'admin' ? [] : [req.userId];
  const { rows } = await pool.query(query, params);
  res.json(await attachMembers(rows));
}));

app.post('/internship-requests', requireUser, requireRole('mahasiswa'), wrap(async (req, res) => {
  const b = req.body || {};
  const targetLecturerId = String(b.target_lecturer_id || '').trim();
  const jenisPengajuan = b.jenis_pengajuan === 'kelompok' ? 'kelompok' : 'individu';
  const jenisSurat = String(b.jenis_surat || 'Surat Pengantar Magang').trim().slice(0, 100);
  const namaInstansi = String(b.nama_instansi || '').trim().slice(0, 255);
  const namaPenerima = String(b.nama_penerima || '').trim().slice(0, 200);
  const jabatanPenerima = String(b.jabatan_penerima || '').trim().slice(0, 150);
  const tanggalMulai = String(b.tanggal_mulai || '').trim();
  const tanggalSelesai = String(b.tanggal_selesai || '').trim();
  const anggotaInput = Array.isArray(b.anggota) ? b.anggota : [];

  if (!UUID.test(targetLecturerId)) throw httpErr(400, 'Dosen penanda tangan tujuan wajib dipilih');
  if (!namaInstansi || !namaPenerima || !jabatanPenerima) {
    throw httpErr(400, 'Nama instansi, nama penerima, dan jabatan penerima wajib diisi');
  }
  if (!tanggalMulai || !tanggalSelesai) {
    throw httpErr(400, 'Tanggal mulai dan tanggal selesai magang wajib diisi');
  }
  if (tanggalSelesai < tanggalMulai) {
    throw httpErr(400, 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai');
  }

  const student = await callJson(`${AUTH_URL}/internal/users/${req.userId}`, {}, 'Auth Service');
  const lecturer = await callJson(`${AUTH_URL}/internal/users/${targetLecturerId}`, {}, 'Auth Service');
  if (lecturer.role !== 'dosen' || !lecturer.is_active) {
    throw httpErr(400, 'Dosen tujuan harus berupa akun dosen aktif');
  }

  const anggotaClean = [];
  if (jenisPengajuan === 'kelompok') {
    if (anggotaInput.length < 1) {
      throw httpErr(400, 'Pengajuan kelompok minimal memiliki 1 anggota tambahan');
    }
    const seenNims = new Set();
    if (student.identity_number) seenNims.add(String(student.identity_number).trim().toLowerCase());
    for (const a of anggotaInput) {
      const nama = String(a?.nama || '').trim();
      const nim = String(a?.nim || '').trim();
      const prodi = String(a?.program_studi || '').trim();
      if (!nama || !nim || !prodi) {
        throw httpErr(400, 'Setiap anggota kelompok wajib mengisi nama, NIM, dan program studi');
      }
      const key = nim.toLowerCase();
      if (seenNims.has(key)) {
        throw httpErr(400, `NIM anggota "${nim}" duplikat atau sama dengan pemohon utama`);
      }
      seenNims.add(key);
      anggotaClean.push({ nama, nim, program_studi: prodi });
    }
  }

  const studentName = formatFullName(student);
  const lectName = formatFullName(lecturer);
  const { rows } = await pool.query(
    `INSERT INTO pengajuan_surat (
       mahasiswa_id, mahasiswa_nama, mahasiswa_nim, mahasiswa_prodi, mahasiswa_email,
       target_lecturer_id, lecturer_name, lecturer_position,
       jenis_surat, jenis_pengajuan, nama_instansi, nama_penerima, jabatan_penerima,
       tanggal_mulai, tanggal_selesai
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
    [
      req.userId, studentName, student.identity_number || null, student.study_program || null, student.email,
      targetLecturerId, lectName, lecturer.position || null,
      jenisSurat, jenisPengajuan, namaInstansi, namaPenerima, jabatanPenerima,
      tanggalMulai, tanggalSelesai,
    ]
  );

  const created = rows[0];
  const savedMembers = [];
  for (const a of anggotaClean) {
    const m = await pool.query(
      `INSERT INTO anggota_pengajuan (pengajuan_id, nama, nim, program_studi) VALUES ($1,$2,$3,$4) RETURNING *`,
      [created.id, a.nama, a.nim, a.program_studi]
    );
    savedMembers.push(m.rows[0]);
  }

  await pool.query(
    `INSERT INTO notifications (user_id, target_role, category, title, detail, link) VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      targetLecturerId,
      null,
      'incoming_request',
      'Pengajuan surat magang baru',
      `${studentName} mengajukan surat magang (${jenisPengajuan}) ke ${namaInstansi}.`,
      '/dashboard',
    ]
  ).catch(() => {});

  res.status(201).json({ ...created, anggota: savedMembers });
}));

app.patch('/internship-requests/:id/status', requireUser, requireRole('dosen', 'admin'), wrap(async (req, res) => {
  if (!UUID.test(req.params.id)) throw httpErr(404, 'Pengajuan tidak ditemukan');
  const found = await pool.query('SELECT * FROM pengajuan_surat WHERE id = $1', [req.params.id]);
  const item = found.rows[0];
  if (!item) throw httpErr(404, 'Pengajuan tidak ditemukan');
  if (req.userRole === 'dosen' && item.target_lecturer_id !== req.userId) {
    throw httpErr(403, 'Anda bukan dosen tujuan untuk pengajuan ini');
  }

  const nextStatus = String(req.body?.status || '').trim();
  const alasan = req.body?.alasan_penolakan ? String(req.body.alasan_penolakan).trim() : null;
  if (!INTERNSHIP_STATUSES.includes(nextStatus)) {
    throw httpErr(400, 'Status pengajuan tidak valid');
  }
  if (nextStatus === 'Ditolak' && !alasan) {
    throw httpErr(400, 'Alasan penolakan wajib diisi');
  }

  const { rows } = await pool.query(
    `UPDATE pengajuan_surat SET status = $2, alasan_penolakan = $3, updated_at = NOW() WHERE id = $1 RETURNING *`,
    [item.id, nextStatus, nextStatus === 'Ditolak' ? alasan : item.alasan_penolakan]
  );

  await pool.query(
    `INSERT INTO notifications (user_id, target_role, category, title, detail, link) VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      item.mahasiswa_id,
      null,
      'status_update',
      'Status pengajuan magang diperbarui',
      `Pengajuan magang ke ${item.nama_instansi} kini berstatus: ${nextStatus}${nextStatus === 'Ditolak' ? ` (${alasan})` : ''}.`,
      '/pengajuan-saya',
    ]
  ).catch(() => {});

  const [withMembers] = await attachMembers(rows);
  res.json(withMembers);
}));

app.post('/internship-requests/:id/generate-letter', requireUser, requireRole('dosen'), wrap(async (req, res) => {
  if (!UUID.test(req.params.id)) throw httpErr(404, 'Pengajuan tidak ditemukan');
  const found = await pool.query('SELECT * FROM pengajuan_surat WHERE id = $1', [req.params.id]);
  const item = found.rows[0];
  if (!item) throw httpErr(404, 'Pengajuan tidak ditemukan');
  if (item.target_lecturer_id !== req.userId) {
    throw httpErr(403, 'Anda bukan dosen tujuan untuk pengajuan ini');
  }
  if (item.status === 'Ditolak') {
    throw httpErr(409, 'Pengajuan yang sudah ditolak tidak dapat dibuatkan surat');
  }

  const membersRes = await pool.query('SELECT * FROM anggota_pengajuan WHERE pengajuan_id = $1', [item.id]);
  const anggotaRows = membersRes.rows;

  let docId = item.document_id;
  let signingReqId = null;

  if (!docId) {
    const stored = await createOfficialInternshipPdf(item, anggotaRows);
    const docName = `Surat Pengantar Magang - ${item.nama_instansi}`.slice(0, 255);
    const fieldOfStudy = item.mahasiswa_prodi || 'Umum';
    await pool.query(
      `INSERT INTO documents (
         id, owner_id, target_lecturer_id, student_name, lecturer_name, lecturer_position,
         name, type, additional_info, field_of_study,
         original_format, original_filename, original_path, pdf_path, page_count, file_hash, status
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'approved')
       RETURNING *`,
      [
        stored.id, item.mahasiswa_id, req.userId, item.mahasiswa_nama, item.lecturer_name, item.lecturer_position,
        docName, 'Surat Pengantar Magang', `Instansi: ${item.nama_instansi} (${item.tanggal_mulai} s.d. ${item.tanggal_selesai})`, fieldOfStudy,
        stored.ext, stored.originalFilename, path.basename(stored.originalPath),
        path.basename(stored.pdfPath), stored.pageCount, stored.fileHash,
      ]
    );
    docId = stored.id;

    try {
      const sr = await callJson(
        `${SIGNING_URL}/internal/requests`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            document_id: docId,
            requester_id: item.mahasiswa_id,
            requester_name: item.mahasiswa_nama,
            lecturer_id: req.userId,
            lecturer_name: item.lecturer_name || 'Dosen',
            lecturer_position: item.lecturer_position || null,
            doc_name: docName,
            doc_type: 'Surat Pengantar Magang',
            additional_info: `Instansi: ${item.nama_instansi} (${item.tanggal_mulai} s.d. ${item.tanggal_selesai})`,
            field_of_study: fieldOfStudy,
            original_format: stored.ext,
            page_count: stored.pageCount,
          }),
        },
        'Signing Service'
      );
      signingReqId = sr.id;
    } catch {
      // tetap lanjutkan agar dokumen tersedia
    }
  }

  const updated = await pool.query(
    `UPDATE pengajuan_surat SET document_id = $2, status = $3, updated_at = NOW() WHERE id = $1 RETURNING *`,
    [item.id, docId, 'Surat Sedang Dibuat']
  );

  await pool.query(
    `INSERT INTO notifications (user_id, target_role, category, title, detail, link) VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      item.mahasiswa_id,
      null,
      'status_update',
      'Surat magang sedang dibuat',
      `Dosen sedang menyiapkan surat pengantar magang untuk ${item.nama_instansi}.`,
      '/pengajuan-saya',
    ]
  ).catch(() => {});

  const [withMembers] = await attachMembers(updated.rows);
  res.json({
    pengajuan: withMembers,
    document_id: docId,
    request_id: signingReqId,
  });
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
