-- Jalankan pada koneksi ke database "auth_db".
-- (File yang sama juga dijalankan otomatis dan idempoten oleh Auth Service saat start.)
CREATE TABLE IF NOT EXISTS users (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name            VARCHAR(150) NOT NULL,
  title                VARCHAR(100),             -- gelar, mis. "S.Kom., M.T.I."
  position             VARCHAR(150),             -- jabatan, mis. "Kaprodi", "Dosen"
  email                VARCHAR(150) NOT NULL UNIQUE,
  password_hash        TEXT NOT NULL,
  role                 VARCHAR(20) NOT NULL DEFAULT 'mahasiswa' CHECK (role IN ('mahasiswa', 'dosen', 'admin')),
  is_active            BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  signature_path       TEXT,                     -- file gambar tanda tangan (khusus dosen)
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migrasi aman untuk database lama yang belum memiliki kolom role / is_active / must_change_password.
-- Akun lama pada prototipe sebelumnya merupakan penanda tangan, sehingga default migrasi diberi role 'dosen'
-- agar data tanda tangan lama tetap dapat diakses, kemudian default kolom diubah ke 'mahasiswa'.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role'
  ) THEN
    ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'dosen';
    ALTER TABLE users ALTER COLUMN role SET DEFAULT 'mahasiswa';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'is_active'
  ) THEN
    ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'must_change_password'
  ) THEN
    ALTER TABLE users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_role_check' AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('mahasiswa', 'dosen', 'admin'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_role_active ON users(role, is_active);
