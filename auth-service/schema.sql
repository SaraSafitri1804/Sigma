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

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='identity_number') THEN
    ALTER TABLE users ADD COLUMN identity_number VARCHAR(60);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='faculty') THEN
    ALTER TABLE users ADD COLUMN faculty VARCHAR(150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='study_program') THEN
    ALTER TABLE users ADD COLUMN study_program VARCHAR(150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='semester') THEN
    ALTER TABLE users ADD COLUMN semester VARCHAR(20);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='whatsapp') THEN
    ALTER TABLE users ADD COLUMN whatsapp VARCHAR(30);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='avatar_path') THEN
    ALTER TABLE users ADD COLUMN avatar_path TEXT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_role_active ON users(role, is_active);

CREATE TABLE IF NOT EXISTS positions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(150) NOT NULL UNIQUE,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS faculties (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code       VARCHAR(30) NOT NULL UNIQUE,
  name       VARCHAR(200) NOT NULL UNIQUE,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO positions (name) VALUES
  ('Dosen'),
  ('Kaprodi'),
  ('Sekretaris Prodi'),
  ('Dekan'),
  ('Wakil Dekan')
ON CONFLICT (name) DO NOTHING;

INSERT INTO faculties (code, name) VALUES
  ('FT', 'Fakultas Teknik'),
  ('FIK', 'Fakultas Ilmu Komputer'),
  ('FEB', 'Fakultas Ekonomi dan Bisnis'),
  ('FH', 'Fakultas Hukum'),
  ('FKIP', 'Fakultas Keguruan dan Ilmu Pendidikan')
ON CONFLICT (code) DO NOTHING;
