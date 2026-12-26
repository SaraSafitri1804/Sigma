-- Jalankan pada koneksi ke database "document_db".
-- (File yang sama juga dijalankan otomatis dan idempoten oleh Document Service saat start.)
CREATE TABLE IF NOT EXISTS documents (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id           UUID NOT NULL,              -- id mahasiswa (atau user lama) di auth_db
  target_lecturer_id UUID,                       -- id dosen tujuan di auth_db (1 dokumen = 1 dosen)
  student_name       VARCHAR(200),
  lecturer_name      VARCHAR(200),
  lecturer_position  VARCHAR(150),
  name               VARCHAR(255) NOT NULL,
  type               VARCHAR(100),
  additional_info    TEXT,
  field_of_study     VARCHAR(150),
  original_format    VARCHAR(10) NOT NULL,       -- pdf, docx, xlsx, pptx, png, ...
  original_filename  VARCHAR(255),
  original_path      TEXT NOT NULL,
  pdf_path           TEXT NOT NULL,              -- PDF hasil konversi (atau file asli bila sudah PDF)
  page_count         INT  NOT NULL,
  file_hash          CHAR(64) NOT NULL,          -- SHA-256 file asli
  status             VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'signed', 'rejected', 'revoked')),
  rejection_reason   TEXT,
  signature_id       UUID,                       -- id di signing_db.signatures bila sudah ditandatangani
  verify_token       VARCHAR(64),                -- salinan token QR agar UI mahasiswa/admin bisa menautkan verifikasi
  processed_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migrasi aman untuk database lama tanpa menghapus baris yang sudah ada.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documents' AND column_name='target_lecturer_id') THEN
    ALTER TABLE documents ADD COLUMN target_lecturer_id UUID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documents' AND column_name='student_name') THEN
    ALTER TABLE documents ADD COLUMN student_name VARCHAR(200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documents' AND column_name='lecturer_name') THEN
    ALTER TABLE documents ADD COLUMN lecturer_name VARCHAR(200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documents' AND column_name='lecturer_position') THEN
    ALTER TABLE documents ADD COLUMN lecturer_position VARCHAR(150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documents' AND column_name='status') THEN
    ALTER TABLE documents ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'pending';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documents' AND column_name='rejection_reason') THEN
    ALTER TABLE documents ADD COLUMN rejection_reason TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documents' AND column_name='signature_id') THEN
    ALTER TABLE documents ADD COLUMN signature_id UUID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documents' AND column_name='verify_token') THEN
    ALTER TABLE documents ADD COLUMN verify_token VARCHAR(64);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='documents' AND column_name='processed_at') THEN
    ALTER TABLE documents ADD COLUMN processed_at TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='documents_status_check' AND conrelid='documents'::regclass) THEN
    ALTER TABLE documents ADD CONSTRAINT documents_status_check CHECK (status IN ('pending', 'approved', 'signed', 'rejected', 'revoked'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);
CREATE INDEX IF NOT EXISTS idx_documents_target_lecturer ON documents(target_lecturer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(status);

CREATE TABLE IF NOT EXISTS letters (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id        UUID NOT NULL,
  sender_name      VARCHAR(200) NOT NULL,
  sender_position  VARCHAR(150),
  destination_type VARCHAR(20) NOT NULL CHECK (destination_type IN ('mahasiswa', 'fakultas')),
  recipient_id     UUID,
  recipient_name   VARCHAR(200) NOT NULL,
  letter_type      VARCHAR(100) NOT NULL DEFAULT 'Surat Pemberitahuan',
  title            VARCHAR(255) NOT NULL,
  summary          TEXT,
  attachment_name  VARCHAR(255),
  attachment_path  TEXT,
  attachment_mime  VARCHAR(100),
  status           VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('draft', 'pending', 'reviewing', 'completed', 'rejected', 'cancelled')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='attachment_name') THEN
    ALTER TABLE letters ADD COLUMN attachment_name VARCHAR(255);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='attachment_path') THEN
    ALTER TABLE letters ADD COLUMN attachment_path TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='attachment_mime') THEN
    ALTER TABLE letters ADD COLUMN attachment_mime VARCHAR(100);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='document_id') THEN
    ALTER TABLE letters ADD COLUMN document_id UUID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='signature_id') THEN
    ALTER TABLE letters ADD COLUMN signature_id UUID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='verify_token') THEN
    ALTER TABLE letters ADD COLUMN verify_token VARCHAR(64);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='file_hash') THEN
    ALTER TABLE letters ADD COLUMN file_hash CHAR(64);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='recipient_nim') THEN
    ALTER TABLE letters ADD COLUMN recipient_nim VARCHAR(60);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='recipient_prodi') THEN
    ALTER TABLE letters ADD COLUMN recipient_prodi VARCHAR(150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='recipient_email') THEN
    ALTER TABLE letters ADD COLUMN recipient_email VARCHAR(150);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='letters' AND column_name='sent_at') THEN
    ALTER TABLE letters ADD COLUMN sent_at TIMESTAMPTZ;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname='letters_destination_type_check' AND conrelid='letters'::regclass) THEN
    ALTER TABLE letters DROP CONSTRAINT letters_destination_type_check;
  END IF;
  ALTER TABLE letters ADD CONSTRAINT letters_destination_type_check CHECK (destination_type IN ('mahasiswa', 'fakultas', 'dekan', 'eksternal'));
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname='letters_status_check' AND conrelid='letters'::regclass) THEN
    ALTER TABLE letters DROP CONSTRAINT letters_status_check;
  END IF;
  ALTER TABLE letters ADD CONSTRAINT letters_status_check CHECK (status IN ('draft', 'pending', 'reviewing', 'completed', 'rejected', 'cancelled', 'Draft', 'Menunggu Tanda Tangan', 'Sudah Ditandatangani', 'Terkirim', 'Dibaca', 'Dibatalkan'));
END $$;

CREATE INDEX IF NOT EXISTS idx_letters_sender ON letters(sender_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_letters_recipient ON letters(recipient_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID,
  target_role VARCHAR(20),
  category    VARCHAR(30) NOT NULL DEFAULT 'academic',
  title       VARCHAR(200) NOT NULL,
  detail      TEXT NOT NULL,
  link        VARCHAR(255),
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS pengajuan_surat (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mahasiswa_id       UUID NOT NULL,
  mahasiswa_nama     VARCHAR(200) NOT NULL,
  mahasiswa_nim      VARCHAR(60),
  mahasiswa_prodi    VARCHAR(150),
  mahasiswa_email    VARCHAR(150) NOT NULL,
  target_lecturer_id UUID NOT NULL,
  lecturer_name      VARCHAR(200),
  lecturer_position  VARCHAR(150),
  jenis_surat        VARCHAR(100) NOT NULL DEFAULT 'Surat Pengantar Magang',
  jenis_pengajuan    VARCHAR(20) NOT NULL CHECK (jenis_pengajuan IN ('individu', 'kelompok')),
  nama_instansi      VARCHAR(255) NOT NULL,
  nama_penerima      VARCHAR(200) NOT NULL,
  jabatan_penerima   VARCHAR(150) NOT NULL,
  tanggal_mulai      DATE NOT NULL,
  tanggal_selesai    DATE NOT NULL,
  status             VARCHAR(40) NOT NULL DEFAULT 'Menunggu Persetujuan'
                     CHECK (status IN ('Menunggu Persetujuan', 'Diproses Dosen', 'Surat Sedang Dibuat', 'Surat Telah Diterbitkan', 'Ditolak')),
  alasan_penolakan   TEXT,
  document_id        UUID,
  signature_id       UUID,
  verify_token       VARCHAR(64),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS anggota_pengajuan (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pengajuan_id  UUID NOT NULL REFERENCES pengajuan_surat(id) ON DELETE CASCADE,
  nama          VARCHAR(200) NOT NULL,
  nim           VARCHAR(60) NOT NULL,
  program_studi VARCHAR(150) NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pengajuan_mahasiswa ON pengajuan_surat(mahasiswa_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pengajuan_lecturer ON pengajuan_surat(target_lecturer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_anggota_pengajuan ON anggota_pengajuan(pengajuan_id);
