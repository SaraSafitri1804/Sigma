import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import PublicHeader, { PublicFooter } from '../components/PublicHeader';
import SigmaMark from '../components/SigmaMark';
import StatusBadge from '../components/StatusBadge';
import { docs } from '../lib/api';
import { fmtLong } from '../lib/format';

const BANNER = {
  valid: {
    wrap: 'bg-status-valid-container text-on-status-valid-container border-status-valid/30',
    badge: 'bg-status-valid text-light-on-primary',
    icon: 'check_circle',
    title: 'Valid',
    text: 'Dokumen terverifikasi asli dan tanda tangan masih aktif.',
  },
  revoked: {
    wrap: 'bg-status-revoked-container text-on-status-revoked-container border-status-revoked/30',
    badge: 'bg-action-red text-on-action-red',
    icon: 'cancel',
    title: 'Dicabut',
    text: 'Tanda tangan ini telah dicabut oleh penanda tangan.',
  },
  invalid: {
    wrap: 'bg-status-invalid-container text-on-status-invalid-container border-status-invalid/30',
    badge: 'bg-status-invalid text-light-on-primary',
    icon: 'warning',
    title: 'Tidak Valid',
    text: 'Token verifikasi tidak dikenali atau berkas di server tidak cocok.',
  },
};

const FORMAT_LABELS = {
  pdf: 'PDF',
  png: 'Gambar PNG',
  pngzip: 'ZIP Gambar',
  docx: 'Word (.docx)',
  zip: 'ZIP Semua Format',
};

function extractToken(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const m = /\/verify\/([^/?#\s]+)/i.exec(s);
  return m ? m[1] : s;
}

export default function Verify() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [lookupInput, setLookupInput] = useState('');
  const [data, setData] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [networkError, setNetworkError] = useState('');
  const [file, setFile] = useState(null);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null); // { authentic, status, matched_format, matched_page, uploaded_hash }
  const [checkError, setCheckError] = useState('');

  useEffect(() => {
    setData(null);
    setNotFound(false);
    setNetworkError('');
    setFile(null);
    setCheckResult(null);
    setCheckError('');
    if (!token) return;

    docs
      .verify(token)
      .then((res) => setData(res))
      .catch((e) => {
        if (e.status === 404) {
          setNotFound(true);
        } else {
          setNetworkError(e.message);
        }
      });
  }, [token]);

  async function check() {
    if (!file) return setCheckError('Pilih file yang ingin diperiksa terlebih dahulu.');
    setChecking(true);
    setCheckError('');
    setCheckResult(null);
    try {
      const r = await docs.checkFile(token, file);
      setCheckResult({
        authentic: !!r.authentic,
        status: r.status || (notFound ? 'invalid' : data?.status || 'invalid'),
        matched_format: r.matched_format || null,
        matched_page: r.matched_page || null,
        uploaded_hash: r.uploaded_hash || null,
      });
    } catch (e) {
      if (e.status === 404) {
        setCheckResult({ authentic: false, status: 'invalid', matched_format: null, matched_page: null });
      } else {
        setCheckError(e.message);
      }
    } finally {
      setChecking(false);
    }
  }

  function onLookup(e) {
    e.preventDefault();
    const extracted = extractToken(lookupInput);
    if (!extracted) return;
    navigate(`/verify/${encodeURIComponent(extracted)}`);
  }

  function goBack() {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  }

  const effectiveStatus = notFound ? 'invalid' : data?.status || 'invalid';
  const b = BANNER[effectiveStatus] || BANNER.invalid;
  const rows =
    data && !notFound
      ? [
          ['Nama Dokumen', data.name],
          ['Jenis Dokumen', data.type],
          ['Informasi Tambahan', data.additional_info || '-'],
          ['Ditandatangani oleh', data.signer_position ? `${data.signed_by} — ${data.signer_position}` : data.signed_by],
          ['Tanggal Ditandatangani', fmtLong(data.approved_at)],
          ['Bidang Studi', data.field_of_study || '-'],
        ]
      : null;

  const matchedLabel = checkResult?.matched_format
    ? `${FORMAT_LABELS[checkResult.matched_format] || checkResult.matched_format.toUpperCase()}${
        checkResult.matched_page ? ` (halaman ${checkResult.matched_page})` : ''
      }`
    : null;

  return (
    <div className="min-h-screen bg-light-surface flex flex-col">
      <PublicHeader />
      <main className="w-[calc(100%-2rem)] max-w-3xl mx-auto my-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg shadow-sm p-6 sm:p-8 flex flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
          <Link to="/" className="flex items-center gap-2.5">
              <SigmaMark className="h-8 w-8 shrink-0" />
            <div className="flex flex-col">
              <span className="font-headline text-headline-sm text-brand-blue leading-tight">SIGMA</span>
              <span className="font-body text-body-sm text-light-on-surface-variant">Verifikasi Publik Dokumen</span>
            </div>
          </Link>
          <div className="flex items-center gap-2.5">
            {token && (data || notFound) && <StatusBadge status={effectiveStatus} />}
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-sm transition-colors cursor-pointer"
            >
              <Icon name="arrow_back" className="text-label-lg" />
              <span>Kembali</span>
            </button>
          </div>
        </header>

        {!token ? (
          <section className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-sm text-light-on-surface">Periksa Token Verifikasi</h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Masukkan token verifikasi atau tempel tautan dari QR Code untuk melihat status tanda tangan dan memeriksa keaslian berkas SHA-256.
              </p>
            </div>
            <form onSubmit={onLookup} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Contoh: sigma-9f8a2c41e7b0... atau URL verifikasi"
                className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none"
                required
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer shrink-0"
              >
                <Icon name="search" className="text-title-md" />
                <span>Periksa Token</span>
              </button>
            </form>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Atau pindai langsung QR Code yang tertera pada dokumen untuk membuka halaman verifikasi secara otomatis.
            </p>
          </section>
        ) : (
          <>
            {!data && !notFound && !networkError && (
              <p className="font-body text-body-md text-light-on-surface-variant py-8 text-center" role="status">
                Memeriksa dokumen…
              </p>
            )}

            {networkError && (
              <section
                role="alert"
                className="rounded-md bg-status-invalid-container text-on-status-invalid-container p-4 flex items-start gap-3.5 border border-status-invalid/30"
              >
                <Icon name="gpp_bad" className="text-headline-md shrink-0" fill />
                <div className="flex flex-col">
                  <h1 className="font-headline text-headline-sm">Gagal Menghubungi Server</h1>
                  <p className="font-body text-body-sm">{networkError}</p>
                </div>
              </section>
            )}

            {(data || notFound) && (
              <>
                <section role="status" className={`rounded-md p-4 flex items-center gap-3.5 border ${b.wrap}`}>
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${b.badge}`}>
                    <Icon name={b.icon} className="text-headline-md" fill />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <h1 className="font-headline text-headline-sm">Status: {b.title}</h1>
                    <p className="font-body text-body-sm opacity-90">
                      {notFound
                        ? 'Token verifikasi tidak dikenali.'
                        : data.status === 'revoked' && data.revoked_at
                        ? `Tanda tangan ini telah dicabut pada ${fmtLong(data.revoked_at)}.`
                        : b.text}
                    </p>
                    {data?.status === 'revoked' && data.revoke_reason && (
                      <p className="font-body text-body-sm font-medium mt-0.5">
                        Alasan pencabutan: {data.revoke_reason}
                      </p>
                    )}
                  </div>
                </section>

                {rows && (
                  <section className="flex flex-col gap-2.5">
                    <h2 className="font-headline text-title-md text-brand-blue">Informasi Dokumen</h2>
                    <dl className="grid grid-cols-1 gap-4 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-5 sm:grid-cols-2">
                      {rows.map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <dt className="font-body text-label-sm text-light-on-surface-variant">{label}</dt>
                          <dd className="mt-1 break-words font-body text-body-md font-semibold text-light-on-surface">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                <section className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
                  <div className="flex flex-col">
                    <h2 className="font-headline text-title-md text-brand-blue">Cek Keaslian File</h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Unggah berkas hasil yang Anda terima untuk dicocokkan dengan hash SHA-256 di server.
                    </p>
                  </div>
                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      setFile(e.dataTransfer.files?.[0] || null);
                      setCheckResult(null);
                      setCheckError('');
                    }}
                    className="flex flex-col items-center justify-center gap-1.5 rounded-md border-2 border-dashed border-brand-blue/40 bg-light-surface-container-lowest px-3 py-5 text-center hover:border-brand-blue transition-colors cursor-pointer"
                  >
                    <Icon name="upload_file" className="text-headline-md text-brand-blue" />
                    <span className="font-body text-label-sm text-brand-blue break-all">
                      {file ? file.name : 'Unggah berkas hasil yang Anda terima untuk dicocokkan'}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      PDF, Gambar (PNG/JPG), Word (.docx), atau ZIP
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.zip,image/png,image/jpeg"
                      className="sr-only"
                      onChange={(e) => {
                        setFile(e.target.files?.[0] || null);
                        setCheckResult(null);
                        setCheckError('');
                      }}
                    />
                  </label>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={check}
                      disabled={checking}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container transition-colors duration-state-change shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      <Icon name="fact_check" className="text-title-md" />
                      <span className="font-body text-label-lg">{checking ? 'Memeriksa…' : 'Periksa'}</span>
                    </button>
                  </div>
                  {checkError && <p role="alert" className="font-body text-body-sm text-action-red">{checkError}</p>}

                  {checkResult?.authentic === true && checkResult.status === 'valid' && (
                    <div
                      role="status"
                      className="rounded bg-status-valid-container text-on-status-valid-container px-3.5 py-2.5 flex items-start gap-2.5 border border-status-valid/30"
                    >
                      <Icon name="verified" className="text-title-md text-status-valid shrink-0 mt-0.5" fill />
                      <div className="flex flex-col">
                        <span className="font-body text-label-sm font-semibold">
                          Berkas asli (hash cocok{matchedLabel ? ` — ${matchedLabel}` : ''})
                        </span>
                        <span className="font-body text-body-sm">
                          Hash SHA-256 sesuai dengan berkas hasil yang tersimpan di server.
                        </span>
                      </div>
                    </div>
                  )}

                  {checkResult?.authentic === true && checkResult.status === 'revoked' && (
                    <div
                      role="status"
                      className="rounded bg-status-revoked-container text-on-status-revoked-container px-3.5 py-2.5 flex items-start gap-2.5 border border-status-revoked/30"
                    >
                      <Icon name="cancel" className="text-title-md text-action-red shrink-0 mt-0.5" fill />
                      <div className="flex flex-col">
                        <span className="font-body text-label-sm font-semibold">
                          Hash cocok{matchedLabel ? ` (${matchedLabel})` : ''}, tetapi tanda tangan DICABUT
                        </span>
                        <span className="font-body text-body-sm">
                          Berkas sama dengan arsip yang pernah ditandatangani, namun tanda tangan tersebut sudah tidak berlaku.
                        </span>
                      </div>
                    </div>
                  )}

                  {checkResult?.authentic === true && checkResult.status === 'invalid' && (
                    <div
                      role="status"
                      className="rounded bg-status-invalid-container text-on-status-invalid-container px-3.5 py-2.5 flex items-start gap-2.5 border border-status-invalid/30"
                    >
                      <Icon name="warning" className="text-title-md text-status-invalid shrink-0 mt-0.5" fill />
                      <div className="flex flex-col">
                        <span className="font-body text-label-sm font-semibold">
                          Hash cocok dengan catatan lama, namun status verifikasi Tidak Valid
                        </span>
                        <span className="font-body text-body-sm">
                          Arsip PDF pada server tidak lolos pengecekan keutuhan. Konfirmasikan ke penanda tangan.
                        </span>
                      </div>
                    </div>
                  )}

                  {checkResult?.authentic === false && (
                    <div
                      role="status"
                      className="rounded bg-status-revoked-container text-on-status-revoked-container px-3.5 py-2.5 flex items-start gap-2.5 border border-status-revoked/30"
                    >
                      <Icon name="gpp_bad" className="text-title-md text-action-red shrink-0 mt-0.5" fill />
                      <div className="flex flex-col">
                        <span className="font-body text-label-sm font-semibold">Berkas tidak cocok</span>
                        <span className="font-body text-body-sm">
                          Hash tidak cocok atau token tidak terdaftar. Berkas berbeda dari versi yang tersimpan.
                        </span>
                      </div>
                    </div>
                  )}
                </section>

                <footer className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-light-surface-container-low">
                      <span className="font-body text-body-sm text-light-on-surface-variant">Token:</span>
                      <span className="font-mono text-mono-sm text-brand-blue break-all">{data?.token || token}</span>
                    </div>
                    <Link to="/verifikasi" className="font-body text-label-sm text-brand-blue hover:underline shrink-0">
                      Periksa token lain
                    </Link>
                  </div>
                  {data?.sha256_pdf && (
                    <div className="px-3 py-1.5 rounded bg-light-surface-container-low font-mono text-[11px] text-light-on-surface-variant break-all">
                      SHA-256 (PDF): {data.sha256_pdf}
                    </div>
                  )}
                </footer>
              </>
            )}
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
