import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import PublicHeader, { PublicFooter } from '../components/PublicHeader';
import hero from '../assets/sigma-landing-hero.png';

const features = [
  { title: 'Token Verifikasi pada QR Code', desc: 'QR Code membawa token acak yang menampilkan data dokumen aslinya saat dipindai.', icon: 'qr_code_2' },
  { title: 'Verifikasi Publik Tanpa Akun', desc: 'Siapa pun dapat memeriksa status tanda tangan melalui tautan QR tanpa masuk.', icon: 'public' },
  { title: 'Cek Keaslian File (SHA-256)', desc: 'Unggah berkas hasil untuk dicocokkan dengan hash yang tersimpan di server.', icon: 'shield_lock' },
];

const steps = [
  ['Mahasiswa mengajukan surat ke dosen tujuan', 'Unggah dokumen akademik dan pilih penanda tangan yang dituju langsung dari daftar dosen.'],
  ['Dosen menandatangani dan QR Code ditempel', 'Penanda tangan menyetujui surat, menentukan posisi tanda tangan, dan menyematkan QR verifikasi.'],
  ['Unduh hasil (PDF dan Gambar)', 'Dokumen bertanda tangan siap diunduh dalam format PDF dan Gambar (PNG/JPG).'],
  ['Siapa pun memindai QR untuk verifikasi', 'Pihak ketiga dapat langsung memeriksa status tanda tangan dan mencocokkan integritas berkas secara publik.'],
];

export default function LandingPage() {
  const [token, setToken] = useState('');
  const navigate = useNavigate();
  const { hash, key } = useLocation();

  useEffect(() => {
    if (hash === '#cara-kerja') {
      document.getElementById('cara-kerja')?.scrollIntoView({ behavior: 'smooth' });
    } else if (!hash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [hash, key]);

  function start(event) {
    event.preventDefault();
    const value = token.trim();
    navigate(value ? `/verify/${encodeURIComponent(value)}` : '/login');
  }

  return (
    <div className="sigma-landing min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <PublicHeader />
      <main id="beranda" className="flex flex-1 flex-col">
        <section className="border-b border-light-outline-variant bg-gradient-to-b from-light-surface-container-low to-light-surface">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-6 py-12 lg:grid-cols-12 lg:py-16">
            <div className="flex flex-col items-start gap-6 lg:col-span-7">
              <span className="inline-flex items-center gap-1 rounded-full bg-light-primary-container px-4 py-1.5 text-label-sm text-light-on-primary-container">
                <Icon name="verified_user" className="text-title-md" />
                Sistem Informasi Tanda Tangan Digital Akademik
              </span>
              <h1 className="font-headline text-[32px] leading-[1.18] tracking-tight text-balance md:text-[48px]">
                Pengajuan dan Verifikasi Tanda Tangan <span className="text-brand-blue">Surat Akademik</span>
              </h1>
              <p className="max-w-prose text-base leading-6 text-light-on-surface-variant">
                Setiap surat yang ditandatangani memuat QR Code berisi token verifikasi. Siapa pun dapat memeriksa status dokumen dan mencocokkan berkas dengan hash SHA-256, tanpa akun.
              </p>
              <div className="flex w-full max-w-xl flex-col gap-4">
                <form onSubmit={start} className="flex w-full flex-col gap-2 rounded-3xl border border-light-outline-variant bg-white p-2 shadow-sm sm:flex-row sm:items-center sm:rounded-full">
                  <label className="flex min-w-0 flex-1 items-center gap-2 px-3">
                    <Icon name="qr_code_scanner" className="shrink-0 text-title-md text-light-on-surface-variant" />
                    <input aria-label="Masukkan token verifikasi dokumen" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Masukkan token verifikasi dokumen..." className="min-w-0 w-full border-0 bg-transparent p-1 text-body-md placeholder:text-light-on-surface-variant focus:ring-0" />
                  </label>
                  <button type="submit" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-brand-blue px-5 py-2.5 text-label-lg text-white hover:bg-accent-blue">
                    Mulai Sekarang <Icon name="arrow_forward" className="text-title-md" />
                  </button>
                </form>
                <div className="flex flex-wrap items-center gap-4">
                  <Link to="/verifikasi" className="inline-flex items-center justify-center gap-2 rounded-full border border-light-outline-variant bg-white px-5 py-2.5 text-label-lg hover:bg-light-surface-container-low">
                    <Icon name="fingerprint" className="text-title-md text-brand-blue" /> Cek Keaslian File
                  </Link>
                  <span className="text-body-md text-light-on-surface-variant">Mendukung PDF, Word, Excel, PowerPoint, dan gambar.</span>
                </div>
              </div>
            </div>
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-white shadow-sm">
                <img src={hero} alt="Ilustrasi dokumen akademik dengan tanda tangan digital dan QR Code verifikasi" className="h-80 w-full object-cover lg:h-96" />
              </div>
            </div>
          </div>
        </section>

        <section id="fitur-utama" className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-16">
          <header className="mx-auto flex max-w-2xl flex-col gap-2 text-center">
            <h2 className="font-headline text-headline-lg">Fitur Utama</h2>
            <p className="text-base text-light-on-surface-variant">Dirancang untuk memudahkan pengajuan, penandatanganan, dan pemeriksaan surat akademik.</p>
          </header>
          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.title} className="flex flex-col gap-4 rounded-md border border-light-outline-variant bg-white p-6 shadow-sm">
                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded bg-brand-blue text-white"><Icon name={feature.icon} className="text-title-md" /></span>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-title-md">{feature.title}</h3>
                    <p className="text-body-md text-light-on-surface-variant">{feature.desc}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="cara-kerja" className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 pb-16">
          <header className="flex flex-col gap-2 text-center">
            <h2 className="font-headline text-headline-lg">Cara Kerja <span className="text-brand-blue">SIGMA</span></h2>
            <p className="text-base text-light-on-surface-variant">Empat langkah ringkas dari pengajuan surat hingga verifikasi publik.</p>
          </header>
          <div className="overflow-hidden rounded-lg bg-[#0B1226] text-[#F4F6FA] shadow-md">
            <div className="divide-y divide-[#2C3963]">
              {steps.map(([title, description], index) => (
                <div key={title} className="grid grid-cols-1 items-center gap-4 p-6 md:grid-cols-12 md:px-8">
                  <div className="flex items-center gap-4 md:col-span-5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#2C3963] bg-[#131C38] font-mono text-mono-sm">{String(index + 1).padStart(2, '0')}</span>
                    <h3 className="text-title-md">{title}</h3>
                  </div>
                  <p className="text-body-md text-[#A8B3CF] md:col-span-7">{description}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-col items-start justify-between gap-4 bg-brand-blue px-6 py-6 text-white sm:flex-row sm:items-center md:px-8">
              <div className="flex flex-col gap-1">
                <h3 className="text-title-lg">Siap memverifikasi dokumen akademik?</h3>
                <p className="text-body-md text-white/90">Periksa status tanda tangan dan kecocokan hash SHA-256 tanpa perlu masuk.</p>
              </div>
              <Link to="/verifikasi" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-5 py-3 text-label-lg text-light-on-surface hover:bg-light-surface-container-low">
                Verifikasi Sekarang <Icon name="arrow_forward" className="text-title-md" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
