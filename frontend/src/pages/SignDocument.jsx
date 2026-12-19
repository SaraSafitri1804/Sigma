import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../components/Layout';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { auth, docs, isMock, requestsApi } from '../lib/api';
import { ACCEPT_DOC_ATTR, ALLOWED_DOC_EXTS, DOC_TYPES, MAX_DOC_BYTES, docFileIcon, extOf } from '../lib/constants';
import { fmtSize, fullName } from '../lib/format';

const inputCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';
const readOnlyCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface';

async function countPdfPages(file) {
  try {
    const text = new TextDecoder('latin1').decode(await file.arrayBuffer());
    const n = (text.match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
    return Math.max(1, n);
  } catch {
    return 1;
  }
}

export default function SignDocument() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const requestFromState = location.state?.request || null;
  const queryDocId = searchParams.get('docId') || requestFromState?.document_id || null;
  const queryRequestId = searchParams.get('requestId') || requestFromState?.id || null;

  const [pendingRequests, setPendingRequests] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(requestFromState);

  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [pageCount, setPageCount] = useState(requestFromState?.page_count || 1);
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({
    name: requestFromState?.doc_name || requestFromState?.name || '',
    type: requestFromState?.doc_type || requestFromState?.type || DOC_TYPES[0],
    additional_info: requestFromState?.additional_info || '',
    field_of_study: requestFromState?.field_of_study || '',
  });
  const [label, setLabel] = useState(user?.position ? `Mengetahui, ${user.position}` : 'Mengetahui');
  const [sigPage, setSigPage] = useState(1);
  const [qrPage, setQrPage] = useState(1);
  const [sigPos, setSigPos] = useState({ x: 0.94, y: 0.92 });
  const [qrPos, setQrPos] = useState({ x: 0.56, y: 0.92 });
  const [activeBox, setActiveBox] = useState('sig');
  const [sigUrl, setSigUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [docId, setDocId] = useState(queryDocId);
  const [uploading, setUploading] = useState(false);
  const [previewSrc, setPreviewSrc] = useState('');
  const [ratio, setRatio] = useState('3 / 4');
  const [zoom, setZoom] = useState(1);
  const [showDirectUpload, setShowDirectUpload] = useState(false);

  const canvasRef = useRef(null);
  const sigBoxRef = useRef(null);
  const qrBoxRef = useRef(null);
  const drag = useRef(null);

  // Muat daftar permintaan masuk yang menunggu jika dosen membuka menu langsung
  useEffect(() => {
    requestsApi
      .listIncoming()
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        const active = list.filter((r) => ['pending', 'menunggu', 'approved'].includes(String(r.status || '').toLowerCase()));
        setPendingRequests(active);
        if (!requestFromState && queryRequestId) {
          const found = list.find((r) => String(r.id) === String(queryRequestId));
          if (found) applyRequest(found);
        }
      })
      .catch(() => {});
  }, [queryRequestId, requestFromState]);

  function applyRequest(reqItem) {
    setSelectedRequest(reqItem);
    setDocId(reqItem.document_id);
    setPageCount(reqItem.page_count || 1);
    setPage(1);
    setSigPage(1);
    setQrPage(1);
    setFile(null);
    setForm({
      name: reqItem.doc_name || reqItem.name || '',
      type: reqItem.doc_type || reqItem.type || DOC_TYPES[0],
      additional_info: reqItem.additional_info || '',
      field_of_study: reqItem.field_of_study || '',
    });
  }

  useEffect(() => {
    if (!user?.has_signature) return;
    let url;
    auth
      .signatureUrl()
      .then((u) => {
        url = u;
        setSigUrl(u);
      })
      .catch(() => {});
    return () => url && URL.revokeObjectURL(url);
  }, [user?.has_signature]);

  useEffect(() => {
    if (isMock || !docId) return;
    let url;
    let cancelled = false;
    docs
      .previewUrl(docId, page)
      .then((u) => {
        if (cancelled) return URL.revokeObjectURL(u);
        url = u;
        setPreviewSrc(u);
      })
      .catch(() => setPreviewSrc(''));
    return () => {
      cancelled = true;
      url && URL.revokeObjectURL(url);
    };
  }, [docId, page]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setZoom(e.contentRect.width / 595));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  async function pickFile(f) {
    setFileError('');
    if (!f) return;
    if (!ALLOWED_DOC_EXTS.includes(extOf(f.name))) {
      return setFileError('Format tidak didukung. Gunakan PDF, Word, Excel, PowerPoint, atau gambar PNG/JPG.');
    }
    if (f.size > MAX_DOC_BYTES) return setFileError('Ukuran file maksimal 10 MB.');
    setSelectedRequest(null);
    setFile(f);
    setPage(1);
    setSigPage(1);
    setQrPage(1);
    setPreviewSrc('');
    setDocId(null);
    const guess = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').toUpperCase();
    if (!form.name) setForm((x) => ({ ...x, name: guess }));

    if (isMock) {
      setPageCount(extOf(f.name) === 'pdf' ? await countPdfPages(f) : 1);
      return;
    }
    setUploading(true);
    try {
      const d = await docs.upload(f);
      setDocId(d.id);
      setPageCount(d.page_count);
    } catch (e) {
      setFile(null);
      setFileError(e.message);
    } finally {
      setUploading(false);
    }
  }

  function onDown(kind, e) {
    const boxEl = kind === 'qr' ? qrBoxRef.current : sigBoxRef.current;
    const origin = kind === 'qr' ? qrPos : sigPos;
    const c = canvasRef.current.getBoundingClientRect();
    const b = boxEl.getBoundingClientRect();
    setActiveBox(kind);
    drag.current = {
      kind,
      sx: e.clientX,
      sy: e.clientY,
      ox: origin.x,
      oy: origin.y,
      fw: c.width - b.width,
      fh: c.height - b.height,
    };
    boxEl.setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    const d = drag.current;
    if (!d) return;
    const clamp = (v) => Math.min(1, Math.max(0, v));
    const next = {
      x: d.fw > 0 ? clamp(d.ox + (e.clientX - d.sx) / d.fw) : d.ox,
      y: d.fh > 0 ? clamp(d.oy + (e.clientY - d.sy) / d.fh) : d.oy,
    };
    if (d.kind === 'qr') setQrPos(next);
    else setSigPos(next);
  }
  const onUp = () => {
    drag.current = null;
  };
  function onKey(kind, e) {
    const step = 0.03;
    const m = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!m) return;
    e.preventDefault();
    const setter = kind === 'qr' ? setQrPos : setSigPos;
    setter((p) => ({ x: Math.min(1, Math.max(0, p.x + m[0])), y: Math.min(1, Math.max(0, p.y + m[1])) }));
  }

  async function submit() {
    if (!user?.has_signature) return toast('Unggah gambar tanda tangan di menu Profil terlebih dahulu.', 'error');
    if (!docId && (!isMock || !file)) return toast('Pilih permintaan masuk atau berkas dokumen terlebih dahulu.', 'error');
    if (!form.name.trim() || !form.field_of_study.trim()) return toast('Nama dokumen dan bidang studi wajib diisi.', 'error');
    setBusy(true);
    try {
      await docs.sign({
        file,
        docId,
        ...form,
        label,
        page: sigPage,
        x: +sigPos.x.toFixed(4),
        y: +sigPos.y.toFixed(4),
        qrPage,
        qrX: +qrPos.x.toFixed(4),
        qrY: +qrPos.y.toFixed(4),
        user,
        skipMetadataUpdate: isFromRequest,
      });
      toast('Dokumen berhasil ditandatangani. QR Code sudah dibuat.');
      navigate('/dokumen');
    } catch (e) {
      toast(e.message, 'error');
      setBusy(false);
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const [fIcon, fColor] = file ? docFileIcon(file.name) : [];
  const activeStep = !docId ? 1 : !form.name.trim() || !form.field_of_study.trim() ? 2 : 3;
  const isFromRequest = !!selectedRequest;

  return (
    <>
      <PageHeader
        title="Tanda Tangani Dokumen"
        subtitle="Tinjau dokumen mahasiswa dan tempatkan kotak tanda tangan serta QR Code."
      />

      {!user?.has_signature && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md bg-status-invalid-container text-on-status-invalid-container px-4 py-3 font-body text-body-sm"
        >
          <Icon name="warning" className="text-title-md shrink-0" fill />
          <span>
            Anda belum memiliki gambar tanda tangan.{' '}
            <Link to="/profil" className="underline font-medium">
              Unggah di Profil
            </Link>{' '}
            sebelum menandatangani.
          </span>
        </div>
      )}

      {/* Stepper 3 langkah sesuai wireframe */}
      <section className="bg-light-surface-container-lowest rounded-md px-5 py-4 shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 sm:gap-8">
          {[
            [1, 'Pilih Permintaan'],
            [2, 'Tinjau Data'],
            [3, 'Tempatkan Tanda Tangan'],
          ].map(([num, text]) => {
            const active = activeStep >= num;
            return (
              <div key={num} className="flex items-center gap-2.5">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-body text-label-sm ${
                    active ? 'bg-brand-blue text-light-on-primary' : 'border border-light-outline-variant text-light-on-surface-variant'
                  }`}
                >
                  {num}
                </span>
                <span className={`font-body text-label-sm ${active ? 'text-light-on-surface font-semibold' : 'text-light-on-surface-variant'}`}>
                  {text}
                </span>
              </div>
            );
          })}
        </div>
        <Link to="/permintaan-masuk" className="font-body text-label-sm text-brand-blue underline underline-offset-4 shrink-0">
          Pilih dari Permintaan Masuk
        </Link>
      </section>

      {/* Pilih permintaan masuk bila ada, atau fallback upload langsung untuk kompatibilitas Fase 2 */}
      {!isFromRequest && pendingRequests.length > 0 && (
        <section className="bg-light-surface-container-lowest rounded-md p-4 shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="font-body text-label-sm text-light-on-surface shrink-0">Permintaan Menunggu:</span>
          <select
            value={selectedRequest?.id || ''}
            onChange={(e) => {
              const found = pendingRequests.find((r) => String(r.id) === e.target.value);
              if (found) applyRequest(found);
            }}
            className={`${inputCls} flex-1`}
          >
            <option value="">Pilih permintaan mahasiswa yang ingin ditandatangani…</option>
            {pendingRequests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.doc_name || r.name} — {r.student_name || r.requester_name || 'Mahasiswa'}
              </option>
            ))}
          </select>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kiri: Pratinjau Dokumen & Posisi Kotak Tanda Tangan + QR */}
        <section className="lg:col-span-7 bg-light-surface-container-lowest rounded-md p-6 shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col gap-5">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-light-outline-variant pb-4">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">Pratinjau Dokumen</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Geser kotak tanda tangan dan QR Code ke posisi yang diinginkan pada halaman.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                aria-label="Halaman sebelumnya"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface flex items-center justify-center cursor-pointer disabled:opacity-40"
              >
                <Icon name="chevron_left" className="text-title-md" />
              </button>
              <span className="font-body text-body-sm text-light-on-surface tabular-nums px-1">
                Halaman {page} dari {pageCount}
              </span>
              <button
                type="button"
                aria-label="Halaman berikutnya"
                disabled={page >= pageCount}
                onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                className="w-8 h-8 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface flex items-center justify-center cursor-pointer disabled:opacity-40"
              >
                <Icon name="chevron_right" className="text-title-md" />
              </button>
            </div>
          </header>

          <div className="flex flex-col gap-3">
            <label className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 bg-light-surface-container-low p-3.5 rounded">
              <span className="font-body text-label-sm text-light-on-surface shrink-0">Label di Atas Tanda Tangan:</span>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-light-surface-container-low px-3.5 py-2.5 rounded font-body text-body-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-light-surface-container-lowest border border-brand-blue/40 text-light-on-surface">
                  <span className="w-2 h-2 rounded-full bg-brand-blue" />
                  <span>Tanda Tangan: Hal. {sigPage}</span>
                  {sigPage !== page && (
                    <button
                      type="button"
                      onClick={() => setSigPage(page)}
                      className="ml-1 text-brand-blue underline cursor-pointer font-medium"
                    >
                      Pindah ke Hal. {page}
                    </button>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-light-surface-container-lowest border border-status-valid/40 text-light-on-surface">
                  <span className="w-2 h-2 rounded-full bg-status-valid" />
                  <span>QR Code: Hal. {qrPage}</span>
                  {qrPage !== page && (
                    <button
                      type="button"
                      onClick={() => setQrPage(page)}
                      className="ml-1 text-status-valid underline cursor-pointer font-medium"
                    >
                      Pindah ke Hal. {page}
                    </button>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSigPage(page);
                  setQrPage(page);
                  setSigPos({ x: 0.94, y: 0.92 });
                  setQrPos({ x: 0.56, y: 0.92 });
                }}
                className="text-label-sm text-brand-blue hover:underline cursor-pointer"
              >
                Reset Posisi
              </button>
            </div>
          </div>

          <div className="bg-light-surface-container p-4 sm:p-6 rounded-md flex items-center justify-center">
            <div
              ref={canvasRef}
              style={{ aspectRatio: previewSrc ? ratio : undefined }}
              className="relative w-full max-w-md aspect-[3/4] bg-light-surface-container-lowest rounded shadow-md border border-light-outline-variant p-6 flex flex-col justify-between select-none overflow-hidden"
            >
              {previewSrc && (
                <img
                  src={previewSrc}
                  alt={`Pratinjau halaman ${page} dokumen`}
                  draggable={false}
                  onLoad={(e) => setRatio(`${e.currentTarget.naturalWidth} / ${e.currentTarget.naturalHeight}`)}
                  className="absolute inset-0 w-full h-full object-fill pointer-events-none"
                />
              )}
              <div className={`flex flex-col gap-3 ${previewSrc ? 'invisible' : ''}`}>
                <div className="flex items-center justify-between border-b-2 border-brand-blue pb-3">
                  <div className="flex flex-col gap-1">
                    <div className="h-3 w-36 bg-brand-blue/25 rounded" />
                    <div className="h-2 w-48 bg-light-surface-container-high rounded" />
                  </div>
                  <div className="w-8 h-8 rounded bg-brand-blue/15" />
                </div>
                <div className="pt-2 flex flex-col gap-2">
                  <div className="h-3 w-56 bg-light-surface-container-highest rounded mx-auto" />
                  <div className="h-2 w-full bg-light-surface-container rounded mt-2" />
                  <div className="h-2 w-full bg-light-surface-container rounded" />
                  <div className="h-2 w-4/5 bg-light-surface-container rounded" />
                  <div className="h-2 w-full bg-light-surface-container rounded mt-2" />
                  <div className="h-2 w-11/12 bg-light-surface-container rounded" />
                  <div className="h-2 w-3/4 bg-light-surface-container rounded" />
                </div>
              </div>

              {sigPage === page && (
                <div
                  ref={sigBoxRef}
                  tabIndex={0}
                  role="button"
                  aria-label="Kotak Tanda Tangan. Geser dengan mouse, jari, atau tombol panah."
                  onPointerDown={(e) => onDown('sig', e)}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={onUp}
                  onKeyDown={(e) => onKey('sig', e)}
                  style={{
                    position: 'absolute',
                    left: `${sigPos.x * 100}%`,
                    top: `${sigPos.y * 100}%`,
                    transform: `translate(-${sigPos.x * 100}%, -${sigPos.y * 100}%)`,
                    touchAction: 'none',
                    zIndex: activeBox === 'sig' ? 20 : 10,
                  }}
                  className="p-0 rounded cursor-move focus-visible:ring-2 focus-visible:ring-brand-blue"
                >
                  <div
                    style={{ width: 148, height: 92, zoom }}
                    className={`p-1 rounded border-2 border-dashed ${
                      activeBox === 'sig' ? 'border-brand-blue bg-light-primary-container/30' : 'border-brand-blue/70 bg-light-primary-container/20'
                    } flex flex-col justify-between cursor-move overflow-hidden`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-body text-[9px] leading-tight font-semibold text-light-on-surface truncate">
                        {label || 'Mengetahui'}
                      </span>
                      <Icon name="open_with" className="text-[10px] text-brand-blue shrink-0" />
                    </div>
                    <div className="flex-1 flex items-center justify-center overflow-hidden py-0.5">
                      {sigUrl ? (
                        <img src={sigUrl} alt="Pratinjau gambar tanda tangan" draggable={false} className="max-h-full max-w-full object-contain" />
                      ) : (
                        <span className="font-body text-[8px] text-light-on-surface-variant text-center leading-tight">
                          Belum ada tanda tangan
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col leading-none">
                      <span className="font-body text-[8px] font-semibold text-light-on-surface truncate">{fullName(user)}</span>
                      {user?.position && (
                        <span className="font-body text-[7.5px] text-light-on-surface-variant truncate">{user.position}</span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {qrPage === page && (
                <div
                  ref={qrBoxRef}
                  tabIndex={0}
                  role="button"
                  aria-label="Kotak QR Code. Geser dengan mouse, jari, atau tombol panah."
                  onPointerDown={(e) => onDown('qr', e)}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={onUp}
                  onKeyDown={(e) => onKey('qr', e)}
                  style={{
                    position: 'absolute',
                    left: `${qrPos.x * 100}%`,
                    top: `${qrPos.y * 100}%`,
                    transform: `translate(-${qrPos.x * 100}%, -${qrPos.y * 100}%)`,
                    touchAction: 'none',
                    zIndex: activeBox === 'qr' ? 20 : 10,
                  }}
                  className="p-0 rounded cursor-move focus-visible:ring-2 focus-visible:ring-status-valid"
                >
                  <div
                    style={{ width: 76, height: 84, zoom }}
                    className={`p-1 rounded border-2 border-dashed ${
                      activeBox === 'qr' ? 'border-status-valid bg-status-valid-container/40' : 'border-status-valid/75 bg-status-valid-container/25'
                    } flex flex-col items-center justify-between cursor-move overflow-hidden`}
                  >
                    <div className="w-[64px] h-[64px] bg-light-surface-container-lowest rounded-sm p-0.5 flex items-center justify-center relative">
                      <svg viewBox="0 0 36 36" className="w-full h-full text-light-on-surface" aria-label="Pratinjau QR Code">
                        <rect width="36" height="36" fill="white" />
                        <path
                          fill="currentColor"
                          d="M2,2 h10 v10 h-10 z M4,4 v6 h6 v-6 z M6,6 h2 v2 h-2 z M24,2 h10 v10 h-10 z M26,4 v6 h6 v-6 z M28,6 h2 v2 h-2 z M2,24 h10 v10 h-10 z M4,26 v6 h6 v-6 z M6,28 h2 v2 h-2 z M14,4 h4 v2 h-4 z M16,8 h4 v4 h-4 z M14,14 h6 v4 h-6 z M22,14 h4 v2 h-4 z M28,14 h6 v4 h-6 z M4,14 h6 v4 h-6 z M14,22 h4 v6 h-4 z M20,20 h6 v4 h-6 z M28,22 h4 v4 h-4 z M22,28 h8 v4 h-8 z M14,30 h4 v4 h-4 z"
                        />
                      </svg>
                    </div>
                    <span className="font-body text-[6.5px] leading-none text-light-on-surface font-medium truncate">
                      Verifikasi SIGMA
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant -mt-2">
            Geser kotak Tanda Tangan (biru) dan kotak QR Code (hijau) secara terpisah, atau klik kotak lalu gunakan tombol panah.
          </p>
        </section>

        {/* Kanan: Data Dokumen */}
        <section className="lg:col-span-5 bg-light-surface-container-lowest rounded-md p-6 shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col gap-5">
          <header className="flex flex-col gap-1 border-b border-light-outline-variant pb-4">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Data Dokumen</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Informasi dokumen yang akan disertakan di halaman deskripsi dan verifikasi QR.
            </p>
          </header>

          {isFromRequest && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm">
              <span className="text-light-on-surface-variant">Pengaju:</span>
              <span className="font-semibold text-light-on-surface">
                {selectedRequest.student_name || selectedRequest.requester_name || 'Mahasiswa'}
              </span>
            </div>
          )}

          {!isFromRequest && (
            <div className="flex flex-col gap-3">
              {!file && (
                <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-3.5 flex flex-col gap-2">
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Pilih pengajuan mahasiswa dari daftar di atas atau halaman{' '}
                    <Link to="/permintaan-masuk" className="text-brand-blue font-medium underline underline-offset-2">
                      Permintaan Masuk
                    </Link>
                    .
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowDirectUpload((v) => !v)}
                    className="self-start font-body text-label-sm text-brand-blue hover:underline cursor-pointer"
                  >
                    {showDirectUpload ? 'Sembunyikan unggah dokumen langsung' : 'Atau unggah dokumen langsung'}
                  </button>
                </div>
              )}

              {(showDirectUpload || file) && (
                <div className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-light-on-surface">Berkas Dokumen Langsung</span>
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      pickFile(e.dataTransfer.files?.[0]);
                    }}
                    className={`flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
                      dragOver
                        ? 'border-brand-blue bg-light-primary-container/25'
                        : 'border-brand-blue/40 bg-light-surface-container-low hover:border-brand-blue hover:bg-light-primary-container/25'
                    }`}
                  >
                    <Icon name="upload_file" className="text-headline-md text-brand-blue" />
                    <span className="font-body text-label-sm text-brand-blue">Seret &amp; lepas file atau klik untuk memilih</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      PDF, Word, Excel, PowerPoint, atau gambar PNG/JPG (maks. 10 MB)
                    </span>
                    {uploading && <span className="font-body text-body-sm text-brand-blue">Mengunggah dokumen…</span>}
                    {file && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-lowest text-light-on-surface-variant font-body text-body-sm border border-light-outline-variant max-w-full">
                        <Icon name={fIcon} className={`text-label-sm ${fColor}`} />
                        <span className="truncate">
                          {file.name} ({fmtSize(file.size)})
                        </span>
                      </span>
                    )}
                    <input
                      type="file"
                      accept={ACCEPT_DOC_ATTR}
                      className="sr-only"
                      onChange={(e) => pickFile(e.target.files?.[0])}
                    />
                  </label>
                  {fileError && (
                    <span role="alert" className="font-body text-body-sm text-action-red">
                      {fileError}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          <form className="flex flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface">Nama Dokumen</span>
              <input
                type="text"
                value={form.name}
                onChange={set('name')}
                readOnly={isFromRequest}
                placeholder="Masukkan nama dokumen"
                className={isFromRequest ? readOnlyCls : inputCls}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface">Jenis Dokumen</span>
              {isFromRequest ? (
                <input type="text" value={form.type} readOnly className={readOnlyCls} />
              ) : (
                <select value={form.type} onChange={set('type')} className={inputCls}>
                  {DOC_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              )}
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface">Informasi Tambahan</span>
              <textarea
                rows={3}
                value={form.additional_info}
                onChange={set('additional_info')}
                readOnly={isFromRequest}
                placeholder="Catatan atau keterangan tambahan dokumen..."
                className={isFromRequest ? readOnlyCls : inputCls}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface">Bidang Studi</span>
              <input
                type="text"
                value={form.field_of_study}
                onChange={set('field_of_study')}
                readOnly={isFromRequest}
                placeholder="Contoh: Teknik Informatika"
                className={isFromRequest ? readOnlyCls : inputCls}
              />
            </label>
          </form>

          <footer className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-light-outline-variant">
            <Link
              to="/permintaan-masuk"
              className="px-5 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg"
            >
              Batal
            </Link>
            <button
              type="button"
              onClick={submit}
              disabled={busy || uploading}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container transition-colors shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Icon name="draw" className="text-title-md" />
              <span className="font-body text-label-lg">{busy ? 'Memproses…' : 'Tanda Tangani Sekarang'}</span>
            </button>
          </footer>
        </section>
      </div>
    </>
  );
}
