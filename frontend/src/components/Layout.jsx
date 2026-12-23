import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fullName, initials, roleLabel } from '../lib/format';
import Icon from './Icon';
import SigmaMark from './SigmaMark';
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

const linkBase = 'flex items-center gap-3 px-4 py-3.5 rounded-l-full transition-colors duration-state-change';

function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const role = user?.role || 'dosen';
  const navItems = NAV_BY_ROLE[role] || NAV_BY_ROLE.dosen;

  const doLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {open && <div className="md:hidden fixed inset-0 z-30 bg-light-on-surface/50" onClick={onClose} />}
      <aside
        className={`${
          open ? 'flex fixed inset-y-0 left-0' : 'hidden'
        } md:flex md:sticky md:top-0 md:h-screen w-60 shrink-0 bg-light-on-secondary-container text-light-on-primary flex-col justify-between py-6 z-40`}
      >
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-3 px-6 pt-1">
            <SigmaMark className="h-10 w-10 shrink-0" />
            <div className="flex flex-col">
              <span className="font-headline text-headline-sm text-light-on-primary leading-tight">SIGMA</span>
              <span className="font-body text-body-sm text-light-on-primary/75">{roleLabel(role)}</span>
            </div>
          </div>
          <nav aria-label="Menu utama" className="flex flex-col gap-1 pl-4">
            {navItems.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                onClick={onClose}
                className={({ isActive }) =>
                  `${linkBase} ${
                    isActive
                      ? 'bg-light-surface text-brand-blue'
                      : 'text-light-primary-container hover:bg-light-secondary/30'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon name={n.icon} className="text-title-md" fill={isActive} />
                    <span className="font-body text-label-lg">{n.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="pt-4 px-4 border-t border-light-secondary/40">
          <button
            type="button"
            onClick={doLogout}
            className={`${linkBase} w-full text-light-on-primary/85 hover:bg-light-on-primary/10 cursor-pointer`}
          >
            <Icon name="logout" className="text-title-md" />
            <span className="font-body text-label-lg">Keluar</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export function Avatar({ user, className = 'w-9 h-9' }) {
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
    <header className="flex flex-col gap-3">
      <div className="flex items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h1 className="font-headline text-headline-lg text-light-on-surface">{title}</h1>
          {subtitle && <p className="font-body text-body-md text-light-on-surface-variant">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {actions && <div className="hidden xl:flex items-center gap-2">{actions}</div>}
        </div>
      </div>
      {actions && <div className="flex xl:hidden flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const notifications = useNotificationPreview();
  const { pathname } = useLocation();
  const { user } = useAuth();

  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="sigma-workspace min-h-screen flex flex-col md:flex-row">
      <div className="md:hidden flex items-center justify-between bg-brand-blue text-light-on-primary px-4 py-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Buka menu navigasi"
            className="p-1.5 rounded hover:bg-light-on-primary/10 cursor-pointer"
          >
            <Icon name="menu" className="text-headline-md" />
          </button>
          <div className="flex items-center gap-2">
            <SigmaMark className="h-8 w-8" />
            <span className="font-headline text-headline-sm">SIGMA</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
        <NotificationButton count={notifications.count} onClick={notifications.show} dark />
        <span className="w-8 h-8 rounded-full bg-light-on-primary/20 border border-light-on-primary/40 flex items-center justify-center font-headline text-label-sm">
          {initials(user?.full_name)}
        </span>
        </div>
      </div>
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="hidden md:flex items-center justify-between gap-4 border-b border-light-outline-variant bg-light-surface px-6 py-3 lg:px-8">
          <div className="flex items-center gap-2 text-label-lg text-light-on-surface-variant">
            <Icon name="dashboard" className="text-title-md text-brand-blue" />
            <span>Ruang Kerja</span>
          </div>
          <div className="flex items-center gap-3 border-l border-light-outline-variant pl-4">
            <NotificationButton count={notifications.count} onClick={notifications.show} />
            <div className="text-right">
              <p className="text-label-lg text-light-on-surface">{fullName(user)}</p>
              <p className="text-label-sm text-light-on-surface-variant">{user?.position || roleLabel(user?.role || 'dosen')}</p>
            </div>
            <Avatar user={user} className="h-10 w-10" />
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 flex flex-col gap-6 min-w-0">
          <Outlet />
        </main>
      </div>
      {notifications.dialog}
    </div>
  );
}
