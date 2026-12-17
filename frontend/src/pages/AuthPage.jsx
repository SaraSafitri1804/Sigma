import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import illustration from '../assets/login-illustration.png';

const inputBase =
  'w-full rounded border-0 bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:ring-2 focus:ring-light-secondary-container focus:outline-none';
const btnRed =
  'w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container transition-colors duration-state-change shadow-md cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';

export default function AuthPage({ initialMode = 'login' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState(initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode]);

  const isLogin = mode === 'login';
  const switchTo = (m) => {
    setMode(m);
    setError('');
    navigate(m === 'login' ? '/login' : '/daftar', { replace: true });
  };

  async function onLogin(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const user = await login(f.get('email'), f.get('password'));
      navigate(user?.must_change_password ? '/ganti-kata-sandi' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onRegister(e) {
    e.preventDefault();
    const raw = new FormData(e.currentTarget);
    const fullName = String(raw.get('full_name') || '').trim();
    const email = String(raw.get('email') || '').trim();
    const password = String(raw.get('password') || '');
    const confirm = String(raw.get('confirm_password') || '');

    if (password !== confirm) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    const fd = new FormData();
    fd.append('full_name', fullName);
    fd.append('email', email);
    fd.append('password', password);

    setBusy(true);
    setError('');
    try {
      await register(fd);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const tab = (active) =>
    `px-4 py-1.5 rounded-full font-body text-label-sm transition-colors duration-state-change cursor-pointer ${
      active ? 'bg-light-surface-container-lowest text-brand-blue' : 'text-light-on-primary hover:bg-light-on-primary/10'
    }`;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8">
      <main className="w-full max-w-5xl bg-light-surface-container-lowest rounded-lg shadow-[0_12px_40px_rgba(11,79,158,0.10)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Kiri: kartu biru + form */}
        <section className="lg:col-span-5 bg-brand-blue text-light-on-primary p-8 md:p-10 relative overflow-hidden flex flex-col justify-between">
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full opacity-10 pointer-events-none"
            viewBox="0 0 400 600"
            preserveAspectRatio="none"
          >
            <path d="M0,120 C120,180 280,60 400,140 L400,0 L0,0 Z" fill="currentColor" />
            <path d="M0,460 C140,390 260,520 400,440 L400,600 L0,600 Z" fill="currentColor" />
          </svg>

          <div className="relative z-10 flex flex-col gap-6">
            <div className="inline-flex self-start p-1 rounded-full border border-light-on-primary/30" role="tablist">
              <button type="button" role="tab" aria-selected={isLogin} onClick={() => switchTo('login')} className={tab(isLogin)}>
                Masuk
              </button>
              <button type="button" role="tab" aria-selected={!isLogin} onClick={() => switchTo('register')} className={tab(!isLogin)}>
                Daftar
              </button>
            </div>

            <header className="flex flex-col gap-2">
              <h1 className="font-headline text-headline-lg text-light-on-primary text-balance">
                {isLogin ? 'Masuk ke SIGMA' : 'Daftar ke SIGMA'}
              </h1>
              <p className="font-body text-body-md text-light-on-primary/90 text-pretty">
                {isLogin
                  ? 'Gunakan email akademik Anda untuk mengajukan atau menandatangani surat.'
                  : 'Lengkapi data diri Anda untuk membuat akun mahasiswa.'}
              </p>
            </header>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded bg-light-error-container text-light-on-error-container px-3.5 py-2.5 font-body text-body-sm"
              >
                <Icon name="error" className="text-title-md shrink-0" fill />
                <span>{error}</span>
              </div>
            )}

            {isLogin ? (
              <form onSubmit={onLogin} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-light-on-primary">Email</span>
                  <div className="relative flex items-center">
                    <Icon name="mail" className="text-title-md text-light-on-surface-variant absolute left-3.5 pointer-events-none" />
                    <input
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="nama@universitas.ac.id"
                      className={`${inputBase} pl-10 pr-3.5 py-2.5`}
                    />
                  </div>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-label-sm text-light-on-primary">Kata Sandi</span>
                  <div className="relative flex items-center">
                    <Icon name="lock" className="text-title-md text-light-on-surface-variant absolute left-3.5 pointer-events-none" />
                    <input
                      name="password"
                      type="password"
                      required
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi"
                      className={`${inputBase} pl-10 pr-3.5 py-2.5`}
                    />
                  </div>
                </label>
                <div className="pt-2 flex flex-col gap-4">
                  <button type="submit" disabled={busy} className={`${btnRed} py-3`}>
                    <span className="font-body text-label-lg">{busy ? 'Memproses…' : 'Masuk'}</span>
                  </button>
                  <p className="font-body text-body-sm text-light-on-primary text-center">
                    Belum punya akun?{' '}
                    <button
                      type="button"
                      onClick={() => switchTo('register')}
                      className="font-body text-label-sm underline underline-offset-4 hover:text-light-primary-container cursor-pointer"
                    >
                      Daftar
                    </button>
                  </p>
                </div>
              </form>
            ) : (
              <form onSubmit={onRegister} className="flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-primary/90">Nama Lengkap</span>
                  <input name="full_name" required placeholder="Masukkan nama lengkap" className={`${inputBase} px-3.5 py-2`} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-primary/90">Email</span>
                  <input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="nama@universitas.ac.id"
                    className={`${inputBase} px-3.5 py-2`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-primary/90">Kata Sandi</span>
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Masukkan kata sandi (min. 6 karakter)"
                    className={`${inputBase} px-3.5 py-2`}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-primary/90">Konfirmasi Kata Sandi</span>
                  <input
                    name="confirm_password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Ulangi kata sandi"
                    className={`${inputBase} px-3.5 py-2`}
                  />
                </label>
                <div className="pt-2 flex flex-col gap-3">
                  <button type="submit" disabled={busy} className={btnRed}>
                    <span className="font-body text-label-lg">{busy ? 'Memproses…' : 'Daftar'}</span>
                  </button>
                  <p className="font-body text-body-sm text-light-on-primary/85 text-center">
                    Pendaftaran ini hanya untuk akun mahasiswa. Akun dosen dibuat oleh admin.
                  </p>
                </div>
              </form>
            )}
          </div>

          <footer className="relative z-10 pt-5 border-t border-light-on-primary/20 mt-6 flex items-center justify-between gap-2 text-body-sm">
            <Link to="/" className="underline underline-offset-4 hover:text-light-primary-container">
              Kembali ke Beranda
            </Link>
            <Link to="/verifikasi" className="underline underline-offset-4 hover:text-light-primary-container">
              Verifikasi Dokumen
            </Link>
          </footer>
        </section>

        {/* Kanan: merek + ilustrasi */}
        <section className="lg:col-span-7 bg-light-surface-container-lowest p-8 md:p-12 flex flex-col items-center justify-between gap-8 text-center">
          <div className="flex items-center gap-3 self-center lg:self-end">
            <div className="w-10 h-10 rounded-md bg-brand-blue text-light-on-primary flex items-center justify-center shadow-sm">
              <Icon name="qr_code_scanner" className="text-headline-md" />
            </div>
            <div className="text-left">
              <p className="font-headline text-headline-sm text-brand-blue leading-none">SIGMA</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">Sistem Tanda Tangan Digital</p>
            </div>
          </div>
          <div className="w-full max-w-md flex flex-col items-center gap-4">
            <img
              src={illustration}
              alt="Ilustrasi dosen menandatangani dokumen digital dengan QR Code"
              className="w-full h-auto max-h-72 object-contain rounded-md"
            />
          </div>
          <div className="flex flex-col items-center gap-2 max-w-md">
            <h2 className="font-headline text-headline-md text-brand-blue text-balance">Pemeriksaan Dokumen Akademik</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              Setiap surat yang ditandatangani memiliki QR Code yang membuka halaman verifikasi publik dan mendukung pengecekan integritas SHA-256.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
