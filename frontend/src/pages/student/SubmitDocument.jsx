import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { auth, internshipApi, requestsApi } from '../../lib/api';
import { ACCEPT_DOC_ATTR, ALLOWED_DOC_EXTS, DOC_TYPES, MAX_DOC_BYTES, MAX_DOC_PAGES, docFileIcon, extOf } from '../../lib/constants';
import { fmtSize, fullName } from '../../lib/format';

const inputCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';
const readOnlyCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface-variant';
const card = 'bg-light-surface-container-lowest rounded-md p-6 shadow-[0_4px_16px_rgba(11,79,158,0.06)]';

const emptyMember = () => ({ nama: '', nim: '', program_studi: '' });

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
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [mode, setMode] = useState('magang'); // 'magang' | 'umum'
  const [lecturers, setLecturers] = useState([]);
  const [busy, setBusy] = useState(false);

  // State Surat Magang
  const [form, setForm] = useState({
    target_lecturer_id: '',
    nama_instansi: '',
    nama_penerima: '',
    jabatan_penerima: '',
    tanggal_mulai: '',
    tanggal_selesai: '',
    jenis_pengajuan: 'individu',
  });
  const [anggota, setAnggota] = useState([emptyMember()]);
  const [formError, setFormError] = useState('');

  // State Surat / Dokumen Lainnya
  const [docForm, setDocForm] = useState({
    name: '',
    type: DOC_TYPES[0],
    field_of_study: user?.study_program || '',
    target_lecturer_id: '',
    additional_info: '',
  });
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    auth
      .lecturers()
      .then((rows) => setLecturers(Array.isArray(rows) ? rows : []))
      .catch(() => setLecturers([]));
  }, []);

  const missingProfile = !user?.identity_number || !user?.study_program;
  const set = (k) => (e) => {
    setForm((prev) => ({ ...prev, [k]: e.target.value }));
    setFormError('');
  };
  const setDoc = (k) => (e) => setDocForm((prev) => ({ ...prev, [k]: e.target.value }));

  function updateMember(index, key, value) {
    setAnggota((prev) => prev.map((m, i) => (i === index ? { ...m, [key]: value } : m)));
    setFormError('');
  }

  function addMember() {
    setAnggota((prev) => [...prev, emptyMember()]);
  }

  function removeMember(index) {
    setAnggota((prev) => prev.filter((_, i) => i !== index));
  }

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
    if (!docForm.name.trim()) {
      const guess = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setDocForm((prev) => ({ ...prev, name: guess }));
    }
  }

  async function handleSubmitMagang(e) {
    e.preventDefault();
    setFormError('');

    if (!form.target_lecturer_id) {
      return setFormError('Dosen penanda tangan tujuan wajib dipilih.');
    }
    if (!form.nama_instansi.trim() || !form.nama_penerima.trim() || !form.jabatan_penerima.trim()) {
      return setFormError('Nama instansi tujuan, nama penerima, dan jabatan penerima wajib diisi.');
    }
    if (!form.tanggal_mulai || !form.tanggal_selesai) {
      return setFormError('Tanggal mulai dan tanggal selesai magang wajib diisi.');
    }
    if (form.tanggal_selesai < form.tanggal_mulai) {
      return setFormError('Tanggal selesai tidak boleh lebih awal daripada tanggal mulai.');
    }

    let anggotaPayload = [];
    if (form.jenis_pengajuan === 'kelompok') {
      if (anggota.length < 1) {
        return setFormError('Pengajuan kelompok minimal memiliki 1 anggota tambahan.');
      }
      const seenNims = new Set();
      if (user?.identity_number) seenNims.add(String(user.identity_number).trim().toLowerCase());
      for (let i = 0; i < anggota.length; i++) {
        const m = anggota[i];
        const nama = m.nama.trim();
        const nim = m.nim.trim();
        const prodi = m.program_studi.trim();
        if (!nama || !nim || !prodi) {
          return setFormError(`Data anggota ke-${i + 1} belum lengkap (nama, NIM, dan program studi wajib diisi).`);
        }
        const key = nim.toLowerCase();
        if (seenNims.has(key)) {
          return setFormError(`NIM anggota "${nim}" tidak boleh duplikat atau sama dengan pemohon utama.`);
        }
        seenNims.add(key);
        anggotaPayload.push({ nama, nim, program_studi: prodi });
      }
    }

    setBusy(true);
    try {
      await internshipApi.submit({
        target_lecturer_id: form.target_lecturer_id,
        jenis_surat: 'Surat Pengantar Magang',
        jenis_pengajuan: form.jenis_pengajuan,
        nama_instansi: form.nama_instansi.trim(),
        nama_penerima: form.nama_penerima.trim(),
        jabatan_penerima: form.jabatan_penerima.trim(),
        tanggal_mulai: form.tanggal_mulai,
        tanggal_selesai: form.tanggal_selesai,
        anggota: anggotaPayload,
      });
      toast('Pengajuan surat magang berhasil dikirim.');
      navigate('/pengajuan-saya');
    } catch (err) {
      setFormError(err.message);
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitUmum(e) {
    e.preventDefault();
    if (!docForm.name.trim() || !docForm.field_of_study.trim()) {
      return toast('Nama dokumen dan bidang studi wajib diisi.', 'error');
    }
    if (!docForm.target_lecturer_id) {
      return toast('Pilih penanda tangan tujuan terlebih dahulu.', 'error');
    }

    const fd = new FormData();
    if (file) fd.append('file', file);
    fd.append('name', docForm.name.trim());
    fd.append('type', docForm.type);
    fd.append('field_of_study', docForm.field_of_study.trim());
    fd.append('target_lecturer_id', docForm.target_lecturer_id);
    if (docForm.additional_info.trim()) fd.append('additional_info', docForm.additional_info.trim());

    setBusy(true);
    try {
      await requestsApi.submit(fd);
      toast('Pengajuan surat berhasil dikirim.');
      navigate('/pengajuan-saya');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const [fIcon, fColor] = file ? docFileIcon(file.name) : [];

  return (
    <>
      <PageHeader
        title="Ajukan Surat"
        subtitle="Pilih pengajuan surat magang atau surat akademik lainnya."
      />

      {/* Tab Pilihan Jenis Pengajuan */}
      <div className="inline-flex rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-1 gap-1 self-start" role="tablist">
        {[
          { key: 'magang', label: 'Surat Magang', icon: 'work' },
          { key: 'umum', label: 'Surat / Dokumen Lainnya', icon: 'description' },
        ].map((tab) => {
          const active = mode === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setMode(tab.key);
                setFormError('');
              }}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 font-body text-label-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-brand-blue text-white shadow-sm'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              <Icon name={tab.icon} className="text-title-md" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {mode === 'magang' ? (
        <>
          {missingProfile && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-md bg-status-invalid-container text-on-status-invalid-container px-4 py-3 font-body text-body-sm"
            >
              <Icon name="warning" className="text-title-md shrink-0" fill />
              <span>
                NIM atau Program Studi Anda belum lengkap.{' '}
                <Link to="/profil" className="underline font-medium">
                  Lengkapi di Profil
                </Link>{' '}
                agar identitas pada surat magang terisi otomatis.
              </span>
            </div>
          )}

          {formError && (
            <div role="alert" className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-3 font-body text-body-sm">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <form onSubmit={handleSubmitMagang} className="lg:col-span-8 flex flex-col gap-6">
              {/* A. Identitas Mahasiswa */}
              <section className={`${card} flex flex-col gap-4`}>
                <h2 className="font-headline text-headline-sm text-light-on-surface">Identitas Mahasiswa</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Nama Lengkap</span>
                    <input value={fullName(user) || '-'} readOnly className={readOnlyCls} />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">NIM</span>
                    <input value={user?.identity_number || 'Belum diisi'} readOnly className={readOnlyCls} />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Program Studi</span>
                    <input value={user?.study_program || 'Belum diisi'} readOnly className={readOnlyCls} />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Email</span>
                    <input value={user?.email || '-'} readOnly className={readOnlyCls} />
                  </label>
                </div>
              </section>

              {/* B. Informasi Instansi Tujuan */}
              <section className={`${card} flex flex-col gap-4`}>
                <h2 className="font-headline text-headline-sm text-light-on-surface">Informasi Instansi Tujuan</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5 md:col-span-2">
                    <span className="font-body text-label-sm text-light-on-surface">Dosen Penanda Tangan Tujuan</span>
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
                  <label className="flex flex-col gap-1.5 md:col-span-2">
                    <span className="font-body text-label-sm text-light-on-surface">Nama Instansi Tujuan</span>
                    <input
                      type="text"
                      value={form.nama_instansi}
                      onChange={set('nama_instansi')}
                      placeholder="Contoh: PT Nusantara Digital"
                      className={inputCls}
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Nama Penerima Surat</span>
                    <input
                      type="text"
                      value={form.nama_penerima}
                      onChange={set('nama_penerima')}
                      placeholder="Contoh: Bapak Hendra Gunawan"
                      className={inputCls}
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Jabatan Penerima Surat</span>
                    <input
                      type="text"
                      value={form.jabatan_penerima}
                      onChange={set('jabatan_penerima')}
                      placeholder="Contoh: HRD Manager"
                      className={inputCls}
                      required
                    />
                  </label>
                </div>
              </section>

              {/* C. Periode Magang */}
              <section className={`${card} flex flex-col gap-4`}>
                <h2 className="font-headline text-headline-sm text-light-on-surface">Periode Magang</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Tanggal Mulai Magang</span>
                    <input type="date" value={form.tanggal_mulai} onChange={set('tanggal_mulai')} className={inputCls} required />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Tanggal Selesai Magang</span>
                    <input
                      type="date"
                      min={form.tanggal_mulai || undefined}
                      value={form.tanggal_selesai}
                      onChange={set('tanggal_selesai')}
                      className={inputCls}
                      required
                    />
                  </label>
                </div>
              </section>

              {/* D. Jenis Pengajuan */}
              <section className={`${card} flex flex-col gap-4`}>
                <h2 className="font-headline text-headline-sm text-light-on-surface">Jenis Pengajuan</h2>
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Jenis pengajuan">
                  {[
                    { key: 'individu', label: 'Individu', desc: 'Hanya pemohon utama', icon: 'person' },
                    { key: 'kelompok', label: 'Kelompok', desc: 'Pemohon + anggota lain', icon: 'group' },
                  ].map((opt) => {
                    const active = form.jenis_pengajuan === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setForm((prev) => ({ ...prev, jenis_pengajuan: opt.key }));
                          setFormError('');
                        }}
                        className={`flex items-center gap-3 rounded-md border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-brand-blue bg-light-primary-container/40 text-brand-blue'
                            : 'border-light-outline-variant bg-white text-light-on-surface hover:bg-light-surface-container-low'
                        }`}
                      >
                        <Icon name={opt.icon} className="text-headline-sm shrink-0" />
                        <div className="min-w-0">
                          <p className="font-body text-label-lg leading-tight">{opt.label}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">{opt.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {form.jenis_pengajuan === 'kelompok' && (
                  <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-headline text-title-md text-light-on-surface">Daftar Anggota Kelompok</h3>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          Pemohon utama tidak perlu dimasukkan kembali. Minimal 1 anggota tambahan.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addMember}
                        className="inline-flex items-center gap-1.5 rounded border border-brand-blue px-3 py-1.5 font-body text-label-sm text-brand-blue hover:bg-light-primary-container cursor-pointer shrink-0"
                      >
                        <Icon name="person_add" className="text-title-md" />
                        <span>Tambah Anggota</span>
                      </button>
                    </div>

                    {anggota.map((m, idx) => (
                      <div key={idx} className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="font-body text-label-sm text-brand-blue font-semibold">Anggota {idx + 1}</span>
                          {anggota.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeMember(idx)}
                              className="inline-flex items-center gap-1 font-body text-label-sm text-action-red hover:underline cursor-pointer"
                            >
                              <Icon name="delete" className="text-label-sm" />
                              <span>Hapus Anggota</span>
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <label className="flex flex-col gap-1">
                            <span className="font-body text-label-sm text-light-on-surface">Nama Lengkap</span>
                            <input
                              required
                              value={m.nama}
                              onChange={(e) => updateMember(idx, 'nama', e.target.value)}
                              placeholder="Nama anggota"
                              className={inputCls}
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="font-body text-label-sm text-light-on-surface">NIM</span>
                            <input
                              required
                              value={m.nim}
                              onChange={(e) => updateMember(idx, 'nim', e.target.value)}
                              placeholder="NIM anggota"
                              className={inputCls}
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="font-body text-label-sm text-light-on-surface">Program Studi</span>
                            <input
                              required
                              value={m.program_studi}
                              onChange={(e) => updateMember(idx, 'program_studi', e.target.value)}
                              placeholder="Program studi"
                              className={inputCls}
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <footer className="flex items-center justify-end gap-3">
                <Link
                  to="/dashboard"
                  className="px-5 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg"
                >
                  Batal
                </Link>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 py-2.5 rounded-full bg-brand-blue text-white hover:bg-accent-blue transition-colors shadow-sm font-body text-label-lg cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Mengirim…' : 'Ajukan Surat'}
                </button>
              </footer>
            </form>

            <aside className="lg:col-span-4 rounded-lg border border-light-outline-variant bg-white p-6 shadow-sm flex flex-col gap-3">
              <h2 className="font-headline text-headline-sm text-light-on-surface">Ringkasan Pengajuan</h2>
              <dl className="flex flex-col gap-2.5 text-body-sm border-t border-light-outline-variant pt-3">
                <div>
                  <dt className="text-label-sm text-light-on-surface-variant">Instansi Tujuan</dt>
                  <dd className="font-medium text-light-on-surface">{form.nama_instansi || '—'}</dd>
                </div>
                <div>
                  <dt className="text-label-sm text-light-on-surface-variant">Penerima</dt>
                  <dd className="text-light-on-surface">
                    {form.nama_penerima ? `${form.nama_penerima} (${form.jabatan_penerima || '-'})` : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-label-sm text-light-on-surface-variant">Periode</dt>
                  <dd className="text-light-on-surface">
                    {form.tanggal_mulai && form.tanggal_selesai ? `${form.tanggal_mulai} s.d. ${form.tanggal_selesai}` : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-label-sm text-light-on-surface-variant">Jenis Pengajuan</dt>
                  <dd className="text-light-on-surface">
                    {form.jenis_pengajuan === 'kelompok' ? `Kelompok (${anggota.length} anggota tambahan)` : 'Individu'}
                  </dd>
                </div>
              </dl>
              <p className="text-body-sm text-light-on-surface-variant border-t border-light-outline-variant pt-3">
                Anda tidak perlu mengunggah file surat. Dosen akan membuat dan menandatangani surat resmi berdasarkan data ini.
              </p>
            </aside>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <section className={`${card} lg:col-span-8`}>
            <h2 className="font-headline text-headline-sm text-light-on-surface mb-5">Formulir Pengajuan Surat / Dokumen</h2>
            <form onSubmit={handleSubmitUmum} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-light-on-surface">Nama Dokumen</span>
                  <input
                    type="text"
                    value={docForm.name}
                    onChange={setDoc('name')}
                    placeholder="Contoh: Surat Persetujuan Kelas Pelatihan"
                    className={inputCls}
                    required
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-light-on-surface">Jenis Dokumen</span>
                  <select value={docForm.type} onChange={setDoc('type')} className={inputCls}>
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
                    value={docForm.field_of_study}
                    onChange={setDoc('field_of_study')}
                    placeholder="Contoh: Teknik Informatika"
                    className={inputCls}
                    required
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">Penanda Tangan Tujuan</span>
                <select value={docForm.target_lecturer_id} onChange={setDoc('target_lecturer_id')} className={inputCls} required>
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
                  value={docForm.additional_info}
                  onChange={setDoc('additional_info')}
                  placeholder="Tambahkan catatan singkat atau konteks untuk penanda tangan..."
                  className={inputCls}
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">Unggah Berkas (opsional)</span>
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
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setFile(null);
                          setFileError('');
                        }}
                        className="ml-1 text-action-red hover:underline text-label-sm cursor-pointer shrink-0"
                      >
                        Hapus
                      </button>
                    </span>
                  )}
                  <input type="file" accept={ACCEPT_DOC_ATTR} className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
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
                  className="px-6 py-2.5 rounded-full bg-brand-blue text-white hover:bg-accent-blue transition-colors shadow-sm font-body text-label-lg cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Mengirim…' : 'Ajukan'}
                </button>
              </footer>
            </form>
          </section>

          <aside className="lg:col-span-4 rounded-lg border border-light-outline-variant bg-white p-6 shadow-sm">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Ringkasan Surat</h2>
            <div className="mt-4 rounded-md bg-light-surface-container-low p-5 flex flex-col items-center gap-3 text-center">
              <Icon name="description" className="text-4xl text-brand-blue" />
              <p className="text-label-lg break-words">{docForm.name || 'Nama dokumen'}</p>
              <p className="text-body-sm text-light-on-surface-variant break-all">
                {file?.name || 'Tanpa lampiran berkas (opsional)'}
              </p>
            </div>
            <p className="mt-4 text-body-sm text-light-on-surface-variant">
              Periksa data sebelum mengirim pengajuan. Jika tidak mengunggah berkas, sistem akan membuat lembar pengajuan PDF otomatis.
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
