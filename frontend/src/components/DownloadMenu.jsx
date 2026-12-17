import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

export const DOWNLOAD_FORMATS = [
  { key: 'pdf', label: 'PDF', icon: 'picture_as_pdf', cls: 'text-action-red' },
  { key: 'png', label: 'Gambar (PNG/JPG)', icon: 'image', cls: 'text-brand-blue' },
  { key: 'docx', label: 'Word (.docx)', icon: 'article', cls: 'text-light-secondary' },
  { key: 'zip', label: 'ZIP (Semua Format)', icon: 'folder_zip', cls: 'text-light-on-surface-variant' },
];

export default function DownloadMenu({ doc, onPick, compact = false }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ right: 0 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  function toggle() {
    if (open) return setOpen(false);
    const r = btnRef.current.getBoundingClientRect();
    const menuH = DOWNLOAD_FORMATS.length * 40 + 12;
    const openUp = r.bottom + menuH > window.innerHeight && r.top > menuH;
    setPos({
      right: Math.max(8, window.innerWidth - r.right),
      ...(openUp ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }),
    });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const outside = (e) => {
      if (btnRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      close();
    };
    const esc = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-haspopup="true"
        aria-expanded={open}
        className={`inline-flex items-center gap-1 ${compact ? 'h-8 px-2.5' : 'h-8 px-3'} rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-primary-container hover:text-light-on-primary-container hover:border-brand-blue/30 font-body text-label-sm transition-colors cursor-pointer whitespace-nowrap`}
      >
        <Icon name="download" className="text-title-md" />
        <span>Unduh</span>
        <Icon name="expand_more" className="text-label-sm" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ position: 'fixed', ...pos }}
            className="w-52 rounded-md bg-light-surface-container-lowest shadow-[0_8px_24px_rgba(11,79,158,0.18)] border border-light-outline-variant py-1 z-50"
          >
            {DOWNLOAD_FORMATS.map((f) => (
              <button
                key={f.key}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onPick(doc, f);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 font-body text-body-sm text-light-on-surface hover:bg-light-surface-container-low text-left cursor-pointer"
              >
                <Icon name={f.icon} className={`text-title-md ${f.cls}`} />
                <span>{f.label}</span>
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
