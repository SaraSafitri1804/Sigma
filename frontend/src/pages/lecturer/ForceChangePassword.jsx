import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../../components/Icon';
import { useAuth } from '../../context/AuthContext';
import { auth } from '../../lib/api';

const inputCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';

export default function ForceChangePassword() {
  const { refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.new_password.length < 6) {
      return setError('Kata sandi baru minimal 6 karakter.');
    }
    if (form.new_password !== form.confirm_password) {
      return setError('Konfirmasi kata sandi baru tidak cocok.');
    }
    setBusy(true);
    try {
      await auth.changePassword({
        current_password: form.current_password,
        new_password: form.new_password,
      });
      await refresh();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  return (
    <div className="min-h-screen bg-light-background flex items-center justify-center p-4">
      <main className="w-full max-w-md bg-light-surface-container-lowest rounded-lg shadow-[0_12px_40px_rgba(11,79,158,0.12)] border border-light-outline-variant p-7 flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-brand-blue text-light-on-primary flex items-center justify-center shrink-0">
            <Icon name="qr_code_scanner" className="text-headline-md" />
          </div>
          <span className="font-headline text-headline-sm text-brand-blue">SIGMA</span>
        </div>

        <header className="flex flex-col gap-1.5">
          <h1 className="font-headline text-headline-md text-light-on-surface">Ganti Kata Sandi</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Demi keamanan, Anda wajib mengganti kata sandi awal sebelum melanjutkan.
          </p>
        </header>

        {error && (
          <div role="alert" className="rounded bg-light-error-container text-light-on-error-container px-3.5 py-2.5 font-body text-body-sm">
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface">Kata Sandi Lama</span>
            <input
              type="password"
              required
              value={form.current_password}
              onChange={set('current_password')}
              placeholder="Masukkan kata sandi awal"
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-label-sm text-light-on-surface">Kata Sandi Baru</span>
            <input
              type="password"
              required
              minLength={6}
              value={form.new_password}
              onChange={set('new_password')}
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
              value={form.confirm_password}
              onChange={set('confirm_password')}
              placeholder="Ulangi kata sandi baru"
              className={inputCls}
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-5 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue transition-colors shadow-sm font-body text-label-lg cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Menyimpan…' : 'Simpan dan Lanjutkan'}
          </button>
        </form>

        <div className="pt-3 border-t border-light-outline-variant flex justify-end">
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
            className="font-body text-label-sm text-light-on-surface-variant hover:text-action-red cursor-pointer"
          >
            Keluar dari akun ini
          </button>
        </div>
      </main>
    </div>
  );
}
