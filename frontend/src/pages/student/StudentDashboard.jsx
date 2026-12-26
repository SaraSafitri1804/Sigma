import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import DownloadMenu from '../../components/DownloadMenu';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';
import QuickAccess from '../../components/QuickAccess';
import FilesTable, { FileName } from '../../components/FilesTable';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { docs, lettersApi, requestsApi } from '../../lib/api';
import { fmtDate, fmtDateTime, fullName } from '../../lib/format';

const card = 'bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)]';

export default function StudentDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [incomingLetters, setIncomingLetters] = useState(null);
  const [selectedLetter, setSelectedLetter] = useState(null);
  const [letterPreviewUrl, setLetterPreviewUrl] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [busyLetter, setBusyLetter] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const { openPrimary } = useOutletContext();

  useEffect(() => {
    requestsApi
      .listMine()
      .then((rows) => setList(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        if (e.status === 404 || e.status === 501) {
          setList([]);
          setNotice('Endpoint pengajuan mahasiswa akan aktif setelah integrasi backend Fase 4.');
        } else {
          setError(e.message);
          setList([]);
        }
      });

    lettersApi
      .listIncoming()
      .then((rows) => setIncomingLetters(Array.isArray(rows) ? rows : []))
      .catch(() => setIncomingLetters([]));
  }, []);

  useEffect(() => {
    if (!selectedLetter?.signature_id) {
      setLetterPreviewUrl((old) => {
        old && URL.revokeObjectURL(old);
        return '';
      });
      setLoadingPreview(false);
      return;
    }
    let cancelled = false;
    let url = '';
    setLoadingPreview(true);
    lettersApi
      .pdfBlobUrl(selectedLetter.id)
      .then((u) => {
        if (cancelled) return URL.revokeObjectURL(u);
        url = u;
        setLetterPreviewUrl(u);
      })
      .catch(() => setLetterPreviewUrl(''))
      .finally(() => !cancelled && setLoadingPreview(false));
    return () => {
      cancelled = true;
      url && URL.revokeObjectURL(url);
    };
  }, [selectedLetter?.id, selectedLetter?.signature_id]);

  const stats = useMemo(() => {
    const l = list || [];
    const norm = (s) => String(s || '').toLowerCase();
    return {
      total: l.length,
      pending: l.filter((d) => ['pending', 'menunggu', 'approved'].includes(norm(d.status))).length,
      signed: l.filter((d) => ['signed', 'ditandatangani', 'valid'].includes(norm(d.status))).length,
      rejected: l.filter((d) => norm(d.status) === 'rejected' || norm(d.status) === 'ditolak').length,
    };
  }, [list]);

  async function handleDownload(doc, fmt) {
    try {
      await docs.download(doc.signature_id || doc.id, fmt.key, doc.name);
      toast(`Mengunduh ${fmt.label}…`);
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function handleDownloadLetterAttachment(ltr) {
    try {
      await lettersApi.downloadAttachment(ltr.id, ltr.attachment_name || 'lampiran-surat');
      toast('Mengunduh lampiran surat…');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function handleOpenLetter(ltr) {
    setSelectedLetter(ltr);
    if (ltr.recipient_id === user?.id && ltr.status === 'Terkirim') {
      try {
        const updated = await lettersApi.updateStatus(ltr.id, 'Dibaca');
        setIncomingLetters((prev) => (prev || []).map((x) => (x.id === ltr.id ? updated : x)));
        setSelectedLetter(updated);
      } catch {
        // tetap tampilkan modal meski gagal update status baca
      }
    }
  }

  async function handleCompleteLetter(ltr) {
    setBusyLetter(true);
    try {
      const updated = await lettersApi.updateStatus(ltr.id, 'completed');
      setIncomingLetters((prev) => (prev || []).map((x) => (x.id === ltr.id ? updated : x)));
      setSelectedLetter(updated);
      toast('Surat ditandai selesai.');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusyLetter(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Pantau pengajuan surat Anda, ${fullName(user)}.`}
        actions={
          <button type="button" onClick={openPrimary} aria-label="Ajukan Surat" title="Ajukan Surat"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-blue text-white hover:bg-accent-blue cursor-pointer">
            <Icon name="add" className="text-title-md" />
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
        { title: 'Pengajuan Saya', icon: 'assignment', to: '/pengajuan-saya',
          hint: list ? `${stats.total} total, ${stats.pending} menunggu, ${stats.rejected} ditolak` : 'Memuat…' },
        { title: 'Surat Diterima', icon: 'mail', to: '/dashboard#surat-masuk',
          hint: incomingLetters ? `${incomingLetters.length} surat` : 'Memuat…' },
        { title: 'Dokumen Ditandatangani', icon: 'verified', to: '/pengajuan-saya',
          hint: list ? `${stats.signed} dokumen` : 'Memuat…' },
      ]} />

      <FilesTable
        rows={list}
        empty="Belum ada pengajuan surat. Pilih Ajukan Surat untuk memulai."
        searchText={(d) => `${d.name || ''} ${d.lecturer_label || d.signer_name || ''}`}
        columns={[
          { label: 'Nama Dokumen', render: (d) => <FileName name={d.name} type={d.type} /> },
          { label: 'Tujuan', render: (d) => d.lecturer_label || d.signer_name || '—' },
          { label: 'Tanggal', render: (d) => fmtDate(d.created_at || d.submitted_at) },
          { label: 'Status', render: (d) => <StatusBadge status={d.status} /> },
          { label: 'Aksi', render: (d) => <button type="button" className="rounded-full border border-light-outline-variant px-3 py-1.5 text-label-sm text-brand-blue hover:bg-[#EAF1FC] cursor-pointer whitespace-nowrap" onClick={() => setDetail(d)}>Detail</button> },
        ]}
      />

      <section id="surat-masuk" className={`${card} border border-light-outline-variant p-6 flex flex-col gap-4 scroll-mt-20`} aria-label="Surat masuk">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">Surat Masuk</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Surat resmi dari Dosen, Kaprodi, Fakultas, atau Dekan yang ditujukan kepada Anda
            </p>
          </div>
        </header>
        {!incomingLetters && <p className="text-body-sm text-light-on-surface-variant">Memuat surat masuk…</p>}
        {incomingLetters && incomingLetters.length === 0 && (
          <p className="rounded border border-dashed border-light-outline-variant p-4 text-body-sm text-light-on-surface-variant">
            Belum ada surat masuk.
          </p>
        )}
        {incomingLetters && incomingLetters.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {incomingLetters.slice(0, 8).map((ltr) => (
              <div
                key={ltr.id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpenLetter(ltr)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenLetter(ltr);
                  }
                }}
                className="rounded-lg border border-light-outline-variant p-4 flex flex-col gap-2 cursor-pointer hover:border-brand-blue hover:bg-light-surface-container-low transition-colors text-left"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-body text-title-sm text-light-on-surface break-words">{ltr.title}</h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {ltr.sender_name}{ltr.sender_position ? ` (${ltr.sender_position})` : ''} · {ltr.destination_type === 'fakultas' ? ltr.recipient_name : 'Surat Pribadi'}
                    </p>
                  </div>
                  <StatusBadge status={ltr.status} />
                </div>
                {ltr.summary && <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">{ltr.summary}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-body text-label-sm text-light-on-surface-variant">
                    {fmtDateTime(ltr.sent_at || ltr.updated_at || ltr.created_at)}
                  </p>
                  <div className="flex items-center gap-2">
                    {ltr.signature_id && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-status-valid-container px-2 py-0.5 text-label-sm text-on-status-valid-container">
                        <Icon name="qr_code_2" className="text-label-sm" />
                        <span>QR Valid</span>
                      </span>
                    )}
                    {ltr.attachment_name && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadLetterAttachment(ltr);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-light-outline-variant bg-white px-2.5 py-1 font-body text-label-sm text-brand-blue hover:bg-light-primary-container cursor-pointer"
                      >
                        <Icon name="attach_file" className="text-label-sm" />
                        <span className="max-w-[140px] truncate">{ltr.attachment_name}</span>
                      </button>
                    )}
                    <span className="font-body text-label-sm text-brand-blue">Buka</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {detail && (
        <Modal title="Detail Dokumen" maxWidth="max-w-xl" onClose={() => setDetail(null)}>
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="font-headline text-headline-md text-light-on-surface break-words">{detail.name}</h3>
                <StatusBadge status={detail.status} />
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-light-outline-variant pt-4">
                <div><dt className="text-label-sm text-light-on-surface-variant">Penanda Tangan Tujuan</dt><dd className="text-body-md">{detail.lecturer_label || detail.signer_name || '—'}</dd></div>
                <div><dt className="text-label-sm text-light-on-surface-variant">Tanggal Diajukan</dt><dd className="text-body-md">{fmtDate(detail.created_at || detail.submitted_at)}</dd></div>
              </dl>
              {detail.rejection_reason && <p className="text-body-md text-light-error">Alasan ditolak: {detail.rejection_reason}</p>}
              <div className="flex flex-wrap gap-2">
                {(detail.verify_token || detail.token) && <a href={`/verify/${detail.verify_token || detail.token}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-light-outline-variant px-4 py-2 text-label-lg text-brand-blue"><Icon name="visibility" />Lihat</a>}
                {['signed', 'ditandatangani', 'valid'].includes(String(detail.status || '').toLowerCase()) && (detail.signature_id || detail.verify_token || detail.token) && <DownloadMenu doc={detail} onPick={handleDownload} compact />}
              </div>
              <p className="font-body text-label-sm text-light-on-surface-variant">
                Diperbarui: {fmtDateTime(detail.updated_at || detail.processed_at || detail.created_at || detail.submitted_at)}
              </p>
            </div>
        </Modal>
      )}

      {selectedLetter && (
        <Modal
          title="Detail Surat Masuk"
          maxWidth={selectedLetter.signature_id ? 'max-w-3xl' : 'max-w-xl'}
          onClose={() => setSelectedLetter(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setSelectedLetter(null)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
              >
                Tutup
              </button>
              {selectedLetter.verify_token && (
                <a
                  href={`/verify/${selectedLetter.verify_token}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-body text-label-lg"
                >
                  <Icon name="qr_code_2" className="text-title-md text-brand-blue" />
                  <span>Verifikasi QR</span>
                </a>
              )}
              {selectedLetter.signature_id && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await lettersApi.downloadPdf(selectedLetter.id, selectedLetter.title);
                      toast('Mengunduh surat PDF…');
                    } catch (e) {
                      toast(e.message, 'error');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer"
                >
                  <Icon name="download" className="text-title-md" />
                  <span>Unduh Surat PDF</span>
                </button>
              )}
              {selectedLetter.attachment_name && (
                <button
                  type="button"
                  onClick={() => handleDownloadLetterAttachment(selectedLetter)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-brand-blue text-brand-blue hover:bg-light-primary-container font-body text-label-lg cursor-pointer"
                >
                  <Icon name="download" className="text-title-md" />
                  <span>Unduh Lampiran</span>
                </button>
              )}
              {selectedLetter.recipient_id === user?.id && ['pending', 'reviewing'].includes(selectedLetter.status) && (
                <button
                  type="button"
                  disabled={busyLetter}
                  onClick={() => handleCompleteLetter(selectedLetter)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer disabled:opacity-60"
                >
                  <Icon name="check_circle" className="text-title-md" />
                  <span>{busyLetter ? 'Menyimpan…' : 'Tandai Selesai'}</span>
                </button>
              )}
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-headline text-headline-sm text-light-on-surface break-words">{selectedLetter.title}</h3>
              <StatusBadge status={selectedLetter.status} />
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 text-body-md">
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Pengirim</dt>
                <dd className="font-medium text-light-on-surface">
                  {selectedLetter.sender_name}{selectedLetter.sender_position ? ` (${selectedLetter.sender_position})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Tujuan</dt>
                <dd>{selectedLetter.destination_type === 'fakultas' ? selectedLetter.recipient_name : 'Surat Pribadi'}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Jenis Surat</dt>
                <dd>{selectedLetter.letter_type || '—'}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Diperbarui</dt>
                <dd>{fmtDateTime(selectedLetter.updated_at || selectedLetter.created_at)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-label-sm text-light-on-surface-variant">Ringkasan</dt>
                <dd className="whitespace-pre-line">{selectedLetter.summary || '—'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-label-sm text-light-on-surface-variant">Lampiran Berkas</dt>
                <dd className="break-all">{selectedLetter.attachment_name || 'Tidak ada lampiran'}</dd>
              </div>
            </dl>

            {selectedLetter.signature_id && (
              <div className="flex flex-col gap-2">
                <span className="font-body text-label-sm text-light-on-surface-variant">Pratinjau Isi Surat</span>
                <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low overflow-hidden h-[460px] flex items-center justify-center">
                  {loadingPreview ? (
                    <span className="font-body text-body-sm text-light-on-surface-variant">Memuat pratinjau surat…</span>
                  ) : letterPreviewUrl ? (
                    <iframe
                      src={letterPreviewUrl}
                      title={`Pratinjau ${selectedLetter.title}`}
                      className="w-full h-full border-0 bg-white"
                    />
                  ) : (
                    <span className="font-body text-body-sm text-light-on-surface-variant px-4 text-center">
                      Pratinjau surat belum dapat dimuat. Silakan klik Unduh Surat PDF untuk membukanya.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
