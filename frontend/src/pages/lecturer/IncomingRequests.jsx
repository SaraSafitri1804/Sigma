import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import Pagination from '../../components/Pagination';
import Modal from '../../components/Modal';
import DocumentPreview from '../../components/DocumentPreview';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { requestsApi } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import { RejectRequestModal } from './LecturerDashboard';

const PAGE_SIZE = 5;
const fieldCls =
  'rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';

export default function IncomingRequests() {
  const navigate = useNavigate();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [notice, setNotice] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [rejectItem, setRejectItem] = useState(null);
  const [detailItem, setDetailItem] = useState(null);

  const load = useCallback(() => {
    requestsApi
      .listIncoming()
      .then((rows) => setList(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setList([]);
        if (e.status === 404 || e.status === 501) {
          setNotice('Endpoint permintaan masuk mahasiswa akan aktif setelah integrasi backend Fase 4.');
        } else {
          toast(e.message, 'error');
        }
      });
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const l = list || [];
    const norm = (s) => String(s || '').toLowerCase();
    return {
      pending: l.filter((r) => ['pending', 'menunggu', 'approved'].includes(norm(r.status))).length,
      signed: l.filter((r) => ['signed', 'ditandatangani', 'valid'].includes(norm(r.status))).length,
      rejected: l.filter((r) => ['rejected', 'ditolak'].includes(norm(r.status))).length,
    };
  }, [list]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (list || []).filter((r) => {
      const st = String(r.status || '').toLowerCase();
      const name = String(r.doc_name || r.name || '').toLowerCase();
      const student = String(r.student_name || r.requester_name || '').toLowerCase();
      return (!status || st === status) && (!term || name.includes(term) || student.includes(term));
    });
  }, [list, q, status]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const rows = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);

  async function acceptAndSign(item) {
    try {
      const st = String(item.status || '').toLowerCase();
      if (st === 'pending' || st === 'menunggu') {
        await requestsApi.approve(item.id);
      }
      navigate(`/tanda-tangani?requestId=${encodeURIComponent(item.id)}&docId=${encodeURIComponent(item.document_id)}`, {
        state: { request: item },
      });
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <PageHeader title="Permintaan Masuk" subtitle="Surat yang diajukan kepada Anda untuk ditandatangani." />

      {notice && (
        <div role="status" className="rounded-md bg-light-primary-container text-light-on-primary-container px-4 py-3 font-body text-body-sm">
          {notice}
        </div>
      )}

      <section aria-label="Ringkasan permintaan masuk" className="sigma-summary-strip">
        <StatCard label="Menunggu" value={stats.pending} icon="schedule" tone="secondary" loading={!list} />
        <StatCard label="Ditandatangani" value={stats.signed} icon="verified" tone="blue" loading={!list} />
        <StatCard label="Ditolak" value={stats.rejected} icon="cancel" tone="red" loading={!list} />
      </section>

      <section className="bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col">
        <div className="p-5 border-b border-light-outline-variant flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md flex items-center">
            <Icon name="search" className="text-title-md text-light-outline absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama dokumen atau pengaju"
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
              <option value="pending">Menunggu</option>
              <option value="approved">Diterima</option>
              <option value="signed">Ditandatangani</option>
              <option value="rejected">Ditolak</option>
              <option value="revoked">Dicabut</option>
            </select>
          </label>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {['Nama Dokumen', 'Pengaju', 'Jenis Dokumen', 'Tanggal Diajukan', 'Status'].map((h) => (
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
              {rows.map((item) => {
                const st = String(item.status || '').toLowerCase();
                const isActionable = ['pending', 'menunggu', 'approved'].includes(st);
                return (
                  <tr key={item.id} className="hover:bg-light-surface-container-low transition-colors">
                    <td className="py-3.5 px-4 font-body text-body-md font-medium text-light-on-surface">
                      {item.doc_name || item.name}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">
                      {item.student_name || item.requester_name || '-'}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">
                      {item.doc_type || item.type || '-'}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {fmtDate(item.created_at)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="px-3.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer"
                        >
                          Lihat
                        </button>
                        {isActionable && (
                          <>
                            <button
                              type="button"
                              onClick={() => acceptAndSign(item)}
                              className="px-3.5 py-1.5 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-sm cursor-pointer"
                            >
                              Tandatangani
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectItem(item)}
                              className="px-3.5 py-1.5 rounded border border-status-revoked/40 text-action-red hover:bg-status-revoked-container font-body text-label-sm cursor-pointer"
                            >
                              Tolak
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {list && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    {list.length === 0 ? 'Belum ada permintaan masuk.' : 'Tidak ada permintaan yang cocok dengan pencarian.'}
                  </td>
                </tr>
              )}
              {!list && (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Memuat permintaan…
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
          noun="permintaan"
          onPageChange={setPage}
        />
      </section>

      {rejectItem && (
        <RejectRequestModal
          reqItem={rejectItem}
          onClose={() => setRejectItem(null)}
          onDone={() => {
            setRejectItem(null);
            load();
          }}
        />
      )}

      {detailItem && (
        <Modal
          title="Detail Permintaan"
          maxWidth="max-w-3xl"
          onClose={() => setDetailItem(null)}
          footer={
            ['pending', 'menunggu', 'approved'].includes(String(detailItem.status || '').toLowerCase()) ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailItem;
                    setDetailItem(null);
                    setRejectItem(target);
                  }}
                  className="px-4 py-2 rounded border border-status-revoked/40 text-action-red hover:bg-status-revoked-container font-body text-label-lg cursor-pointer"
                >
                  Tolak
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailItem;
                    setDetailItem(null);
                    acceptAndSign(target);
                  }}
                  className="px-4 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer"
                >
                  Terima &amp; Tandatangani
                </button>
              </>
            ) : null
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-7">
              <DocumentPreview docId={detailItem.document_id} pageCount={detailItem.page_count} />
            </div>
            <dl className="md:col-span-5 flex flex-col gap-3 font-body text-body-sm">
              <div>
                <dt className="text-light-on-surface-variant">Nama Dokumen</dt>
                <dd className="text-light-on-surface font-medium">{detailItem.doc_name || detailItem.name}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Pengaju</dt>
                <dd className="text-light-on-surface">{detailItem.student_name || detailItem.requester_name || '-'}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Jenis &amp; Bidang Studi</dt>
                <dd className="text-light-on-surface">
                  {detailItem.doc_type || detailItem.type || '-'} · {detailItem.field_of_study || '-'}
                </dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Jumlah Halaman &amp; Format Asli</dt>
                <dd className="text-light-on-surface">
                  {detailItem.page_count || 1} halaman ({String(detailItem.original_format || 'pdf').toUpperCase()})
                </dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Informasi Tambahan</dt>
                <dd className="text-light-on-surface whitespace-pre-line">{detailItem.additional_info || '-'}</dd>
              </div>
              <div>
                <dt className="text-light-on-surface-variant">Status</dt>
                <dd className="mt-1">
                  <StatusBadge status={detailItem.status} />
                </dd>
              </div>
              {detailItem.rejection_reason && (
                <div>
                  <dt className="text-light-on-surface-variant">Alasan Penolakan</dt>
                  <dd className="text-action-red">{detailItem.rejection_reason}</dd>
                </div>
              )}
            </dl>
          </div>
        </Modal>
      )}
    </>
  );
}
