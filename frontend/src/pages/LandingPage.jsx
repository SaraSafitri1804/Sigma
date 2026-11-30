import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import illustration from '../assets/login-illustration.png';

export default function LandingPage() {
  const steps = [
    {
      number: '1',
      title: 'Upload dokumen',
      desc: 'PDF, Word, Excel, PowerPoint, atau gambar.',
      icon: 'upload_file',
    },
    {
      number: '2',
      title: 'Tanda tangani + QR',
      desc: 'Geser posisi tanda tangan dan QR di halaman.',
      icon: 'draw',
    },
    {
      number: '3',
      title: 'Kirim kembali',
      desc: 'Unduh PDF, gambar, Word, atau ZIP, lalu kirim lewat WhatsApp.',
      icon: 'send',
    },
    {
      number: '4',
      title: 'Scan untuk verifikasi',
      desc: 'Status Valid, Dicabut, atau Tidak Valid, tanpa login.',
      icon: 'qr_code_scanner',
    },
  ];

  const safetyPoints = [
    {
      title: 'QR terkunci ke satu dokumen',
      desc: 'Tanda tangan yang disalin ke dokumen lain tetap menampilkan dokumen asli saat di-scan.',
      icon: 'lock',
    },
    {
      title: 'Cek keaslian file',
      desc: 'File yang diubah 1 byte pun terdeteksi tidak cocok.',
      icon: 'verified_user',
    },
    {
      title: 'Bisa dicabut kapan saja',
      desc: 'Jika disalahgunakan, penanda tangan mencabut dan status berubah Dicabut.',
      icon: 'cancel',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-surface">
      {/* Navbar Header */}
      <header className="border-b border-light-outline-variant bg-light-surface-container-lowest/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-lg bg-brand-blue flex items-center justify-center text-white shadow-sm">
              <Icon name="qr_code_2" className="text-2xl" />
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

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 rounded-full font-body text-label-md text-brand-blue hover:bg-light-primary-container/40 transition-colors font-medium"
            >
              Masuk
            </Link>
            <Link
              to="/daftar"
              className="px-4 py-2 rounded-full font-body text-label-md bg-brand-blue text-white hover:bg-accent-blue transition-colors shadow-sm font-medium"
            >
              Daftar
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-light-outline-variant bg-light-surface-container-low py-12 md:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Kolom Kiri: Teks & CTA */}
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-primary-container/60 text-brand-blue text-xs font-semibold uppercase tracking-wider">
                  <Icon name="verified" className="text-sm" />
                  Keamanan Dokumen Digital Kampus
                </div>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-5xl font-bold text-light-on-surface leading-tight tracking-tight">
                  Tanda Tangan Digital <br className="hidden sm:inline" />
                  <span className="text-brand-blue">Anti Penyalahgunaan</span>
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant max-w-xl leading-relaxed">
                  Setiap tanda tangan dikunci ke satu dokumen lewat QR code. Siapa pun bisa scan untuk memastikan dokumen asli dan masih berlaku.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-brand-blue text-white font-medium hover:bg-accent-blue transition-all shadow-md hover:shadow-lg text-body-md"
                  >
                    <span>Masuk sebagai Penanda Tangan</span>
                    <Icon name="arrow_forward" className="text-lg" />
                  </Link>
                  <Link
                    to="/verify/sigma-demo"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-medium transition-colors text-body-md shadow-sm"
                  >
                    <Icon name="preview" className="text-lg text-light-on-surface-variant" />
                    <span>Contoh Halaman Verifikasi</span>
                  </Link>
                </div>
              </div>

              {/* Kolom Kanan: Ilustrasi / Preview Card */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 shadow-xl relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-light-primary-container/30 rounded-bl-full pointer-events-none" />
                  
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-red-400" />
                        <div className="w-3 h-3 rounded-full bg-yellow-400" />
                        <div className="w-3 h-3 rounded-full bg-green-400" />
                      </div>
                      <span className="text-xs font-mono text-light-on-surface-variant bg-light-surface-container px-2 py-0.5 rounded">
                        dokumen + TTD + QR
                      </span>
                    </div>

                    {/* Pratinjau Ilustrasi Dokumen */}
                    <div className="relative border border-dashed border-light-outline-variant rounded-lg p-5 bg-light-surface-container-low/50 flex flex-col items-center justify-center min-h-[220px]">
                      {illustration ? (
                        <img
                          src={illustration}
                          alt="Ilustrasi tanda tangan digital SIGMA"
                          className="max-h-48 object-contain drop-shadow-sm mb-2"
                        />
                      ) : (
                        <div className="text-center space-y-2">
                          <Icon name="description" className="text-5xl text-brand-blue" />
                          <p className="text-xs text-light-on-surface-variant">Dokumen Terverifikasi QR</p>
                        </div>
                      )}
                      
                      <div className="w-full bg-white/90 border border-light-outline-variant rounded p-2.5 flex items-center justify-between shadow-sm mt-2">
                        <div className="flex items-center gap-2">
                          <Icon name="qr_code_2" className="text-2xl text-brand-blue" />
                          <div>
                            <div className="text-[11px] font-bold text-light-on-surface">Sara Safitri, S.Kom.</div>
                            <div className="text-[10px] text-light-on-surface-variant font-mono">sigma-9f8e-4a12</div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-status-valid-container text-on-status-valid-container">
                          ✓ VALID
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section: Cara Kerja */}
        <section className="py-16 md:py-20 border-b border-light-outline-variant bg-light-surface-container-lowest">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-left md:text-center max-w-2xl mx-auto mb-12">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-light-on-surface mb-3">
                Cara kerja
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Alur sederhana penandatanganan dan pembuktian keaslian dokumen tanpa proses yang rumit.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {steps.map((item) => (
                <div
                  key={item.number}
                  className="bg-light-surface-container-low border border-light-outline-variant rounded-xl p-6 flex flex-col justify-between hover:shadow-md transition-shadow relative"
                >
                  <div>
                    <div className="w-9 h-9 rounded-full bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center font-display font-bold text-brand-blue text-sm mb-4 shadow-sm">
                      {item.number}
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <Icon name={item.icon} className="text-lg text-brand-blue" />
                      <h3 className="font-display font-bold text-body-lg text-light-on-surface">
                        {item.title}
                      </h3>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section: Kenapa Aman */}
        <section className="py-16 md:py-20 bg-light-surface-container-low">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-left md:text-center max-w-2xl mx-auto mb-12">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-light-on-surface mb-3">
                Kenapa aman
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Perlindungan ganda dengan enkripsi QR dan verifikasi hash dokumen.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {safetyPoints.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div>
                    <div className="w-12 h-12 rounded-lg bg-light-primary-container/40 flex items-center justify-center text-brand-blue mb-4">
                      <Icon name={item.icon} className="text-2xl" />
                    </div>
                    <h3 className="font-display font-bold text-body-lg text-light-on-surface mb-2">
                      {item.title}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-light-outline-variant bg-light-surface-container-high py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-body text-light-on-surface-variant">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-light-on-surface">SIGMA</span>
            <span>·</span>
            <span>Sistem Tanda Tangan Digital Berbasis QR</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-brand-blue transition-colors">
              Masuk
            </Link>
            <span>·</span>
            <Link to="/daftar" className="hover:text-brand-blue transition-colors">
              Daftar
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
