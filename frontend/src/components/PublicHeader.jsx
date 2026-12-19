import { Link, NavLink, useLocation } from 'react-router-dom';
import { useEffect, useLayoutEffect, useState } from 'react';
import SigmaMark from './SigmaMark';

export default function PublicHeader() {
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    if (!hash) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  const [stepsVisible, setStepsVisible] = useState(hash === '#cara-kerja');
  useEffect(() => {
    if (pathname !== '/') return;
    const update = () => {
      const section = document.getElementById('cara-kerja');
      setStepsVisible(!!section && section.getBoundingClientRect().top <= 200);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [pathname, hash]);
  const atSteps = pathname === '/' && stepsVisible;
  return (
    <header className="sticky top-0 z-20 border-b border-light-outline-variant bg-light-surface-container-lowest">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <SigmaMark className="h-8 w-8 shrink-0" />
          <span className="font-headline text-headline-md leading-tight text-light-on-surface">SIGMA</span>
        </Link>
        <nav aria-label="Navigasi publik" className="order-3 flex w-full items-center justify-center gap-6 border-t border-light-outline-variant pt-2 md:order-none md:w-auto md:border-0 md:pt-0">
          <Link to="/" onClick={() => {
            if (pathname === '/') window.scrollTo({ top: 0, behavior: 'smooth' });
          }} aria-current={pathname === '/' && !atSteps ? 'page' : undefined} className={`sigma-public-nav-link ${pathname === '/' && !atSteps ? 'is-active' : ''}`}>Beranda</Link>
          <Link to="/#cara-kerja" aria-current={atSteps ? 'location' : undefined} className={`sigma-public-nav-link ${atSteps ? 'is-active' : ''}`}>Cara Kerja</Link>
          <NavLink to="/verifikasi" className={({ isActive }) => `sigma-public-nav-link ${isActive ? 'is-active' : ''}`}>Verifikasi</NavLink>
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/login" className="rounded-full border border-brand-blue px-4 py-2 text-label-lg text-brand-blue hover:bg-light-primary-container">Masuk</Link>
          <Link to="/daftar" className="rounded-full bg-brand-blue px-4 py-2 text-label-lg text-white hover:bg-accent-blue">Daftar</Link>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="mt-auto border-t border-[#2C3963] bg-[#0B1226] px-6 py-6 text-[#F4F6FA]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-label-sm">
        <span className="flex items-center gap-2"><SigmaMark className="h-7 w-7 shrink-0" /> <span><strong>SIGMA</strong> — Sistem Informasi Tanda Tangan Digital berbasis QR untuk Dokumen Akademik</span></span>
        <span className="text-[#A8B3CF]">© 2026 SIGMA · UNUSIA Bogor</span>
      </div>
    </footer>
  );
}
