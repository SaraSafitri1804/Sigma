const crypto = require('crypto');

/**
 * In-memory PostgreSQL Pool mock for AI Studio runtime (when PostgreSQL is not provisioned).
 * Supports all queries used across auth-service, document-service, and signing-service.
 */
function createMockPool(dbName) {
  const nowInit = new Date().toISOString();
  const state = {
    users: [],
    positions: [
      { id: crypto.randomUUID(), name: 'Dosen', is_active: true, created_at: nowInit, updated_at: nowInit },
      { id: crypto.randomUUID(), name: 'Kaprodi', is_active: true, created_at: nowInit, updated_at: nowInit },
      { id: crypto.randomUUID(), name: 'Sekretaris Prodi', is_active: true, created_at: nowInit, updated_at: nowInit },
      { id: crypto.randomUUID(), name: 'Dekan', is_active: true, created_at: nowInit, updated_at: nowInit },
      { id: crypto.randomUUID(), name: 'Wakil Dekan', is_active: true, created_at: nowInit, updated_at: nowInit },
    ],
    faculties: [
      { id: crypto.randomUUID(), code: 'FT', name: 'Fakultas Teknik', is_active: true, created_at: nowInit, updated_at: nowInit },
      { id: crypto.randomUUID(), code: 'FIK', name: 'Fakultas Ilmu Komputer', is_active: true, created_at: nowInit, updated_at: nowInit },
      { id: crypto.randomUUID(), code: 'FEB', name: 'Fakultas Ekonomi dan Bisnis', is_active: true, created_at: nowInit, updated_at: nowInit },
      { id: crypto.randomUUID(), code: 'FH', name: 'Fakultas Hukum', is_active: true, created_at: nowInit, updated_at: nowInit },
      { id: crypto.randomUUID(), code: 'FKIP', name: 'Fakultas Keguruan dan Ilmu Pendidikan', is_active: true, created_at: nowInit, updated_at: nowInit },
    ],
    documents: [],
    letters: [],
    notifications: [],
    pengajuan_surat: [],
    anggota_pengajuan: [],
    signatures: [],
    signing_requests: [],
    signed_files: [],
  };

  function cloneRow(r) {
    return r ? { ...r } : r;
  }

  function snapshot() {
    return {
      users: state.users.map(cloneRow),
      positions: state.positions.map(cloneRow),
      faculties: state.faculties.map(cloneRow),
      documents: state.documents.map(cloneRow),
      letters: state.letters.map(cloneRow),
      notifications: state.notifications.map(cloneRow),
      pengajuan_surat: state.pengajuan_surat.map(cloneRow),
      anggota_pengajuan: state.anggota_pengajuan.map(cloneRow),
      signatures: state.signatures.map(cloneRow),
      signing_requests: state.signing_requests.map(cloneRow),
      signed_files: state.signed_files.map(cloneRow),
    };
  }

  function restore(snap) {
    state.users = snap.users;
    state.positions = snap.positions;
    state.faculties = snap.faculties;
    state.documents = snap.documents;
    state.letters = snap.letters;
    state.notifications = snap.notifications;
    state.pengajuan_surat = snap.pengajuan_surat;
    state.anggota_pengajuan = snap.anggota_pengajuan;
    state.signatures = snap.signatures;
    state.signing_requests = snap.signing_requests;
    state.signed_files = snap.signed_files;
  }

  function runQuery(sql, params = []) {
    const q = sql.replace(/\s+/g, ' ').trim();

    // Transaction statements
    if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(q)) {
      return { rows: [], rowCount: 0 };
    }

    // Schema / DDL statements
    if (/^(CREATE|ALTER|DO \$\$|--)/i.test(q) || q.includes('CREATE TABLE IF NOT EXISTS')) {
      return { rows: [], rowCount: 0 };
    }

    // ======================== USERS ========================
    if (/FROM users\b/i.test(q) || /INTO users\b/i.test(q) || /^UPDATE users\b/i.test(q)) {
      if (/^INSERT INTO users\b/i.test(q)) {
        const now = new Date().toISOString();
        let row;
        if (q.includes("'mahasiswa'")) {
          // INSERT INTO users (full_name, title, position, email, password_hash, role, is_active, must_change_password, signature_path) VALUES ($1, NULL, NULL, $2, $3, 'mahasiswa', TRUE, FALSE, NULL)
          const [full_name, email, password_hash] = params;
          if (state.users.some((u) => u.email === email)) {
            const err = new Error('duplicate key value violates unique constraint "users_email_key"');
            err.code = '23505';
            throw err;
          }
          row = {
            id: crypto.randomUUID(),
            full_name,
            title: null,
            position: null,
            email,
            password_hash,
            role: 'mahasiswa',
            is_active: true,
            must_change_password: false,
            signature_path: null,
            created_at: now,
            updated_at: now,
          };
        } else if (q.includes("'dosen'")) {
          // INSERT INTO users (full_name, title, position, email, password_hash, role, is_active, must_change_password) VALUES ($1, $2, $3, $4, $5, 'dosen', TRUE, TRUE)
          const [full_name, title, position, email, password_hash] = params;
          if (state.users.some((u) => u.email === email)) {
            const err = new Error('duplicate key value violates unique constraint "users_email_key"');
            err.code = '23505';
            throw err;
          }
          row = {
            id: crypto.randomUUID(),
            full_name,
            title: title ?? null,
            position: position ?? 'Dosen',
            email,
            password_hash,
            role: 'dosen',
            is_active: true,
            must_change_password: true,
            signature_path: null,
            created_at: now,
            updated_at: now,
          };
        } else {
          // seed admin: VALUES ($1, NULL, 'Administrator', $2, $3, 'admin', TRUE, FALSE)
          const [full_name, email, password_hash] = params;
          if (state.users.some((u) => u.email === email)) {
            const err = new Error('duplicate key value violates unique constraint "users_email_key"');
            err.code = '23505';
            throw err;
          }
          row = {
            id: crypto.randomUUID(),
            full_name,
            title: null,
            position: 'Administrator',
            email,
            password_hash,
            role: 'admin',
            is_active: true,
            must_change_password: false,
            signature_path: null,
            created_at: now,
            updated_at: now,
          };
        }
        state.users.push(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }

      if (/^SELECT \* FROM users WHERE email = \$1/i.test(q) || /^SELECT id, email.*FROM users WHERE email = \$1/i.test(q)) {
        const found = state.users.find((u) => u.email === params[0]);
        return { rows: found ? [cloneRow(found)] : [], rowCount: found ? 1 : 0 };
      }

      if (/^SELECT id, email FROM users WHERE role = 'admin' LIMIT 1/i.test(q)) {
        const found = state.users.find((u) => u.role === 'admin');
        return { rows: found ? [cloneRow(found)] : [], rowCount: found ? 1 : 0 };
      }

      if (/^SELECT (\*|signature_path|avatar_path) FROM users WHERE id = \$1/i.test(q)) {
        const found = state.users.find((u) => u.id === params[0]);
        return { rows: found ? [cloneRow(found)] : [], rowCount: found ? 1 : 0 };
      }

      if (/WHERE role = 'dosen' AND is_active = TRUE/i.test(q)) {
        const rows = state.users
          .filter((u) => u.role === 'dosen' && u.is_active)
          .sort((a, b) => a.full_name.localeCompare(b.full_name))
          .map((u) => ({
            id: u.id,
            full_name: u.full_name,
            title: u.title,
            position: u.position,
            email: u.email,
            has_signature: !!u.signature_path,
          }));
        return { rows, rowCount: rows.length };
      }

      if (/WHERE role = 'mahasiswa' AND is_active = TRUE/i.test(q)) {
        const rows = state.users
          .filter((u) => u.role === 'mahasiswa' && u.is_active)
          .sort((a, b) => a.full_name.localeCompare(b.full_name))
          .map((u) => ({
            id: u.id,
            full_name: u.full_name,
            email: u.email,
            identity_number: u.identity_number || null,
            study_program: u.study_program || null,
          }));
        return { rows, rowCount: rows.length };
      }

      if (/^SELECT \* FROM users/i.test(q)) {
        let rows = [...state.users];
        let pIdx = 0;
        if (/role = \$\d+/i.test(q)) {
          const rVal = params[pIdx++];
          rows = rows.filter((u) => u.role === rVal);
        }
        if (/LOWER\(full_name\) LIKE \$\d+/i.test(q)) {
          const needle = String(params[pIdx++] || '').replace(/%/g, '').toLowerCase();
          rows = rows.filter(
            (u) => u.full_name.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle)
          );
        }
        rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        return { rows: rows.map(cloneRow), rowCount: rows.length };
      }

      if (/^UPDATE users SET/i.test(q)) {
        const target = state.users.find((u) => u.id === params[0]);
        if (!target) return { rows: [], rowCount: 0 };
        const now = new Date().toISOString();
        if (q.includes('signature_path = $2')) {
          target.signature_path = params[1];
        } else if (q.includes('avatar_path = $2')) {
          target.avatar_path = params[1];
        } else if (q.includes('password_hash = $2')) {
          target.password_hash = params[1];
          target.must_change_password = q.includes('must_change_password = TRUE');
        } else if (q.includes('full_name = $2, email = $3')) {
          const nextEmail = params[2];
          if (state.users.some((u) => u.id !== target.id && u.email === nextEmail)) {
            const err = new Error('duplicate key value violates unique constraint "users_email_key"');
            err.code = '23505';
            throw err;
          }
          target.full_name = params[1];
          target.email = nextEmail;
          target.title = params[3];
          target.position = params[4];
        } else if (q.includes('role = $2')) {
          target.role = params[1];
          target.title = params[2];
          target.position = params[3];
        } else if (q.includes('is_active = $2')) {
          target.is_active = params[1];
        } else if (q.includes('identity_number = COALESCE($5, identity_number)')) {
          if (params[1] !== null && params[1] !== undefined) target.full_name = params[1];
          if (params[2] !== null && params[2] !== undefined) target.title = params[2];
          if (params[3] !== null && params[3] !== undefined) target.position = params[3];
          if (params[4] !== null && params[4] !== undefined) target.identity_number = params[4];
          if (params[5] !== null && params[5] !== undefined) target.faculty = params[5];
          if (params[6] !== null && params[6] !== undefined) target.study_program = params[6];
          if (params[7] !== null && params[7] !== undefined) target.semester = params[7];
          if (params[8] !== null && params[8] !== undefined) target.whatsapp = params[8];
        } else if (q.includes('identity_number = COALESCE($2, identity_number)')) {
          if (params[1] !== null && params[1] !== undefined) target.identity_number = params[1];
          if (params[2] !== null && params[2] !== undefined) target.faculty = params[2];
          if (params[3] !== null && params[3] !== undefined) target.study_program = params[3];
          if (params[4] !== null && params[4] !== undefined) target.whatsapp = params[4];
        } else if (q.includes('identity_number = COALESCE($3, identity_number)')) {
          if (params[1] !== null && params[1] !== undefined) target.full_name = params[1];
          if (params[2] !== null && params[2] !== undefined) target.identity_number = params[2];
          if (params[3] !== null && params[3] !== undefined) target.faculty = params[3];
          if (params[4] !== null && params[4] !== undefined) target.study_program = params[4];
          if (params[5] !== null && params[5] !== undefined) target.semester = params[5];
          if (params[6] !== null && params[6] !== undefined) target.whatsapp = params[6];
        } else if (q.includes('title = COALESCE($3, title)')) {
          if (params[1] !== null && params[1] !== undefined) target.full_name = params[1];
          if (params[2] !== null && params[2] !== undefined) target.title = params[2];
          if (params[3] !== null && params[3] !== undefined) target.position = params[3];
        } else if (q.includes('full_name = COALESCE($2, full_name)')) {
          if (params[1] !== null && params[1] !== undefined) target.full_name = params[1];
        }
        target.updated_at = now;
        return { rows: [cloneRow(target)], rowCount: 1 };
      }
    }

    // ======================== DOCUMENTS ========================
    if (/FROM documents\b/i.test(q) || /INTO documents\b/i.test(q) || /^UPDATE documents\b/i.test(q)) {
      if (/^INSERT INTO documents\b/i.test(q)) {
        const now = new Date().toISOString();
        let row;
        if (q.includes('student_name')) {
          // 16 params, status 'pending'
          const [
            id, owner_id, target_lecturer_id, student_name, lecturer_name, lecturer_position,
            name, type, additional_info, field_of_study,
            original_format, original_filename, original_path, pdf_path, page_count, file_hash,
          ] = params;
          row = {
            id, owner_id, target_lecturer_id, student_name, lecturer_name, lecturer_position,
            name, type, additional_info, field_of_study,
            original_format, original_filename, original_path, pdf_path, page_count, file_hash,
            status: 'pending',
            rejection_reason: null,
            signature_id: null,
            verify_token: null,
            processed_at: null,
            created_at: now,
            updated_at: now,
          };
        } else {
          // 13 params, status 'approved'
          const [
            id, owner_id, target_lecturer_id, name, type, additional_info, field_of_study,
            original_format, original_filename, original_path, pdf_path, page_count, file_hash,
          ] = params;
          row = {
            id, owner_id, target_lecturer_id,
            student_name: null, lecturer_name: null, lecturer_position: null,
            name, type, additional_info, field_of_study,
            original_format, original_filename, original_path, pdf_path, page_count, file_hash,
            status: 'approved',
            rejection_reason: null,
            signature_id: null,
            verify_token: null,
            processed_at: null,
            created_at: now,
            updated_at: now,
          };
        }
        state.documents.push(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }

      if (/^DELETE FROM documents WHERE id = \$1/i.test(q)) {
        const idx = state.documents.findIndex((d) => d.id === params[0]);
        if (idx >= 0) state.documents.splice(idx, 1);
        return { rows: [], rowCount: idx >= 0 ? 1 : 0 };
      }

      if (/^SELECT \* FROM documents WHERE id = \$1/i.test(q)) {
        const found = state.documents.find((d) => d.id === params[0]);
        return { rows: found ? [cloneRow(found)] : [], rowCount: found ? 1 : 0 };
      }

      if (/^SELECT \* FROM documents WHERE owner_id = \$1 OR target_lecturer_id = \$1/i.test(q)) {
        const rows = state.documents
          .filter((d) => d.owner_id === params[0] || d.target_lecturer_id === params[0])
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map(cloneRow);
        return { rows, rowCount: rows.length };
      }

      if (/^SELECT \* FROM documents WHERE owner_id = \$1/i.test(q)) {
        const rows = state.documents
          .filter((d) => d.owner_id === params[0])
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map(cloneRow);
        return { rows, rowCount: rows.length };
      }

      if (/^SELECT \* FROM documents ORDER BY created_at DESC/i.test(q)) {
        const rows = [...state.documents]
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map(cloneRow);
        return { rows, rowCount: rows.length };
      }

      if (/^UPDATE documents SET/i.test(q)) {
        const doc = state.documents.find((d) => d.id === params[0]);
        if (!doc) return { rows: [], rowCount: 0 };
        const now = new Date().toISOString();
        if (q.includes('status = $2')) {
          const [, status, rejection_reason, signature_id, verify_token] = params;
          doc.status = status;
          if (rejection_reason !== null && rejection_reason !== undefined) doc.rejection_reason = rejection_reason;
          if (signature_id !== null && signature_id !== undefined) doc.signature_id = signature_id;
          if (verify_token !== null && verify_token !== undefined) doc.verify_token = verify_token;
          doc.processed_at = now;
        } else {
          const [, name, type, additional_info, field_of_study] = params;
          if (name !== null && name !== undefined) doc.name = name;
          if (type !== null && type !== undefined) doc.type = type;
          if (additional_info !== null && additional_info !== undefined) doc.additional_info = additional_info;
          if (field_of_study !== null && field_of_study !== undefined) doc.field_of_study = field_of_study;
        }
        doc.updated_at = now;
        return { rows: [cloneRow(doc)], rowCount: 1 };
      }
    }

    // ======================== SIGNING REQUESTS ========================
    if (/FROM signing_requests\b/i.test(q) || /INTO signing_requests\b/i.test(q) || /^UPDATE signing_requests\b/i.test(q)) {
      if (/^INSERT INTO signing_requests\b/i.test(q)) {
        const [
          document_id, requester_id, requester_name, lecturer_id, lecturer_name,
          lecturer_position, doc_name, doc_type, additional_info,
          field_of_study, original_format, page_count,
        ] = params;
        const row = {
          id: crypto.randomUUID(),
          document_id, requester_id, requester_name, lecturer_id, lecturer_name,
          lecturer_position, doc_name, doc_type, additional_info,
          field_of_study, original_format, page_count,
          status: 'pending',
          rejection_reason: null,
          signature_id: null,
          created_at: new Date().toISOString(),
          processed_at: null,
        };
        state.signing_requests.push(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }

      if (/^SELECT \* FROM signing_requests WHERE lecturer_id = \$1/i.test(q)) {
        const rows = state.signing_requests
          .filter((r) => r.lecturer_id === params[0])
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map(cloneRow);
        return { rows, rowCount: rows.length };
      }

      if (/^SELECT \* FROM signing_requests WHERE id = \$1/i.test(q)) {
        const found = state.signing_requests.find((r) => r.id === params[0]);
        return { rows: found ? [cloneRow(found)] : [], rowCount: found ? 1 : 0 };
      }

      if (/^SELECT \* FROM signing_requests WHERE document_id = \$1/i.test(q)) {
        const found = state.signing_requests.find((r) => r.document_id === params[0]);
        return { rows: found ? [cloneRow(found)] : [], rowCount: found ? 1 : 0 };
      }

      if (/^UPDATE signing_requests SET/i.test(q)) {
        const now = new Date().toISOString();
        if (q.includes('WHERE signature_id = $1')) {
          const updated = [];
          for (const r of state.signing_requests) {
            if (r.signature_id === params[0]) {
              r.status = 'revoked';
              r.processed_at = now;
              updated.push(cloneRow(r));
            }
          }
          return { rows: updated, rowCount: updated.length };
        }
        const r = state.signing_requests.find((x) => x.id === params[0]);
        if (!r) return { rows: [], rowCount: 0 };
        if (q.includes("status = 'approved'")) {
          r.status = 'approved';
        } else if (q.includes("status = 'rejected'")) {
          r.status = 'rejected';
          r.rejection_reason = params[1];
        } else if (q.includes("status = 'signed'")) {
          r.status = 'signed';
          r.signature_id = params[1];
        }
        r.processed_at = now;
        return { rows: [cloneRow(r)], rowCount: 1 };
      }
    }

    // ======================== SIGNATURES ========================
    if (/FROM signatures\b/i.test(q) || /INTO signatures\b/i.test(q) || /^UPDATE signatures\b/i.test(q)) {
      if (/^INSERT INTO signatures\b/i.test(q)) {
        const [
          id, document_id, requester_id, signer_id, token, doc_name, doc_type,
          additional_info, field_of_study, original_format, page_count,
          signer_name, signer_position, label, qr_page, qr_x, qr_y, signed_at,
          sig_x, sig_y, sig_width,
        ] = params;
        const row = {
          id, document_id, requester_id, signer_id, token,
          status: 'valid',
          doc_name, doc_type, additional_info, field_of_study,
          original_format, page_count, signer_name, signer_position,
          label, qr_page, qr_x, qr_y,
          sig_x: sig_x ?? qr_x,
          sig_y: sig_y ?? qr_y,
          sig_width: sig_width ?? null,
          signed_at: signed_at instanceof Date ? signed_at.toISOString() : signed_at,
          revoked_at: null,
          revoke_reason: null,
        };
        state.signatures.push(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }

      if (/^SELECT \* FROM signatures WHERE signer_id = \$1/i.test(q)) {
        const rows = state.signatures
          .filter((s) => s.signer_id === params[0])
          .sort((a, b) => new Date(b.signed_at) - new Date(a.signed_at))
          .map(cloneRow);
        return { rows, rowCount: rows.length };
      }

      if (/^SELECT \* FROM signatures WHERE id = \$1/i.test(q)) {
        const found = state.signatures.find((s) => s.id === params[0]);
        return { rows: found ? [cloneRow(found)] : [], rowCount: found ? 1 : 0 };
      }

      if (/^SELECT \* FROM signatures WHERE token = \$1/i.test(q)) {
        const found = state.signatures.find((s) => s.token === params[0]);
        return { rows: found ? [cloneRow(found)] : [], rowCount: found ? 1 : 0 };
      }

      if (/^UPDATE signatures SET status = 'revoked'/i.test(q)) {
        const s = state.signatures.find((x) => x.id === params[0]);
        if (!s) return { rows: [], rowCount: 0 };
        s.status = 'revoked';
        s.revoked_at = new Date().toISOString();
        s.revoke_reason = params[1];
        return { rows: [cloneRow(s)], rowCount: 1 };
      }
    }

    // ======================== SIGNED FILES ========================
    if (/FROM signed_files\b/i.test(q) || /INTO signed_files\b/i.test(q)) {
      if (/^INSERT INTO signed_files\b/i.test(q)) {
        const [signature_id, format, page, file_path, file_hash, size_bytes] = params;
        const row = {
          id: crypto.randomUUID(),
          signature_id,
          format,
          page,
          file_path,
          file_hash,
          size_bytes,
          created_at: new Date().toISOString(),
        };
        state.signed_files.push(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }

      if (/WHERE signature_id = \$1 AND format = \$2/i.test(q)) {
        const rows = state.signed_files
          .filter((f) => f.signature_id === params[0] && f.format === params[1])
          .sort((a, b) => (a.page === null ? -1 : b.page === null ? 1 : a.page - b.page))
          .slice(0, 1)
          .map(cloneRow);
        return { rows, rowCount: rows.length };
      }

      if (/WHERE signature_id = \$1 AND format = 'pdf'/i.test(q)) {
        const found = state.signed_files.find((f) => f.signature_id === params[0] && f.format === 'pdf');
        return { rows: found ? [cloneRow(found)] : [], rowCount: found ? 1 : 0 };
      }

      if (/WHERE signature_id = \$1/i.test(q)) {
        const rows = state.signed_files
          .filter((f) => f.signature_id === params[0])
          .map(cloneRow);
        return { rows, rowCount: rows.length };
      }
    }

    // ======================== POSITIONS ========================
    if (/FROM positions\b/i.test(q) || /INTO positions\b/i.test(q) || /^UPDATE positions\b/i.test(q)) {
      if (/^INSERT INTO positions\b/i.test(q)) {
        const now = new Date().toISOString();
        const name = String(params[0] || '').trim();
        if (state.positions.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
          const err = new Error('duplicate key value violates unique constraint "positions_name_key"');
          err.code = '23505';
          throw err;
        }
        const row = { id: crypto.randomUUID(), name, is_active: true, created_at: now, updated_at: now };
        state.positions.push(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/^UPDATE positions\b/i.test(q)) {
        const [id, name, is_active] = params;
        const row = state.positions.find((p) => p.id === id);
        if (!row) return { rows: [], rowCount: 0 };
        if (name !== undefined && name !== null) row.name = String(name).trim();
        if (is_active !== undefined && is_active !== null) row.is_active = Boolean(is_active);
        row.updated_at = new Date().toISOString();
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/^DELETE FROM positions\b/i.test(q)) {
        const idx = state.positions.findIndex((p) => p.id === params[0]);
        if (idx === -1) return { rows: [], rowCount: 0 };
        const [removed] = state.positions.splice(idx, 1);
        return { rows: [cloneRow(removed)], rowCount: 1 };
      }
      if (/WHERE is_active = TRUE/i.test(q)) {
        const rows = state.positions.filter((p) => p.is_active).sort((a, b) => a.name.localeCompare(b.name)).map(cloneRow);
        return { rows, rowCount: rows.length };
      }
      const rows = [...state.positions].sort((a, b) => a.name.localeCompare(b.name)).map(cloneRow);
      return { rows, rowCount: rows.length };
    }

    // ======================== FACULTIES ========================
    if (/FROM faculties\b/i.test(q) || /INTO faculties\b/i.test(q) || /^UPDATE faculties\b/i.test(q)) {
      if (/^INSERT INTO faculties\b/i.test(q)) {
        const now = new Date().toISOString();
        const code = String(params[0] || '').trim().toUpperCase();
        const name = String(params[1] || '').trim();
        if (state.faculties.some((f) => f.code.toUpperCase() === code || f.name.toLowerCase() === name.toLowerCase())) {
          const err = new Error('duplicate key value violates unique constraint');
          err.code = '23505';
          throw err;
        }
        const row = { id: crypto.randomUUID(), code, name, is_active: true, created_at: now, updated_at: now };
        state.faculties.push(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/^UPDATE faculties\b/i.test(q)) {
        const [id, code, name, is_active] = params;
        const row = state.faculties.find((f) => f.id === id);
        if (!row) return { rows: [], rowCount: 0 };
        if (code !== undefined && code !== null) row.code = String(code).trim().toUpperCase();
        if (name !== undefined && name !== null) row.name = String(name).trim();
        if (is_active !== undefined && is_active !== null) row.is_active = Boolean(is_active);
        row.updated_at = new Date().toISOString();
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/^DELETE FROM faculties\b/i.test(q)) {
        const idx = state.faculties.findIndex((f) => f.id === params[0]);
        if (idx === -1) return { rows: [], rowCount: 0 };
        const [removed] = state.faculties.splice(idx, 1);
        return { rows: [cloneRow(removed)], rowCount: 1 };
      }
      if (/WHERE is_active = TRUE/i.test(q)) {
        const rows = state.faculties.filter((f) => f.is_active).sort((a, b) => a.name.localeCompare(b.name)).map(cloneRow);
        return { rows, rowCount: rows.length };
      }
      const rows = [...state.faculties].sort((a, b) => a.name.localeCompare(b.name)).map(cloneRow);
      return { rows, rowCount: rows.length };
    }

    // ======================== LETTERS ========================
    if (/FROM letters\b/i.test(q) || /INTO letters\b/i.test(q) || /^UPDATE letters\b/i.test(q)) {
      if (/^INSERT INTO letters\b/i.test(q)) {
        const now = new Date().toISOString();
        const [
          sender_id, sender_name, sender_position, destination_type,
          recipient_id, recipient_name, letter_type, title, summary,
          attachment_name, attachment_path, attachment_mime, status,
          document_id, signature_id, verify_token, file_hash,
          recipient_nim, recipient_prodi, recipient_email, sent_at,
        ] = params;
        const row = {
          id: crypto.randomUUID(),
          sender_id,
          sender_name,
          sender_position: sender_position || null,
          destination_type,
          recipient_id: recipient_id || null,
          recipient_name,
          letter_type: letter_type || 'Surat Pemberitahuan',
          title,
          summary: summary || null,
          attachment_name: attachment_name || null,
          attachment_path: attachment_path || null,
          attachment_mime: attachment_mime || null,
          document_id: document_id || null,
          signature_id: signature_id || null,
          verify_token: verify_token || null,
          file_hash: file_hash || null,
          recipient_nim: recipient_nim || null,
          recipient_prodi: recipient_prodi || null,
          recipient_email: recipient_email || null,
          sent_at: sent_at || null,
          status: status || 'pending',
          created_at: now,
          updated_at: now,
        };
        state.letters.unshift(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/^UPDATE letters\b/i.test(q)) {
        const [id, status] = params;
        const row = state.letters.find((l) => l.id === id);
        if (!row) return { rows: [], rowCount: 0 };
        row.status = status;
        row.updated_at = new Date().toISOString();
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/WHERE id = \$1/i.test(q)) {
        const row = state.letters.find((l) => l.id === params[0]);
        return { rows: row ? [cloneRow(row)] : [], rowCount: row ? 1 : 0 };
      }
      if (/WHERE sender_id = \$1/i.test(q)) {
        const rows = state.letters.filter((l) => l.sender_id === params[0]).sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).map(cloneRow);
        return { rows, rowCount: rows.length };
      }
      if (/WHERE recipient_id = \$1/i.test(q)) {
        const rows = state.letters.filter((l) => l.recipient_id === params[0] || l.destination_type === 'fakultas').sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).map(cloneRow);
        return { rows, rowCount: rows.length };
      }
      const rows = [...state.letters].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).map(cloneRow);
      return { rows, rowCount: rows.length };
    }

    // ======================== NOTIFICATIONS ========================
    if (/FROM notifications\b/i.test(q) || /INTO notifications\b/i.test(q) || /^UPDATE notifications\b/i.test(q)) {
      if (/^INSERT INTO notifications\b/i.test(q)) {
        const now = new Date().toISOString();
        const [user_id, target_role, category, title, detail, link] = params;
        const row = {
          id: crypto.randomUUID(),
          user_id: user_id || null,
          target_role: target_role || null,
          category: category || 'academic',
          title,
          detail,
          link: link || null,
          is_read: false,
          created_at: now,
        };
        state.notifications.unshift(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/UPDATE notifications SET is_read = TRUE WHERE id = \$1/i.test(q)) {
        const row = state.notifications.find((n) => n.id === params[0]);
        if (!row) return { rows: [], rowCount: 0 };
        row.is_read = true;
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/UPDATE notifications SET is_read = TRUE/i.test(q)) {
        state.notifications.forEach((n) => {
          if (n.user_id === params[0] || (!n.user_id && n.target_role === params[1])) {
            n.is_read = true;
          }
        });
        return { rows: [], rowCount: 1 };
      }
      if (/SELECT \* FROM notifications WHERE/i.test(q)) {
        const [uid, role] = params;
        const rows = state.notifications
          .filter((n) => n.user_id === uid || (!n.user_id && n.target_role === role))
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map(cloneRow);
        return { rows, rowCount: rows.length };
      }
    }

    // ======================== PENGAJUAN SURAT MAGANG ========================
    if (/FROM pengajuan_surat\b/i.test(q) || /INTO pengajuan_surat\b/i.test(q) || /^UPDATE pengajuan_surat\b/i.test(q)) {
      if (/^INSERT INTO pengajuan_surat\b/i.test(q)) {
        const now = new Date().toISOString();
        const [
          mahasiswa_id, mahasiswa_nama, mahasiswa_nim, mahasiswa_prodi, mahasiswa_email,
          target_lecturer_id, lecturer_name, lecturer_position,
          jenis_surat, jenis_pengajuan, nama_instansi, nama_penerima, jabatan_penerima,
          tanggal_mulai, tanggal_selesai,
        ] = params;
        const row = {
          id: crypto.randomUUID(),
          mahasiswa_id, mahasiswa_nama, mahasiswa_nim: mahasiswa_nim || null, mahasiswa_prodi: mahasiswa_prodi || null, mahasiswa_email,
          target_lecturer_id, lecturer_name: lecturer_name || null, lecturer_position: lecturer_position || null,
          jenis_surat: jenis_surat || 'Surat Pengantar Magang',
          jenis_pengajuan, nama_instansi, nama_penerima, jabatan_penerima,
          tanggal_mulai, tanggal_selesai,
          status: 'Menunggu Persetujuan',
          alasan_penolakan: null,
          document_id: null,
          signature_id: null,
          verify_token: null,
          created_at: now,
          updated_at: now,
        };
        state.pengajuan_surat.unshift(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/^UPDATE pengajuan_surat SET status = \$2, alasan_penolakan = \$3/i.test(q)) {
        const row = state.pengajuan_surat.find((p) => p.id === params[0]);
        if (!row) return { rows: [], rowCount: 0 };
        row.status = params[1];
        row.alasan_penolakan = params[2] || null;
        row.updated_at = new Date().toISOString();
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/^UPDATE pengajuan_surat SET document_id = \$2, status = \$3/i.test(q)) {
        const row = state.pengajuan_surat.find((p) => p.id === params[0]);
        if (!row) return { rows: [], rowCount: 0 };
        row.document_id = params[1];
        row.status = params[2];
        row.updated_at = new Date().toISOString();
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/^UPDATE pengajuan_surat SET status = 'Surat Telah Diterbitkan', signature_id = \$2, verify_token = \$3/i.test(q)) {
        const row = state.pengajuan_surat.find((p) => p.document_id === params[0]);
        if (!row) return { rows: [], rowCount: 0 };
        row.status = 'Surat Telah Diterbitkan';
        row.signature_id = params[1];
        row.verify_token = params[2];
        row.updated_at = new Date().toISOString();
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/WHERE id = \$1/i.test(q)) {
        const row = state.pengajuan_surat.find((p) => p.id === params[0]);
        return { rows: row ? [cloneRow(row)] : [], rowCount: row ? 1 : 0 };
      }
      if (/WHERE mahasiswa_id = \$1/i.test(q)) {
        const rows = state.pengajuan_surat.filter((p) => p.mahasiswa_id === params[0]).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map(cloneRow);
        return { rows, rowCount: rows.length };
      }
      if (/WHERE target_lecturer_id = \$1/i.test(q)) {
        const rows = state.pengajuan_surat.filter((p) => p.target_lecturer_id === params[0]).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map(cloneRow);
        return { rows, rowCount: rows.length };
      }
      const rows = [...state.pengajuan_surat].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map(cloneRow);
      return { rows, rowCount: rows.length };
    }

    if (/FROM anggota_pengajuan\b/i.test(q) || /INTO anggota_pengajuan\b/i.test(q)) {
      if (/^INSERT INTO anggota_pengajuan\b/i.test(q)) {
        const now = new Date().toISOString();
        const [pengajuan_id, nama, nim, program_studi] = params;
        const row = { id: crypto.randomUUID(), pengajuan_id, nama, nim, program_studi, created_at: now, updated_at: now };
        state.anggota_pengajuan.push(row);
        return { rows: [cloneRow(row)], rowCount: 1 };
      }
      if (/WHERE pengajuan_id = \$1/i.test(q)) {
        const rows = state.anggota_pengajuan.filter((a) => a.pengajuan_id === params[0]).map(cloneRow);
        return { rows, rowCount: rows.length };
      }
    }

    console.warn(`[mock-pg:${dbName}] Unhandled SQL query:`, q);
    return { rows: [], rowCount: 0 };
  }

  return {
    isMock: true,
    async query(sql, params) {
      return runQuery(sql, params);
    },
    async connect() {
      let txSnapshot = null;
      return {
        async query(sql, params) {
          const trimmed = sql.trim().toUpperCase();
          if (trimmed === 'BEGIN') {
            txSnapshot = snapshot();
            return { rows: [], rowCount: 0 };
          }
          if (trimmed === 'COMMIT') {
            txSnapshot = null;
            return { rows: [], rowCount: 0 };
          }
          if (trimmed === 'ROLLBACK') {
            if (txSnapshot) restore(txSnapshot);
            txSnapshot = null;
            return { rows: [], rowCount: 0 };
          }
          return runQuery(sql, params);
        },
        release() {},
      };
    },
    async end() {},
  };
}

function createPoolWithFallback(config, dbName) {
  // Only connect to a real PostgreSQL instance if explicitly requested via USE_REAL_PG=true or DATABASE_URL
  if (process.env.USE_REAL_PG === 'true' || process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    return new Pool(
      process.env.DATABASE_URL
        ? { connectionString: process.env.DATABASE_URL }
        : config
    );
  }
  console.warn(`[AI Studio] PostgreSQL (${dbName}) not connected — using in-memory mock DB`);
  return createMockPool(dbName);
}

module.exports = { createPoolWithFallback, createMockPool };
