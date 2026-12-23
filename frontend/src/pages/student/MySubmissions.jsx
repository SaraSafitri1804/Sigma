import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/StatusBadge';
import DownloadMenu from '../../components/DownloadMenu';
import Pagination from '../../components/Pagination';
import { useToast } from '../../components/Toast';
import { docs, requestsApi } from '../../lib/api';
import { fmtDate, fmtDateTime } from '../../lib/format';

const PAGE_SIZE = 8;
const field =
  'rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';
const card = 'bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col';

export default function MySubmissions() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [f, setF] = useState({ status: '', q: '' });
  const [page, setPage] = useState(1);

  const loadMine = useCallback(() => {
    requestsApi
      .listMine()
      .then((rows) => {
        setList(Array.isArray(rows) ? rows : []);
        setError('');
      })
      .catch((e) => {
        setList([]);
        setError(e.message);
      });
  }, []);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return (list || []).filter((d) => {
      const st = String(d.status || '').toLowerCase();
      const statusOk = !f.status || st === f.status;
      const qOk =
        !q ||
        (d.name || '').toLowerCase().includes(q) ||
        (d.type || '').toLowerCase().includes(q) ||
        (d.lecturer_label || d.lecturer_name || d.signer_name || '').toLowerCase().includes(q);
      return statusOk && qOk;
    });
  }, [list, f]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const rows = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);

  const set = (k) => (e) => {
    setF((prev) => ({ ...prev, [k]: e.target.value }));
    setPage(1);
  };

  async function handleDownload(doc, fmt) {
    try {
      await docs.download(doc.signature_id || doc.id, fmt.key, doc.name);
      toast(`Mengunduh ${fmt.label}…`);
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Pengajuan Saya"
        subtitle="Pantau status pengajuan dokumen Anda dan unduh hasil yang telah ditandatangani."
        actions={
          <Link
            to="/ajukan-surat"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container transition-colors shadow-sm font-body text-label-lg"
          >
            <Icon name="add" className="text-title-md" />
            <span>Ajukan Surat</span>
          </Link>
        }
      />

      {error && (
        <div role="alert" className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-3 font-body text-body-sm">
          {error}
        </div>
      )}

      <section className={card}>
        <header className="p-5 border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md flex items-center">
            <Icon name="search" className="text-title-md text-light-on-surface-variant absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={f.q}
              onChange={set('q')}
              placeholder="Cari nama dokumen atau dosen tujuan..."
              aria-label="Cari pengajuan"
              className={`${field} w-full pl-9 pr-3`}
            />
          </div>
          <div className="flex items-center gap-2">
            <select value={f.status} onChange={set('status')} aria-label="Filter status" className={field}>
              <option value="">Semua Status</option>
              <option value="draft">Draf</option>
              <option value="pending">Menunggu</option>
              <option value="reviewing">Dalam Peninjauan</option>
              <option value="approved">Diterima</option>
              <option value="signed">Ditandatangani</option>
              <option value="completed">Selesai</option>
              <option value="rejected">Ditolak</option>
              <option value="cancelled">Dibatalkan</option>
              <option value="revoked">Dicabut</option>
            </select>
          </div>
        </header>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {['Nama Dokumen', 'Penanda Tangan Tujuan', 'Tanggal Diajukan', 'Status'].map((h) => (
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
              {rows.map((d) => {
                const st = String(d.status || '').toLowerCase();
                const token = d.verify_token || d.token;
                const canDownload = ['signed', 'ditandatangani', 'valid'].includes(st) && (d.signature_id || token);
                return (
                  <tr key={d.id} className="hover:bg-light-surface-container-low transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-body text-body-md font-medium text-light-on-surface">{d.name}</div>
                      {(d.type || d.field_of_study) && (
                        <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                          {[d.type, d.field_of_study].filter(Boolean).join(' • ')}
                        </p>
                      )}
                      {(st === 'rejected' || st === 'ditolak') && d.rejection_reason && (
                        <p className="font-body text-body-sm text-action-red mt-0.5">
                          Alasan ditolak: {d.rejection_reason}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">
                      {d.lecturer_label || d.signer_name || '-'}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      <div>{fmtDate(d.created_at || d.submitted_at)}</div>
                      <div className="text-label-sm text-light-on-surface-variant/80">
                        Diperbarui: {fmtDateTime(d.updated_at || d.processed_at || d.created_at || d.submitted_at)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {canDownload || token ? (
                        <div className="flex items-center justify-end gap-2">
                          {token && (
                            <a
                              href={`/verify/${token}`}
                              target="_blank"
                              rel="noreferrer"
                              className="h-8 px-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container inline-flex items-center gap-1 font-body text-label-sm"
                            >
                              <Icon name="visibility" className="text-title-md" />
                              <span>Lihat</span>
                            </a>
                          )}
                          {canDownload && <DownloadMenu doc={d} onPick={handleDownload} compact />}
                        </div>
                      ) : (
                        <span className="font-body text-body-md text-light-on-surface-variant">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {list && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    {allEmptyMessage(list, f)}
                  </td>
                </tr>
              )}
              {!list && (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Memuat pengajuan…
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
          noun="pengajuan"
          onPageChange={setPage}
        />
      </section>
    </>
  );
}

function allEmptyMessage(list, f) {
  if (!list || list.length === 0) return 'Belum ada pengajuan surat. Klik "Ajukan Surat" untuk memulai.';
  if (f.q || f.status) return 'Tidak ada pengajuan yang cocok dengan filter pencarian.';
  return 'Belum ada pengajuan surat.';
}
