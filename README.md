# SIGMA — Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik

> **SIGMA** (Sistem Informasi Tanda Tangan Digital berbasis QR untuk Dokumen Akademik)  
> Rancang Bangun Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik Berbasis QR Code dan Hash SHA-256.

Aplikasi web berbasis arsitektur microservice (tanpa Docker) untuk pengajuan, penandatanganan, pengunduhan, dan verifikasi dokumen akademik menggunakan **QR Code** berisi token acak dan pemeriksaan integritas **SHA-256**.

---

## 1. Peran Pengguna & Hak Akses

| Peran | Cara Pembuatan Akun | Hak Akses Utama |
|---|---|---|
| **Mahasiswa** | Registrasi publik (`/daftar`) | Memilih dosen tujuan, mengajukan dokumen, memantau status (Menunggu, Diterima, Ditandatangani, Ditolak, Dicabut), melihat alasan penolakan, mengunduh hasil |
| **Dosen** | Dibuat oleh Admin (atau ubah peran oleh Admin) | Wajib mengganti kata sandi awal saat login pertama, mengunggah gambar tanda tangan, menerima/menolak permintaan masuk, menempatkan tanda tangan & QR Code, mengunduh hasil, menampilkan QR, mencabut tanda tangan |
| **Admin** | Script seed (`npm run seed:admin`) | Mengelola pengguna (buat akun dosen, ubah peran mahasiswa/dosen, aktifkan/nonaktifkan akun) dan melihat seluruh dokumen secara *read-only* |
| **Pemeriksa (Publik)** | Tanpa akun | Membuka `/verifikasi` atau memindai QR Code (`/verify/:token`) untuk melihat status **Valid / Dicabut / Tidak Valid** dan menjalankan **Cek Keaslian File (SHA-256)** |

---

## 2. Alur Utama Sistem

1. **Mahasiswa** login, membuka menu **Ajukan Surat**, memilih satu dosen tujuan, mengunggah dokumen (PDF, Word, Excel, PowerPoint, atau PNG/JPG; maks. 10 MB dan 30 halaman), lalu mengirim pengajuan (status `Menunggu`).
2. **Dosen** login (jika akun baru dari admin, wajib mengganti kata sandi awal terlebih dahulu), mengunggah gambar tanda tangan PNG/JPG (maks. 2 MB) di menu **Profil**, lalu membuka **Permintaan Masuk** untuk menerima atau menolak (dengan alasan opsional).
3. Pada halaman **Tanda Tangani Dokumen**, dosen meninjau pratinjau halaman PDF, memilih halaman, serta menggeser kotak tanda tangan + QR Code ke posisi yang diinginkan, lalu menekan **Tanda Tangani Sekarang**.
4. Sistem membuat token verifikasi acak (`sigma-` + 24 karakter heksadesimal), menyematkan gambar tanda tangan + QR Code, menambahkan halaman **"Description of The Signed Document"**, mengekspor format **PDF, PNG/ZIP gambar, Word (.docx), dan ZIP semua format**, serta menyimpan hash **SHA-256** setiap berkas hasil.
5. **Pemeriksa publik** memindai QR Code atau memasukkan token di `/verifikasi` untuk melihat status tanda tangan dan memeriksa kecocokan hash SHA-256 berkas yang diterima melalui **Cek Keaslian File**.
6. Jika terjadi kesalahan atau penyalahgunaan, **Dosen** dapat mencabut tanda tangan secara permanen dari **Daftar Dokumen** (status **Dicabut** langsung tampil di halaman verifikasi publik).

---

## 3. Arsitektur Microservice

```text
 Browser / HP
      │
      ▼
 ┌──────────┐
 │ Gateway  │ :3000  routing + verifikasi JWT + cek status aktif & ganti sandi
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
| **Gateway** | 3000 | — | Pintu masuk tunggal, validasi JWT & status aktif, pemblokiran rute `/internal/*` |
| **Auth** | 3001 | `auth_db` | Registrasi mahasiswa, login, ganti sandi, daftar dosen aktif, profil, gambar tanda tangan, admin kelola pengguna |
| **Document** | 3002 | `document_db` | Upload pengajuan, konversi ke PDF, validasi batas ukuran/halaman, pratinjau halaman PNG, daftar semua dokumen admin |
| **Signing** | 3003 | `signing_db` | Permintaan masuk dosen (terima/tolak), penandatanganan, pembuatan token & hash SHA-256 berkas hasil, unduhan, pencabutan |
| **QR & PDF** | 3004 | — | Konversi Office/gambar ke PDF, render halaman preview, penempelan tanda tangan & QR, halaman deskripsi, ekspor PNG/DOCX/ZIP |
| **Verification** | 3005 | — | API verifikasi publik token QR dan **Cek Keaslian File** berbasis SHA-256 |
| **Frontend** | 5173 | — | Antarmuka React 18 + Vite + Tailwind CSS untuk publik, mahasiswa, dosen, dan admin |

---

## 4. Cara Menjalankan Secara Lokal

**Kebutuhan:** Node.js 18+, PostgreSQL, dan (opsional) LibreOffice untuk konversi `.doc/.docx/.xls/.xlsx/.ppt/.pptx`.

1. **Buat database PostgreSQL:** jalankan perintah di `database/01_create_databases.sql` pada database `postgres` (`auth_db`, `document_db`, `signing_db`). Skema tabel dibuat & dimigrasi otomatis saat masing-masing service dijalankan.
2. **Siapkan `.env`:** salin `.env.example` menjadi `.env`, lalu isi `DB_PASSWORD`, `JWT_SECRET`, `INTERNAL_KEY`, `PUBLIC_URL`, serta kredensial admin awal (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
3. **Install dependency:**
   ```bash
   npm install
   ```
4. **Buat akun Admin pertama:**
   ```bash
   npm run seed:admin
   ```
5. **Jalankan seluruh service dan frontend:**
   ```bash
   npm run dev
   ```
6. Buka **http://localhost:5173**. Untuk pengujian API melalui Postman, import `postman/sigma.postman_collection.json`.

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
| Admin | `GET/POST /api/auth/admin/users`, `PATCH .../role`, `PATCH .../status` | Admin | Kelola pengguna & buat akun dosen |
| Admin | `GET /api/documents/admin/all` | Admin | Daftar seluruh dokumen (read-only) |
| Dokumen | `GET/POST /api/documents/submissions` | Mahasiswa | Ajukan & pantau pengajuan surat |
| Dokumen | `GET /api/documents/:id/preview/:page` | Pemilik / Dosen tujuan / Admin | Pratinjau PNG per halaman |
| Signing | `GET /api/signatures/requests/incoming`, `POST .../approve`, `POST .../reject` | Dosen | Terima atau tolak permintaan masuk |
| Signing | `GET/POST /api/signatures`, `POST /api/signatures/:id/revoke` | Dosen | Daftar tanda tangan, tandatangani, cabut |
| Signing | `GET /api/signatures/:id/download?format=pdf\|png\|docx\|zip` | Penanda tangan / Pengaju / Admin | Unduh berkas hasil |
| Verifikasi | `GET /api/verify/:token` | Publik | Data dokumen & status (`valid` / `revoked` / `invalid`) |
| Verifikasi | `POST /api/verify/:token/check-file` | Publik | Cocokkan SHA-256 berkas unggahan (maks. 30 MB) |
