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
  const [selectedId, setSelectedId] = useState(null);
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

      <section aria-label="Statistik dosen" className="sigma-summary-strip">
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 flex flex-col gap-3">
          <header className="flex items-center justify-between gap-3">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Permintaan Masuk</h2>
            <Link to="/permintaan-masuk" className="text-label-sm text-brand-blue hover:underline">Lihat semua</Link>
          </header>
          {!incoming && <p className="rounded-lg bg-white p-5 text-body-md">Memuat permintaan…</p>}
          {incoming && !pendingItems.length && <p className="rounded-lg bg-white p-5 text-body-md text-light-on-surface-variant">Tidak ada permintaan yang menunggu.</p>}
          {pendingItems.slice(0, 5).map((item) => {
            const active = (pendingItems.find((row) => row.id === selectedId) || pendingItems[0])?.id === item.id;
            return (
              <button key={item.id} type="button" aria-pressed={active} onClick={() => setSelectedId(item.id)}
                className={`rounded-lg border p-4 text-left ${active ? 'bg-brand-blue border-brand-blue text-white' : 'bg-white border-light-outline-variant text-light-on-surface hover:bg-light-primary-container'}`}>
                <div className="flex items-start gap-3">
                  <Icon name="description" className="text-headline-md shrink-0" />
                  <div className="min-w-0">
                    <p className="text-title-md break-words">{item.doc_name || item.name}</p>
                    <p className="text-body-sm mt-1">{item.student_name || item.requester_name || '—'}</p>
                    <p className="text-label-sm mt-2">{fmtDate(item.created_at)}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
        {pendingItems.length > 0 && <section className="lg:col-span-7 rounded-lg border border-light-outline-variant bg-white p-6 shadow-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface">Detail Permintaan</h2>
          {(() => {
            const item = pendingItems.slice(0, 5).find((row) => row.id === selectedId) || pendingItems[0];
            return item ? (
              <div className="mt-5 flex flex-col gap-5">
                <h3 className="text-headline-md">{item.doc_name || item.name}</h3>
                <StatusBadge status={item.status} />
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-light-outline-variant pt-4">
                  <div><dt className="text-label-sm text-light-on-surface-variant">Pengaju</dt><dd>{item.student_name || item.requester_name || '—'}</dd></div>
                  <div><dt className="text-label-sm text-light-on-surface-variant">Tanggal</dt><dd>{fmtDate(item.created_at)}</dd></div>
                </dl>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => navigate(`/tanda-tangani?requestId=${encodeURIComponent(item.id)}&docId=${encodeURIComponent(item.document_id)}`, { state: { request: item } })} className="rounded-full border border-light-outline-variant px-4 py-2 text-label-lg">Tinjau</button>
                  <button type="button" onClick={() => handleAcceptAndSign(item)} className="rounded-full bg-brand-blue px-4 py-2 text-label-lg text-white">Tandatangani</button>
                  <button type="button" onClick={() => setRejectItem(item)} className="rounded-full border border-status-revoked/40 px-4 py-2 text-label-lg text-action-red">Tolak</button>
                </div>
              </div>
            ) : <p className="mt-4 text-body-md text-light-on-surface-variant">Pilih permintaan untuk melihat detail.</p>;
          })()}
        </section>}
      </div>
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
