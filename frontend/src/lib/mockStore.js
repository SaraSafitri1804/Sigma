// Penyimpanan lokal opsional ketika VITE_USE_MOCK=true (mode pratinjau tanpa backend).
const KEY = 'sigma_mock_v2';

const seedDocs = [
  ['KELAS PELATIHAN HARDWARE RAKIT PC', 'Persetujuan KProdi', 'Teknik Informatika', 'Pelatihan Mahasiswa Angkatan 2026 — Lab Jaringan', 'valid', '2026-11-21T02:45:00Z', 'sigma-9f8a2c41e7b0'],
  ['SURAT IZIN PENELITIAN SKRIPSI', 'Rekomendasi Dosen', 'Sistem Informasi', 'Penelitian di PT Nusantara Digital', 'valid', '2026-11-20T07:20:00Z', 'sigma-3c71d0a95b2e'],
  ['SURAT TUGAS KUNJUNGAN INDUSTRI', 'Surat Tugas', 'Teknik Informatika', 'Kunjungan industri semester ganjil', 'revoked', '2026-11-19T04:05:00Z', 'sigma-b64e19f08a37', '2026-11-19T08:30:00Z', 'Perubahan jadwal dan peserta kegiatan'],
  ['PENGESAHAN PROPOSAL SEMINAR HASIL', 'Pengesahan Proposal', 'Teknik Informatika', 'Seminar hasil gelombang 2', 'invalid', '2026-11-18T09:10:00Z', 'sigma-71ae5c2d9e04'],
  ['SURAT KETERANGAN AKTIF KULIAH', 'Surat Keterangan', 'Sistem Informasi', 'Untuk keperluan beasiswa', 'valid', '2026-11-17T03:00:00Z', 'sigma-e20b8d7f4a15'],
  ['PERSETUJUAN JUDUL SKRIPSI', 'Persetujuan KProdi', 'Teknik Informatika', 'Judul disetujui tanpa revisi', 'valid', '2026-11-14T06:40:00Z', 'sigma-5d93a1c6b782'],
];

const seedUsers = [
  { id: 'u-admin-1', full_name: 'Administrator SIGMA', title: null, position: 'Admin Sistem', email: 'admin@sigma.ac.id', role: 'admin', is_active: true, must_change_password: false, has_signature: false },
  { id: 'u-dosen-1', full_name: 'Sara Safitri', title: 'S.Kom., M.Kom.', position: 'Ketua Program Studi', email: 'sara@sigma.ac.id', role: 'dosen', is_active: true, must_change_password: false, has_signature: true },
  { id: 'u-mhs-1', full_name: 'Budi Santoso', title: null, position: null, email: 'budi@mahasiswa.ac.id', role: 'mahasiswa', is_active: true, must_change_password: false, has_signature: false },
];

const seedRequests = [
  {
    id: 'req-1',
    document_id: 'doc-req-1',
    doc_name: 'SURAT PERMOHONAN PENELITIAN SKRIPSI',
    doc_type: 'Rekomendasi Dosen',
    field_of_study: 'Teknik Informatika',
    additional_info: 'Pengajuan tanda tangan penelitian tugas akhir',
    student_name: 'Budi Santoso',
    lecturer_name: 'Sara Safitri, S.Kom., M.Kom.',
    lecturer_position: 'Ketua Program Studi',
    original_format: 'pdf',
    page_count: 2,
    status: 'pending',
    rejection_reason: null,
    created_at: '2026-11-22T03:00:00Z',
  },
];

function seed() {
  const docs = seedDocs.map((r, i) => ({
    id: `mock-${i + 1}`,
    name: r[0],
    type: r[1],
    field_of_study: r[2],
    additional_info: r[3],
    status: r[4],
    signed_at: r[5],
    token: r[6],
    revoked_at: r[7] || null,
    revoke_reason: r[8] || null,
    signer_name: 'Sara Safitri, S.Kom., M.Kom.',
    signer_position: 'Ketua Program Studi',
    original_format: 'pdf',
    file_hash: Array.from({ length: 64 }, (_, k) => ((i * 7 + k * 3) % 16).toString(16)).join(''),
  }));
  return { docs, users: seedUsers, requests: seedRequests };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        docs: Array.isArray(parsed.docs) ? parsed.docs : [],
        users: Array.isArray(parsed.users) ? parsed.users : seedUsers,
        requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      };
    }
  } catch { /* abaikan */ }
  const s = seed();
  save(s);
  return s;
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* abaikan */ }
}

export function reset() {
  try {
    localStorage.removeItem(KEY);
  } catch { /* abaikan */ }
}
