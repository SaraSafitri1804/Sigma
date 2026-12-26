import * as store from './mockStore';

const BASE = import.meta.env.VITE_API_URL || '';
// true = Dokumen/Tanda Tangan/Verifikasi memakai data contoh di browser (tanpa backend Tahap 2-4).
// Bawaan: false -> memakai API sungguhan lewat Gateway.
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

export const isMock = USE_MOCK;
export const publicUrl = () =>
  (import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/$/, '');
export const verifyUrl = (token) => `${publicUrl()}/verify/${token}`;

/* ---------------------------------------------------------------- token (per-tab sessionStorage) */
const TOKEN_KEY = 'sigma_token';
export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (t) => {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.setItem(TOKEN_KEY, t);
};
export const clearToken = () => {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
};

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, json, raw = false, auth = true } = {}) {
  const headers = {};
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let payload = body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(json);
  }

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError('Tidak bisa terhubung ke server. Pastikan backend (npm run dev) sudah jalan.', 0);
  }

  if (res.status === 401 && token && auth) {
    clearToken();
    window.dispatchEvent(new Event('sigma:unauthorized'));
  }
  if (raw) {
    if (!res.ok) {
      const d = await res.json().catch(() => null);
      throw new ApiError(d?.message || 'Terjadi kesalahan', res.status);
    }
    return res;
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.message || 'Terjadi kesalahan', res.status);
  return data;
}

/* ----------------------------------------------------------------- auth (selalu API sungguhan) */
export const auth = {
  async login(email, password) {
    const d = await request('/api/auth/login', { method: 'POST', json: { email, password }, auth: false });
    setToken(d.token);
    return d.user;
  },
  async register(formData) {
    const d = await request('/api/auth/register', { method: 'POST', body: formData, auth: false });
    setToken(d.token);
    return d.user;
  },
  me: () => request('/api/auth/me'),
  updateMe: (data) => request('/api/auth/me', { method: 'PUT', json: data }),
  changePassword: (data) => request('/api/auth/change-password', { method: 'POST', json: data }),
  lecturers: () => request('/api/auth/lecturers'),
  students: async () => {
    if (USE_MOCK) {
      await delay(100);
      return store.load().users.filter((u) => u.role === 'mahasiswa' && u.is_active !== false);
    }
    return request('/api/auth/students');
  },
  uploadSignature(file) {
    const fd = new FormData();
    fd.append('signature', file);
    return request('/api/auth/me/signature', { method: 'POST', body: fd });
  },
  // Gambar tanda tangan butuh header Authorization, jadi diambil sebagai blob.
  async signatureUrl() {
    const res = await request('/api/auth/me/signature', { raw: true });
    return URL.createObjectURL(await res.blob());
  },
  uploadAvatar(file) {
    const fd = new FormData();
    fd.append('avatar', file);
    return request('/api/auth/me/avatar', { method: 'POST', body: fd });
  },
  async avatarUrl() {
    const res = await request('/api/auth/me/avatar', { raw: true });
    return URL.createObjectURL(await res.blob());
  },
  logout: clearToken,
};

/* ----------------------------------------------------------------- admin & workflow endpoints */
export const adminApi = {
  users: async (q = '', role = '') => {
    if (USE_MOCK) {
      await delay(120);
      const needle = q.trim().toLowerCase();
      return store.load().users.filter((u) => {
        if (role && u.role !== role) return false;
        if (needle && !u.full_name.toLowerCase().includes(needle) && !u.email.toLowerCase().includes(needle)) return false;
        return true;
      });
    }
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (role) params.set('role', role);
    const qs = params.toString();
    return request(`/api/auth/admin/users${qs ? `?${qs}` : ''}`);
  },
  createLecturer: async (data) => {
    if (USE_MOCK) {
      await delay(150);
      const state = store.load();
      const created = {
        id: `u-dosen-${Date.now()}`,
        full_name: data.full_name,
        title: data.title || null,
        position: data.position || 'Dosen',
        email: data.email,
        role: 'dosen',
        is_active: true,
        must_change_password: true,
        has_signature: false,
      };
      state.users.unshift(created);
      store.save(state);
      return created;
    }
    return request('/api/auth/admin/users', { method: 'POST', json: data });
  },
  updateUser: async (id, data) => {
    if (USE_MOCK) {
      await delay(150);
      const state = store.load();
      const u = state.users.find((x) => x.id === id);
      if (!u) throw new ApiError('Pengguna tidak ditemukan', 404);
      Object.assign(u, {
        full_name: data.full_name ?? u.full_name,
        email: data.email ?? u.email,
        title: u.role === 'dosen' ? (data.title ?? u.title) : null,
        position: u.role === 'dosen' ? (data.position ?? u.position) : null,
      });
      store.save(state);
      return u;
    }
    return request(`/api/auth/admin/users/${id}`, { method: 'PATCH', json: data });
  },
  resetUserPassword: async (id, new_password) => {
    if (USE_MOCK) {
      await delay(150);
      const state = store.load();
      const u = state.users.find((x) => x.id === id);
      if (!u) throw new ApiError('Pengguna tidak ditemukan', 404);
      if (!new_password || new_password.length < 6) throw new ApiError('Kata sandi minimal 6 karakter', 400);
      u.must_change_password = true;
      store.save(state);
      return { message: 'Kata sandi sementara berhasil diatur', user: u };
    }
    return request(`/api/auth/admin/users/${id}/reset-password`, { method: 'POST', json: { new_password } });
  },
  updateUserRole: async (id, data) => {
    if (USE_MOCK) {
      await delay(150);
      const state = store.load();
      const u = state.users.find((x) => x.id === id);
      if (!u) throw new ApiError('Pengguna tidak ditemukan', 404);
      u.role = data.role;
      u.title = data.role === 'dosen' ? data.title || null : null;
      u.position = data.role === 'dosen' ? data.position || 'Dosen' : null;
      store.save(state);
      return u;
    }
    return request(`/api/auth/admin/users/${id}/role`, { method: 'PATCH', json: data });
  },
  updateUserStatus: async (id, is_active) => {
    if (USE_MOCK) {
      await delay(150);
      const state = store.load();
      const u = state.users.find((x) => x.id === id);
      if (!u) throw new ApiError('Pengguna tidak ditemukan', 404);
      u.is_active = is_active;
      store.save(state);
      return u;
    }
    return request(`/api/auth/admin/users/${id}/status`, { method: 'PATCH', json: { is_active } });
  },
  documents: async () => {
    if (USE_MOCK) {
      await delay(120);
      return store.load().requests;
    }
    return request('/api/documents/admin/all');
  },
  positions: async () => {
    if (USE_MOCK) {
      await delay(100);
      return store.load().positions;
    }
    return request('/api/auth/admin/positions');
  },
  createPosition: async (name) => {
    if (USE_MOCK) {
      await delay(120);
      const state = store.load();
      const row = { id: `pos-${Date.now()}`, name: name.trim(), is_active: true };
      state.positions.push(row);
      store.save(state);
      return row;
    }
    return request('/api/auth/admin/positions', { method: 'POST', json: { name } });
  },
  updatePosition: async (id, data) => {
    if (USE_MOCK) {
      await delay(120);
      const state = store.load();
      const p = state.positions.find((x) => x.id === id);
      if (!p) throw new ApiError('Jabatan tidak ditemukan', 404);
      Object.assign(p, data);
      store.save(state);
      return p;
    }
    return request(`/api/auth/admin/positions/${id}`, { method: 'PATCH', json: data });
  },
  deletePosition: async (id) => {
    if (USE_MOCK) {
      await delay(120);
      const state = store.load();
      state.positions = state.positions.filter((x) => x.id !== id);
      store.save(state);
      return { deleted: true };
    }
    return request(`/api/auth/admin/positions/${id}`, { method: 'DELETE' });
  },
  faculties: async () => {
    if (USE_MOCK) {
      await delay(100);
      return store.load().faculties;
    }
    return request('/api/auth/admin/faculties');
  },
  createFaculty: async (data) => {
    if (USE_MOCK) {
      await delay(120);
      const state = store.load();
      const row = { id: `fac-${Date.now()}`, code: data.code.trim().toUpperCase(), name: data.name.trim(), is_active: true };
      state.faculties.push(row);
      store.save(state);
      return row;
    }
    return request('/api/auth/admin/faculties', { method: 'POST', json: data });
  },
  updateFaculty: async (id, data) => {
    if (USE_MOCK) {
      await delay(120);
      const state = store.load();
      const f = state.faculties.find((x) => x.id === id);
      if (!f) throw new ApiError('Fakultas tidak ditemukan', 404);
      Object.assign(f, data);
      store.save(state);
      return f;
    }
    return request(`/api/auth/admin/faculties/${id}`, { method: 'PATCH', json: data });
  },
  deleteFaculty: async (id) => {
    if (USE_MOCK) {
      await delay(120);
      const state = store.load();
      state.faculties = state.faculties.filter((x) => x.id !== id);
      store.save(state);
      return { deleted: true };
    }
    return request(`/api/auth/admin/faculties/${id}`, { method: 'DELETE' });
  },
};

export const referenceApi = {
  positions: async () => {
    if (USE_MOCK) {
      await delay(80);
      return store.load().positions.filter((p) => p.is_active !== false);
    }
    return request('/api/auth/positions');
  },
  faculties: async () => {
    if (USE_MOCK) {
      await delay(80);
      return store.load().faculties.filter((f) => f.is_active !== false);
    }
    return request('/api/auth/faculties');
  },
};

export const lettersApi = {
  listSent: async () => {
    if (USE_MOCK) {
      await delay(100);
      return store.load().letters;
    }
    return request('/api/documents/letters/sent');
  },
  listIncoming: async () => {
    if (USE_MOCK) {
      await delay(100);
      return store.load().letters;
    }
    return request('/api/documents/letters/incoming');
  },
  send: async (data) => {
    if (USE_MOCK) {
      await delay(150);
      const state = store.load();
      const now = new Date().toISOString();
      const row = {
        id: `ltr-${Date.now()}`,
        sender_id: data.sender_id || 'u-dosen-1',
        sender_name: data.sender_name || 'Dosen',
        sender_position: data.sender_position || 'Dosen',
        destination_type: data.destination_type,
        recipient_id: data.recipient_id || null,
        recipient_name: data.recipient_name,
        letter_type: data.letter_type || 'Surat Pemberitahuan',
        title: data.title,
        summary: data.summary || null,
        attachment_name: data.file?.name || null,
        status: data.status || 'pending',
        created_at: now,
        updated_at: now,
      };
      state.letters.unshift(row);
      if (row.status !== 'draft') {
        state.notifications.unshift({
          id: `notif-${Date.now()}`,
          category: 'incoming_letter',
          title: row.destination_type === 'mahasiswa' ? 'Surat baru diterima' : `Surat fakultas: ${row.recipient_name}`,
          detail: `${row.sender_name} mengirim "${row.title}".`,
          link: '/dashboard',
          is_read: false,
          created_at: now,
        });
      }
      store.save(state);
      return row;
    }
    if (data.file) {
      const fd = new FormData();
      fd.append('file', data.file);
      fd.append('destination_type', data.destination_type);
      if (data.recipient_id) fd.append('recipient_id', data.recipient_id);
      fd.append('recipient_name', data.recipient_name);
      fd.append('letter_type', data.letter_type || 'Surat Pemberitahuan');
      fd.append('title', data.title);
      if (data.summary) fd.append('summary', data.summary);
      fd.append('status', data.status || 'pending');
      return request('/api/documents/letters', { method: 'POST', body: fd });
    }
    return request('/api/documents/letters', { method: 'POST', json: data });
  },
  downloadAttachment: async (id, fallbackName = 'lampiran-surat') => {
    if (USE_MOCK) {
      throw new ApiError('Mode contoh: unduhan lampiran hanya tersedia saat backend aktif.', 501);
    }
    const res = await request(`/api/documents/letters/${id}/attachment`, { raw: true });
    const cd = res.headers.get('content-disposition') || '';
    const m = /filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="?([^";]+)"?/i.exec(cd);
    const filename = m ? decodeURIComponent(m[1]) : fallbackName;
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  pdfBlobUrl: async (id) => {
    if (USE_MOCK) {
      throw new ApiError('Mode contoh: pratinjau PDF hanya tersedia saat backend aktif.', 501);
    }
    const res = await request(`/api/documents/letters/${id}/pdf`, { raw: true });
    return URL.createObjectURL(await res.blob());
  },
  downloadPdf: async (id, fallbackName = 'surat-resmi') => {
    if (USE_MOCK) {
      throw new ApiError('Mode contoh: unduhan PDF hanya tersedia saat backend aktif.', 501);
    }
    const res = await request(`/api/documents/letters/${id}/pdf`, { raw: true });
    const cd = res.headers.get('content-disposition') || '';
    const m = /filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="?([^";]+)"?/i.exec(cd);
    const filename = m ? decodeURIComponent(m[1]) : `${fallbackName}.pdf`;
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  updateStatus: async (id, status) => {
    if (USE_MOCK) {
      await delay(120);
      const state = store.load();
      const row = state.letters.find((x) => x.id === id);
      if (!row) throw new ApiError('Surat tidak ditemukan', 404);
      row.status = status;
      row.updated_at = new Date().toISOString();
      store.save(state);
      return row;
    }
    return request(`/api/documents/letters/${id}/status`, { method: 'PATCH', json: { status } });
  },
};

export const notificationsApi = {
  list: async () => {
    if (USE_MOCK) {
      await delay(80);
      return store.load().notifications;
    }
    return request('/api/documents/notifications');
  },
  markRead: async (id) => {
    if (USE_MOCK) {
      await delay(60);
      const state = store.load();
      const n = state.notifications.find((x) => x.id === id);
      if (n) n.is_read = true;
      store.save(state);
      return n;
    }
    return request(`/api/documents/notifications/${id}/read`, { method: 'PATCH' });
  },
  markAllRead: async () => {
    if (USE_MOCK) {
      await delay(60);
      const state = store.load();
      state.notifications.forEach((x) => { x.is_read = true; });
      store.save(state);
      return { ok: true };
    }
    return request('/api/documents/notifications/read-all', { method: 'POST' });
  },
};

export const internshipApi = {
  listMine: () => request('/api/documents/internship-requests/mine'),
  listIncoming: () => request('/api/documents/internship-requests/incoming'),
  submit: (data) => request('/api/documents/internship-requests', { method: 'POST', json: data }),
  updateStatus: (id, status, alasan_penolakan = null) =>
    request(`/api/documents/internship-requests/${id}/status`, {
      method: 'PATCH',
      json: { status, alasan_penolakan },
    }),
  generateLetter: (id) =>
    request(`/api/documents/internship-requests/${id}/generate-letter`, { method: 'POST' }),
};

export const requestsApi = {
  listIncoming: async () => {
    if (USE_MOCK) {
      await delay(120);
      return store.load().requests;
    }
    return request('/api/signatures/requests/incoming');
  },
  listMine: async () => {
    if (USE_MOCK) {
      await delay(120);
      return store.load().requests;
    }
    return request('/api/documents/submissions');
  },
  async submit(formData) {
    if (USE_MOCK) {
      await delay(250);
      const state = store.load();
      const f = formData.get('file');
      const created = {
        id: `req-${Date.now()}`,
        document_id: `doc-${Date.now()}`,
        doc_name: String(formData.get('name') || f?.name || 'Dokumen Pengajuan'),
        doc_type: String(formData.get('type') || 'Lainnya'),
        field_of_study: String(formData.get('field_of_study') || ''),
        additional_info: String(formData.get('additional_info') || ''),
        student_name: 'Mahasiswa',
        lecturer_name: 'Dosen Tujuan',
        original_format: extOf(f?.name || 'pdf') || 'pdf',
        page_count: 1,
        status: 'pending',
        rejection_reason: null,
        created_at: new Date().toISOString(),
      };
      state.requests.unshift(created);
      store.save(state);
      return created;
    }
    return request('/api/documents/submissions', { method: 'POST', body: formData });
  },
  approve: async (id) => {
    if (USE_MOCK) {
      await delay(150);
      const state = store.load();
      const r = state.requests.find((x) => x.id === id);
      if (!r) throw new ApiError('Permintaan tidak ditemukan', 404);
      r.status = 'approved';
      store.save(state);
      return r;
    }
    return request(`/api/signatures/requests/${id}/approve`, { method: 'POST' });
  },
  reject: async (id, reason) => {
    if (USE_MOCK) {
      await delay(150);
      const state = store.load();
      const r = state.requests.find((x) => x.id === id);
      if (!r) throw new ApiError('Permintaan tidak ditemukan', 404);
      r.status = 'rejected';
      r.rejection_reason = reason;
      store.save(state);
      return r;
    }
    return request(`/api/signatures/requests/${id}/reject`, { method: 'POST', json: { reason } });
  },
};

/* ----------------------------------------------------------------- helper */
export async function hashFile(file) {
  const buf = await file.arrayBuffer();
  if (window.crypto?.subtle) {
    const h = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback (halaman http non-localhost tidak punya crypto.subtle). Hanya untuk mode contoh.
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  const u8 = new Uint8Array(buf);
  for (let i = 0; i < u8.length; i++) {
    h1 = Math.imul(h1 ^ u8[i], 16777619) >>> 0;
    h2 = Math.imul(h2 + u8[i], 2246822519) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).repeat(4);
}

const randomToken = () => {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return 'sigma-' + [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
};

const extOf = (name = '') => (name.split('.').pop() || '').toLowerCase();
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

/* ----------------------------------------------------------------- MOCK */
const mock = {
  async list() {
    await delay(150);
    return [...store.load().docs].sort((a, b) => new Date(b.signed_at) - new Date(a.signed_at));
  },
  async sign({ file, name, type, additional_info, field_of_study, user }) {
    await delay(500);
    const state = store.load();
    const doc = {
      id: `mock-${Date.now()}`,
      name: name.trim(), type, additional_info: additional_info.trim(), field_of_study: field_of_study.trim(),
      status: 'valid', signed_at: new Date().toISOString(), token: randomToken(),
      revoked_at: null, revoke_reason: null,
      signer_name: user.title ? `${user.full_name}, ${user.title}` : user.full_name,
      signer_position: user.position || '',
      original_format: extOf(file?.name || 'pdf') || 'pdf',
      file_hash: file ? await hashFile(file) : randomToken(),
    };
    state.docs.unshift(doc);
    store.save(state);
    return doc;
  },
  async revoke(id, reason) {
    await delay(300);
    const state = store.load();
    const d = state.docs.find((x) => x.id === id);
    if (!d) throw new ApiError('Dokumen tidak ditemukan', 404);
    d.status = 'revoked';
    d.revoked_at = new Date().toISOString();
    d.revoke_reason = reason || null;
    store.save(state);
    return d;
  },
  async download() {
    await delay(200);
    throw new ApiError('Mode contoh: unduhan berkas hanya tersedia saat backend aktif.', 501);
  },
  async verify(token) {
    await delay(250);
    const state = store.load();
    const d = state.docs.find((x) => x.token === token);
    if (!d) throw new ApiError('Token tidak ditemukan', 404);
    return {
      status: d.status, token: d.token,
      name: d.name, type: d.type, additional_info: d.additional_info,
      approved_by: d.signer_name, approved_at: d.signed_at, signed_by: d.signer_name,
      signer_position: d.signer_position,
      field_of_study: d.field_of_study, revoked_at: d.revoked_at,
      revoke_reason: d.status === 'revoked' ? d.revoke_reason : null,
      sha256_pdf: d.file_hash,
    };
  },
  async checkFile(token, file) {
    await delay(400);
    const d = store.load().docs.find((x) => x.token === token);
    if (!d) throw new ApiError('Token tidak ditemukan', 404);
    const uploaded_hash = await hashFile(file);
    const authentic = uploaded_hash === d.file_hash;
    return {
      authentic,
      status: d.status,
      uploaded_hash,
      matched_format: authentic ? 'pdf' : null,
      matched_page: null,
    };
  },
};

/* ----------------------------------------------------------------- REAL (sesuai README bagian 12) */
const real = {
  list: () => request('/api/signatures'),
  // Unggah file; server mengubahnya ke PDF (bila perlu) dan mengembalikan jumlah halaman.
  upload(file) {
    const fd = new FormData();
    fd.append('file', file);
    return request('/api/documents', { method: 'POST', body: fd });
  },
  // Pratinjau satu halaman (PNG dari server). Butuh header Authorization, jadi diambil sebagai blob.
  async previewUrl(docId, page) {
    const res = await request(`/api/documents/${docId}/preview/${page}`, { raw: true });
    return URL.createObjectURL(await res.blob());
  },
  async sign({ docId, name, type, additional_info, field_of_study, label, page, x, y, width, qrPage, qrX, qrY, skipMetadataUpdate = false }) {
    if (!skipMetadataUpdate) {
      await request(`/api/documents/${docId}`, { method: 'PUT', json: { name, type, additional_info, field_of_study } });
    }
    const payload = { document_id: docId, label, page, x, y };
    if (width !== undefined && width !== null) {
      payload.width = width;
    }
    if (qrX !== undefined && qrY !== undefined) {
      payload.qr_page = qrPage ?? page;
      payload.qr_x = qrX;
      payload.qr_y = qrY;
    }
    return request('/api/signatures', { method: 'POST', json: payload });
  },
  revoke: (id, reason) => request(`/api/signatures/${id}/revoke`, { method: 'POST', json: { reason } }),
  async download(id, format, fallbackName = 'dokumen') {
    const res = await request(`/api/signatures/${id}/download?format=${format}`, { raw: true });
    const cd = res.headers.get('content-disposition') || '';
    const m = /filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="?([^";]+)"?/i.exec(cd);
    const filename = m ? decodeURIComponent(m[1]) : `${fallbackName}.${format}`;
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  verify: (token) => request(`/api/verify/${encodeURIComponent(token)}`, { auth: false }),
  checkFile(token, file) {
    const fd = new FormData();
    fd.append('file', file);
    return request(`/api/verify/${encodeURIComponent(token)}/check-file`, { method: 'POST', body: fd, auth: false });
  },
};

export const docs = USE_MOCK ? mock : real;
