import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import illustration from '../assets/login-illustration.png';

export default function LandingPage() {
  const steps = [
    {
      number: 'Langkah 1',
      title: 'Mahasiswa mengajukan surat ke dosen tujuan',
      desc: 'Unggah dokumen akademik dan pilih penanda tangan yang dituju.',
      icon: 'upload_file',
    },
    {
      number: 'Langkah 2',
      title: 'Dosen menandatangani dan QR Code ditempel',
      desc: 'Penanda tangan menyetujui surat dan menyematkan QR verifikasi.',
      icon: 'draw',
    },
    {
      number: 'Langkah 3',
      title: 'Unduh hasil (PDF, Gambar, Word, ZIP)',
      desc: 'Dokumen bertanda tangan siap diunduh dalam berbagai format.',
      icon: 'download',
    },
    {
      number: 'Langkah 4',
      title: 'Siapa pun memindai QR untuk verifikasi',
      desc: 'Pihak ketiga dapat langsung memeriksa status dan keaslian dokumen.',
      icon: 'qr_code_scanner',
    },
  ];

  const features = [
    {
      title: 'Token Verifikasi pada QR Code',
      desc: 'QR Code membawa token acak yang menampilkan data dokumen aslinya saat dipindai.',
      icon: 'qr_code_2',
    },
    {
      title: 'Verifikasi Publik Tanpa Akun',
      desc: 'Siapa pun dapat memeriksa status tanda tangan melalui tautan QR tanpa masuk.',
      icon: 'public',
    },
    {
      title: 'Cek Keaslian File (SHA-256)',
      desc: 'Unggah berkas hasil untuk dicocokkan dengan hash yang tersimpan di server.',
      icon: 'verified_user',
    },
  ];

  return (
    <div id="beranda" className="min-h-screen flex flex-col bg-light-background text-light-on-surface">
      {/* Navbar */}
      <header className="border-b border-light-outline-variant bg-light-surface-container-lowest/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-brand-blue flex items-center justify-center text-light-on-primary shadow-sm">
              <Icon name="qr_code_scanner" className="text-2xl" />
            </div>
            <div className="flex flex-col">
              <span className="font-display font-bold tracking-tight text-xl text-brand-blue leading-none">
                SIGMA
              </span>
              <span className="font-body text-[11px] text-light-on-surface-variant font-medium tracking-wide">
                Tanda Tangan Digital
              </span>
            </div>
          </Link>

          <nav aria-label="Navigasi landing page" className="hidden md:flex items-center gap-6 font-body text-label-lg text-light-on-surface-variant">
            <a href="#beranda" className="hover:text-brand-blue transition-colors">Beranda</a>
            <a href="#cara-kerja" className="hover:text-brand-blue transition-colors">Cara Kerja</a>
            <Link to="/verifikasi" className="hover:text-brand-blue transition-colors">Verifikasi</Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 rounded-full font-body text-label-lg text-brand-blue border border-brand-blue/30 hover:bg-light-primary-container/40 transition-colors"
            >
              Masuk
            </Link>
            <Link
              to="/daftar"
              className="px-4 py-2 rounded-full font-body text-label-lg bg-brand-blue text-light-on-primary hover:bg-accent-blue transition-colors shadow-sm"
            >
              Daftar
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="py-10 md:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-6 sm:p-10 shadow-[0_8px_28px_rgba(11,79,158,0.08)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-body text-label-sm">
                  <Icon name="verified" className="text-title-md text-brand-blue" />
                  Sistem Informasi Tanda Tangan Digital Akademik
                </div>
                <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-light-on-surface leading-tight tracking-tight">
                  Pengajuan dan Verifikasi Tanda Tangan{' '}
                  <span className="text-brand-blue">Surat Akademik</span>
                </h1>
                <p className="font-body text-body-md sm:text-base text-light-on-surface-variant max-w-xl leading-relaxed">
                  Setiap surat yang ditandatangani memuat QR Code berisi token verifikasi. Siapa pun dapat memeriksa status dokumen dan mencocokkan berkas dengan hash SHA-256, tanpa akun.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-brand-blue text-light-on-primary font-body text-label-lg hover:bg-accent-blue transition-colors shadow-sm"
                  >
                    <span>Mulai Sekarang</span>
                    <Icon name="arrow_forward" className="text-title-md" />
                  </Link>
                  <Link
                    to="/verifikasi"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-body text-label-lg transition-colors"
                  >
                    <Icon name="fact_check" className="text-title-md text-brand-blue" />
                    <span>Cek Keaslian File</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5 flex justify-center">
                <div className="w-full max-w-md bg-light-surface-container-low border border-light-outline-variant rounded-lg p-5 flex flex-col items-center gap-3">
                  <img
                    src={illustration}
                    alt="Ilustrasi dokumen dengan tanda tangan dan QR Code SIGMA"
                    className="max-h-56 w-full object-contain drop-shadow-sm"
                  />
                  <div className="w-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-2.5 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-2">
                      <Icon name="qr_code_2" className="text-2xl text-brand-blue" />
                      <div>
                        <div className="font-body text-label-sm text-light-on-surface">Tanda Tangan + QR Terkunci</div>
                        <div className="font-mono text-[11px] text-light-on-surface-variant">Verifikasi Token &amp; SHA-256</div>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-status-valid-container text-on-status-valid-container">
                      Valid
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Cara Kerja */}
        <section id="cara-kerja" className="py-12 md:py-16 border-t border-light-outline-variant bg-light-surface-container-lowest">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-light-on-surface mb-2">
                Cara Kerja
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Empat langkah ringkas dari pengajuan surat hingga verifikasi publik.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {steps.map((item) => (
                <article
                  key={item.number}
                  className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-5 flex flex-col gap-3 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-md bg-light-primary-container text-brand-blue flex items-center justify-center">
                      <Icon name={item.icon} className="text-headline-sm" />
                    </div>
                    <span className="font-body text-label-sm text-brand-blue">{item.number}</span>
                  </div>
                  <h3 className="font-headline text-title-md text-light-on-surface">{item.title}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">{item.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Fitur Utama */}
        <section className="py-12 md:py-16 border-t border-light-outline-variant bg-light-background">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-light-on-surface mb-2">
                Fitur Utama
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Dirancang untuk memudahkan pemeriksaan surat akademik.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {features.map((item) => (
                <article
                  key={item.title}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-3 hover:shadow-md transition-shadow"
                >
                  <div className="w-11 h-11 rounded-md bg-light-primary-container text-brand-blue flex items-center justify-center">
                    <Icon name={item.icon} className="text-headline-md" />
                  </div>
                  <h3 className="font-headline text-title-md text-light-on-surface">{item.title}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">{item.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-light-outline-variant bg-light-surface-container-lowest py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-body-sm font-body text-light-on-surface-variant">
          <div>
            <span className="font-semibold text-light-on-surface">SIGMA</span>{' '}
            Sistem Informasi Tanda Tangan Digital berbasis QR untuk Dokumen Akademik
          </div>
          <span>&copy; 2026 SIGMA</span>
        </div>
      </footer>
    </div>
  );
}
