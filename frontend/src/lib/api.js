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
  async sign({ docId, name, type, additional_info, field_of_study, label, page, x, y, qrPage, qrX, qrY, skipMetadataUpdate = false }) {
    if (!skipMetadataUpdate) {
      await request(`/api/documents/${docId}`, { method: 'PUT', json: { name, type, additional_info, field_of_study } });
    }
    const payload = { document_id: docId, label, page, x, y };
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
