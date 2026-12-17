import Icon from './Icon';

export default function Pagination({ page, totalPages, totalItems, shownCount, pageSize, noun = 'data', onPageChange, extra }) {
  if (totalItems === 0) {
    return (
      <footer className="flex flex-col sm:flex-row items-center justify-between gap-4 px-5 py-4 border-t border-light-outline-variant bg-light-surface-container-low">
        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">Tidak ada {noun}</p>
      </footer>
    );
  }

  const start = (page - 1) * pageSize + 1;
  const end = (page - 1) * pageSize + shownCount;
  const pageButtons = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => totalPages <= 7 || p === 1 || p === totalPages || Math.abs(p - page) <= 1
  );

  return (
    <footer className="flex flex-col sm:flex-row items-center justify-between gap-4 px-5 py-4 border-t border-light-outline-variant bg-light-surface-container-low">
      <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
        Menampilkan {start}–{end} dari {totalItems} {noun}
        {extra ? ` • ${extra}` : ''}
      </p>
      <nav aria-label="Navigasi halaman" className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Halaman sebelumnya"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
          className="w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Icon name="chevron_left" className="text-title-md" />
        </button>
        {pageButtons.map((p, idx) => (
          <span key={p} className="flex items-center gap-1.5">
            {idx > 0 && p - pageButtons[idx - 1] > 1 && (
              <span className="px-1 font-body text-body-sm text-light-on-surface-variant">...</span>
            )}
            <button
              type="button"
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onPageChange(p)}
              className={`w-8 h-8 rounded font-body text-label-sm tabular-nums cursor-pointer ${
                p === page
                  ? 'bg-brand-blue text-light-on-primary'
                  : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              {p}
            </button>
          </span>
        ))}
        <button
          type="button"
          aria-label="Halaman berikutnya"
          disabled={page === totalPages}
          onClick={() => onPageChange(page + 1)}
          className="w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Icon name="chevron_right" className="text-title-md" />
        </button>
      </nav>
    </footer>
  );
}
