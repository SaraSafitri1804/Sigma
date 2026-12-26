# SIGMA — Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik

> **SIGMA** (Sistem Informasi Tanda Tangan Digital berbasis QR untuk Dokumen Akademik)  
> Rancang Bangun Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik Berbasis QR Code dan Hash SHA-256.

Aplikasi web berbasis arsitektur microservice (tanpa Docker) untuk pengajuan, penandatanganan digital berbasis **QR Code** dan hash **SHA-256**, pengiriman surat akademik ke mahasiswa atau fakultas, pusat notifikasi, serta verifikasi publik keaslian dokumen.

---

## 1. Peran Pengguna & Hak Akses

| Peran | Cara Pembuatan Akun | Hak Akses Utama |
|---|---|---|
| **Mahasiswa** | Registrasi publik (`/daftar`) | Mengajukan dokumen (`/ajukan-surat`), memantau pengajuan (`/pengajuan-saya`), melihat & menandai selesai **Surat Diterima** serta mengunduh lampiran, mengunduh dokumen bertanda tangan, membuka pusat notifikasi, mengelola **Profil** (Foto profil, Nama lengkap, NIM, Fakultas, Program Studi, Semester, Email institusi, WhatsApp, Kata sandi) |
| **Dosen** *(Dosen, Kaprodi, Dekan, dll.)* | Dibuat / diubah peran oleh Admin | Wajib mengganti kata sandi awal saat login pertama, mengelola **Profil** (Foto profil, NIDN/NIP, Fakultas, Program Studi, WhatsApp, Gambar Tanda Tangan PNG/JPG), meninjau/menerima/menolak **Permintaan Masuk** (`/permintaan-masuk`), menandatangani dengan penempatan **tanda tangan & QR Code terpisah** (`/tanda-tangani`), mengirim surat ke **Mahasiswa** atau **Fakultas** beserta lampiran, memperbarui status proses surat, menampilkan QR, mengunduh hasil, mencabut tanda tangan |
| **Admin** | Script seed (`npm run seed:admin`) | Mengelola pengguna (`/kelola-pengguna`: buat akun dosen, ubah nama/email/gelar/jabatan, reset kata sandi sementara, ubah peran, aktifkan/nonaktifkan akun), mengelola **Jabatan & Fakultas** (`/kelola-referensi`), memantau seluruh dokumen secara *read-only* (`/semua-dokumen`), serta mengelola **Profil** (Foto profil, Nama lengkap, ID Admin, Instansi, Jabatan, Nomor WhatsApp, Kata sandi) |
| **Pemeriksa (Publik)** | Tanpa akun | Membuka `/verifikasi` atau memindai QR Code (`/verify/:token`) untuk melihat status **Valid / Dicabut / Tidak Valid** dan menjalankan **Cek Keaslian File (SHA-256)** |

---

## 2. Alur Utama Sistem

### A. Pengajuan, Penandatanganan & Verifikasi Dokumen
1. **Mahasiswa** login, membuka **Ajukan Surat** (`/ajukan-surat`), memilih satu dosen tujuan, mengunggah dokumen (PDF, Word, Excel, PowerPoint, atau PNG/JPG; maks. 10 MB dan 30 halaman), lalu mengirim pengajuan.
2. **Dosen** menerima notifikasi permintaan baru, membuka **Permintaan Masuk** untuk meninjau pratinjau dokumen, lalu menerima atau menolak (dengan alasan opsional).
3. Pada halaman **Tanda Tangani Dokumen** (`/tanda-tangani`), dosen memilih halaman PDF, menentukan posisi **kotak tanda tangan** dan **kotak QR Code secara terpisah**, lalu menekan **Tanda Tangani Sekarang**.
4. Sistem membuat token verifikasi acak (`sigma-` + 24 karakter heksadesimal), menyematkan tanda tangan dan QR Code, menambahkan halaman **"Description of The Signed Document"**, menyimpan hash **SHA-256**, dan menyediakan unduhan dalam format **PDF** dan **Gambar (PNG/JPG)**.
5. **Pemeriksa publik** memindai QR Code atau memasukkan token di `/verifikasi` untuk melihat status keaslian dan mencocokkan integritas berkas melalui **Cek Keaslian File (SHA-256)**.
6. Jika diperlukan, **Dosen** dapat mencabut tanda tangan secara permanen dari **Daftar Dokumen** (status **Dicabut** langsung tampil di halaman verifikasi publik).

### B. Pengiriman Surat & Pusat Notifikasi
1. **Dosen** (termasuk **Kaprodi** dan **Dekan**) dapat mengirim surat melalui tombol **Kirim Surat** di dashboard dengan memilih tujuan **Mahasiswa** atau **Fakultas**, mengisi jenis surat, judul, ringkasan, serta melampirkan **Berkas Isi Surat** (opsional, maks. 10 MB).
2. Sebelum mengirim, sistem menampilkan **Ringkasan Pengiriman Surat**. Surat dapat disimpan sebagai **Draf** atau dikirim dengan status **Menunggu**.
3. Surat tampil di daftar **Surat Terkirim** dan **Surat Masuk** (dashboard dosen) serta **Surat Diterima** (dashboard mahasiswa), lengkap dengan waktu **Diperbarui**, status proses, modal detail surat, dan unduhan lampiran.
4. **Pusat Notifikasi** di bilah atas menampilkan indikator jumlah belum dibaca, kategori pemberitahuan, waktu, ringkasan, dan status sudah dibaca yang tersimpan di server.

---

## 3. Status Dokumen & Surat

SIGMA memisahkan label **keaslian dokumen** dari **status proses surat**:
- **Keaslian Dokumen**: `Valid`, `Dicabut`, `Tidak Valid`
- **Status Proses Surat / Pengajuan**: `Draf`, `Menunggu`, `Dalam Peninjauan`, `Diterima`, `Ditandatangani`, `Selesai`, `Ditolak`, `Dibatalkan`
- Setiap perubahan status surat mencatat waktu **Diperbarui**.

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
| **Auth** | 3001 | `auth_db` (`users`, `positions`, `faculties`) | Registrasi mahasiswa, login, ganti sandi, profil & foto profil, gambar tanda tangan, daftar dosen/mahasiswa aktif, admin kelola pengguna, jabatan, dan fakultas |
| **Document** | 3002 | `document_db` (`documents`, `letters`, `notifications`, `pengajuan_surat`, `anggota_pengajuan`) | Upload pengajuan (berkas opsional), konversi Office ke PDF (LibreOffice), validasi batas ukuran/halaman, pratinjau halaman PNG, pengajuan surat magang (individu/kelompok), surat masuk/terkirim & lampiran, unduh/pratinjau PDF surat resmi, pusat notifikasi, daftar semua dokumen admin |
| **Signing** | 3003 | `signing_db` (`signing_requests`, `signatures`, `signed_files`) | Permintaan masuk dosen (terima/tolak), penandatanganan (posisi tanda tangan & QR terpisah), token & hash SHA-256 berkas hasil, unduhan, pencabutan |
| **QR & PDF** | 3004 | — | Konversi Office/gambar ke PDF, render halaman preview, penempelan tanda tangan & QR terpisah, halaman deskripsi, ekspor PDF & PNG |
| **Verification** | 3005 | — | API verifikasi publik token QR dan **Cek Keaslian File** berbasis SHA-256 |
| **Frontend** | 5173 (Vite dev) / 3000 (`dist`) | — | Antarmuka React 18 + Vite + Tailwind CSS untuk publik, mahasiswa, dosen, dan admin |

---

## 5. Cara Menjalankan Secara Lokal

**Kebutuhan:** Node.js 18+, PostgreSQL, dan (opsional) LibreOffice untuk konversi `.doc/.docx/.xls/.xlsx/.ppt/.pptx`.

1. **Buat database PostgreSQL:** jalankan perintah di `database/01_create_databases.sql` pada database `postgres` (`auth_db`, `document_db`, `signing_db`). Skema tabel dibuat & dimigrasi otomatis saat masing-masing service dijalankan.
2. **Siapkan `.env`:** salin `.env.example` menjadi `.env`, lalu isi `USE_REAL_PG=true` (atau `DATABASE_URL`), `DB_PASSWORD`, `JWT_SECRET`, `INTERNAL_KEY`, `PUBLIC_URL`, serta kredensial admin awal (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
   > Catatan: jika `USE_REAL_PG=true` maupun `DATABASE_URL` tidak diatur, `mock-pg.js` otomatis menggunakan penyimpanan sementara di memori (khusus mode pratinjau tanpa PostgreSQL).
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
   Atau untuk menjalankan server tanpa build ulang frontend:
   ```bash
   npm start
   ```
6. Buka **http://localhost:3000**. Untuk pengujian API melalui Postman, import `postman/sigma.postman_collection.json`.

---

## 6. Daftar Endpoint Utama (Gateway `:3000`)

| Area | Method & Path | Akses | Keterangan |
|---|---|---|---|
| Auth & Profil | `POST /api/auth/register`, `POST /api/auth/login` | Publik | Registrasi mahasiswa & login semua peran |
| Auth & Profil | `GET /api/auth/me`, `PUT /api/auth/me` | Login | Profil pengguna per peran |
| Auth & Profil | `POST /api/auth/me/avatar`, `GET /api/auth/me/avatar` | Login | Unggah & ambil foto profil |
| Auth & Profil | `POST /api/auth/change-password` | Login | Ganti kata sandi awal / profil |
| Auth & Profil | `GET /api/auth/lecturers`, `GET /api/auth/students` | Login / Dosen | Daftar dosen & mahasiswa aktif |
| Auth & Profil | `GET /api/auth/positions`, `GET /api/auth/faculties` | Login | Daftar jabatan & fakultas aktif |
| Auth & Profil | `POST /api/auth/me/signature`, `GET /api/auth/me/signature` | Dosen | Unggah & lihat gambar tanda tangan |
| Admin | `GET/POST /api/auth/admin/users`, `PATCH .../users/:id`, `POST .../reset-password`, `PATCH .../role`, `PATCH .../status` | Admin | Kelola pengguna, buat akun dosen, ubah data & reset sandi |
| Admin | `GET/POST /api/auth/admin/positions`, `PATCH/DELETE .../positions/:id` | Admin | Kelola daftar jabatan |
| Admin | `GET/POST /api/auth/admin/faculties`, `PATCH/DELETE .../faculties/:id` | Admin | Kelola daftar fakultas |
| Admin | `GET /api/documents/admin/all` | Admin | Daftar seluruh dokumen (*read-only*) |
| Dokumen | `GET/POST /api/documents/submissions` | Mahasiswa | Ajukan & pantau pengajuan surat (file opsional) |
| Dokumen | `POST /api/documents/convert` | Login | Konversi Office (`.doc`/`.docx`/`.xls`/`.xlsx`/`.ppt`/`.pptx`, maks. 15 MB) ke PDF via LibreOffice |
| Dokumen | `GET /api/documents/:id/preview/:page` | Pemilik / Dosen tujuan / Admin | Pratinjau PNG per halaman |
| Magang | `POST /api/documents/internship-requests`, `GET .../mine`, `GET .../incoming`, `PATCH .../:id/status`, `POST .../:id/generate-letter` | Mahasiswa / Dosen / Admin | Pengajuan surat magang individu/kelompok, kelola status, dan buat surat resmi |
| Surat | `POST /api/documents/letters`, `GET .../sent`, `GET .../incoming`, `PATCH .../status`, `GET .../:id/attachment`, `GET .../:id/pdf` | Dosen / Mahasiswa / Admin | Kirim surat resmi (multi-mahasiswa + tautan tanda tangan/QR), daftar surat masuk/terkirim, ubah status, unduh lampiran & PDF |
| Notifikasi | `GET /api/documents/notifications`, `POST .../read-all`, `PATCH .../:id/read` | Login | Pusat notifikasi & status sudah dibaca |
| Signing | `GET /api/signatures/requests/incoming`, `POST .../approve`, `POST .../reject` | Dosen | Terima atau tolak permintaan masuk |
| Signing | `GET/POST /api/signatures`, `POST /api/signatures/:id/revoke` | Dosen | Daftar tanda tangan, tandatangani (posisi & `width` relatif), cabut |
| Signing | `GET /api/signatures/:id/download?format=pdf\|png` | Penanda tangan / Pengaju / Admin | Unduh berkas hasil |
| Verifikasi | `GET /api/verify/:token` | Publik | Data dokumen & status (`valid` / `revoked` / `invalid`) |
| Verifikasi | `POST /api/verify/:token/check-file` | Publik | Cocokkan SHA-256 berkas unggahan (maks. 30 MB) |
