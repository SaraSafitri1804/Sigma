# SIGMA — Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik

> **SIGMA** (Sistem Informasi Tanda Tangan Digital berbasis QR untuk Dokumen Akademik)  
> Rancang Bangun Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik Berbasis QR Code dan Hash SHA-256.

Aplikasi web berbasis arsitektur microservice (tanpa Docker) untuk pengajuan surat akademik & **surat magang** (individu/kelompok), penandatanganan digital dengan **blok tanda tangan elektronik transparan & QR Code**, pengiriman surat resmi langsung ke mahasiswa/fakultas/dekan/eksternal, konversi dokumen Office ke PDF via **LibreOffice**, pusat notifikasi, serta verifikasi publik keaslian dokumen berbasis **SHA-256**.

---

## 1. Peran Pengguna & Hak Akses

| Peran | Cara Pembuatan Akun | Hak Akses Utama |
|---|---|---|
| **Mahasiswa** | Registrasi publik (`/daftar`) | Mengajukan **Surat Magang** (individu/kelompok tanpa unggah file) dan **Surat / Dokumen Lainnya** (berkas opsional) di `/ajukan-surat`, memantau riwayat & mengunduh hasil di `/pengajuan-saya`, membuka **Surat Masuk** (pratinjau PDF *inline*, verifikasi QR, unduh PDF/lampiran, status `Dibaca` otomatis), klik notifikasi langsung menuju bagian terkait, mengelola **Profil** (Foto profil, Nama lengkap, NIM, Fakultas, Program Studi, Semester, Email institusi, WhatsApp, Kata sandi) |
| **Dosen** *(Dosen, Kaprodi, Dekan, dll.)* | Dibuat / diubah peran oleh Admin | Wajib mengganti kata sandi awal saat login pertama, mengelola **Profil** (Foto profil, NIDN/NIP, Fakultas, Program Studi, WhatsApp, **Gambar Tanda Tangan transparan** dengan pemrosesan Canvas otomatis, slider sensitivitas & *auto-crop*), meninjau/menerima/menolak **Permintaan Masuk** (`/permintaan-masuk`) & **Pengajuan Surat Magang**, membuat surat resmi magang otomatis, menandatangani dengan **blok tanda tangan elektronik yang bisa digeser & diubah ukurannya** (`/tanda-tangani`), mengirim surat resmi langsung ke **Mahasiswa (single/kelompok) / Fakultas / Dekan / Pihak Eksternal**, menampilkan QR, mengunduh hasil (PDF & Gambar), mencabut tanda tangan |
| **Admin** | Script seed (`npm run seed:admin`) | Mengelola pengguna (`/kelola-pengguna`: buat akun dosen, ubah nama/email/gelar/jabatan, reset kata sandi sementara, ubah peran, aktifkan/nonaktifkan akun), mengelola **Jabatan & Fakultas** (`/kelola-referensi`), memantau seluruh dokumen secara *read-only* (`/semua-dokumen`), serta mengelola **Profil** (Foto profil, Nama lengkap, ID Admin, Instansi, Jabatan, Nomor WhatsApp, Kata sandi) |
| **Pemeriksa (Publik)** | Tanpa akun | Membuka `/verifikasi` atau memindai QR Code (`/verify/:token`) untuk melihat status **Valid / Dicabut / Tidak Valid** dan menjalankan **Cek Keaslian File (SHA-256)** |

---

## 2. Alur Utama Sistem

### A. Pengajuan, Penandatanganan & Verifikasi Dokumen
1. **Mahasiswa** login, membuka **Ajukan Surat** (`/ajukan-surat`):
   - **Tab Surat Magang**: identitas (Nama, NIM, Program Studi, Email) terisi otomatis dari profil, isi instansi tujuan, periode magang, pilih **Individu** atau **Kelompok** (anggota dinamis dengan validasi anti-duplikat NIM), tanpa perlu mengunggah file surat.
   - **Tab Surat / Dokumen Lainnya**: pilih jenis dokumen dan dosen tujuan, unggah berkas **opsional** (PDF, Word, Excel, PowerPoint, atau PNG/JPG; maks. 10 MB dan 30 halaman). Jika tanpa berkas, sistem otomatis membuat lembar pengajuan PDF.
2. **Dosen** memeriksa pengajuan di **Permintaan Masuk** atau bagian **Pengajuan Surat Magang** di Dashboard (bisa menyetujui/memproses, menolak dengan alasan wajib, atau klik **Buat Surat & Tandatangani** untuk meng-generate PDF resmi Surat Pengantar Magang).
3. Pada halaman **Tanda Tangani Dokumen** (`/tanda-tangani`), dosen memposisikan **blok tanda tangan elektronik minimalis** (`180 × 80` pt — QR Code + `SCAN UNTUK VERIFIKASI` di kiri; label, gambar tanda tangan transparan, nama & gelar, dan jabatan di kanan). Blok dapat digeser, diubah ukurannya dari sudut kanan bawah (rasio tetap, batas ukuran minimum QR terjaga), dan menampilkan peringatan bila berpotensi menimpa teks.
4. Blok ditempelkan langsung pada halaman PDF asli (**tanpa halaman tambahan Informasi Dokumen**). Sistem membuat token verifikasi acak (`sigma-` + 24 hex), menyimpan hash **SHA-256** berkas final, dan menyediakan unduhan **PDF** dan **Gambar (PNG/JPG)**.
5. **Pemeriksa publik** memindai QR Code atau memasukkan token di `/verifikasi` untuk melihat status keaslian dan mencocokkan integritas berkas melalui **Cek Keaslian File (SHA-256)**.
6. Jika diperlukan, **Dosen** dapat mencabut tanda tangan secara permanen dari **Daftar Dokumen**.

### B. Pengiriman Surat Resmi & Pusat Notifikasi
1. Dari halaman **Tanda Tangani** (aktifkan **Kirim surat** pada **Informasi Penerima Surat**), dosen/Kaprodi/Dekan dapat memilih penerima **Mahasiswa** (pencarian nama/NIM & multi-pilih kelompok dari database), **Fakultas**, **Dekan**, atau **Pihak Eksternal**. Setelah penandatanganan selesai, surat dapat disimpan sebagai **Draft**, dipratinjau, atau dikirim (**Terkirim**) dengan konfirmasi.
2. Dosen juga tetap dapat mengirim surat beserta lampiran opsional melalui modal **Kirim Surat** dari Dashboard/Sidebar.
3. Mahasiswa melihat **Surat Masuk** di Dashboard, membaca **pratinjau isi PDF langsung** di dalam modal sebelum mengunduh, memverifikasi QR, mengunduh PDF/lampiran, dan status otomatis diperbarui menjadi `Dibaca`.
4. **Pusat Notifikasi** di topbar menampilkan indikator jumlah belum dibaca, kategori, waktu, ringkasan, dan status baca. Mengklik notifikasi akan menandainya sudah dibaca sekaligus mengarahkan/scroll otomatis ke bagian terkait (`#surat-masuk`, `#pengajuan-magang`, atau `#magang`).

---

## 3. Status Dokumen, Surat & Pengajuan

SIGMA memisahkan label **keaslian dokumen** dari **status proses**:
- **Keaslian Dokumen**: `Valid`, `Dicabut`, `Tidak Valid`
- **Status Proses Surat / Pengajuan Umum**: `Draf`, `Menunggu`, `Dalam Peninjauan`, `Diterima`, `Ditandatangani`, `Selesai`, `Ditolak`, `Dibatalkan`, `Draft`, `Menunggu Tanda Tangan`, `Sudah Ditandatangani`, `Terkirim`, `Dibaca`
- **Status Pengajuan Surat Magang**: `Menunggu Persetujuan`, `Diproses Dosen`, `Surat Sedang Dibuat`, `Surat Telah Diterbitkan`, `Ditolak`

---

## 4. Arsitektur Microservice

```text
 Browser / HP
      │
      ▼
 ┌──────────┐
 │ Gateway  │ :3000  routing + verifikasi JWT + cek status aktif & ganti sandi + SPA frontend/dist
 └────┬─────┘
      ├──────────────┬───────────────┬───────────────────┐
      ▼              ▼               ▼                   ▼
 Auth :3001    Document :3002   Signing :3003     Verification :3005
 (auth_db)     (document_db)    (signing_db)      (tanpa DB, publik)
                                      │
                                      ▼
                                QR & PDF :3004
                          (tanpa DB, khusus internal)
```

| Service | Port | Database & Tabel | Tanggung Jawab |
|---|---|---|---|
| **Gateway** | 3000 | — | Pintu masuk tunggal, validasi JWT & status aktif, pemblokiran rute `/internal/*`, penyajian build SPA `frontend/dist` |
| **Auth** | 3001 | `auth_db` (`users`, `positions`, `faculties`) | Registrasi mahasiswa, login, ganti sandi, profil & foto profil (`/me/avatar`), gambar tanda tangan, daftar dosen/mahasiswa aktif (beserta NIM & Prodi), admin kelola pengguna, jabatan, dan fakultas |
| **Document** | 3002 | `document_db` (`documents`, `letters`, `notifications`, `pengajuan_surat`, `anggota_pengajuan`) | Upload pengajuan (berkas opsional), konversi Office ke PDF via LibreOffice (`/convert`), pratinjau halaman PNG, pengajuan surat magang (individu/kelompok), surat masuk/terkirim & lampiran, unduh/pratinjau PDF surat resmi, pusat notifikasi, daftar semua dokumen admin |
| **Signing** | 3003 | `signing_db` (`signing_requests`, `signatures`, `signed_files`) | Permintaan masuk dosen (terima/tolak), penandatanganan (`page,x,y,width` relatif), token & hash SHA-256 berkas hasil, unduhan, endpoint internal PDF untuk surat resmi, pencabutan |
| **QR & PDF** | 3004 | — | Konversi Office/gambar ke PDF, render halaman preview, penempelan blok tanda tangan elektronik transparan + QR langsung pada halaman asli (tanpa halaman tambahan), ekspor PDF & PNG |
| **Verification** | 3005 | — | API verifikasi publik token QR dan **Cek Keaslian File** berbasis SHA-256 |
| **Frontend** | 5173 (Vite dev) / 3000 (`dist`) | — | Antarmuka React 18 + Vite + Tailwind CSS (tipografi Plus Jakarta Sans & JetBrains Mono, sidebar fixed `248px`, topbar `64px` dengan dropdown akun & foto profil, kartu datar berborder tipis) |

---

## 5. Cara Menjalankan & Melihat Database Secara Lokal

**Kebutuhan:** Node.js 18+, PostgreSQL, dan (opsional) LibreOffice untuk konversi `.doc/.docx/.xls/.xlsx/.ppt/.pptx`.

1. **Buat database PostgreSQL:** jalankan perintah di `database/01_create_databases.sql` pada database `postgres` (`auth_db`, `document_db`, `signing_db`). Skema tabel dibuat & dimigrasi otomatis saat masing-masing service dijalankan.
2. **Siapkan `.env`:** salin `.env.example` menjadi `.env`, lalu isi `USE_REAL_PG=true` (atau `DATABASE_URL`), `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `INTERNAL_KEY`, `PUBLIC_URL`, `SOFFICE_PATH` (opsional), serta kredensial admin awal (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
   > Catatan: jika `USE_REAL_PG=true` maupun `DATABASE_URL` tidak diatur, `mock-pg.js` otomatis menggunakan penyimpanan sementara di memori (tidak tampil di DBeaver dan hilang saat server dimatikan).
3. **Install dependency:** `npm install`
4. **Seed Admin pertama (PostgreSQL):** `npm run seed:admin`
5. **Build & jalankan server terpadu (port 3000):** `npm run dev` (atau `npm start` tanpa build ulang frontend).
6. **Lihat database di DBeaver:** buat koneksi PostgreSQL ke `DB_HOST:DB_PORT` dengan `DB_USER` & `DB_PASSWORD` lalu buka `auth_db`, `document_db`, atau `signing_db` → `Schemas` → `public` → `Tables`.
7. **Pengujian API:** import `postman/sigma.postman_collection.json` (8 folder request).

---

## 6. Daftar Endpoint Utama (Gateway `:3000`)

| Area | Method & Path | Akses | Keterangan |
|---|---|---|---|
| Auth & Profil | `POST /api/auth/register`, `POST /api/auth/login` | Publik | Registrasi mahasiswa & login semua peran |
| Auth & Profil | `GET /api/auth/me`, `PUT /api/auth/me` | Login | Profil pengguna per peran |
| Auth & Profil | `POST /api/auth/me/avatar`, `GET /api/auth/me/avatar` | Login | Unggah & ambil foto profil |
| Auth & Profil | `POST /api/auth/change-password` | Login | Ganti kata sandi awal / profil |
| Auth & Profil | `GET /api/auth/lecturers`, `GET /api/auth/students` | Login / Dosen | Daftar dosen & mahasiswa aktif (beserta NIM & Program Studi) |
| Auth & Profil | `GET /api/auth/positions`, `GET /api/auth/faculties` | Login | Daftar jabatan & fakultas aktif |
| Auth & Profil | `POST /api/auth/me/signature`, `GET /api/auth/me/signature` | Dosen | Unggah & lihat gambar tanda tangan transparan (PNG) |
| Admin | `GET/POST /api/auth/admin/users`, `PATCH .../users/:id`, `POST .../reset-password`, `PATCH .../role`, `PATCH .../status` | Admin | Kelola pengguna, buat akun dosen, ubah data & reset sandi |
| Admin | `GET/POST /api/auth/admin/positions`, `PATCH/DELETE .../positions/:id` | Admin | Kelola daftar jabatan |
| Admin | `GET/POST /api/auth/admin/faculties`, `PATCH/DELETE .../faculties/:id` | Admin | Kelola daftar fakultas |
| Admin | `GET /api/documents/admin/all` | Admin | Daftar seluruh dokumen (*read-only*) |
| Dokumen | `GET/POST /api/documents/submissions` | Mahasiswa | Ajukan & pantau pengajuan surat (berkas opsional) |
| Dokumen | `POST /api/documents/convert` | Login | Konversi Office (`.doc`/`.docx`/`.xls`/`.xlsx`/`.ppt`/`.pptx`, maks. 15 MB) ke PDF via LibreOffice |
| Dokumen | `GET /api/documents/:id/preview/:page` | Pemilik / Dosen tujuan / Admin | Pratinjau PNG per halaman |
| Magang | `POST /api/documents/internship-requests`, `GET .../mine`, `GET .../incoming`, `PATCH .../:id/status`, `POST .../:id/generate-letter` | Mahasiswa / Dosen / Admin | Pengajuan surat magang individu/kelompok, kelola status, dan buat surat resmi PDF |
| Surat | `POST /api/documents/letters`, `GET .../sent`, `GET .../incoming`, `PATCH .../status`, `GET .../:id/attachment`, `GET .../:id/pdf` | Dosen / Mahasiswa / Admin | Kirim surat resmi (multi-mahasiswa + tautan tanda tangan/QR), daftar surat masuk/terkirim, ubah status, unduh lampiran & pratinjau/unduh PDF |
| Notifikasi | `GET /api/documents/notifications`, `POST .../read-all`, `PATCH .../:id/read` | Login | Pusat notifikasi & status sudah dibaca |
| Signing | `GET /api/signatures/requests/incoming`, `POST .../approve`, `POST .../reject` | Dosen | Terima atau tolak permintaan masuk |
| Signing | `GET/POST /api/signatures`, `POST /api/signatures/:id/revoke` | Dosen | Daftar tanda tangan, tandatangani (`page,x,y,width` relatif), cabut |
| Signing | `GET /api/signatures/:id/download?format=pdf\|png` | Penanda tangan / Pengaju / Admin | Unduh berkas hasil |
| Verifikasi | `GET /api/verify/:token` | Publik | Data dokumen & status (`valid` / `revoked` / `invalid`) |
| Verifikasi | `POST /api/verify/:token/check-file` | Publik | Cocokkan SHA-256 berkas unggahan (maks. 30 MB) |
