import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';
import LetterPreview from '../../components/LetterPreview';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { docs, internshipApi, lettersApi, requestsApi } from '../../lib/api';
import { fmtDate, fmtDateTime, fullName } from '../../lib/format';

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
  const [sentLetters, setSentLetters] = useState(null);
  const [incomingLetters, setIncomingLetters] = useState(null);
  const [internships, setInternships] = useState(null);
  const [selectedInternship, setSelectedInternship] = useState(null);
  const [rejectInternshipReason, setRejectInternshipReason] = useState('');
  const [showRejectInternship, setShowRejectInternship] = useState(false);
  const [busyInternship, setBusyInternship] = useState(false);
  const [rejectItem, setRejectItem] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [showLetterPreview, setShowLetterPreview] = useState(false);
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

    lettersApi
      .listSent()
      .then((rows) => setSentLetters(Array.isArray(rows) ? rows : []))
      .catch(() => setSentLetters([]));

    lettersApi
      .listIncoming()
      .then((rows) => setIncomingLetters(Array.isArray(rows) ? rows : []))
      .catch(() => setIncomingLetters([]));

    internshipApi
      .listIncoming()
      .then((rows) => setInternships(Array.isArray(rows) ? rows : []))
      .catch(() => setInternships([]));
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

  async function handleLetterStatus(letterId, nextStatus) {
    try {
      await lettersApi.updateStatus(letterId, nextStatus);
      toast('Status surat diperbarui.');
      loadData();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function handleDownloadAttachment(ltr) {
    try {
      await lettersApi.downloadAttachment(ltr.id, ltr.attachment_name || 'lampiran-surat');
      toast('Mengunduh lampiran surat…');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function handleInternshipStatus(item, nextStatus, alasan = null) {
    setBusyInternship(true);
    try {
      const updated = await internshipApi.updateStatus(item.id, nextStatus, alasan);
      setInternships((prev) => (prev || []).map((x) => (x.id === item.id ? updated : x)));
      setSelectedInternship(updated);
      setShowRejectInternship(false);
      setRejectInternshipReason('');
      toast(`Status pengajuan diubah ke "${nextStatus}".`);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusyInternship(false);
    }
  }

  async function handleGenerateInternshipLetter(item) {
    setBusyInternship(true);
    try {
      const res = await internshipApi.generateLetter(item.id);
      toast('Surat pengantar magang berhasil dibuat. Silakan tempatkan tanda tangan elektronik.');
      setSelectedInternship(null);
      navigate(
        `/tanda-tangani?docId=${encodeURIComponent(res.document_id)}${res.request_id ? `&requestId=${encodeURIComponent(res.request_id)}` : ''}`,
        {
          state: {
            request: {
              id: res.request_id || res.pengajuan.id,
              document_id: res.document_id,
              doc_name: `Surat Pengantar Magang - ${item.nama_instansi}`,
              doc_type: 'Surat Pengantar Magang',
              field_of_study: item.mahasiswa_prodi || 'Umum',
              additional_info: `Instansi: ${item.nama_instansi} (${item.tanggal_mulai} s.d. ${item.tanggal_selesai})`,
              page_count: 1,
            },
          },
        }
      );
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusyInternship(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span>Halo, {fullName(user)}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-light-primary-container px-2.5 py-0.5 text-label-sm text-light-on-primary-container">
              <Icon name="badge" className="text-label-sm" />
              <span>Jabatan: {user?.position || 'Dosen'}</span>
            </span>
            {!['Dekan', 'Kaprodi'].includes(user?.position) && (
              <span className="text-body-sm text-light-on-surface-variant">(Peran struktural: Dekan / Kaprodi)</span>
            )}
          </span>
        }
        actions={
          <>
          <button type="button" onClick={() => setShowLetterPreview(true)} className="inline-flex items-center gap-2 rounded-full bg-brand-blue px-4 py-2 text-label-lg text-white">
            <Icon name="edit" /> Kirim Surat
          </button>
          <Link
            to="/dokumen"
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg shadow-sm"
          >
            <Icon name="description" className="text-title-md text-brand-blue" />
            <span>Lihat Daftar Dokumen</span>
          </Link>
          </>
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
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <article className={`${card} p-5 flex flex-col gap-3`}>
          <header className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">Surat Terkirim</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">Surat yang dikirim ke mahasiswa atau fakultas</p>
            </div>
            <button type="button" onClick={() => setShowLetterPreview(true)} className="text-label-sm text-brand-blue hover:underline cursor-pointer">
              + Kirim baru
            </button>
          </header>
          {!sentLetters && <p className="text-body-sm text-light-on-surface-variant">Memuat surat terkirim…</p>}
          {sentLetters && sentLetters.length === 0 && (
            <p className="rounded border border-dashed border-light-outline-variant p-4 text-body-sm text-light-on-surface-variant">
              Belum ada surat terkirim. Gunakan tombol Kirim Surat untuk mengirim ke mahasiswa atau fakultas.
            </p>
          )}
          {sentLetters && sentLetters.length > 0 && (
            <div className="flex flex-col gap-2.5">
              {sentLetters.slice(0, 5).map((ltr) => (
                <div key={ltr.id} className="rounded-md border border-light-outline-variant bg-white p-3.5 flex flex-col gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-body text-title-sm text-light-on-surface break-words">{ltr.title}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {ltr.destination_type === 'fakultas' ? 'Fakultas' : 'Mahasiswa'}: {ltr.recipient_name} · {ltr.letter_type}
                      </p>
                    </div>
                    <StatusBadge status={ltr.status} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-light-outline-variant/60">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        Diperbarui: {fmtDateTime(ltr.updated_at || ltr.created_at)}
                      </span>
                      {ltr.attachment_name && (
                        <button
                          type="button"
                          onClick={() => handleDownloadAttachment(ltr)}
                          className="inline-flex items-center gap-1 rounded border border-light-outline-variant px-2 py-0.5 font-body text-label-sm text-brand-blue hover:bg-light-primary-container cursor-pointer"
                        >
                          <Icon name="attach_file" className="text-label-sm" />
                          <span className="max-w-[140px] truncate">{ltr.attachment_name}</span>
                        </button>
                      )}
                    </div>
                    <select
                      aria-label={`Ubah status ${ltr.title}`}
                      value={ltr.status}
                      onChange={(e) => handleLetterStatus(ltr.id, e.target.value)}
                      className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-body text-label-sm text-light-on-surface"
                    >
                      <option value="draft">Draf</option>
                      <option value="pending">Menunggu</option>
                      <option value="reviewing">Dalam Peninjauan</option>
                      <option value="completed">Selesai</option>
                      <option value="rejected">Ditolak</option>
                      <option value="cancelled">Dibatalkan</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className={`${card} p-5 flex flex-col gap-3`}>
          <header className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">Surat Masuk</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">Surat fakultas dan pemberitahuan yang diterima</p>
            </div>
          </header>
          {!incomingLetters && <p className="text-body-sm text-light-on-surface-variant">Memuat surat masuk…</p>}
          {incomingLetters && incomingLetters.length === 0 && (
            <p className="rounded border border-dashed border-light-outline-variant p-4 text-body-sm text-light-on-surface-variant">
              Belum ada surat masuk.
            </p>
          )}
          {incomingLetters && incomingLetters.length > 0 && (
            <div className="flex flex-col gap-2.5">
              {incomingLetters.slice(0, 5).map((ltr) => (
                <div key={ltr.id} className="rounded-md border border-light-outline-variant bg-white p-3.5 flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-body text-title-sm text-light-on-surface break-words">{ltr.title}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Dari: {ltr.sender_name}{ltr.sender_position ? ` (${ltr.sender_position})` : ''}
                      </p>
                    </div>
                    <StatusBadge status={ltr.status} />
                  </div>
                  {ltr.summary && <p className="font-body text-body-sm text-light-on-surface-variant">{ltr.summary}</p>}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-body text-label-sm text-light-on-surface-variant">
                      Diperbarui: {fmtDateTime(ltr.updated_at || ltr.created_at)}
                    </span>
                    {ltr.attachment_name && (
                      <button
                        type="button"
                        onClick={() => handleDownloadAttachment(ltr)}
                        className="inline-flex items-center gap-1 rounded border border-light-outline-variant px-2 py-0.5 font-body text-label-sm text-brand-blue hover:bg-light-primary-container cursor-pointer"
                      >
                        <Icon name="attach_file" className="text-label-sm" />
                        <span className="max-w-[140px] truncate">{ltr.attachment_name}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section id="pengajuan-magang" className={`${card} p-5 flex flex-col gap-3 scroll-mt-6`} aria-label="Pengajuan Surat Magang Mahasiswa">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">Pengajuan Surat Magang</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Periksa permohonan magang individu/kelompok, buat surat resmi, lalu tandatangani secara elektronik.
            </p>
          </div>
        </header>
        {!internships && <p className="text-body-sm text-light-on-surface-variant">Memuat pengajuan magang…</p>}
        {internships && internships.length === 0 && (
          <p className="rounded border border-dashed border-light-outline-variant p-4 text-body-sm text-light-on-surface-variant">
            Belum ada pengajuan surat magang masuk.
          </p>
        )}
        {internships && internships.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {internships.map((item) => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedInternship(item);
                  setShowRejectInternship(false);
                  setRejectInternshipReason('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedInternship(item);
                  }
                }}
                className="rounded-md border border-light-outline-variant bg-white p-4 flex flex-col gap-2 cursor-pointer hover:border-brand-blue hover:bg-light-surface-container-low transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-body text-title-sm text-light-on-surface break-words">{item.nama_instansi}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {item.mahasiswa_nama} ({item.jenis_pengajuan === 'kelompok' ? `Kelompok +${item.anggota?.length || 0}` : 'Individu'})
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  Periode: {item.tanggal_mulai} s.d. {item.tanggal_selesai}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedInternship && (
        <Modal
          title="Detail Pengajuan Surat Magang"
          maxWidth="max-w-2xl"
          onClose={() => !busyInternship && setSelectedInternship(null)}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={busyInternship}
                onClick={() => setSelectedInternship(null)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-white text-light-on-surface font-body text-label-lg cursor-pointer"
              >
                Tutup
              </button>
              {selectedInternship.status !== 'Ditolak' && selectedInternship.status !== 'Surat Telah Diterbitkan' && (
                <>
                  <button
                    type="button"
                    disabled={busyInternship}
                    onClick={() => setShowRejectInternship((v) => !v)}
                    className="px-4 py-2 rounded border border-action-red/40 text-action-red font-body text-label-lg cursor-pointer"
                  >
                    Tolak
                  </button>
                  {selectedInternship.status === 'Menunggu Persetujuan' && (
                    <button
                      type="button"
                      disabled={busyInternship}
                      onClick={() => handleInternshipStatus(selectedInternship, 'Diproses Dosen')}
                      className="px-4 py-2 rounded border border-brand-blue text-brand-blue font-body text-label-lg cursor-pointer"
                    >
                      Setujui / Proses
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyInternship}
                    onClick={() => handleGenerateInternshipLetter(selectedInternship)}
                    className="px-4 py-2 rounded bg-brand-blue text-white hover:bg-accent-blue font-body text-label-lg cursor-pointer disabled:opacity-60"
                  >
                    {busyInternship ? 'Memproses…' : 'Buat Surat & Tandatangani'}
                  </button>
                </>
              )}
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-headline text-headline-sm text-light-on-surface">{selectedInternship.nama_instansi}</h3>
              <StatusBadge status={selectedInternship.status} />
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md bg-light-surface-container-low p-4 text-body-sm">
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Pemohon Utama</dt>
                <dd className="font-medium">{selectedInternship.mahasiswa_nama}</dd>
                <dd className="text-light-on-surface-variant">{selectedInternship.mahasiswa_nim || '-'} · {selectedInternship.mahasiswa_prodi || '-'}</dd>
                <dd className="text-light-on-surface-variant">{selectedInternship.mahasiswa_email}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Instansi & Penerima</dt>
                <dd className="font-medium">{selectedInternship.nama_instansi}</dd>
                <dd>{selectedInternship.nama_penerima} ({selectedInternship.jabatan_penerima})</dd>
              </div>
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Periode Magang</dt>
                <dd>{selectedInternship.tanggal_mulai} s.d. {selectedInternship.tanggal_selesai}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Jenis Pengajuan</dt>
                <dd className="capitalize">{selectedInternship.jenis_pengajuan}</dd>
              </div>
            </dl>
            {selectedInternship.jenis_pengajuan === 'kelompok' && selectedInternship.anggota?.length > 0 && (
              <div className="flex flex-col gap-2">
                <h4 className="font-headline text-title-sm text-light-on-surface">Daftar Anggota Kelompok</h4>
                <ul className="divide-y divide-light-outline-variant rounded border border-light-outline-variant">
                  {selectedInternship.anggota.map((a) => (
                    <li key={a.id} className="px-3 py-2 text-body-sm flex flex-wrap justify-between gap-2">
                      <span className="font-medium">{a.nama}</span>
                      <span className="text-light-on-surface-variant">{a.nim} · {a.program_studi}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {selectedInternship.alasan_penolakan && (
              <p className="rounded bg-light-error-container text-light-on-error-container px-3 py-2 text-body-sm">
                Alasan Penolakan: {selectedInternship.alasan_penolakan}
              </p>
            )}
            {showRejectInternship && (
              <div className="flex flex-col gap-2 rounded border border-action-red/40 p-3">
                <label className="flex flex-col gap-1 text-label-sm text-light-on-surface">
                  <span>Alasan Penolakan (wajib diisi)</span>
                  <textarea
                    rows={2}
                    value={rejectInternshipReason}
                    onChange={(e) => setRejectInternshipReason(e.target.value)}
                    placeholder="Tuliskan alasan penolakan pengajuan magang..."
                    className="w-full rounded border border-light-outline-variant px-3 py-2 text-body-sm"
                  />
                </label>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busyInternship || !rejectInternshipReason.trim()}
                    onClick={() => handleInternshipStatus(selectedInternship, 'Ditolak', rejectInternshipReason.trim())}
                    className="px-4 py-1.5 rounded bg-action-red text-white text-label-sm cursor-pointer disabled:opacity-50"
                  >
                    Konfirmasi Tolak
                  </button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {showLetterPreview && <LetterPreview onClose={() => setShowLetterPreview(false)} onSent={loadData} />}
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
