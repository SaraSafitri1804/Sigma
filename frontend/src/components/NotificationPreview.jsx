import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from './Modal';
import Icon from './Icon';
import { notificationsApi } from '../lib/api';
import { fmtDateTime } from '../lib/format';

const CATEGORY_LABELS = {
  incoming_letter: 'Surat Masuk',
  incoming_request: 'Permintaan Tanda Tangan',
  status_update: 'Pembaruan Status',
  academic: 'Pemberitahuan Akademik',
};

export function NotificationButton({ count, onClick, dark = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Notifikasi, ${count} belum dibaca`}
      className={`relative inline-flex h-10 w-10 items-center justify-center rounded-full cursor-pointer ${
        dark ? 'text-white hover:bg-white/15' : 'text-brand-blue hover:bg-light-primary-container'
      }`}
    >
      <Icon name="notifications" className="text-headline-md" />
      {count > 0 && (
        <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-action-red px-1 text-[10px] font-bold text-white">
          {count}
        </span>
      )}
    </button>
  );
}

export function useNotificationPreview() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(() => {
    setLoading(true);
    setError('');
    notificationsApi
      .list()
      .then((rows) => setItems(Array.isArray(rows) ? rows : []))
      .catch((err) => setError(err.message || 'Gagal memuat notifikasi'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (open) loadNotifications();
  }, [open, loadNotifications]);

  const count = items.filter((item) => !item.is_read).length;

  async function markAll() {
    try {
      await notificationsApi.markAllRead();
      setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
    } catch (err) {
      setError(err.message || 'Gagal menandai semua dibaca');
    }
  }

  async function handleOpen(item) {
    if (!item.is_read) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, is_read: true } : x)));
      notificationsApi.markRead(item.id).catch(() => {});
    }

    let target = item.link || '/dashboard';
    if (!item.link || item.link === '/dashboard') {
      if (item.category === 'incoming_letter') target = '/dashboard#surat-masuk';
      else if (item.category === 'incoming_request') target = '/dashboard#pengajuan-magang';
    } else if (item.link === '/pengajuan-saya' && /magang/i.test(`${item.title} ${item.detail}`)) {
      target = '/pengajuan-saya#magang';
    }

    setOpen(false);
    const [path, hash] = target.split('#');
    navigate(target);
    if (hash) {
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } else if (path === window.location.pathname) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const dialog = open && (
    <Modal title="Pusat Notifikasi" onClose={() => setOpen(false)}>
      {error && (
        <div role="alert" className="rounded-md bg-light-error-container px-3 py-2 text-body-sm text-light-on-error-container">
          {error}
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="font-body text-label-sm text-light-on-surface-variant">
          {count > 0 ? `${count} pemberitahuan belum dibaca` : 'Semua pemberitahuan sudah dibaca'}
        </span>
        <button
          type="button"
          onClick={markAll}
          disabled={!count}
          className="font-body text-label-sm text-brand-blue hover:underline disabled:opacity-50 cursor-pointer"
        >
          Tandai semua dibaca
        </button>
      </div>
      {loading && items.length === 0 ? (
        <p className="py-6 text-center font-body text-body-sm text-light-on-surface-variant">Memuat notifikasi…</p>
      ) : items.length === 0 ? (
        <p className="rounded-md border border-dashed border-light-outline-variant py-6 text-center font-body text-body-sm text-light-on-surface-variant">
          Belum ada notifikasi.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleOpen(item)}
              className={`rounded-md border border-light-outline-variant p-3 text-left transition-colors cursor-pointer hover:border-brand-blue hover:bg-light-primary-container/20 ${
                item.is_read ? 'bg-white' : 'bg-light-surface-container-low'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-body text-label-lg text-light-on-surface">
                  {!item.is_read && <span className="h-2 w-2 rounded-full bg-brand-blue" />}
                  {item.title}
                </span>
                <span className="rounded-full bg-light-surface-container px-2 py-0.5 font-body text-label-sm text-light-on-surface-variant">
                  {CATEGORY_LABELS[item.category] || 'Pemberitahuan'}
                </span>
              </div>
              <span className="mt-1 block font-body text-body-sm text-light-on-surface-variant">{item.detail}</span>
              <div className="mt-2 flex items-center justify-between gap-2 font-body text-label-sm text-light-on-surface-variant">
                <span>{fmtDateTime(item.created_at)}</span>
                <span className="flex items-center gap-2">
                  <span>{item.is_read ? 'Sudah dibaca' : 'Belum dibaca'}</span>
                  {item.link && <span className="font-medium text-brand-blue">Buka →</span>}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );

  return { count, show: () => setOpen(true), dialog };
}
