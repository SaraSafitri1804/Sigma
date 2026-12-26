import Icon from './Icon';

const MAP = {
  valid: { label: 'Valid', icon: 'check_circle', cls: 'bg-status-valid-container text-on-status-valid-container' },
  signed: { label: 'Ditandatangani', icon: 'check_circle', cls: 'bg-status-valid-container text-on-status-valid-container whitespace-nowrap' },
  ditandatangani: { label: 'Ditandatangani', icon: 'check_circle', cls: 'bg-status-valid-container text-on-status-valid-container whitespace-nowrap' },
  pending: { label: 'Menunggu', icon: 'schedule', cls: 'bg-light-primary-container text-light-on-primary-container whitespace-nowrap' },
  menunggu: { label: 'Menunggu', icon: 'schedule', cls: 'bg-light-primary-container text-light-on-primary-container whitespace-nowrap' },
  approved: { label: 'Diterima', icon: 'task_alt', cls: 'bg-light-secondary-container text-light-on-secondary-container whitespace-nowrap' },
  rejected: { label: 'Ditolak', icon: 'cancel', cls: 'bg-status-invalid-container text-on-status-invalid-container whitespace-nowrap' },
  ditolak: { label: 'Ditolak', icon: 'cancel', cls: 'bg-status-invalid-container text-on-status-invalid-container whitespace-nowrap' },
  revoked: { label: 'Dicabut', icon: 'block', cls: 'bg-status-revoked-container text-on-status-revoked-container whitespace-nowrap' },
  dicabut: { label: 'Dicabut', icon: 'block', cls: 'bg-status-revoked-container text-on-status-revoked-container whitespace-nowrap' },
  invalid: { label: 'Tidak Valid', icon: 'warning', cls: 'bg-status-invalid-container text-on-status-invalid-container whitespace-nowrap' },
  draft: { label: 'Draf', icon: 'edit', cls: 'bg-light-surface-container text-light-on-surface whitespace-nowrap' },
  reviewing: { label: 'Dalam Peninjauan', icon: 'visibility', cls: 'bg-status-invalid-container text-on-status-invalid-container whitespace-nowrap' },
  completed: { label: 'Selesai', icon: 'check_circle', cls: 'bg-status-valid-container text-on-status-valid-container whitespace-nowrap' },
  cancelled: { label: 'Dibatalkan', icon: 'cancel', cls: 'bg-status-revoked-container text-on-status-revoked-container whitespace-nowrap' },
  dibatalkan: { label: 'Dibatalkan', icon: 'cancel', cls: 'bg-status-revoked-container text-on-status-revoked-container whitespace-nowrap' },
  updated: { label: 'Diperbarui', icon: 'history', cls: 'bg-light-primary-container text-light-on-primary-container whitespace-nowrap' },
  'menunggu persetujuan': { label: 'Menunggu Persetujuan', icon: 'schedule', cls: 'bg-light-primary-container text-light-on-primary-container whitespace-nowrap' },
  'diproses dosen': { label: 'Diproses Dosen', icon: 'hourglass_top', cls: 'bg-light-secondary-container text-light-on-secondary-container whitespace-nowrap' },
  'surat sedang dibuat': { label: 'Surat Sedang Dibuat', icon: 'edit_document', cls: 'bg-status-invalid-container text-on-status-invalid-container whitespace-nowrap' },
  'surat telah diterbitkan': { label: 'Surat Telah Diterbitkan', icon: 'verified', cls: 'bg-status-valid-container text-on-status-valid-container whitespace-nowrap' },
  'menunggu tanda tangan': { label: 'Menunggu Tanda Tangan', icon: 'schedule', cls: 'bg-light-primary-container text-light-on-primary-container whitespace-nowrap' },
  'sudah ditandatangani': { label: 'Sudah Ditandatangani', icon: 'verified', cls: 'bg-status-valid-container text-on-status-valid-container whitespace-nowrap' },
  terkirim: { label: 'Terkirim', icon: 'send', cls: 'bg-light-secondary-container text-light-on-secondary-container whitespace-nowrap' },
  dibaca: { label: 'Dibaca', icon: 'mark_email_read', cls: 'bg-status-valid-container text-on-status-valid-container whitespace-nowrap' },
  active: { label: 'Aktif', icon: 'check_circle', cls: 'bg-status-valid-container text-on-status-valid-container whitespace-nowrap' },
  inactive: { label: 'Nonaktif', icon: 'block', cls: 'bg-status-revoked-container text-on-status-revoked-container whitespace-nowrap' },
};

export default function StatusBadge({ status }) {
  const key = String(status || '').toLowerCase();
  const s = MAP[key] || MAP.invalid;
  return (
    <span role="status" className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${s.cls}`}>
      <Icon name={s.icon} className="text-label-sm" />
      <span className="font-body text-label-sm">{s.label}</span>
    </span>
  );
}
