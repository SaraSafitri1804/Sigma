import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { docs, requestsApi } from '../../lib/api';
import { fmtDate, fullName } from '../../lib/format';

const card = 'bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)]';

export function RejectRequestModal({ reqItem, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function submit() {
    setBusy(true);
    try {
      await requestsApi.reject(reqItem.id, reason.trim());
      toast('Permintaan ditolak.');
      onDone();
    } catch (e) {
      toast(e.message, 'error');
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Tolak Permintaan"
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
            {busy ? 'Memproses…' : 'Tolak'}
          </button>
        </>
      }
    >
      <p className="font-body text-body-md text-light-on-surface">
        Anda akan menolak pengajuan <strong>{reqItem.doc_name || reqItem.name}</strong> dari{' '}
        <strong>{reqItem.student_name || reqItem.requester_name || 'Mahasiswa'}</strong>.
      </p>
      <label className="flex flex-col gap-1.5">
        <span className="font-body text-label-sm text-light-on-surface">Alasan Penolakan (opsional)</span>
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Tuliskan alasan penolakan surat..."
          className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none"
        />
      </label>
    </Modal>
  );
}

export default function LecturerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [signedList, setSignedList] = useState(null);
  const [incoming, setIncoming] = useState(null);
  const [rejectItem, setRejectItem] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(() => {
    docs
      .list()
      .then((rows) => setSignedList(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setError(e.message);
        setSignedList([]);
      });

    requestsApi
      .listIncoming()
      .then((rows) => setIncoming(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setIncoming([]);
        if (e.status === 404 || e.status === 501) {
          setNotice('Endpoint permintaan masuk mahasiswa akan aktif setelah integrasi backend Fase 4.');
        }
      });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const s = signedList || [];
    const inc = incoming || [];
    const norm = (v) => String(v || '').toLowerCase();
    const pending = inc.filter((r) => ['pending', 'menunggu', 'approved'].includes(norm(r.status))).length;
    const rejected = inc.filter((r) => ['rejected', 'ditolak'].includes(norm(r.status))).length;
    const valid = s.filter((d) => norm(d.status) === 'valid').length;
    const revoked = s.filter((d) => norm(d.status) === 'revoked').length;
    return { pending, signed: valid + revoked, rejected, revoked };
  }, [signedList, incoming]);

  const pendingItems = useMemo(() => {
    const norm = (v) => String(v || '').toLowerCase();
    return (incoming || []).filter((r) => ['pending', 'menunggu', 'approved'].includes(norm(r.status)));
  }, [incoming]);

  async function handleAcceptAndSign(item) {
    try {
      if (String(item.status || '').toLowerCase() === 'pending' || String(item.status || '').toLowerCase() === 'menunggu') {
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
      <PageHeader
        title="Dashboard"
        subtitle={`Halo, ${fullName(user)}`}
        actions={
          <Link
            to="/dokumen"
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg shadow-sm"
          >
            <Icon name="description" className="text-title-md text-brand-blue" />
            <span>Lihat Daftar Dokumen</span>
          </Link>
        }
      />

      {error && (
        <div role="alert" className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-3 font-body text-body-sm">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-md bg-light-primary-container text-light-on-primary-container px-4 py-3 font-body text-body-sm">
          {notice}
        </div>
      )}

      <section aria-label="Statistik dosen" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Permintaan Masuk"
          value={stats.pending}
          hint="belum diproses"
          icon="inbox"
          tone="secondary"
          loading={!incoming}
        />
        <StatCard
          label="Sudah Ditandatangani"
          value={stats.signed}
          icon="verified"
          tone="blue"
          loading={!signedList}
        />
        <StatCard
          label="Ditolak"
          value={stats.rejected}
          icon="cancel"
          tone="neutral"
          loading={!incoming}
        />
        <StatCard
          label="Dicabut"
          value={stats.revoked}
          icon="block"
          tone="red"
          loading={!signedList}
        />
      </section>

      <section className={`${card} p-6 flex flex-col gap-4`}>
        <header className="flex items-center justify-between gap-4">
          <h2 className="font-headline text-headline-sm text-light-on-surface">Permintaan Masuk Terbaru</h2>
          <Link to="/permintaan-masuk" className="font-body text-label-sm text-brand-blue hover:underline shrink-0">
            Lihat semua
          </Link>
        </header>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {['Nama Dokumen', 'Pengaju', 'Tanggal', 'Status'].map((h) => (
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
              {pendingItems.slice(0, 5).map((item) => (
                <tr key={item.id} className="hover:bg-light-surface-container-low transition-colors">
                  <td className="py-3.5 px-4 font-body text-body-md font-medium text-light-on-surface">
                    {item.doc_name || item.name}
                  </td>
                  <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">
                    {item.student_name || item.requester_name || '-'}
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
                        onClick={() =>
                          navigate(`/tanda-tangani?requestId=${encodeURIComponent(item.id)}&docId=${encodeURIComponent(item.document_id)}`, {
                            state: { request: item },
                          })
                        }
                        className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer"
                      >
                        Tinjau
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAcceptAndSign(item)}
                        className="px-3 py-1.5 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-sm cursor-pointer"
                      >
                        Tandatangani
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectItem(item)}
                        className="px-3 py-1.5 rounded border border-status-revoked/40 text-action-red hover:bg-status-revoked-container font-body text-label-sm cursor-pointer"
                      >
                        Tolak
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {incoming && pendingItems.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Tidak ada permintaan masuk yang menunggu diproses.
                  </td>
                </tr>
              )}
              {!incoming && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Memuat permintaan…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {rejectItem && (
        <RejectRequestModal
          reqItem={rejectItem}
          onClose={() => setRejectItem(null)}
          onDone={() => {
            setRejectItem(null);
            loadData();
          }}
        />
      )}
    </>
  );
}
