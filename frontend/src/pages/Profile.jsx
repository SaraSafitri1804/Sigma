import { useEffect, useState } from 'react';
import { PageHeader, Avatar } from '../components/Layout';
import Modal from '../components/Modal';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { auth, referenceApi } from '../lib/api';
import { MAX_SIG_BYTES } from '../lib/constants';
import { fmtDateTime, fullName, roleLabel } from '../lib/format';
import { loadImageFromFile, processSignatureImage } from '../lib/signatureProcessor';

const checkerboardStyle = {
  backgroundImage:
    'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
  backgroundColor: '#ffffff',
};

const inputCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';
const readOnlyCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface-variant';
const card = 'bg-light-surface-container-lowest rounded-md p-6 shadow-[0_4px_16px_rgba(11,79,158,0.06)]';

export default function Profile() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const role = user?.role || 'dosen';
  const isDosen = role === 'dosen';
  const isAdmin = role === 'admin';
  const isMahasiswa = role === 'mahasiswa';
  const isLegacyNoRole = !user?.role;

  const [faculties, setFaculties] = useState([]);
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    title: user?.title || '',
    position: user?.position || '',
    identity_number: user?.identity_number || '',
    faculty: user?.faculty || '',
    study_program: user?.study_program || '',
    semester: user?.semester || '',
    whatsapp: user?.whatsapp || '',
  });
  const [saving, setSaving] = useState(false);

  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [sigUrl, setSigUrl] = useState('');
  const [uploadingSig, setUploadingSig] = useState(false);
  const [sigEditor, setSigEditor] = useState(null); // { img, fileName, sensitivity, result, error, processing }

  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    setForm({
      full_name: user?.full_name || '',
      title: user?.title || '',
      position: user?.position || '',
      identity_number: user?.identity_number || '',
      faculty: user?.faculty || '',
      study_program: user?.study_program || '',
      semester: user?.semester || '',
      whatsapp: user?.whatsapp || '',
    });
  }, [user]);

  useEffect(() => {
    referenceApi
      .faculties()
      .then((rows) => setFaculties(Array.isArray(rows) ? rows : []))
      .catch(() => setFaculties([]));
  }, []);

  const loadAvatar = () => {
    if (!user?.has_avatar) return setAvatarUrl('');
    auth
      .avatarUrl()
      .then((u) =>
        setAvatarUrl((old) => {
          old && URL.revokeObjectURL(old);
          return u;
        })
      )
      .catch(() => setAvatarUrl(''));
  };

  const loadSig = () => {
    if (!user?.has_signature) return setSigUrl('');
    auth
      .signatureUrl()
      .then((u) =>
        setSigUrl((old) => {
          old && URL.revokeObjectURL(old);
          return u;
        })
      )
      .catch(() => setSigUrl(''));
  };

  useEffect(loadAvatar, [user?.has_avatar]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(loadSig, [user?.has_signature]); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveProfile(e) {
    e.preventDefault();
    if (!isDosen && !form.full_name.trim()) {
      return toast('Nama lengkap wajib diisi.', 'error');
    }
    setSaving(true);
    try {
      const payload = isDosen
        ? {
            identity_number: form.identity_number,
            faculty: form.faculty,
            study_program: form.study_program,
            whatsapp: form.whatsapp,
          }
        : isAdmin
          ? {
              full_name: form.full_name,
              position: form.position,
              identity_number: form.identity_number,
              faculty: form.faculty,
              whatsapp: form.whatsapp,
            }
          : {
              full_name: form.full_name,
              identity_number: form.identity_number,
              faculty: form.faculty,
              study_program: form.study_program,
              semester: form.semester,
              whatsapp: form.whatsapp,
            };
      await auth.updateMe(payload);
      await refresh();
      toast('Perubahan profil disimpan.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function onAvatar(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      return toast('Foto profil harus berformat PNG atau JPG.', 'error');
    }
    if (file.size > MAX_SIG_BYTES) {
      return toast('Ukuran foto maksimal 2 MB.', 'error');
    }
    setUploadingAvatar(true);
    try {
      await auth.uploadAvatar(file);
      await refresh();
      loadAvatar();
      toast('Foto profil diperbarui.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function runSigProcess(img, sensitivity) {
    setSigEditor((prev) => (prev ? { ...prev, sensitivity, processing: true, error: '' } : prev));
    try {
      const result = await processSignatureImage(img, sensitivity);
      setSigEditor((prev) => (prev ? { ...prev, sensitivity, result, error: '', processing: false } : prev));
    } catch (err) {
      setSigEditor((prev) => (prev ? { ...prev, sensitivity, result: null, error: err.message, processing: false } : prev));
    }
  }

  async function onSignature(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      return toast('Gambar harus berformat PNG atau JPG.', 'error');
    }
    if (file.size > 15 * 1024 * 1024) {
      return toast('Ukuran gambar mentah terlalu besar (maks. 15 MB).', 'error');
    }
    try {
      const img = await loadImageFromFile(file);
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'tanda-tangan';
      const initialSensitivity = 45;
      setSigEditor({ img, fileName: `${baseName}.png`, sensitivity: initialSensitivity, result: null, error: '', processing: true });
      const result = await processSignatureImage(img, initialSensitivity);
      setSigEditor({ img, fileName: `${baseName}.png`, sensitivity: initialSensitivity, result, error: '', processing: false });
    } catch (err) {
      setSigEditor((prev) => (prev ? { ...prev, result: null, error: err.message, processing: false } : null));
      if (!err.message.includes('Coretan')) toast(err.message, 'error');
    }
  }

  async function confirmSaveSignature() {
    if (!sigEditor?.result?.blob) return;
    if (sigEditor.result.blob.size > MAX_SIG_BYTES) {
      return toast('Hasil PNG tanda tangan melebihi 2 MB. Coba naikkan sensitivitas atau gunakan gambar lebih kecil.', 'error');
    }
    setUploadingSig(true);
    try {
      const pngFile = new File([sigEditor.result.blob], sigEditor.fileName, { type: 'image/png' });
      await auth.uploadSignature(pngFile);
      await refresh();
      loadSig();
      setSigEditor(null);
      toast('Gambar tanda tangan transparan berhasil disimpan.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setUploadingSig(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    if (pwForm.new_password.length < 6) return toast('Kata sandi baru minimal 6 karakter.', 'error');
    if (pwForm.new_password !== pwForm.confirm_password) return toast('Konfirmasi kata sandi tidak cocok.', 'error');
    setSavingPw(true);
    try {
      await auth.changePassword({
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
      toast('Kata sandi berhasil diperbarui.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSavingPw(false);
    }
  }

  const set = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));
  const setPw = (k) => (e) => setPwForm((prev) => ({ ...prev, [k]: e.target.value }));

  const coreIdentityReadOnly = user?.role === 'dosen';
  const idLabel = isMahasiswa ? 'NIM' : isDosen || isLegacyNoRole ? 'NIDN / NIP' : 'ID Admin';
  const idPlaceholder = isMahasiswa ? 'Contoh: 230101001' : isDosen || isLegacyNoRole ? 'Contoh: 0415088901' : 'Contoh: ADM-001';

  return (
    <>
      <PageHeader title="Profil" subtitle="Identitas, informasi akademik, dan pengaturan akun Anda." />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={saveProfile} className="lg:col-span-8 flex flex-col gap-6">
          {/* Kartu Identitas */}
          <section className={`${card} flex flex-col gap-5`} aria-label="Kartu Identitas">
            <header className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-5 border-b border-light-outline-variant">
              <div className="flex flex-col sm:flex-row items-center gap-4">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`Foto profil ${fullName(user)}`}
                    className="w-16 h-16 rounded-full object-cover border border-light-outline-variant shrink-0"
                  />
                ) : (
                  <Avatar user={user} className="w-16 h-16 text-headline-md" />
                )}
                <div className="flex flex-col text-center sm:text-left gap-0.5">
                  <h2 className="font-headline text-headline-md text-light-on-surface">{fullName(user)}</h2>
                  <p className="font-body text-body-md text-brand-blue font-medium">
                    {user?.position || roleLabel(role)}
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container font-body text-label-sm text-light-on-surface cursor-pointer shrink-0">
                <Icon name="photo_camera" className="text-title-md text-brand-blue" />
                <span>{uploadingAvatar ? 'Mengunggah…' : 'Ubah Foto Profil'}</span>
                <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={onAvatar} />
              </label>
            </header>

            <h3 className="font-headline text-headline-sm text-light-on-surface">Identitas</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">
                  {isDosen || isLegacyNoRole ? 'Nama Lengkap' : 'Nama Lengkap'}
                </span>
                <input
                  value={coreIdentityReadOnly ? user?.full_name || '' : form.full_name}
                  onChange={set('full_name')}
                  readOnly={coreIdentityReadOnly}
                  className={coreIdentityReadOnly ? readOnlyCls : inputCls}
                />
              </label>

              {(isDosen || isLegacyNoRole) && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-light-on-surface">Gelar</span>
                  <input
                    value={coreIdentityReadOnly ? user?.title || '-' : form.title}
                    onChange={set('title')}
                    readOnly={coreIdentityReadOnly}
                    placeholder="Dr., M.Kom."
                    className={coreIdentityReadOnly ? readOnlyCls : inputCls}
                  />
                </label>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">{idLabel}</span>
                <input
                  value={form.identity_number}
                  onChange={set('identity_number')}
                  placeholder={idPlaceholder}
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">Email Institusi</span>
                <input value={user?.email || ''} readOnly className={readOnlyCls} />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">
                  {isAdmin ? 'Nomor WhatsApp' : 'WhatsApp'}
                </span>
                <input
                  type="tel"
                  value={form.whatsapp}
                  onChange={set('whatsapp')}
                  placeholder="Contoh: 081234567890"
                  className={inputCls}
                />
              </label>
            </div>

            {coreIdentityReadOnly && (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Nama, gelar, dan jabatan akademik dikelola oleh administrator.
              </p>
            )}
          </section>

          {/* Kartu Informasi Akademik */}
          <section className={`${card} flex flex-col gap-4`} aria-label="Kartu Informasi Akademik">
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              {isAdmin ? 'Informasi Akademik & Instansi' : 'Informasi Akademik'}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">
                  {isAdmin ? 'Instansi' : 'Fakultas'}
                </span>
                {!isAdmin && faculties.length > 0 ? (
                  <select value={form.faculty} onChange={set('faculty')} className={inputCls}>
                    <option value="">— Pilih Fakultas —</option>
                    {faculties.map((f) => (
                      <option key={f.id} value={f.name}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={form.faculty}
                    onChange={set('faculty')}
                    placeholder={isAdmin ? 'Contoh: Universitas SIGMA' : 'Contoh: Fakultas Ilmu Komputer'}
                    className={inputCls}
                  />
                )}
              </label>

              {!isAdmin && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-light-on-surface">Program Studi</span>
                  <input
                    value={form.study_program}
                    onChange={set('study_program')}
                    placeholder="Contoh: Teknik Informatika"
                    className={inputCls}
                  />
                </label>
              )}

              {isMahasiswa && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-light-on-surface">Semester</span>
                  <input
                    value={form.semester}
                    onChange={set('semester')}
                    placeholder="Contoh: 6"
                    className={inputCls}
                  />
                </label>
              )}

              {(isDosen || isLegacyNoRole) && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-light-on-surface">Jabatan Akademik</span>
                  <input
                    value={coreIdentityReadOnly ? user?.position || 'Dosen' : form.position}
                    onChange={set('position')}
                    readOnly={coreIdentityReadOnly}
                    placeholder="Dosen / Kaprodi / Dekan"
                    className={coreIdentityReadOnly ? readOnlyCls : inputCls}
                  />
                </label>
              )}

              {isAdmin && (
                <>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Jabatan</span>
                    <input
                      value={form.position}
                      onChange={set('position')}
                      placeholder="Contoh: Administrator Sistem"
                      className={inputCls}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 md:col-span-2">
                    <span className="font-body text-label-sm text-light-on-surface">Aktivitas Terbaru</span>
                    <input
                      value={`Pembaruan akun terakhir: ${fmtDateTime(user?.updated_at || user?.created_at)}`}
                      readOnly
                      className={readOnlyCls}
                    />
                  </label>
                </>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue transition-colors shadow-sm font-body text-label-lg cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </div>
          </section>
        </form>

        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* Kartu Gambar Tanda Tangan (khusus Dosen) */}
          {(isDosen || isLegacyNoRole) && (
            <section className={`${card} flex flex-col gap-4`} aria-label="Kartu Gambar Tanda Tangan">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">Gambar Tanda Tangan</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Digunakan saat Anda menandatangani surat. Format PNG transparan atau JPG, maks. 2 MB.
                </p>
              </div>
              <div
                style={checkerboardStyle}
                className="rounded-md border border-dashed border-light-outline-variant h-32 flex items-center justify-center p-4"
              >
                {sigUrl ? (
                  <img src={sigUrl} alt="Gambar tanda tangan" className="max-h-full max-w-full object-contain" />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-light-on-surface-variant bg-white/80 px-3 py-1 rounded">
                    <Icon name="draw" className="text-headline-md" />
                    <span className="font-body text-body-sm">Belum ada tanda tangan</span>
                  </div>
                )}
              </div>
              <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded border border-brand-blue text-brand-blue hover:bg-light-primary-container transition-colors font-body text-label-lg cursor-pointer">
                <Icon name="upload" className="text-title-md" />
                <span>{uploadingSig ? 'Mengunggah…' : sigUrl ? 'Ganti Gambar' : 'Unggah Gambar'}</span>
                <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={onSignature} />
              </label>
            </section>
          )}

          {/* Kartu Pengaturan Akun */}
          <section className={`${card} flex flex-col gap-4`} aria-label="Kartu Pengaturan Akun">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">Pengaturan Akun</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">Ubah kata sandi akun Anda.</p>
            </div>
            <form onSubmit={savePassword} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface">Kata Sandi Lama</span>
                <input
                  type="password"
                  required
                  value={pwForm.current_password}
                  onChange={setPw('current_password')}
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface">Kata Sandi Baru</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.new_password}
                  onChange={setPw('new_password')}
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface">Konfirmasi Kata Sandi Baru</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.confirm_password}
                  onChange={setPw('confirm_password')}
                  className={inputCls}
                />
              </label>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingPw}
                  className="px-5 py-2.5 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue transition-colors font-body text-label-lg cursor-pointer disabled:opacity-60"
                >
                  {savingPw ? 'Memproses…' : 'Perbarui Kata Sandi'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>

      {sigEditor && (
        <Modal
          title="Hapus Latar Belakang Tanda Tangan"
          maxWidth="max-w-xl"
          onClose={() => !uploadingSig && setSigEditor(null)}
          footer={
            <>
              <button
                type="button"
                disabled={uploadingSig}
                onClick={() => setSigEditor(null)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={uploadingSig || sigEditor.processing || !sigEditor.result}
                onClick={confirmSaveSignature}
                className="px-5 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer disabled:opacity-50"
              >
                {uploadingSig ? 'Menyimpan…' : 'Simpan PNG Transparan'}
              </button>
            </>
          }
        >
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Latar kertas dihapus otomatis, tepi coretan dihaluskan, dan area gambar dipotong sesuai tanda tangan. Sesuaikan slider sensitivitas hingga hasil terlihat bersih di atas latar kotak-kotak.
          </p>

          <div
            style={checkerboardStyle}
            className="rounded-md border border-light-outline-variant min-h-[180px] max-h-[260px] flex items-center justify-center p-4 overflow-hidden"
          >
            {sigEditor.processing ? (
              <span className="rounded bg-white/90 px-3 py-1 font-body text-body-sm text-light-on-surface-variant">
                Memproses gambar…
              </span>
            ) : sigEditor.result ? (
              <img
                src={sigEditor.result.dataUrl}
                alt="Pratinjau tanda tangan transparan"
                className="max-h-[220px] max-w-full object-contain"
              />
            ) : (
              <span className="rounded bg-light-error-container px-3 py-2 text-center font-body text-body-sm text-light-on-error-container">
                {sigEditor.error || 'Coretan tanda tangan tidak terdeteksi.'}
              </span>
            )}
          </div>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between font-body text-label-sm text-light-on-surface">
              <span>Sensitivitas Penghapus Latar</span>
              <span className="tabular-nums text-brand-blue">{sigEditor.sensitivity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={sigEditor.sensitivity}
              onChange={(e) => runSigProcess(sigEditor.img, Number(e.target.value))}
              className="w-full accent-brand-blue cursor-pointer"
            />
          </label>

          {sigEditor.result && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-label-sm text-light-on-surface-variant">
              <span>
                Ukuran hasil: {sigEditor.result.width} × {sigEditor.result.height} px (PNG)
                {sigEditor.result.alreadyTransparent ? ' · Transparansi asli dipertahankan' : ''}
                {sigEditor.result.resized ? ' · Diperkecil (maks. 2000 px)' : ''}
              </span>
            </div>
          )}

          {sigEditor.error && sigEditor.result && (
            <p role="alert" className="text-body-sm text-action-red">
              {sigEditor.error}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
