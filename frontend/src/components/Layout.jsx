import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/api';
import { fullName, initials, roleLabel } from '../lib/format';
import Icon from './Icon';
import SigmaMark from './SigmaMark';
import LetterPreview from './LetterPreview';
import { CreateLecturerModal } from '../pages/admin/ManageUsers';
import { NotificationButton, useNotificationPreview } from './NotificationPreview';

const NAV_BY_ROLE = {
  mahasiswa: [
    { to: '/dashboard', label: 'Dashboard', icon: 'home', end: true },
    { to: '/ajukan-surat', label: 'Ajukan Surat', icon: 'post_add' },
    { to: '/pengajuan-saya', label: 'Pengajuan Saya', icon: 'assignment' },
    { to: '/profil', label: 'Profil', icon: 'person' },
  ],
  dosen: [
    { to: '/dashboard', label: 'Dashboard', icon: 'home', end: true },
    { to: '/dokumen', label: 'Daftar Dokumen', icon: 'description' },
    { to: '/permintaan-masuk', label: 'Permintaan Masuk', icon: 'inbox' },
    { to: '/tanda-tangani', label: 'Tanda Tangani', icon: 'draw' },
    { to: '/profil', label: 'Profil', icon: 'person' },
  ],
  admin: [
    { to: '/dashboard', label: 'Dashboard', icon: 'home', end: true },
    { to: '/kelola-pengguna', label: 'Kelola Pengguna', icon: 'group' },
    { to: '/kelola-referensi', label: 'Jabatan & Fakultas', icon: 'domain' },
    { to: '/semua-dokumen', label: 'Semua Dokumen', icon: 'folder_open' },
    { to: '/profil', label: 'Profil', icon: 'person' },
  ],
};

const PRIMARY_ACTION = {
  mahasiswa: { label: 'Ajukan Surat', icon: 'post_add' },
  dosen: { label: 'Kirim Surat', icon: 'edit' },
  admin: { label: 'Buat Akun Dosen', icon: 'person_add' },
};

const linkBase = 'flex h-11 items-center gap-3 rounded-lg px-3 text-body-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-white';

function Sidebar({ open, onClose, onPrimary }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const role = user?.role || 'dosen';
  const navItems = NAV_BY_ROLE[role] || NAV_BY_ROLE.dosen;
  const primary = PRIMARY_ACTION[role] || PRIMARY_ACTION.dosen;

  const doLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {open && <div className="lg:hidden fixed inset-0 z-30 bg-light-on-surface/50" onClick={onClose} />}
      <aside
        className={`${open ? 'fixed inset-y-0 left-0 z-40 block w-[248px] overflow-y-auto' : 'hidden'} shrink-0 bg-brand-blue text-white lg:static lg:block lg:h-full lg:w-[248px] lg:overflow-hidden lg:rounded-tr-[32px]`}
      >
        <div className="flex h-full min-h-full flex-col justify-between gap-6 px-4 py-6">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-2.5 px-2 lg:hidden">
              <SigmaMark className="h-9 w-9" />
              <span className="text-headline-sm font-bold">SIGMA</span>
            </div>
            <button
              type="button"
              onClick={() => { onClose(); onPrimary(); }}
              className="flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-4 text-label-lg text-brand-blue hover:bg-[#EAF1FC] transition-colors cursor-pointer"
            >
              <Icon name={primary.icon} className="text-title-md" />
              {primary.label}
            </button>
            <nav aria-label="Menu utama" className="flex flex-col gap-1">
              {navItems.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `${linkBase} ${isActive ? 'bg-white font-semibold text-brand-blue' : 'text-white hover:bg-accent-blue'}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon name={n.icon} className="text-[20px]" fill={isActive} />
                      <span>{n.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex flex-col gap-3 px-1">
            <div className="border-b border-white/25 pb-3 text-body-sm">
              <p className="font-semibold break-words">{user?.position || roleLabel(role)}</p>
              <p className="break-all text-white/80">{user?.email}</p>
            </div>
            <button type="button" onClick={doLogout} className={`${linkBase} w-full hover:bg-accent-blue cursor-pointer`}>
              <Icon name="logout" className="text-[20px]" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

// Di Dashboard: menyaring tabel saat diketik. Di halaman lain: Enter membuka hasilnya di Dashboard.
function HeaderSearch() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState('');
  const onDashboard = pathname === '/dashboard';
  useEffect(() => setDraft(''), [pathname]);

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1 md:max-w-xl"
      onSubmit={(e) => {
        e.preventDefault();
        if (!onDashboard && draft.trim()) navigate(`/dashboard?q=${encodeURIComponent(draft.trim())}`);
      }}
    >
      <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-title-md text-light-outline" />
      <input
        type="search"
        aria-label="Cari dokumen"
        placeholder="Cari dokumen…"
        value={onDashboard ? params.get('q') || '' : draft}
        onChange={(e) => {
          if (onDashboard) setParams(e.target.value ? { q: e.target.value } : {}, { replace: true });
          else setDraft(e.target.value);
        }}
        className="w-full !rounded-full border-0 bg-[#F1F3F6] py-2 pl-11 pr-4 text-body-sm"
      />
    </form>
  );
}

export function Avatar({ user, className = 'w-9 h-9' }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    if (!user?.has_avatar) {
      setSrc('');
      return;
    }
    let cancelled = false;
    let url = '';
    auth
      .avatarUrl()
      .then((u) => {
        if (cancelled) return URL.revokeObjectURL(u);
        url = u;
        setSrc(u);
      })
      .catch(() => {
        if (!cancelled) setSrc('');
      });
    return () => {
      cancelled = true;
      url && URL.revokeObjectURL(url);
    };
  }, [user?.has_avatar, user?.updated_at]);

  if (src) {
    return (
      <img
        src={src}
        alt={`Foto profil ${fullName(user)}`}
        className={`${className} rounded-full object-cover border border-light-outline-variant shrink-0`}
      />
    );
  }

  return (
    <span
      className={`${className} rounded-full bg-brand-blue text-light-on-primary flex items-center justify-center font-headline text-label-lg shrink-0`}
      aria-hidden="true"
    >
      {initials(user?.full_name)}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-headline-lg !text-2xl text-brand-blue">{title}</h1>
        {actions}
      </div>
      {subtitle && <p className="text-body-md text-light-on-surface-variant">{subtitle}</p>}
    </header>
  );
}

function AccountMenu({ user }) {
  const [open, setOpen] = useState(false);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const ref = useRef(null);
  const role = user?.role || 'dosen';

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onEsc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu akun"
        className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 xl:pl-3 hover:bg-[#EAF1FC] transition-colors cursor-pointer"
      >
        <span className="hidden text-label-sm text-light-on-surface xl:block">{fullName(user)}</span>
        <Avatar user={user} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-60 rounded-xl border border-light-outline-variant bg-white p-1.5 shadow-[0_8px_24px_rgba(31,41,55,0.12)] z-50"
        >
          <div className="border-b border-light-outline-variant px-3 py-2.5">
            <p className="font-body text-label-lg text-light-on-surface truncate">{fullName(user)}</p>
            <p className="font-body text-body-sm text-brand-blue">{user?.position || roleLabel(role)}</p>
            {user?.email && <p className="font-body text-body-sm text-light-on-surface-variant truncate">{user.email}</p>}
          </div>
          <NavLink
            to="/profil"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 font-body text-body-md text-light-on-surface hover:bg-[#EAF1FC]"
          >
            <Icon name="person" className="text-title-md text-brand-blue" />
            <span>Lihat Profil</span>
          </NavLink>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logout();
              navigate('/login');
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-body text-body-md text-action-red hover:bg-status-revoked-container/60 cursor-pointer"
          >
            <Icon name="logout" className="text-title-md" />
            <span>Keluar</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [compose, setCompose] = useState(false);
  const [version, setVersion] = useState(0);
  const notifications = useNotificationPreview();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const role = user?.role || 'dosen';
  const reload = () => setVersion((v) => v + 1);
  const openPrimary = () => (role === 'mahasiswa' ? navigate('/ajukan-surat') : setCompose(true));

  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="sigma-workspace min-h-screen lg:h-screen lg:overflow-hidden">
      <div className="sigma-panel flex min-h-screen w-full flex-col lg:h-full">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-light-outline-variant bg-white px-3 sm:gap-4 sm:px-6 lg:static">
          <button type="button" onClick={() => setOpen(true)} aria-label="Buka menu navigasi"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-brand-blue hover:bg-[#EAF1FC] lg:hidden cursor-pointer">
            <Icon name="menu" className="text-headline-md" />
          </button>
          <div className="hidden shrink-0 items-center gap-2.5 text-brand-blue sm:flex lg:w-[224px]">
            <SigmaMark className="h-8 w-8" />
            <span className="text-headline-sm !font-bold">SIGMA</span>
          </div>
          <HeaderSearch />
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            <NotificationButton count={notifications.count} onClick={notifications.show} />
            <AccountMenu user={user} />
          </div>
        </header>
        <div className="flex flex-1 lg:min-h-0 lg:overflow-hidden">
          <Sidebar open={open} onClose={() => setOpen(false)} onPrimary={openPrimary} />
          <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:h-full lg:overflow-y-auto lg:p-8">
            <div className="flex w-full max-w-[1280px] flex-col gap-6">
              <Outlet context={{ version, openPrimary }} />
            </div>
          </main>
        </div>
      </div>
      {compose && role === 'dosen' && <LetterPreview onClose={() => setCompose(false)} onSent={reload} />}
      {compose && role === 'admin' && (
        <CreateLecturerModal onClose={() => setCompose(false)} onDone={() => { setCompose(false); reload(); }} />
      )}
      {notifications.dialog}
    </div>
  );
}
