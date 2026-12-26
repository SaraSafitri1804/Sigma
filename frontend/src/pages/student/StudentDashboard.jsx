import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import DownloadMenu from '../../components/DownloadMenu';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';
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
  const [selectedId, setSelectedId] = useState(null);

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
  const recent = (list || []).slice(0, 5);
  const selected = recent.find((item) => item.id === selectedId) || recent[0];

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
          <Link
            to="/ajukan-surat"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-brand-blue text-light-on-primary hover:bg-accent-blue transition-colors shadow-sm font-body text-label-lg"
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
      {notice && (
        <div role="status" className="rounded-md bg-light-primary-container text-light-on-primary-container px-4 py-3 font-body text-body-sm">
          {notice}
        </div>
      )}

      <section aria-label="Ringkasan pengajuan mahasiswa" className="grid grid-cols-2 sm:grid-cols-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg divide-x divide-light-outline-variant shadow-sm py-3">
        {[['Total', stats.total, 'text-light-on-surface'], ['Menunggu', stats.pending, 'text-amber-700'], ['Ditandatangani', stats.signed, 'text-status-valid'], ['Ditolak', stats.rejected, 'text-light-error']].map(([label, value, tone]) => (
          <div key={label} className="flex flex-col items-center justify-center px-2 py-1">
            <span className={`font-headline text-headline-md tabular-nums ${tone}`}>{list ? value : '—'}</span>
            <span className="font-body text-label-sm text-light-on-surface-variant">{label}</span>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 flex flex-col gap-3" aria-label="Pengajuan terbaru">
          <header className="flex items-center justify-between gap-3">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Pengajuan Terbaru</h2>
            <Link to="/pengajuan-saya" className="font-body text-label-sm text-brand-blue hover:underline">Lihat semua</Link>
          </header>
          {!list && <p className={`${card} p-5 text-light-on-surface-variant`}>Memuat pengajuan…</p>}
          {list && !recent.length && <p className={`${card} p-5 text-light-on-surface-variant`}>Belum ada pengajuan surat. Pilih Ajukan Surat untuk memulai.</p>}
          {recent.map((doc) => {
            const active = selected?.id === doc.id;
            return (
              <button key={doc.id} type="button" onClick={() => setSelectedId(doc.id)} aria-pressed={active}
                className={`rounded-lg border p-4 text-left transition-colors ${active ? 'bg-brand-blue border-brand-blue text-white' : 'bg-white border-light-outline-variant text-light-on-surface hover:bg-light-primary-container'}`}>
                <div className="flex items-start gap-3">
                  <Icon name="description" className="text-headline-md shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-body text-title-md break-words">{doc.name}</p>
                    <p className={`font-body text-body-sm mt-1 ${active ? 'text-white/80' : 'text-light-on-surface-variant'}`}>{doc.lecturer_label || doc.signer_name || '—'}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <StatusBadge status={doc.status} />
                      <span className={`font-body text-label-sm ${active ? 'text-white/80' : 'text-light-on-surface-variant'}`}>{fmtDate(doc.created_at || doc.submitted_at)}</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
        <section className="lg:col-span-7 bg-white border border-light-outline-variant rounded-lg p-6 shadow-sm" aria-label="Detail pengajuan">
          <h2 className="font-headline text-headline-sm text-light-on-surface">Detail Dokumen</h2>
          {selected ? (
            <div className="flex flex-col gap-5 mt-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="font-headline text-headline-md text-light-on-surface break-words">{selected.name}</h3>
                <StatusBadge status={selected.status} />
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-light-outline-variant pt-4">
                <div><dt className="text-label-sm text-light-on-surface-variant">Penanda Tangan Tujuan</dt><dd className="text-body-md">{selected.lecturer_label || selected.signer_name || '—'}</dd></div>
                <div><dt className="text-label-sm text-light-on-surface-variant">Tanggal Diajukan</dt><dd className="text-body-md">{fmtDate(selected.created_at || selected.submitted_at)}</dd></div>
              </dl>
              {selected.rejection_reason && <p className="text-body-md text-light-error">Alasan ditolak: {selected.rejection_reason}</p>}
              <div className="flex flex-wrap gap-2">
                {(selected.verify_token || selected.token) && <a href={`/verify/${selected.verify_token || selected.token}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-light-outline-variant px-4 py-2 text-label-lg text-brand-blue"><Icon name="visibility" />Lihat</a>}
                {['signed', 'ditandatangani', 'valid'].includes(String(selected.status || '').toLowerCase()) && (selected.signature_id || selected.verify_token || selected.token) && <DownloadMenu doc={selected} onPick={handleDownload} compact />}
              </div>
              <p className="font-body text-label-sm text-light-on-surface-variant">
                Diperbarui: {fmtDateTime(selected.updated_at || selected.processed_at || selected.created_at || selected.submitted_at)}
              </p>
            </div>
          ) : <p className="mt-4 text-body-md text-light-on-surface-variant">Pilih pengajuan untuk melihat detail.</p>}
        </section>
      </div>

      <section id="surat-masuk" className={`${card} p-6 flex flex-col gap-4 scroll-mt-6`} aria-label="Surat masuk">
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
