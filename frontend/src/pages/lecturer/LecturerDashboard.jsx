import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import QuickAccess from '../../components/QuickAccess';
import FilesTable, { FileName } from '../../components/FilesTable';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';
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
  const [detail, setDetail] = useState(null);
  const { version, openPrimary } = useOutletContext();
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
  }, [loadData, version]);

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

  const isPending = (status) => ['pending', 'menunggu', 'approved'].includes(String(status || '').toLowerCase());

  // Permintaan yang sudah ditandatangani muncul lewat daftar tanda tangan, jadi tidak digandakan.
  const files = useMemo(() => {
    if (!signedList || !incoming) return null;
    const requests = incoming
      .filter((r) => !['signed', 'ditandatangani', 'valid'].includes(String(r.status || '').toLowerCase()))
      .map((r) => ({
        key: `r-${r.id}`, name: r.doc_name || r.name, requester: r.student_name || r.requester_name,
        type: r.doc_type || r.type, updated: r.updated_at || r.created_at, status: r.status, request: r,
      }));
    const signed = signedList.map((d) => ({
      key: `s-${d.id}`, name: d.name, requester: d.student_name || d.requester_name,
      type: d.type, updated: d.revoked_at || d.updated_at || d.signed_at, status: d.status, token: d.token,
    }));
    return [...requests, ...signed].sort((a, b) => new Date(b.updated || 0) - new Date(a.updated || 0));
  }, [signedList, incoming]);

  const reviewRequest = (item) =>
    navigate(`/tanda-tangani?requestId=${encodeURIComponent(item.id)}&docId=${encodeURIComponent(item.document_id)}`, {
      state: { request: item },
    });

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
        subtitle={`Halo, ${fullName(user)}. Jabatan: ${user?.position || 'Dosen'}.${
          ['Dekan', 'Kaprodi'].includes(user?.position) ? '' : ' Peran struktural: Dekan / Kaprodi.'}`}
        actions={
          <button type="button" onClick={openPrimary} aria-label="Kirim Surat" title="Kirim Surat"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-blue text-white hover:bg-accent-blue cursor-pointer">
            <Icon name="edit" className="text-title-md" />
          </button>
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

      <QuickAccess items={[
        { title: 'Permintaan Masuk', icon: 'inbox', to: '/permintaan-masuk',
          hint: incoming ? `${stats.pending} belum diproses, ${stats.rejected} ditolak` : 'Memuat…' },
        { title: 'Dokumen Ditandatangani', icon: 'verified', to: '/dokumen',
          hint: signedList ? `${stats.signed} dokumen, ${stats.revoked} dicabut` : 'Memuat…' },
        { title: 'Surat Terkirim', icon: 'send', to: '/dashboard#surat-terkirim',
          hint: sentLetters ? `${sentLetters.length} surat` : 'Memuat…' },
        { title: 'Surat Masuk', icon: 'mail', to: '/dashboard#surat-masuk',
          hint: incomingLetters ? `${incomingLetters.length} surat` : 'Memuat…' },
      ]} />

      <FilesTable
        rows={files}
        empty="Belum ada dokumen."
        searchText={(r) => `${r.name || ''} ${r.requester || ''} ${r.type || ''}`}
        columns={[
          { label: 'Nama Dokumen', render: (r) => <FileName name={r.name} type={r.type} /> },
          { label: 'Pemohon', render: (r) => r.requester || '—' },
          { label: 'Jenis', render: (r) => r.type || '—' },
          { label: 'Terakhir Diperbarui', render: (r) => fmtDateTime(r.updated) },
          { label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { label: 'Aksi', render: (r) => (r.request ? (
            <div className="flex gap-1.5">
              <button type="button" className="rounded-full border border-light-outline-variant px-3 py-1.5 text-label-sm text-brand-blue hover:bg-[#EAF1FC] cursor-pointer whitespace-nowrap" onClick={() => setDetail(r.request)}>Detail</button>
              {isPending(r.status) && (
                <button type="button" className="rounded-full bg-brand-blue px-3 py-1.5 text-label-sm text-white cursor-pointer" onClick={() => handleAcceptAndSign(r.request)}>Tandatangani</button>
              )}
            </div>
          ) : (
            <a className="rounded-full border border-light-outline-variant px-3 py-1.5 text-label-sm text-brand-blue hover:bg-[#EAF1FC] cursor-pointer whitespace-nowrap" href={`/verify/${r.token}`} target="_blank" rel="noreferrer">Detail</a>
          )) },
        ]}
      />

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <article id="surat-terkirim" className={`${card} border border-light-outline-variant p-5 flex flex-col gap-3 scroll-mt-20`}>
          <header className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">Surat Terkirim</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">Surat yang dikirim ke mahasiswa atau fakultas</p>
            </div>
            <button type="button" onClick={openPrimary} className="text-label-sm text-brand-blue hover:underline cursor-pointer">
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

        <article id="surat-masuk" className={`${card} border border-light-outline-variant p-5 flex flex-col gap-3 scroll-mt-20`}>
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

      {detail && (
        <Modal
          title="Detail Permintaan"
          onClose={() => setDetail(null)}
          footer={isPending(detail.status) && (
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => reviewRequest(detail)} className="rounded-full border border-light-outline-variant px-4 py-2 text-label-lg">Tinjau</button>
              <button type="button" onClick={() => handleAcceptAndSign(detail)} className="rounded-full bg-brand-blue px-4 py-2 text-label-lg text-white">Tandatangani</button>
              <button type="button" onClick={() => { setRejectItem(detail); setDetail(null); }} className="rounded-full border border-status-revoked/40 px-4 py-2 text-label-lg text-action-red">Tolak</button>
            </div>
          )}
        >
          <h3 className="text-headline-sm break-words">{detail.doc_name || detail.name}</h3>
          <div><StatusBadge status={detail.status} /></div>
          <dl className="grid grid-cols-2 gap-4">
            <div><dt className="text-label-sm text-light-on-surface-variant">Pengaju</dt><dd>{detail.student_name || detail.requester_name || '—'}</dd></div>
            <div><dt className="text-label-sm text-light-on-surface-variant">Tanggal</dt><dd>{fmtDate(detail.created_at)}</dd></div>
          </dl>
        </Modal>
      )}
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
