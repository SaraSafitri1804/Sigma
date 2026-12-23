import { useCallback, useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import DownloadMenu from '../../components/DownloadMenu';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';
import DocumentPreview from '../../components/DocumentPreview';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { adminApi, docs } from '../../lib/api';
import { fmtDate, fmtDateTime } from '../../lib/format';

const PAGE_SIZE = 7;
const fieldCls =
  'rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';

export default function AllDocuments() {
  const toast = useToast();
  const { refresh } = useAuth();
  const [list, setList] = useState(null);
  const [notice, setNotice] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);

  const load = useCallback(() => {
    adminApi
      .documents()
      .then((rows) => setList(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setList([]);
        if (e.status === 404 || e.status === 501) {
          setNotice('Endpoint Semua Dokumen (Admin read-only) akan aktif setelah integrasi backend Fase 4.');
        } else if (e.status === 403) {
          refresh().catch(() => {});
        } else {
          toast(e.message, 'error');
        }
      });
  }, [toast, refresh]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (list || []).filter((d) => {
      const st = String(d.status || '').toLowerCase();
      const name = String(d.name || '').toLowerCase();
      const student = String(d.student_name || d.requester_name || '').toLowerCase();
      const lecturer = String(d.lecturer_name || d.signer_name || '').toLowerCase();
      return (!status || st === status) && (!term || name.includes(term) || student.includes(term) || lecturer.includes(term));
    });
  }, [list, q, status]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const rows = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);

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
      <PageHeader title="Semua Dokumen" subtitle="Pantau seluruh dokumen di SIGMA (hanya lihat)." />

      {notice && (
        <div role="status" className="rounded-md bg-light-primary-container text-light-on-primary-container px-4 py-3 font-body text-body-sm">
          {notice}
        </div>
      )}

      <section className="bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col">
        <div className="p-5 border-b border-light-outline-variant flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-lg flex items-center">
            <Icon name="search" className="text-title-md text-light-outline absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama dokumen, pengaju, atau penanda tangan..."
              className={`${fieldCls} w-full pl-9 pr-3`}
            />
          </div>
          <label className="flex items-center gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant shrink-0">Status:</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className={fieldCls}
            >
              <option value="">Semua</option>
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
          </label>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {['Nama Dokumen', 'Pengaju', 'Penanda Tangan', 'Status', 'Tanggal'].map((h) => (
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
                const hasResult = ['signed', 'ditandatangani', 'valid', 'revoked', 'dicabut'].includes(st) && (d.signature_id || d.token);
                return (
                  <tr key={d.id} className="hover:bg-light-surface-container-low transition-colors">
                    <td className="py-3.5 px-4 font-body text-body-md font-medium text-light-on-surface">{d.name}</td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">
                      {d.student_name || d.requester_name || '-'}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">
                      {d.lecturer_name || d.signer_name || '-'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      <div>{fmtDate(d.signed_at || d.created_at)}</div>
                      <div className="text-label-sm text-light-on-surface-variant/80">
                        Diperbarui: {fmtDateTime(d.updated_at || d.processed_at || d.signed_at || d.created_at)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setDetail(d)}
                          className="h-8 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container inline-flex items-center gap-1.5 font-body text-label-sm cursor-pointer"
                        >
                          <Icon name="visibility" className="text-title-md" />
                          <span>Lihat</span>
                        </button>
                        {hasResult && <DownloadMenu doc={d} onPick={handleDownload} compact />}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {list && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    {list.length === 0 ? 'Belum ada dokumen di sistem.' : 'Tidak ada dokumen yang cocok dengan filter.'}
                  </td>
                </tr>
              )}
              {!list && (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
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

      {detail && (
        <Modal
          title="Detail Dokumen"
          maxWidth="max-w-3xl"
          onClose={() => setDetail(null)}
          footer={
            detail.token ? (
              <a
                href={`/verify/${detail.token}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue inline-flex items-center gap-1.5 font-body text-label-lg"
              >
                <Icon name="open_in_new" className="text-title-md" />
                <span>Buka Halaman Verifikasi</span>
              </a>
            ) : null
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-7">
              <DocumentPreview docId={detail.id} pageCount={detail.page_count} />
            </div>
            <dl className="md:col-span-5 flex flex-col gap-3 font-body text-body-sm">
              <div>
                <dt className="text-light-on-surface-variant">Nama Dokumen</dt>
                <dd className="text-light-on-surface font-medium">{detail.name}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Jenis &amp; Bidang Studi</dt>
                <dd className="text-light-on-surface">
                  {detail.type || '-'} · {detail.field_of_study || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Pengaju</dt>
                <dd className="text-light-on-surface">{detail.student_name || detail.requester_name || '-'}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Penanda Tangan Tujuan</dt>
                <dd className="text-light-on-surface">{detail.lecturer_name || detail.signer_name || '-'}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Jumlah Halaman &amp; Format Asli</dt>
                <dd className="text-light-on-surface">
                  {detail.page_count || 1} halaman ({String(detail.original_format || 'pdf').toUpperCase()})
                </dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Informasi Tambahan</dt>
                <dd className="text-light-on-surface whitespace-pre-line">{detail.additional_info || '-'}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Status</dt>
                <dd className="mt-1">
                  <StatusBadge status={detail.status} />
                </dd>
              </div>
              {detail.rejection_reason && (
                <div>
                  <dt className="text-light-on-surface-variant">Alasan Penolakan</dt>
                  <dd className="text-action-red">{detail.rejection_reason}</dd>
                </div>
              )}
            </dl>
          </div>
        </Modal>
      )}
    </>
  );
}
