-- Jalankan pada koneksi ke database "signing_db".
-- (File yang sama juga dijalankan otomatis dan idempoten oleh Signing Service saat start.)
CREATE TABLE IF NOT EXISTS signatures (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id      UUID NOT NULL,               -- id dokumen di document_db
  requester_id     UUID,                        -- id mahasiswa pengaju di auth_db (null untuk upload langsung lama)
  signer_id        UUID NOT NULL,               -- id dosen penanda tangan di auth_db
  token            VARCHAR(64) NOT NULL UNIQUE, -- isi QR: https://domain/verify/{token}
  status           VARCHAR(10) NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'revoked')),
  -- salinan data saat ditandatangani (supaya verifikasi tidak bergantung service lain)
  doc_name         VARCHAR(255) NOT NULL,
  doc_type         VARCHAR(100),
  additional_info  TEXT,
  field_of_study   VARCHAR(150),
  original_format  VARCHAR(10),
  page_count       INT NOT NULL DEFAULT 1,
  signer_name      VARCHAR(200) NOT NULL,
  signer_position  VARCHAR(150),
  label            VARCHAR(150),
  qr_page          INT NOT NULL DEFAULT 1,
  qr_x             REAL NOT NULL,
  qr_y             REAL NOT NULL,
  sig_x            REAL,
  sig_y            REAL,
  sig_width        REAL,
  signed_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at       TIMESTAMPTZ,
  revoke_reason    TEXT
);

-- Migrasi aman untuk kolom requester_id, sig_x, sig_y pada tabel signatures lama.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='signatures' AND column_name='requester_id') THEN
    ALTER TABLE signatures ADD COLUMN requester_id UUID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='signatures' AND column_name='sig_x') THEN
    ALTER TABLE signatures ADD COLUMN sig_x REAL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='signatures' AND column_name='sig_y') THEN
    ALTER TABLE signatures ADD COLUMN sig_y REAL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='signatures' AND column_name='sig_width') THEN
    ALTER TABLE signatures ADD COLUMN sig_width REAL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_signatures_signer ON signatures(signer_id, signed_at DESC);
CREATE INDEX IF NOT EXISTS idx_signatures_requester ON signatures(requester_id);

CREATE TABLE IF NOT EXISTS signing_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id       UUID NOT NULL UNIQUE,       -- satu dokumen diajukan ke satu dosen tujuan
  requester_id      UUID NOT NULL,              -- id mahasiswa pengaju
  requester_name    VARCHAR(200) NOT NULL,
  lecturer_id       UUID NOT NULL,              -- id dosen tujuan
  lecturer_name     VARCHAR(200) NOT NULL,
  lecturer_position VARCHAR(150),
  doc_name          VARCHAR(255) NOT NULL,
  doc_type          VARCHAR(100),
  additional_info   TEXT,
  field_of_study    VARCHAR(150),
  original_format   VARCHAR(10),
  page_count        INT NOT NULL DEFAULT 1,
  status            VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'signed', 'rejected', 'revoked')),
  rejection_reason  TEXT,
  signature_id      UUID REFERENCES signatures(id) ON DELETE SET NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_signing_requests_lecturer ON signing_requests(lecturer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_signing_requests_requester ON signing_requests(requester_id, created_at DESC);

CREATE TABLE IF NOT EXISTS signed_files (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  signature_id UUID NOT NULL REFERENCES signatures(id) ON DELETE CASCADE,
  format       VARCHAR(10) NOT NULL CHECK (format IN ('pdf', 'png', 'pngzip', 'docx', 'zip')),
  page         INT,                              -- hanya untuk format png
  file_path    TEXT NOT NULL,
  file_hash    CHAR(64) NOT NULL,                -- SHA-256 file hasil
  size_bytes   BIGINT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_signed_files_sig ON signed_files(signature_id);
CREATE INDEX IF NOT EXISTS idx_signed_files_hash ON signed_files(file_hash);
