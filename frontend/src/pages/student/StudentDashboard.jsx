import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import DownloadMenu from '../../components/DownloadMenu';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { docs, requestsApi } from '../../lib/api';
import { fmtDate, fullName } from '../../lib/format';

const card = 'bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)]';

export default function StudentDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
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
  }, []);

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
            </div>
          ) : <p className="mt-4 text-body-md text-light-on-surface-variant">Pilih pengajuan untuk melihat detail.</p>}
        </section>
      </div>    </>
  );
}
