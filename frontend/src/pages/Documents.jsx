import { useCallback, useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../components/Layout';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import DownloadMenu from '../components/DownloadMenu';
import QrModal from '../components/QrModal';
import Pagination from '../components/Pagination';
import { useToast } from '../components/Toast';
import { docs } from '../lib/api';
import { dayKey, fmtDate } from '../lib/format';

const PAGE_SIZE = 5;
const field =
  'rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';
const iconBtn =
  'h-8 px-2.5 rounded inline-flex items-center gap-1.5 font-body text-label-sm transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

function RevokeModal({ doc, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function submit() {
    setBusy(true);
    try {
      await docs.revoke(doc.id, reason.trim());
      toast('Tanda tangan dicabut.');
      onDone();
    } catch (e) {
      toast(e.message, 'error');
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Cabut Tanda Tangan?"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="px-5 py-2 rounded bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container font-body text-label-lg cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Memproses…' : 'Cabut'}
          </button>
        </>
      }
    >
      <p className="font-body text-body-md text-light-on-surface">
        Tanda tangan pada <strong>{doc.name}</strong> akan dicabut secara permanen. Hasil scan QR akan menampilkan status{' '}
        <strong>Dicabut</strong>.
      </p>
      <label className="flex flex-col gap-1.5">
        <span className="font-body text-label-sm text-light-on-surface">Alasan (opsional)</span>
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Tuliskan alasan pencabutan tanda tangan..."
          className={`${field} w-full px-3.5 py-2.5`}
        />
      </label>
    </Modal>
  );
}

export default function Documents() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [f, setF] = useState({ status: '', date: '', q: '' });
  const [page, setPage] = useState(1);
  const [qrDoc, setQrDoc] = useState(null);
  const [revokeDoc, setRevokeDoc] = useState(null);

  const load = useCallback(() => {
    docs
      .list()
      .then(setList)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const targetDay = f.date ? +f.date.replaceAll('-', '') : null;
    return (list || []).filter((d) => {
      const k = dayKey(d.signed_at);
      return (
        (!f.status || d.status === f.status) &&
        (!targetDay || k === targetDay) &&
        (!q || d.name.toLowerCase().includes(q) || (d.type || '').toLowerCase().includes(q))
      );
    });
  }, [list, f]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const rows = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    setPage(1);
  };

  async function download(doc, fmt) {
    try {
      await docs.download(doc.id, fmt.key, doc.name);
      toast(`Mengunduh ${fmt.label}…`);
    } catch (e) {
      toast(e.message, e.status === 501 ? 'info' : 'error');
    }
  }

  return (
    <>
      <PageHeader title="Daftar Dokumen" subtitle="Dokumen yang sudah Anda tandatangani." />

      {error && (
        <div role="alert" className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-3 font-body text-body-sm">
          {error}
        </div>
      )}

      <section className="bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col">
        <div className="p-5 border-b border-light-outline-variant flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 max-w-md flex items-center">
            <Icon name="search" className="text-title-md text-light-outline absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={f.q}
              onChange={set('q')}
              placeholder="Cari nama dokumen..."
              className={`${field} w-full pl-9 pr-3`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              <span className="font-body text-label-sm text-light-on-surface-variant">Status:</span>
              <select value={f.status} onChange={set('status')} className={field}>
                <option value="">Semua</option>
                <option value="valid">Valid</option>
                <option value="revoked">Dicabut</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span className="font-body text-label-sm text-light-on-surface-variant">Tanggal:</span>
              <input type="date" aria-label="Filter tanggal" value={f.date} onChange={set('date')} className={`${field} tabular-nums`} />
            </label>
            {(f.q || f.status || f.date) && (
              <button
                type="button"
                onClick={() => {
                  setF({ status: '', date: '', q: '' });
                  setPage(1);
                }}
                className="px-3 py-2 rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container font-body text-label-sm cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {['Nama Dokumen', 'Jenis', 'Tanggal Ditandatangani', 'Status'].map((h) => (
                  <th key={h} scope="col" className="py-3.5 px-4 font-body text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    {h}
                  </th>
                ))}
                <th scope="col" className="py-3.5 px-4 font-body text-label-sm text-light-on-surface-variant text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {rows.map((d) => (
                <tr key={d.id} className="hover:bg-light-surface-container-low transition-colors duration-state-change">
                  <td className="py-3.5 px-4 font-body text-body-md font-medium text-light-on-surface">{d.name}</td>
                  <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">{d.type || '-'}</td>
                  <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                    {fmtDate(d.signed_at)}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <a
                        href={`/verify/${d.token}`}
                        target="_blank"
                        rel="noreferrer"
                        className={`${iconBtn} border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container`}
                      >
                        <Icon name="visibility" className="text-title-md" />
                        <span>Lihat</span>
                      </a>
                      <DownloadMenu doc={d} onPick={download} compact />
                      <button
                        type="button"
                        onClick={() => setQrDoc(d)}
                        className={`${iconBtn} bg-light-primary-container text-light-on-primary-container hover:bg-brand-blue hover:text-light-on-primary`}
                      >
                        <Icon name="qr_code_2" className="text-title-md" />
                        <span>Tampilkan QR</span>
                      </button>
                      {d.status !== 'revoked' && (
                        <button
                          type="button"
                          onClick={() => setRevokeDoc(d)}
                          className={`${iconBtn} bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container`}
                        >
                          <Icon name="block" className="text-title-md" />
                          <span>Cabut</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {list && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    {list.length === 0
                      ? 'Belum ada dokumen bertanda tangan.'
                      : 'Tidak ada dokumen yang cocok dengan filter.'}
                  </td>
                </tr>
              )}
              {!list && !error && (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Memuat dokumen…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={cur}
          totalPages={pages}
          totalItems={filtered.length}
          shownCount={rows.length}
          pageSize={PAGE_SIZE}
          noun="dokumen"
          onPageChange={setPage}
        />
      </section>

      {qrDoc && <QrModal doc={qrDoc} onClose={() => setQrDoc(null)} />}
      {revokeDoc && (
        <RevokeModal
          doc={revokeDoc}
          onClose={() => setRevokeDoc(null)}
          onDone={() => {
            setRevokeDoc(null);
            load();
          }}
        />
      )}
    </>
  );
}
