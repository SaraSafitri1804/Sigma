import { useEffect, useState } from 'react';
import { PageHeader, Avatar } from '../components/Layout';
import Icon from '../components/Icon';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/api';
import { MAX_SIG_BYTES } from '../lib/constants';
import { fullName, roleLabel } from '../lib/format';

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
  const isLegacyNoRole = !user?.role;

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    title: user?.title || '',
    position: user?.position || '',
  });
  const [saving, setSaving] = useState(false);

  const [sigUrl, setSigUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [savingPw, setSavingPw] = useState(false);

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

  useEffect(loadSig, [user?.has_signature]); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveProfile(e) {
    e.preventDefault();
    if (!form.full_name.trim()) return toast('Nama lengkap wajib diisi.', 'error');
    setSaving(true);
    try {
      await auth.updateMe(form);
      await refresh();
      toast('Perubahan profil disimpan.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function onSignature(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      return toast('Gambar harus berformat PNG atau JPG.', 'error');
    }
    if (file.size > MAX_SIG_BYTES) {
      return toast('Ukuran gambar maksimal 2 MB.', 'error');
    }
    setUploading(true);
    try {
      await auth.uploadSignature(file);
      await refresh();
      loadSig();
      toast('Gambar tanda tangan diperbarui.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setUploading(false);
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

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setPw = (k) => (e) => setPwForm({ ...pwForm, [k]: e.target.value });

  // Di wireframe Profil Dosen, identitas diatur admin (read-only). Jika backend belum punya role (pre-Fase 3), tetap bisa edit.
  const identityReadOnly = user?.role === 'dosen';

  return (
    <>
      <PageHeader title="Profil" subtitle="Informasi akun dan pengaturan keamanan Anda." />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kartu Identitas */}
          <section className={`${card} lg:col-span-8 lg:row-span-2 flex flex-col gap-5`}>
          <div className="flex flex-col sm:flex-row items-center gap-5 pb-5 border-b border-light-outline-variant">
            <Avatar user={user} className="w-16 h-16 text-headline-md" />
            <div className="flex flex-col text-center sm:text-left gap-0.5">
              <h2 className="font-headline text-headline-md text-light-on-surface">{fullName(user)}</h2>
              <p className="font-body text-body-md text-brand-blue font-medium">
                {user?.position || roleLabel(role)}
              </p>
            </div>
          </div>

          <form onSubmit={saveProfile} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">Nama Lengkap</span>
                <input
                  value={identityReadOnly ? user?.full_name || '' : form.full_name}
                  onChange={set('full_name')}
                  readOnly={identityReadOnly}
                  className={identityReadOnly ? readOnlyCls : inputCls}
                />
              </label>
              {(isDosen || isLegacyNoRole) && (
                <>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Gelar</span>
                    <input
                      value={identityReadOnly ? user?.title || '-' : form.title}
                      onChange={set('title')}
                      readOnly={identityReadOnly}
                      placeholder="Dr., M.Kom."
                      className={identityReadOnly ? readOnlyCls : inputCls}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-body text-label-sm text-light-on-surface">Jabatan</span>
                    <input
                      value={identityReadOnly ? user?.position || '-' : form.position}
                      onChange={set('position')}
                      readOnly={identityReadOnly}
                      placeholder="Dosen"
                      className={identityReadOnly ? readOnlyCls : inputCls}
                    />
                  </label>
                </>
              )}
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">Email</span>
                <input type="email" value={user?.email || ''} readOnly className={readOnlyCls} />
              </label>
            </div>

            {identityReadOnly ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">Data ini diatur oleh admin.</p>
            ) : (
              <footer className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue transition-colors shadow-sm font-body text-label-lg cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Menyimpan…' : 'Simpan Profil'}
                </button>
              </footer>
            )}
          </form>
        </section>

        {/* Kartu Gambar Tanda Tangan (khusus Dosen / penanda tangan) */}
        {(isDosen || isLegacyNoRole) && (
            <section className={`${card} lg:col-span-4 flex flex-col gap-4`}>
            <h2 className="font-headline text-headline-sm text-light-on-surface">Gambar Tanda Tangan</h2>
              <div className="flex flex-col gap-4">
                <div className="w-full h-36 rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex items-center justify-center">
                {sigUrl ? (
                  <img
                    src={sigUrl}
                    alt={`Pratinjau tanda tangan ${user?.full_name}`}
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-light-on-surface-variant text-center">
                    <Icon name="draw" className="text-headline-md" />
                    <span className="font-body text-body-sm">Belum ada gambar tanda tangan</span>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2 items-start">
                <label
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-brand-blue text-brand-blue hover:bg-light-primary-container/30 transition-colors cursor-pointer font-body text-label-lg ${
                    uploading ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  <Icon name="upload" className="text-title-md" />
                  <span>{uploading ? 'Mengunggah…' : user?.has_signature ? 'Unggah Gambar Baru' : 'Unggah Gambar Tanda Tangan'}</span>
                  <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={onSignature} />
                </label>
                <span className="font-body text-body-sm text-light-on-surface-variant">PNG atau JPG, maksimal 2 MB</span>
              </div>
            </div>
          </section>
        )}

        {/* Kartu Ubah Kata Sandi */}
          <section className={`${card} lg:col-span-4 flex flex-col gap-4`}>
          <h2 className="font-headline text-headline-sm text-light-on-surface">Ubah Kata Sandi</h2>
          <form onSubmit={savePassword} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">Kata Sandi Lama</span>
                <input
                  type="password"
                  required
                  value={pwForm.current_password}
                  onChange={setPw('current_password')}
                  placeholder="Masukkan kata sandi lama"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">Kata Sandi Baru</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.new_password}
                  onChange={setPw('new_password')}
                  placeholder="Masukkan kata sandi baru"
                  className={inputCls}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface">Konfirmasi Kata Sandi Baru</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.confirm_password}
                  onChange={setPw('confirm_password')}
                  placeholder="Ulangi kata sandi baru"
                  className={inputCls}
                />
              </label>
            </div>
            <footer className="flex justify-end pt-2 border-t border-light-outline-variant">
              <button
                type="submit"
                disabled={savingPw}
                className="px-6 py-2.5 rounded bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container transition-colors shadow-sm font-body text-label-lg cursor-pointer disabled:opacity-60"
              >
                {savingPw ? 'Menyimpan…' : 'Simpan'}
              </button>
            </footer>
          </form>
        </section>
      </div>
    </>
  );
}
