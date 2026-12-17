-- Jalankan pada koneksi ke database "document_db".
-- (File yang sama juga dijalankan otomatis dan idempoten oleh Document Service saat start.)
CREATE TABLE IF NOT EXISTS documents (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id           UUID NOT NULL,
  target_lecturer_id UUID,
  student_name       VARCHAR(200),
  lecturer_name      VARCHAR(200),
  lecturer_position  VARCHAR(150),
  name               VARCHAR(255) NOT NULL,
  type               VARCHAR(100),
  additional_info    TEXT,
  field_of_study     VARCHAR(150),
  original_format    VARCHAR(10) NOT NULL,
  original_filename  VARCHAR(255),
  original_path      TEXT NOT NULL,
  pdf_path           TEXT NOT NULL,
  page_count         INT  NOT NULL,
  file_hash          CHAR(64) NOT NULL,
  status             VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'signed', 'rejected', 'revoked')),
  rejection_reason   TEXT,
  signature_id       UUID,
  verify_token       VARCHAR(64),
  processed_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
