export const MAX_DOC_BYTES = 10 * 1024 * 1024;
export const MAX_DOC_PAGES = 30;
export const MAX_SIG_BYTES = 2 * 1024 * 1024;

export const ALLOWED_DOC_EXTS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg'];
export const ACCEPT_DOC_ATTR = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/png,image/jpeg';

export const DOC_TYPES = [
  'Surat Persetujuan',
  'Surat Rekomendasi',
  'Surat Tugas',
  'Pengesahan Proposal',
  'Surat Keterangan',
  'Persetujuan KProdi',
  'Rekomendasi Dosen',
];

export const LECTURER_POSITIONS = [
  'Dosen',
  'Kaprodi',
  'Sekretaris Prodi',
  'Dekan',
  'Wakil Dekan',
];

export const extOf = (name = '') => (name.split('.').pop() || '').toLowerCase();

export function docFileIcon(name = '') {
  const e = extOf(name);
  if (e === 'pdf') return ['picture_as_pdf', 'text-action-red'];
  if (e === 'doc' || e === 'docx') return ['article', 'text-light-secondary'];
  if (e === 'xls' || e === 'xlsx') return ['table_chart', 'text-status-valid'];
  if (e === 'ppt' || e === 'pptx') return ['slideshow', 'text-status-invalid'];
  return ['image', 'text-brand-blue'];
}
