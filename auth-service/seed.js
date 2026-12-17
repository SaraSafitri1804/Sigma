const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const pool = require('./db');

const ADMIN_NAME = (process.env.ADMIN_NAME || 'Administrator SIGMA').trim();
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@sigma.ac.id').toLowerCase().trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

async function seedAdmin() {
  try {
    // Pastikan skema dan migrasi kolom sudah terpasang.
    await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

    if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 6) {
      throw new Error('ADMIN_PASSWORD minimal 6 karakter.');
    }

    const existing = await pool.query('SELECT id, email, role, is_active FROM users WHERE email = $1', [ADMIN_EMAIL]);
    if (existing.rows[0]) {
      const u = existing.rows[0];
      console.log(`[seed] Akun dengan email ${ADMIN_EMAIL} sudah ada (role: ${u.role}, aktif: ${u.is_active}). Tidak ada perubahan.`);
      return;
    }

    const anyAdmin = await pool.query("SELECT id, email FROM users WHERE role = 'admin' LIMIT 1");
    if (anyAdmin.rows[0]) {
      console.log(`[seed] Akun admin sudah ada (${anyAdmin.rows[0].email}). Melewati pembuatan admin baru.`);
      return;
    }

    const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (full_name, title, position, email, password_hash, role, is_active, must_change_password)
       VALUES ($1, NULL, 'Administrator', $2, $3, 'admin', TRUE, FALSE)
       RETURNING id, full_name, email, role`,
      [ADMIN_NAME, ADMIN_EMAIL, hash]
    );
    console.log(`[seed] Akun admin pertama berhasil dibuat: ${rows[0].email} (role: ${rows[0].role})`);
    if (!process.env.ADMIN_PASSWORD) {
      console.log('[seed] Catatan: menggunakan ADMIN_PASSWORD default lokal. Disarankan mengisi ADMIN_PASSWORD di file .env.');
    }
  } finally {
    await pool.end();
  }
}

seedAdmin().catch((err) => {
  console.error('[seed] Gagal membuat akun admin:', err.message);
  process.exit(1);
});
