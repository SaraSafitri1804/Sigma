import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/StatusBadge';
import DownloadMenu from '../../components/DownloadMenu';
import Pagination from '../../components/Pagination';
import { useToast } from '../../components/Toast';
import { auth, docs, requestsApi } from '../../lib/api';
import { ACCEPT_DOC_ATTR, ALLOWED_DOC_EXTS, DOC_TYPES, MAX_DOC_BYTES, MAX_DOC_PAGES, docFileIcon, extOf } from '../../lib/constants';
import { fmtDate, fmtSize, fullName } from '../../lib/format';

const PAGE_SIZE = 5;
const inputCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';
const card = 'bg-light-surface-container-lowest rounded-md p-6 shadow-[0_4px_16px_rgba(11,79,158,0.06)]';

async function countPdfPages(file) {
  try {
    const text = new TextDecoder('latin1').decode(await file.arrayBuffer());
    const n = (text.match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
    return Math.max(1, n);
  } catch {
    return 1;
  }
}

export default function SubmitDocument() {
  const toast = useToast();
  const { hash } = useLocation();
  const [lecturers, setLecturers] = useState([]);
  const [list, setList] = useState(null);
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState({
    name: '',
    type: DOC_TYPES[0],
    field_of_study: '',
    target_lecturer_id: '',
    additional_info: '',
  });
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadMine = useCallback(() => {
    requestsApi
      .listMine()
      .then((rows) => setList(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setList([]);
        if (e.status === 404 || e.status === 501) {
          setNotice('Endpoint pengajuan surat & daftar dosen akan aktif setelah integrasi backend Fase 3–4.');
        } else {
          toast(e.message, 'error');
        }
      });
  }, [toast]);

  useEffect(() => {
    if (hash === '#pengajuan-saya') {
      document.getElementById('pengajuan-saya')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash]);

  useEffect(() => {
    auth
      .lecturers()
      .then((rows) => setLecturers(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        if (e.status === 404 || e.status === 501) {
          setNotice('Endpoint pengajuan surat & daftar dosen akan aktif setelah integrasi backend Fase 3–4.');
        }
      });
    loadMine();
  }, [loadMine]);

  async function pickFile(f) {
    setFileError('');
    if (!f) return;
    const ext = extOf(f.name);
    if (!ALLOWED_DOC_EXTS.includes(ext)) {
      return setFileError('Format tidak didukung. Gunakan PDF, Word, Excel, PowerPoint, atau gambar PNG/JPG.');
    }
    if (f.size > MAX_DOC_BYTES) {
      return setFileError('Ukuran file maksimal 10 MB.');
    }
    if (ext === 'pdf') {
      const pc = await countPdfPages(f);
      if (pc > MAX_DOC_PAGES) {
        return setFileError(`Dokumen terlalu panjang (${pc} halaman). Maksimal ${MAX_DOC_PAGES} halaman.`);
      }
    }
    setFile(f);
    if (!form.name.trim()) {
      const guess = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setForm((prev) => ({ ...prev, name: guess }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.field_of_study.trim()) {
      return toast('Nama dokumen dan bidang studi wajib diisi.', 'error');
    }
    if (!form.target_lecturer_id) {
      return toast('Pilih penanda tangan tujuan terlebih dahulu.', 'error');
    }
    if (!file) {
      return toast('Unggah berkas dokumen terlebih dahulu.', 'error');
    }

    const fd = new FormData();
    fd.append('file', file);
    fd.append('name', form.name.trim());
    fd.append('type', form.type);
    fd.append('field_of_study', form.field_of_study.trim());
    fd.append('target_lecturer_id', form.target_lecturer_id);
    if (form.additional_info.trim()) fd.append('additional_info', form.additional_info.trim());

    setBusy(true);
    try {
      await requestsApi.submit(fd);
      toast('Pengajuan surat berhasil dikirim.');
      setForm({ name: '', type: DOC_TYPES[0], field_of_study: '', target_lecturer_id: '', additional_info: '' });
      setFile(null);
      setPage(1);
      loadMine();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload(doc, fmt) {
    try {
      await docs.download(doc.signature_id || doc.id, fmt.key, doc.name);
      toast(`Mengunduh ${fmt.label}…`);
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  const allRows = list || [];
  const pages = Math.max(1, Math.ceil(allRows.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const rows = allRows.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const set = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));
  const [fIcon, fColor] = file ? docFileIcon(file.name) : [];

  return (
    <>
      <PageHeader title="Ajukan Surat" subtitle="Unggah surat dan pilih penanda tangan tujuan." />

      {notice && (
        <div role="status" className="rounded-md bg-light-primary-container text-light-on-primary-container px-4 py-3 font-body text-body-sm">
          {notice}
        </div>
      )}

      <section className={card}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface">Nama Dokumen</span>
              <input
                type="text"
                value={form.name}
                onChange={set('name')}
                placeholder="Contoh: Surat Persetujuan Kelas Pelatihan"
                className={inputCls}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface">Jenis Dokumen</span>
              <select value={form.type} onChange={set('type')} className={inputCls}>
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-label-sm text-light-on-surface">Bidang Studi</span>
              <input
                type="text"
                value={form.field_of_study}
                onChange={set('field_of_study')}
                placeholder="Contoh: Teknik Informatika"
                className={inputCls}
                required
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface">Penanda Tangan Tujuan</span>
            <select value={form.target_lecturer_id} onChange={set('target_lecturer_id')} className={inputCls} required>
              <option value="">Pilih dosen tujuan…</option>
              {lecturers.map((l) => (
                <option key={l.id} value={l.id}>
                  {fullName(l)}
                  {l.position ? ` — ${l.position}` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface">Informasi Tambahan (opsional)</span>
            <textarea
              rows={3}
              value={form.additional_info}
              onChange={set('additional_info')}
              placeholder="Tambahkan catatan singkat atau konteks untuk penanda tangan..."
              className={inputCls}
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface">Unggah Berkas</span>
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
              className={`flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed px-4 py-7 text-center transition-colors cursor-pointer ${
                dragOver
                  ? 'border-brand-blue bg-light-primary-container/25'
                  : 'border-brand-blue/40 bg-light-surface-container-low hover:border-brand-blue hover:bg-light-primary-container/25'
              }`}
            >
              <div className="w-11 h-11 rounded-full bg-light-primary-container text-brand-blue flex items-center justify-center">
                <Icon name="upload_file" className="text-headline-md" />
              </div>
              <span className="font-body text-label-lg text-brand-blue">Seret berkas ke sini atau klik untuk memilih</span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                PDF, Word, Excel, PowerPoint, atau gambar (PNG/JPG). Maksimal 10 MB dan 30 halaman.
              </span>
              {file && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-lowest text-light-on-surface font-body text-body-sm border border-light-outline-variant max-w-full">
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

          <footer className="flex items-center justify-end gap-3 pt-2">
            <Link
              to="/dashboard"
              className="px-5 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 rounded bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container transition-colors shadow-sm font-body text-label-lg cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Mengirim…' : 'Ajukan'}
            </button>
          </footer>
        </form>
      </section>

      <section id="pengajuan-saya" className="bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col">
        <header className="px-6 py-4 border-b border-light-outline-variant">
          <h2 className="font-headline text-headline-sm text-light-on-surface">Pengajuan Saya</h2>
        </header>
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {['Nama Dokumen', 'Penanda Tangan Tujuan', 'Tanggal Diajukan', 'Status'].map((h) => (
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
              {rows.map((d) => {
                const st = String(d.status || '').toLowerCase();
                const token = d.verify_token || d.token;
                const canDownload = ['signed', 'ditandatangani', 'valid'].includes(st) && (d.signature_id || token);
                return (
                  <tr key={d.id} className="hover:bg-light-surface-container-low transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-body text-body-md font-medium text-light-on-surface">{d.name}</div>
                      {(st === 'rejected' || st === 'ditolak') && d.rejection_reason && (
                        <p className="font-body text-body-sm text-action-red mt-0.5">
                          Alasan ditolak: {d.rejection_reason}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">
                      {d.lecturer_label || d.signer_name || '-'}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {fmtDate(d.created_at || d.submitted_at)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {canDownload || token ? (
                        <div className="flex items-center justify-end gap-2">
                          {token && (
                            <a
                              href={`/verify/${token}`}
                              target="_blank"
                              rel="noreferrer"
                              className="h-8 px-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container inline-flex items-center gap-1 font-body text-label-sm"
                            >
                              <Icon name="visibility" className="text-title-md" />
                              <span>Lihat</span>
                            </a>
                          )}
                          {canDownload && <DownloadMenu doc={d} onPick={handleDownload} compact />}
                        </div>
                      ) : (
                        <span className="font-body text-body-md text-light-on-surface-variant">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {list && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Belum ada pengajuan surat.
                  </td>
                </tr>
              )}
              {!list && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Memuat pengajuan…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={cur}
          totalPages={pages}
          totalItems={allRows.length}
          shownCount={rows.length}
          pageSize={PAGE_SIZE}
          noun="pengajuan"
          onPageChange={setPage}
        />
      </section>
    </>
  );
}
