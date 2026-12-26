const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const pool = require('./db');

const PORT = process.env.AUTH_PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1d';
const INTERNAL_KEY = process.env.INTERNAL_KEY;

if (!JWT_SECRET || !INTERNAL_KEY) {
  console.error('JWT_SECRET dan INTERNAL_KEY wajib diisi di file .env');
  process.exit(1);
}

const UPLOAD_DIR = path.join(__dirname, 'uploads', 'signatures');
const AVATAR_DIR = path.join(__dirname, 'uploads', 'avatars');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(AVATAR_DIR, { recursive: true });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_EXT = ['.png', '.jpg', '.jpeg'];
const VALID_MIME = ['image/png', 'image/jpeg'];
const isPng = (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpg = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8;

// ---------- upload gambar tanda tangan ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) =>
      cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const ok = VALID_MIME.includes(file.mimetype) && VALID_EXT.includes(ext);
    cb(ok ? null : new Error('Gambar tanda tangan harus berformat PNG atau JPG'), ok);
  },
});

const uploadAvatar = multer({
  storage: multer.diskStorage({
    destination: AVATAR_DIR,
    filename: (req, file, cb) =>
      cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const ok = VALID_MIME.includes(file.mimetype) && VALID_EXT.includes(ext);
    cb(ok ? null : new Error('Foto profil harus berformat PNG atau JPG'), ok);
  },
});

function removeFile(p, dir = UPLOAD_DIR) {
  if (p) fs.promises.unlink(path.join(dir, p)).catch(() => {});
}

async function isValidSignatureImage(filename, dir = UPLOAD_DIR) {
  const fullPath = path.join(dir, filename);
  const fh = await fs.promises.open(fullPath, 'r');
  try {
    const buf = Buffer.alloc(12);
    const { bytesRead } = await fh.read(buf, 0, 12, 0);
    const slice = buf.subarray(0, bytesRead);
    return isPng(slice) || isJpg(slice);
  } finally {
    await fh.close();
  }
}

// ---------- helper ----------
const app = express();
app.use(express.json());

const publicUser = (u) => ({
  id: u.id,
  full_name: u.full_name,
  title: u.title,
  position: u.position,
  email: u.email,
  role: u.role,
  is_active: u.is_active,
  must_change_password: u.must_change_password,
  identity_number: u.identity_number || null,
  faculty: u.faculty || null,
  study_program: u.study_program || null,
  semester: u.semester || null,
  whatsapp: u.whatsapp || null,
  has_avatar: !!u.avatar_path,
  has_signature: !!u.signature_path,
  created_at: u.created_at,
  updated_at: u.updated_at,
});

const signToken = (user) =>
  jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

// Gateway memverifikasi JWT, mengambil status aktif & role terkini, lalu mengirim header tepercaya.
function requireUser(req, res, next) {
  const id = req.headers['x-user-id'];
  const role = req.headers['x-user-role'];
  if (!id || !UUID.test(id)) return res.status(401).json({ message: 'Tidak terautentikasi' });
  req.userId = id;
  req.userRole = role || null;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.userRole || !roles.includes(req.userRole)) {
      return res.status(403).json({ message: 'Anda tidak memiliki hak akses untuk fitur ini' });
    }
    next();
  };
}

function requireInternal(req, res, next) {
  if (req.headers['x-internal-key'] !== INTERNAL_KEY)
    return res.status(403).json({ message: 'Akses ditolak' });
  next();
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- routes publik ----------
app.get('/health', (req, res) => res.json({ service: 'auth-service', status: 'ok' }));

// POST /register  -> khusus registrasi publik akun MAHASISWA
app.post(
  '/register',
  upload.single('signature'),
  wrap(async (req, res) => {
    const sigFile = req.file ? req.file.filename : null;
    // Registrasi publik tidak menerima gambar tanda tangan; hapus jika ikut dikirim.
    if (sigFile) removeFile(sigFile);

    const { full_name, email, password, role } = req.body || {};

    // Tolak secara tegas percobaan registrasi publik dengan role selain mahasiswa.
    if (role !== undefined && String(role).trim() !== '' && String(role).trim().toLowerCase() !== 'mahasiswa') {
      return res.status(403).json({ message: 'Registrasi publik hanya diperbolehkan untuk akun mahasiswa' });
    }

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'Nama lengkap, email, dan kata sandi wajib diisi' });
    }
    if (!/^\S+@\S+\.\S+$/.test(String(email))) {
      return res.status(400).json({ message: 'Format email tidak valid' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Kata sandi minimal 6 karakter' });
    }

    const hash = await bcrypt.hash(String(password), 10);
    try {
      const { rows } = await pool.query(
        `INSERT INTO users (full_name, title, position, email, password_hash, role, is_active, must_change_password, signature_path)
         VALUES ($1, NULL, NULL, $2, $3, 'mahasiswa', TRUE, FALSE, NULL)
         RETURNING *`,
        [String(full_name).trim(), String(email).toLowerCase().trim(), hash]
      );
      res.status(201).json({ token: signToken(rows[0]), user: publicUser(rows[0]) });
    } catch (err) {
      if (err.code === '23505')
        return res.status(409).json({ message: 'Email sudah terdaftar' });
      throw err;
    }
  })
);

// POST /login
app.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password)
      return res.status(400).json({ message: 'Email dan kata sandi wajib diisi' });

    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [
      String(email).toLowerCase().trim(),
    ]);
    const user = rows[0];
    const ok = user && (await bcrypt.compare(String(password), user.password_hash));
    if (!ok) return res.status(401).json({ message: 'Email atau kata sandi salah' });

    if (!user.is_active) {
      return res.status(403).json({ message: 'Akun Anda telah dinonaktifkan. Hubungi administrator.' });
    }

    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

// ---------- routes butuh login ----------
// GET /me
app.get(
  '/me',
  requireUser,
  wrap(async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.userId]);
    if (!rows[0]) return res.status(404).json({ message: 'User tidak ditemukan' });
    if (!rows[0].is_active) return res.status(403).json({ message: 'Akun Anda telah dinonaktifkan' });
    res.json(publicUser(rows[0]));
  })
);

// PUT /me  (dosen: identitas inti diatur admin, informasi akademik/kontak dapat diisi; mahasiswa/admin: dapat memperbarui profil)
app.put(
  '/me',
  requireUser,
  wrap(async (req, res) => {
    const {
      full_name,
      title,
      position,
      identity_number,
      faculty,
      study_program,
      semester,
      whatsapp,
    } = req.body || {};

    const cleanName = full_name !== undefined ? String(full_name).trim() : null;
    if (req.userRole !== 'dosen' && cleanName !== null && !cleanName) {
      return res.status(400).json({ message: 'Nama lengkap tidak boleh kosong' });
    }

    const opt = (v) => (v !== undefined ? (String(v || '').trim() || null) : undefined);
    const idNum = opt(identity_number);
    const fac = opt(faculty);
    const prodi = opt(study_program);
    const sem = opt(semester);
    const wa = opt(whatsapp);

    let query;
    let params;
    if (req.userRole === 'admin') {
      query = `UPDATE users SET
                 full_name       = COALESCE($2, full_name),
                 title           = COALESCE($3, title),
                 position        = COALESCE($4, position),
                 identity_number = COALESCE($5, identity_number),
                 faculty         = COALESCE($6, faculty),
                 study_program   = COALESCE($7, study_program),
                 semester        = COALESCE($8, semester),
                 whatsapp        = COALESCE($9, whatsapp),
                 updated_at      = NOW()
               WHERE id = $1 RETURNING *`;
      params = [
        req.userId,
        cleanName,
        title !== undefined ? (String(title).trim() || null) : null,
        position !== undefined ? (String(position).trim() || null) : null,
        idNum ?? null,
        fac ?? null,
        prodi ?? null,
        sem ?? null,
        wa ?? null,
      ];
    } else if (req.userRole === 'dosen') {
      query = `UPDATE users SET
                 identity_number = COALESCE($2, identity_number),
                 faculty         = COALESCE($3, faculty),
                 study_program   = COALESCE($4, study_program),
                 whatsapp        = COALESCE($5, whatsapp),
                 updated_at      = NOW()
               WHERE id = $1 RETURNING *`;
      params = [req.userId, idNum ?? null, fac ?? null, prodi ?? null, wa ?? null];
    } else {
      query = `UPDATE users SET
                 full_name       = COALESCE($2, full_name),
                 identity_number = COALESCE($3, identity_number),
                 faculty         = COALESCE($4, faculty),
                 study_program   = COALESCE($5, study_program),
                 semester        = COALESCE($6, semester),
                 whatsapp        = COALESCE($7, whatsapp),
                 updated_at      = NOW()
               WHERE id = $1 RETURNING *`;
      params = [req.userId, cleanName, idNum ?? null, fac ?? null, prodi ?? null, sem ?? null, wa ?? null];
    }

    const { rows } = await pool.query(query, params);
    if (!rows[0]) return res.status(404).json({ message: 'User tidak ditemukan' });
    res.json(publicUser(rows[0]));
  })
);

// POST /me/avatar  -> unggah foto profil (semua peran)
app.post(
  '/me/avatar',
  requireUser,
  uploadAvatar.single('avatar'),
  wrap(async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'File foto profil wajib diunggah' });
    const valid = await isValidSignatureImage(req.file.filename, AVATAR_DIR).catch(() => false);
    if (!valid) {
      removeFile(req.file.filename, AVATAR_DIR);
      return res.status(400).json({ message: 'File bukan gambar PNG atau JPG yang valid' });
    }
    const prev = await pool.query('SELECT avatar_path FROM users WHERE id = $1', [req.userId]);
    if (!prev.rows[0]) {
      removeFile(req.file.filename, AVATAR_DIR);
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }
    const { rows } = await pool.query(
      'UPDATE users SET avatar_path = $2, updated_at = NOW() WHERE id = $1 RETURNING *',
      [req.userId, req.file.filename]
    );
    removeFile(prev.rows[0].avatar_path, AVATAR_DIR);
    res.json({ message: 'Foto profil diperbarui', user: publicUser(rows[0]) });
  })
);

// GET /me/avatar -> ambil foto profil user yang sedang login
app.get(
  '/me/avatar',
  requireUser,
  wrap(async (req, res) => {
    const { rows } = await pool.query('SELECT avatar_path FROM users WHERE id = $1', [req.userId]);
    if (!rows[0] || !rows[0].avatar_path)
      return res.status(404).json({ message: 'Belum ada foto profil' });
    res.sendFile(path.join(AVATAR_DIR, rows[0].avatar_path));
  })
);

// POST /change-password (dipakai saat login pertama dosen maupun ganti sandi di profil)
app.post(
  '/change-password',
  requireUser,
  wrap(async (req, res) => {
    const { current_password, new_password } = req.body || {};
    if (!current_password || !new_password) {
      return res.status(400).json({ message: 'Kata sandi lama dan kata sandi baru wajib diisi' });
    }
    if (String(new_password).length < 6) {
      return res.status(400).json({ message: 'Kata sandi baru minimal 6 karakter' });
    }

    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.userId]);
    const user = rows[0];
    if (!user) return res.status(404).json({ message: 'User tidak ditemukan' });

    const ok = await bcrypt.compare(String(current_password), user.password_hash);
    if (!ok) return res.status(400).json({ message: 'Kata sandi lama tidak sesuai' });

    if (String(current_password) === String(new_password)) {
      return res.status(400).json({ message: 'Kata sandi baru harus berbeda dari kata sandi lama' });
    }

    const hash = await bcrypt.hash(String(new_password), 10);
    const updated = await pool.query(
      `UPDATE users SET password_hash = $2, must_change_password = FALSE, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [req.userId, hash]
    );
    res.json({ message: 'Kata sandi berhasil diperbarui', user: publicUser(updated.rows[0]) });
  })
);

// GET /lecturers  -> daftar dosen aktif untuk dropdown pengajuan mahasiswa
app.get(
  '/lecturers',
  requireUser,
  wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT id, full_name, title, position, email, (signature_path IS NOT NULL) AS has_signature
       FROM users
       WHERE role = 'dosen' AND is_active = TRUE
       ORDER BY full_name ASC`
    );
    res.json(rows);
  })
);

// POST /me/signature  (khusus dosen: upload / ganti gambar tanda tangan)
app.post(
  '/me/signature',
  requireUser,
  requireRole('dosen'),
  upload.single('signature'),
  wrap(async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'File "signature" wajib diupload' });

    const validMagic = await isValidSignatureImage(req.file.filename);
    if (!validMagic) {
      removeFile(req.file.filename);
      return res.status(400).json({ message: 'Isi berkas bukan gambar PNG atau JPG yang valid' });
    }

    const old = await pool.query('SELECT signature_path FROM users WHERE id = $1', [req.userId]);
    if (!old.rows[0]) {
      removeFile(req.file.filename);
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }
    await pool.query('UPDATE users SET signature_path = $2, updated_at = NOW() WHERE id = $1', [
      req.userId,
      req.file.filename,
    ]);
    removeFile(old.rows[0].signature_path);
    res.json({ message: 'Tanda tangan tersimpan' });
  })
);

// GET /me/signature  (khusus dosen: lihat gambar tanda tangan sendiri)
app.get(
  '/me/signature',
  requireUser,
  requireRole('dosen'),
  wrap(async (req, res) => {
    const { rows } = await pool.query('SELECT signature_path FROM users WHERE id = $1', [
      req.userId,
    ]);
    if (!rows[0] || !rows[0].signature_path)
      return res.status(404).json({ message: 'Belum ada tanda tangan' });
    res.sendFile(path.join(UPLOAD_DIR, rows[0].signature_path));
  })
);

// ---------- routes admin ----------
// GET /admin/users?q=&role=
app.get(
  '/admin/users',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const role = String(req.query.role || '').trim().toLowerCase();
    const conds = [];
    const params = [];

    if (role && ['mahasiswa', 'dosen', 'admin'].includes(role)) {
      params.push(role);
      conds.push(`role = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      conds.push(`(LOWER(full_name) LIKE $${params.length} OR LOWER(email) LIKE $${params.length})`);
    }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await pool.query(`SELECT * FROM users ${where} ORDER BY created_at DESC`, params);
    res.json(rows.map(publicUser));
  })
);

// POST /admin/users  -> membuat akun dosen baru (wajib ganti sandi awal saat login pertama)
app.post(
  '/admin/users',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const { full_name, title, position, email, password, role } = req.body || {};
    if (role !== undefined && String(role).trim().toLowerCase() !== 'dosen') {
      return res.status(400).json({ message: 'Pembuatan akun oleh admin hanya diperbolehkan untuk role dosen' });
    }
    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'Nama lengkap, email, dan kata sandi awal wajib diisi' });
    }
    if (!/^\S+@\S+\.\S+$/.test(String(email))) {
      return res.status(400).json({ message: 'Format email tidak valid' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Kata sandi awal minimal 6 karakter' });
    }

    const hash = await bcrypt.hash(String(password), 10);
    try {
      const { rows } = await pool.query(
        `INSERT INTO users (full_name, title, position, email, password_hash, role, is_active, must_change_password)
         VALUES ($1, $2, $3, $4, $5, 'dosen', TRUE, TRUE)
         RETURNING *`,
        [
          String(full_name).trim(),
          title ? String(title).trim() : null,
          position ? String(position).trim() : 'Dosen',
          String(email).toLowerCase().trim(),
          hash,
        ]
      );
      res.status(201).json(publicUser(rows[0]));
    } catch (err) {
      if (err.code === '23505')
        return res.status(409).json({ message: 'Email sudah terdaftar' });
      throw err;
    }
  })
);

// PATCH /admin/users/:id/role  -> ubah role mahasiswa <-> dosen
app.patch(
  '/admin/users/:id/role',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const targetId = req.params.id;
    if (!UUID.test(targetId)) return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    if (targetId === req.userId) {
      return res.status(403).json({ message: 'Admin tidak dapat mengubah peran akunnya sendiri' });
    }

    const newRole = String(req.body?.role || '').trim().toLowerCase();
    if (!['mahasiswa', 'dosen'].includes(newRole)) {
      return res.status(400).json({ message: 'Role hanya boleh diubah menjadi mahasiswa atau dosen' });
    }

    const found = await pool.query('SELECT * FROM users WHERE id = $1', [targetId]);
    const target = found.rows[0];
    if (!target) return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    if (target.role === 'admin') {
      return res.status(403).json({ message: 'Peran akun admin tidak dapat diubah' });
    }

    const nextTitle =
      newRole === 'dosen'
        ? req.body.title !== undefined
          ? String(req.body.title || '').trim() || null
          : target.title
        : null;
    const nextPosition =
      newRole === 'dosen'
        ? req.body.position !== undefined
          ? String(req.body.position || '').trim() || 'Dosen'
          : target.position || 'Dosen'
        : null;

    const { rows } = await pool.query(
      `UPDATE users SET role = $2, title = $3, position = $4, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [targetId, newRole, nextTitle, nextPosition]
    );
    res.json(publicUser(rows[0]));
  })
);

// PATCH /admin/users/:id/status  -> aktifkan / nonaktifkan akun pengguna
app.patch(
  '/admin/users/:id/status',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const targetId = req.params.id;
    if (!UUID.test(targetId)) return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    if (targetId === req.userId) {
      return res.status(403).json({ message: 'Admin tidak dapat menonaktifkan akunnya sendiri' });
    }

    const { is_active } = req.body || {};
    if (typeof is_active !== 'boolean') {
      return res.status(400).json({ message: 'Field is_active harus berupa boolean (true/false)' });
    }

    const found = await pool.query('SELECT * FROM users WHERE id = $1', [targetId]);
    const target = found.rows[0];
    if (!target) return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    if (target.role === 'admin') {
      return res.status(403).json({ message: 'Status akun admin tidak dapat diubah' });
    }

    const { rows } = await pool.query(
      `UPDATE users SET is_active = $2, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [targetId, is_active]
    );
    res.json(publicUser(rows[0]));
  })
);

// PATCH /admin/users/:id  -> ubah informasi akun pengguna (nama, email, serta gelar/jabatan dosen)
app.patch(
  '/admin/users/:id',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const targetId = req.params.id;
    if (!UUID.test(targetId)) return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    if (targetId === req.userId) {
      return res.status(403).json({ message: 'Admin tidak dapat mengubah akunnya sendiri dari menu ini' });
    }

    const found = await pool.query('SELECT * FROM users WHERE id = $1', [targetId]);
    const target = found.rows[0];
    if (!target) return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    if (target.role === 'admin') {
      return res.status(403).json({ message: 'Informasi akun admin tidak dapat diubah' });
    }

    const { full_name, email, title, position } = req.body || {};
    const nextName = full_name !== undefined ? String(full_name).trim() : target.full_name;
    const nextEmail = email !== undefined ? String(email).toLowerCase().trim() : target.email;

    if (!nextName) {
      return res.status(400).json({ message: 'Nama lengkap wajib diisi' });
    }
    if (!nextEmail || !/^\S+@\S+\.\S+$/.test(nextEmail)) {
      return res.status(400).json({ message: 'Format email tidak valid' });
    }

    const nextTitle =
      target.role === 'dosen'
        ? title !== undefined
          ? String(title || '').trim() || null
          : target.title
        : null;
    const nextPosition =
      target.role === 'dosen'
        ? position !== undefined
          ? String(position || '').trim() || 'Dosen'
          : target.position || 'Dosen'
        : null;

    try {
      const { rows } = await pool.query(
        `UPDATE users SET full_name = $2, email = $3, title = $4, position = $5, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [targetId, nextName, nextEmail, nextTitle, nextPosition]
      );
      res.json(publicUser(rows[0]));
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ message: 'Email sudah terdaftar' });
      throw err;
    }
  })
);

// POST /admin/users/:id/reset-password  -> atur ulang kata sandi sementara pengguna
app.post(
  '/admin/users/:id/reset-password',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const targetId = req.params.id;
    if (!UUID.test(targetId)) return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    if (targetId === req.userId) {
      return res.status(403).json({ message: 'Admin tidak dapat mereset kata sandi akunnya sendiri dari menu ini' });
    }

    const found = await pool.query('SELECT * FROM users WHERE id = $1', [targetId]);
    const target = found.rows[0];
    if (!target) return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
    if (target.role === 'admin') {
      return res.status(403).json({ message: 'Kata sandi akun admin tidak dapat direset' });
    }

    const { new_password } = req.body || {};
    if (!new_password || String(new_password).length < 6) {
      return res.status(400).json({ message: 'Kata sandi sementara minimal 6 karakter' });
    }

    const hash = await bcrypt.hash(String(new_password), 10);
    const { rows } = await pool.query(
      `UPDATE users SET password_hash = $2, must_change_password = TRUE, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [targetId, hash]
    );
    res.json({ message: 'Kata sandi sementara berhasil diatur', user: publicUser(rows[0]) });
  })
);

// ---------- referensi jabatan, fakultas, dan mahasiswa ----------
app.get(
  '/students',
  requireUser,
  requireRole('dosen', 'admin'),
  wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT id, full_name, email, identity_number, study_program FROM users WHERE role = 'mahasiswa' AND is_active = TRUE ORDER BY full_name ASC`
    );
    res.json(rows);
  })
);

app.get(
  '/positions',
  requireUser,
  wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT id, name, is_active, created_at, updated_at FROM positions WHERE is_active = TRUE ORDER BY name ASC`
    );
    res.json(rows);
  })
);

app.get(
  '/faculties',
  requireUser,
  wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT id, code, name, is_active, created_at, updated_at FROM faculties WHERE is_active = TRUE ORDER BY name ASC`
    );
    res.json(rows);
  })
);

app.get(
  '/admin/positions',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT id, name, is_active, created_at, updated_at FROM positions ORDER BY name ASC`
    );
    res.json(rows);
  })
);

app.post(
  '/admin/positions',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Nama jabatan wajib diisi' });
    try {
      const { rows } = await pool.query(
        `INSERT INTO positions (name) VALUES ($1) RETURNING id, name, is_active, created_at, updated_at`,
        [name]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ message: 'Jabatan sudah terdaftar' });
      throw err;
    }
  })
);

app.patch(
  '/admin/positions/:id',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    if (!UUID.test(req.params.id)) return res.status(404).json({ message: 'Jabatan tidak ditemukan' });
    const name = req.body?.name !== undefined ? String(req.body.name).trim() : null;
    const is_active = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : null;
    if (name !== null && !name) return res.status(400).json({ message: 'Nama jabatan wajib diisi' });
    try {
      const { rows } = await pool.query(
        `UPDATE positions SET name = COALESCE($2, name), is_active = COALESCE($3, is_active), updated_at = NOW() WHERE id = $1 RETURNING id, name, is_active, created_at, updated_at`,
        [req.params.id, name, is_active]
      );
      if (!rows[0]) return res.status(404).json({ message: 'Jabatan tidak ditemukan' });
      res.json(rows[0]);
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ message: 'Jabatan sudah terdaftar' });
      throw err;
    }
  })
);

app.delete(
  '/admin/positions/:id',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    if (!UUID.test(req.params.id)) return res.status(404).json({ message: 'Jabatan tidak ditemukan' });
    const { rows } = await pool.query(`DELETE FROM positions WHERE id = $1 RETURNING id`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Jabatan tidak ditemukan' });
    res.json({ deleted: true });
  })
);

app.get(
  '/admin/faculties',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT id, code, name, is_active, created_at, updated_at FROM faculties ORDER BY name ASC`
    );
    res.json(rows);
  })
);

app.post(
  '/admin/faculties',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const name = String(req.body?.name || '').trim();
    if (!code || !name) return res.status(400).json({ message: 'Kode dan nama fakultas wajib diisi' });
    try {
      const { rows } = await pool.query(
        `INSERT INTO faculties (code, name) VALUES ($1, $2) RETURNING id, code, name, is_active, created_at, updated_at`,
        [code, name]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ message: 'Kode atau nama fakultas sudah terdaftar' });
      throw err;
    }
  })
);

app.patch(
  '/admin/faculties/:id',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    if (!UUID.test(req.params.id)) return res.status(404).json({ message: 'Fakultas tidak ditemukan' });
    const code = req.body?.code !== undefined ? String(req.body.code).trim().toUpperCase() : null;
    const name = req.body?.name !== undefined ? String(req.body.name).trim() : null;
    const is_active = req.body?.is_active !== undefined ? Boolean(req.body.is_active) : null;
    if ((code !== null && !code) || (name !== null && !name)) {
      return res.status(400).json({ message: 'Kode dan nama fakultas wajib diisi' });
    }
    try {
      const { rows } = await pool.query(
        `UPDATE faculties SET code = COALESCE($2, code), name = COALESCE($3, name), is_active = COALESCE($4, is_active), updated_at = NOW() WHERE id = $1 RETURNING id, code, name, is_active, created_at, updated_at`,
        [req.params.id, code, name, is_active]
      );
      if (!rows[0]) return res.status(404).json({ message: 'Fakultas tidak ditemukan' });
      res.json(rows[0]);
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ message: 'Kode atau nama fakultas sudah terdaftar' });
      throw err;
    }
  })
);

app.delete(
  '/admin/faculties/:id',
  requireUser,
  requireRole('admin'),
  wrap(async (req, res) => {
    if (!UUID.test(req.params.id)) return res.status(404).json({ message: 'Fakultas tidak ditemukan' });
    const { rows } = await pool.query(`DELETE FROM faculties WHERE id = $1 RETURNING id`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Fakultas tidak ditemukan' });
    res.json({ deleted: true });
  })
);

// ---------- routes internal (antar service, bukan untuk publik) ----------
// GET /internal/users/:id  -> profil & status aktif pengguna untuk Gateway / Service lain
app.get(
  '/internal/users/:id',
  requireInternal,
  wrap(async (req, res) => {
    if (!UUID.test(req.params.id)) return res.status(404).json({ message: 'User tidak ditemukan' });
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'User tidak ditemukan' });
    res.json(publicUser(rows[0]));
  })
);

// GET /internal/users/:id/signature -> gambar tanda tangan untuk Signing / QR & PDF Service
app.get(
  '/internal/users/:id/signature',
  requireInternal,
  wrap(async (req, res) => {
    if (!UUID.test(req.params.id)) return res.status(404).json({ message: 'User tidak ditemukan' });
    const { rows } = await pool.query('SELECT signature_path FROM users WHERE id = $1', [
      req.params.id,
    ]);
    if (!rows[0] || !rows[0].signature_path)
      return res.status(404).json({ message: 'Belum ada tanda tangan' });
    res.sendFile(path.join(UPLOAD_DIR, rows[0].signature_path));
  })
);

// ---------- error handler ----------
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      message: err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran gambar tanda tangan maksimal 2 MB' : err.message,
    });
  }
  if (/PNG atau JPG/.test(err.message))
    return res.status(400).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Terjadi kesalahan pada server' });
});

// ---------- start ----------
async function start() {
  try {
    await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    if (pool.isMock) {
      const adminEmail = (process.env.ADMIN_EMAIL || 'admin@sigma.ac.id').toLowerCase().trim();
      const adminName = (process.env.ADMIN_NAME || 'Administrator SIGMA').trim();
      const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
      const existing = await pool.query("SELECT id, email FROM users WHERE role = 'admin' LIMIT 1");
      if (!existing.rows[0]) {
        const hash = await bcrypt.hash(adminPassword, 10);
        await pool.query(
          `INSERT INTO users (full_name, title, position, email, password_hash, role, is_active, must_change_password)
           VALUES ($1, NULL, 'Administrator', $2, $3, 'admin', TRUE, FALSE)
           RETURNING id, full_name, email, role`,
          [adminName, adminEmail, hash]
        );
        console.log(`[auth-service] Mock DB admin seeded: ${adminEmail} / ${adminPassword}`);
      }
    }
    return await new Promise((resolve) => {
      const server = app.listen(PORT, '127.0.0.1', () => {
        console.log(`[auth-service] jalan di http://localhost:${PORT}`);
        resolve(server);
      });
    });
  } catch (err) {
    console.error('[auth-service] gagal konek / siapkan database:', err.message);
    console.error('Pastikan PostgreSQL jalan, auth_db sudah dibuat, dan .env benar.');
    process.exit(1);
  }
}

if (require.main === module) start();
module.exports = { app, start };
