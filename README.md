# SIGMA — Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik

> **SIGMA** (Sistem Informasi Tanda Tangan Digital berbasis QR untuk Dokumen Akademik)  
> Rancang Bangun Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik Berbasis QR Code dan Hash SHA-256.

Aplikasi web berbasis arsitektur microservice (tanpa Docker) untuk pengajuan, penandatanganan, pengunduhan, dan verifikasi dokumen akademik menggunakan **QR Code** berisi token acak dan pemeriksaan integritas **SHA-256**.

---

## 1. Peran Pengguna & Hak Akses

| Peran | Cara Pembuatan Akun | Hak Akses Utama |
|---|---|---|
| **Mahasiswa** | Registrasi publik (`/daftar`) | Memilih dosen tujuan, mengajukan dokumen (`/ajukan-surat`), memantau status di halaman terpisah (`/pengajuan-saya`: Menunggu, Diterima, Ditandatangani, Ditolak, Dicabut), melihat alasan penolakan, mengunduh hasil |
| **Dosen** | Dibuat oleh Admin (atau ubah peran oleh Admin) | Wajib mengganti kata sandi awal saat login pertama, mengunggah gambar tanda tangan, meninjau pratinjau dokumen & menerima/menolak di `/permintaan-masuk`, menempatkan **tanda tangan & QR Code secara terpisah** di `/tanda-tangani`, mengunduh hasil, menampilkan QR, mencabut tanda tangan |
| **Admin** | Script seed (`npm run seed:admin`) | Mengelola pengguna (`/kelola-pengguna`: buat akun dosen, ubah nama/email/gelar/jabatan, reset kata sandi sementara, ubah peran mahasiswa/dosen, aktifkan/nonaktifkan akun) dan memantau seluruh dokumen + pratinjau secara *read-only* (`/semua-dokumen`) |
| **Pemeriksa (Publik)** | Tanpa akun | Membuka `/verifikasi` atau memindai QR Code (`/verify/:token`) untuk melihat status **Valid / Dicabut / Tidak Valid** dan menjalankan **Cek Keaslian File (SHA-256)** |

---

## 2. Alur Utama Sistem

1. **Mahasiswa** login, membuka menu **Ajukan Surat** (`/ajukan-surat`), memilih satu dosen tujuan, mengunggah dokumen (PDF, Word, Excel, PowerPoint, atau PNG/JPG; maks. 10 MB dan 30 halaman), lalu mengirim pengajuan (status `Menunggu`), serta memantaunya melalui menu **Pengajuan Saya** (`/pengajuan-saya`).
2. **Dosen** login (jika akun baru atau baru direset oleh admin, wajib mengganti kata sandi terlebih dahulu), mengunggah gambar tanda tangan PNG/JPG (maks. 2 MB) di menu **Profil**, lalu membuka **Permintaan Masuk** untuk meninjau pratinjau dokumen dan menerima atau menolak (dengan alasan opsional).
3. Pada halaman **Tanda Tangani Dokumen**, dosen meninjau pratinjau halaman PDF, memilih halaman dan mengatur posisi **kotak tanda tangan** serta **kotak QR Code secara terpisah**, lalu menekan **Tanda Tangani Sekarang**.
4. Sistem membuat token verifikasi acak (`sigma-` + 24 karakter heksadesimal), menyematkan gambar tanda tangan dan QR Code, menambahkan halaman **"Description of The Signed Document"**, mengekspor format **PDF, PNG/ZIP gambar, Word (.docx), dan ZIP semua format**, serta menyimpan hash **SHA-256** setiap berkas hasil.
5. **Pemeriksa publik** memindai QR Code atau memasukkan token di `/verifikasi` untuk melihat status tanda tangan dan memeriksa kecocokan hash SHA-256 berkas yang diterima melalui **Cek Keaslian File**.
6. Jika terjadi kesalahan atau penyalahgunaan, **Dosen** dapat mencabut tanda tangan secara permanen dari **Daftar Dokumen** (status **Dicabut** langsung tampil di halaman verifikasi publik).

---

## 3. Arsitektur Microservice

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

| Service | Port | Database | Tanggung Jawab |
|---|---|---|---|
| **Gateway** | 3000 | — | Pintu masuk tunggal, validasi JWT & status aktif, pemblokiran rute `/internal/*`, penyajian build SPA `frontend/dist` |
| **Auth** | 3001 | `auth_db` | Registrasi mahasiswa, login, ganti sandi, daftar dosen aktif, profil, gambar tanda tangan, admin kelola pengguna & reset sandi |
| **Document** | 3002 | `document_db` | Upload pengajuan, konversi ke PDF, validasi batas ukuran/halaman, pratinjau halaman PNG, daftar semua dokumen admin |
| **Signing** | 3003 | `signing_db` | Permintaan masuk dosen (terima/tolak), penandatanganan (posisi tanda tangan & QR terpisah), token & hash SHA-256 berkas hasil, unduhan, pencabutan |
| **QR & PDF** | 3004 | — | Konversi Office/gambar ke PDF, render halaman preview, penempelan tanda tangan & QR terpisah, halaman deskripsi, ekspor PNG/DOCX/ZIP |
| **Verification** | 3005 | — | API verifikasi publik token QR dan **Cek Keaslian File** berbasis SHA-256 |
| **Frontend** | 5173 (Vite dev) / 3000 (`dist`) | — | Antarmuka React 18 + Vite + Tailwind CSS untuk publik, mahasiswa, dosen, dan admin |

---

## 4. Cara Menjalankan Secara Lokal

**Kebutuhan:** Node.js 18+, PostgreSQL, dan (opsional) LibreOffice untuk konversi `.doc/.docx/.xls/.xlsx/.ppt/.pptx`.

1. **Buat database PostgreSQL:** jalankan perintah di `database/01_create_databases.sql` pada database `postgres` (`auth_db`, `document_db`, `signing_db`). Skema tabel dibuat & dimigrasi otomatis saat masing-masing service dijalankan.
2. **Siapkan `.env`:** salin `.env.example` menjadi `.env`, lalu isi `USE_REAL_PG=true` (atau `DATABASE_URL`), `DB_PASSWORD`, `JWT_SECRET`, `INTERNAL_KEY`, `PUBLIC_URL`, serta kredensial admin awal (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
   > Catatan: jika `USE_REAL_PG=true` maupun `DATABASE_URL` tidak diatur, `mock-pg.js` otomatis menggunakan penyimpanan sementara di memori (khusus mode pratinjau/AI Studio tanpa PostgreSQL).
3. **Install dependency:**
   ```bash
   npm install
   ```
4. **Buat akun Admin pertama (untuk PostgreSQL):**
   ```bash
   npm run seed:admin
   ```
5. **Build & jalankan seluruh server terpadu (port 3000):**
   ```bash
   npm run dev
   ```
   Atau untuk menjalankan Vite dev server terpisah saat pengembangan frontend: `npm run dev -w frontend` (port `5173` dengan proxy `/api` ke port `3000`) sambil menjalankan `npm start` (`node server.js`).
6. Buka **http://localhost:3000** (atau **http://localhost:5173** saat mode Vite dev). Untuk pengujian API melalui Postman, import `postman/sigma.postman_collection.json`.

---

## 5. Daftar Endpoint Utama (Gateway `:3000`)

| Area | Method & Path | Akses | Keterangan |
|---|---|---|---|
| Auth | `POST /api/auth/register` | Publik | Registrasi khusus mahasiswa |
| Auth | `POST /api/auth/login` | Publik | Login mahasiswa, dosen, admin |
| Auth | `GET /api/auth/me`, `PUT /api/auth/me` | Login | Profil pengguna |
| Auth | `POST /api/auth/change-password` | Login | Ganti kata sandi awal / profil |
| Auth | `GET /api/auth/lecturers` | Login | Daftar dosen aktif tujuan pengajuan |
| Auth | `POST /api/auth/me/signature`, `GET /api/auth/me/signature` | Dosen | Unggah & lihat gambar tanda tangan |
| Admin | `GET/POST /api/auth/admin/users`, `PATCH .../users/:id`, `POST .../reset-password`, `PATCH .../role`, `PATCH .../status` | Admin | Kelola pengguna, buat akun dosen, ubah data & reset sandi |
| Admin | `GET /api/documents/admin/all` | Admin | Daftar seluruh dokumen (read-only) |
| Dokumen | `GET/POST /api/documents/submissions` | Mahasiswa | Ajukan & pantau pengajuan surat |
| Dokumen | `GET /api/documents/:id/preview/:page` | Pemilik / Dosen tujuan / Admin | Pratinjau PNG per halaman |
| Signing | `GET /api/signatures/requests/incoming`, `POST .../approve`, `POST .../reject` | Dosen | Terima atau tolak permintaan masuk |
| Signing | `GET/POST /api/signatures`, `POST /api/signatures/:id/revoke` | Dosen | Daftar tanda tangan, tandatangani (`page,x,y` & opsional `qr_page,qr_x,qr_y`), cabut |
| Signing | `GET /api/signatures/:id/download?format=pdf\|png\|docx\|zip` | Penanda tangan / Pengaju / Admin | Unduh berkas hasil |
| Verifikasi | `GET /api/verify/:token` | Publik | Data dokumen & status (`valid` / `revoked` / `invalid`) |
| Verifikasi | `POST /api/verify/:token/check-file` | Publik | Cocokkan SHA-256 berkas unggahan (maks. 30 MB) |
