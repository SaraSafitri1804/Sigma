import { useEffect, useState } from 'react';
import Icon from './Icon';
import { docs, isMock } from '../lib/api';

export default function DocumentPreview({ docId, pageCount = 1 }) {
  const total = Math.max(1, Number(pageCount) || 1);
  const [page, setPage] = useState(1);
  const [src, setSrc] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPage(1);
  }, [docId]);

  useEffect(() => {
    if (!docId || isMock) return;
    let url = '';
    let cancelled = false;
    setLoading(true);
    setError('');
    docs
      .previewUrl(docId, page)
      .then((u) => {
        if (cancelled) {
          URL.revokeObjectURL(u);
          return;
        }
        url = u;
        setSrc(u);
      })
      .catch((e) => {
        if (!cancelled) {
          setSrc('');
          setError(e.message || 'Pratinjau dokumen tidak tersedia.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [docId, page]);

  if (!docId) return null;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-body text-label-sm text-light-on-surface-variant">Pratinjau Dokumen</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="w-7 h-7 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            <Icon name="chevron_left" className="text-title-md" />
          </button>
          <span className="font-body text-body-sm text-light-on-surface tabular-nums px-1">
            Hal. {page} / {total}
          </span>
          <button
            type="button"
            aria-label="Halaman berikutnya"
            disabled={page >= total || loading}
            onClick={() => setPage((p) => Math.min(total, p + 1))}
            className="w-7 h-7 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            <Icon name="chevron_right" className="text-title-md" />
          </button>
        </div>
      </div>

      <div className="bg-light-surface-container rounded-md p-3 flex items-center justify-center min-h-[260px] max-h-[420px] overflow-auto border border-light-outline-variant">
        {loading && (
          <span className="font-body text-body-sm text-light-on-surface-variant">Memuat pratinjau halaman…</span>
        )}
        {!loading && error && (
          <span className="font-body text-body-sm text-light-on-surface-variant text-center px-3">{error}</span>
        )}
        {!loading && !error && src && (
          <img
            src={src}
            alt={`Pratinjau dokumen halaman ${page}`}
            className="max-w-full max-h-[390px] w-auto h-auto rounded shadow-sm bg-light-surface-container-lowest object-contain"
          />
        )}
      </div>
    </div>
  );
}
