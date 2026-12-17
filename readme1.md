# SIGMA — Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik

> **Rancang Bangun Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik Berbasis QR Code dan Hash SHA-256**

SIGMA merupakan aplikasi web berbasis microservice yang dirancang untuk membantu proses pengajuan, penandatanganan, dan verifikasi dokumen akademik. Sistem memungkinkan mahasiswa mengajukan dokumen kepada dosen tujuan, dosen memeriksa dan menandatangani dokumen, serta pihak lain memverifikasi status tanda tangan dan integritas berkas melalui QR Code tanpa harus memiliki akun.

---

## 1. PENTING: KONTEKS PENGEMBANGAN PROYEK

Proyek ini **sudah memiliki implementasi awal**. Pengembangan selanjutnya merupakan proses refactoring, penyempurnaan, dan penyesuaian terhadap proposal penelitian SIGMA.

### Instruksi utama untuk AI Coding Agent

Sebelum melakukan perubahan:

1. Pelajari seluruh struktur folder dan file proyek yang sudah tersedia.
2. Periksa frontend, backend, API Gateway, database, dan setiap microservice.
3. Identifikasi fitur yang sudah berjalan, fitur yang belum lengkap, dan fitur yang perlu diperbaiki.
4. Gunakan kode lama sebagai fondasi selama masih relevan.
5. Jangan membuat ulang proyek dari awal.
6. Jangan menghapus fitur yang masih dibutuhkan.
7. Jangan mengganti framework, bahasa pemrograman, atau arsitektur tanpa alasan teknis yang kuat.
8. Jangan membuat endpoint, tabel, atau komponen baru sebelum memeriksa implementasi yang sudah ada.
9. Lakukan perubahan secara bertahap dan pastikan fitur sebelumnya tidak rusak.
10. Jadikan proposal penelitian dan wireframe SIGMA sebagai acuan utama.

**Prioritas:** kesesuaian fungsi dan alur sistem dengan proposal, bukan sekadar perubahan tampilan.

---

## 2. TUJUAN SISTEM

SIGMA dikembangkan untuk mengatasi proses pengajuan dan pengesahan dokumen akademik yang sebelumnya dapat dilakukan melalui WhatsApp atau email.

Permasalahan yang ingin diselesaikan:

- Dokumen berpindah melalui berbagai saluran komunikasi.
- Gambar tanda tangan dapat disalin ke dokumen lain.
- Penerima kesulitan mengetahui apakah dokumen masih sama dengan versi yang ditandatangani.
- Tidak tersedia mekanisme pemeriksaan status tanda tangan secara publik.
- Tidak tersedia mekanisme pencabutan tanda tangan yang dapat diperiksa kembali.

SIGMA menyediakan satu alur terintegrasi untuk pengajuan, penandatanganan, pengunduhan, dan verifikasi dokumen.

### Tujuan utama

- Memungkinkan mahasiswa mengajukan dokumen langsung kepada dosen tujuan.
- Memungkinkan dosen menerima, menolak, dan menandatangani permintaan.
- Menyematkan gambar tanda tangan dan QR Code pada dokumen.
- Menghasilkan berkas dokumen dalam beberapa format.
- Menyediakan verifikasi publik tanpa login.
- Mendeteksi perubahan dokumen menggunakan SHA-256.
- Memungkinkan dosen mencabut tanda tangan yang sudah diberikan.

---

## 3. TEKNOLOGI YANG DIGUNAKAN

Pertahankan teknologi yang sudah digunakan dalam proyek selama masih sesuai dengan kebutuhan penelitian.

| Bagian | Teknologi |
|---|---|
| Frontend | React.js |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Bahasa pemrograman | JavaScript |
| Backend | Node.js |
| Backend Framework | Express.js |
| Arsitektur | Microservices |
| Database | PostgreSQL |
| Autentikasi | JSON Web Token (JWT) |
| QR Code | Library QR Code yang sesuai dengan proyek |
| Hash | SHA-256 |
| Pemrosesan PDF | pdf-lib |
| Konversi dokumen | LibreOffice |
| API Testing | Postman |
| Database Management | DBeaver |
| Code Editor | Visual Studio Code |

### Ketentuan teknologi

- Gunakan modul `crypto` bawaan Node.js untuk SHA-256.
- Gunakan `pdf-lib` untuk menempatkan tanda tangan dan QR Code pada PDF.
- Gunakan LibreOffice untuk konversi Word, Excel, dan PowerPoint ke PDF.
- Jangan mengganti teknologi yang sudah berjalan hanya karena ada library lain yang lebih baru.
- Periksa `package.json` sebelum menambahkan dependency.

---

## 4. ARSITEKTUR SISTEM

SIGMA menggunakan arsitektur microservice yang terdiri dari frontend, API Gateway, dan lima layanan backend.

### Komponen arsitektur

```text
                    USER
                      |
                      v
              REACT + VITE
                  FRONTEND
                      |
                      v
                 API GATEWAY
                      |
        +-------------+-------------+
        |             |             |
        v             v             v
   AUTH SERVICE  DOCUMENT SERVICE  SIGNING SERVICE
        |             |             |
        v             v             v
     DATABASE      DATABASE      DATABASE

                      |
             +--------+--------+
             |                 |
             v                 v
       QR & PDF SERVICE   VERIFICATION SERVICE
             |                 |
             v                 v
          DATABASE          DATABASE
```

Diagram di atas menggambarkan pembagian tanggung jawab layanan secara konseptual. Sesuaikan koneksi dan penyimpanan aktual dengan struktur proyek yang sudah tersedia.

### 4.1 API Gateway

Menjadi pintu masuk komunikasi antara frontend dan backend.

Tanggung jawab:
- Menerima request dari frontend.
- Meneruskan request ke microservice yang sesuai.
- Mengelola middleware autentikasi sesuai implementasi.
- Menangani respons dari layanan backend.

### 4.2 Auth Service

Mengelola:
- Registrasi mahasiswa.
- Login pengguna.
- JWT.
- Informasi profil pengguna.
- Hak akses berdasarkan role.
- Status aktif akun.
- Penggantian kata sandi awal dosen.

### 4.3 Document Service

Mengelola:
- Upload dokumen.
- Informasi dokumen.
- Metadata dokumen.
- Kepemilikan dokumen.
- Daftar pengajuan mahasiswa.
- Daftar dokumen yang diproses.
- Penyimpanan berkas sumber dan berkas hasil.

### 4.4 Signing Service

Mengelola:
- Permintaan tanda tangan.
- Daftar permintaan masuk dosen.
- Persetujuan permintaan.
- Penolakan permintaan.
- Alasan penolakan opsional.
- Penempatan tanda tangan.
- Status penandatanganan.
- Pencabutan tanda tangan.

### 4.5 QR & PDF Service

Mengelola:
- Pembuatan token acak.
- Pembuatan QR Code.
- Konversi dokumen menjadi PDF.
- Penempatan gambar tanda tangan.
- Penempatan QR Code.
- Pemrosesan hasil dokumen.
- Ekspor dokumen ke format yang didukung.

### 4.6 Verification Service

Mengelola:
- Verifikasi token QR Code.
- Pengambilan informasi dokumen.
- Pemeriksaan status tanda tangan.
- Pemeriksaan hash SHA-256.
- Fitur Cek Keaslian File.
- Informasi dokumen yang dicabut atau tidak valid.

---

## 5. ROLE DAN HAK AKSES

SIGMA memiliki tiga role utama.

### 5.1 Mahasiswa

Mahasiswa merupakan pengguna yang mengajukan dokumen kepada dosen tujuan.

Hak akses:
- Registrasi akun secara publik.
- Login dan logout.
- Melihat dashboard mahasiswa.
- Melihat daftar dosen yang tersedia.
- Mengajukan dokumen kepada satu dosen tujuan.
- Mengisi informasi dokumen.
- Memantau status pengajuan.
- Melihat alasan penolakan apabila permintaan ditolak.
- Mengunduh dokumen hasil yang telah ditandatangani.
- Mengelola informasi profil sesuai ketentuan sistem.

Mahasiswa tidak diperbolehkan:
- Menandatangani dokumen.
- Membuat akun dosen atau admin.
- Mengakses fitur administrasi.
- Melihat dokumen milik mahasiswa lain.

### 5.2 Dosen

Dosen merupakan penanda tangan dokumen yang akunnya dibuat oleh admin.

Hak akses:
- Login.
- Mengganti kata sandi awal pada login pertama.
- Melihat dashboard dosen.
- Melihat permintaan tanda tangan yang ditujukan kepadanya.
- Melihat detail pengajuan.
- Menerima permintaan.
- Menolak permintaan dengan alasan opsional.
- Melihat dan memproses dokumen yang disetujui.
- Menentukan posisi tanda tangan.
- Menentukan posisi QR Code.
- Menandatangani dokumen.
- Melihat daftar dokumen yang telah ditandatangani.
- Mengunduh dokumen hasil.
- Melihat QR Code.
- Mencabut tanda tangan yang sudah diberikan.
- Mengelola profil.

Dosen tidak diperbolehkan:
- Menandatangani permintaan yang ditujukan kepada dosen lain.
- Membuat akun admin.
- Mengakses fitur administrasi.
- Mengubah role pengguna.

### 5.3 Admin

Admin bertanggung jawab atas pengelolaan akun pengguna.

Hak akses:
- Login.
- Melihat dashboard admin.
- Melihat daftar pengguna.
- Membuat akun dosen.
- Mengubah role mahasiswa menjadi dosen sesuai kebutuhan.
- Mengubah informasi akun yang diizinkan.
- Menonaktifkan akun pengguna.
- Mengaktifkan kembali akun pengguna.
- Melihat seluruh dokumen dalam sistem.

Admin tidak diperbolehkan:
- Menandatangani dokumen.
- Mengubah isi dokumen.
- Mengubah atau menonaktifkan akun admin miliknya sendiri.

Akun admin pertama dibuat melalui seed script.

---

## 6. ALUR UTAMA SISTEM

### 6.1 Alur Pengajuan Dokumen Mahasiswa

1. Mahasiswa melakukan login.
2. Mahasiswa membuka menu Ajukan Surat.
3. Sistem menampilkan daftar dosen yang tersedia.
4. Mahasiswa memilih satu dosen tujuan.
5. Mahasiswa mengunggah dokumen.
6. Mahasiswa mengisi informasi dokumen.
7. Sistem memvalidasi format dan ukuran dokumen.
8. Mahasiswa mengirim pengajuan.
9. Sistem menyimpan pengajuan dengan status Menunggu.
10. Pengajuan muncul pada dashboard mahasiswa dan daftar permintaan dosen tujuan.

### 6.2 Alur Penerimaan atau Penolakan Dosen

1. Dosen melakukan login.
2. Dosen membuka menu Permintaan Masuk.
3. Dosen memilih pengajuan.
4. Dosen memeriksa informasi dan dokumen.
5. Dosen dapat menerima atau menolak permintaan.

Jika ditolak:
- Dosen dapat memberikan alasan penolakan.
- Status pengajuan berubah menjadi Ditolak.
- Alasan penolakan dapat dilihat mahasiswa.

Jika diterima:
- Dokumen masuk ke proses penandatanganan.
- Dosen diarahkan ke halaman Tanda Tangani Dokumen.

### 6.3 Alur Penandatanganan

1. Dosen membuka dokumen yang telah diterima.
2. Sistem menampilkan preview dokumen.
3. Dosen menentukan halaman dan posisi tanda tangan.
4. Dosen menentukan posisi QR Code.
5. Dosen melakukan konfirmasi penandatanganan.
6. Sistem memproses dokumen.
7. Sistem membuat token verifikasi acak.
8. Sistem membuat QR Code yang berisi tautan verifikasi dengan token tersebut.
9. Sistem menempelkan gambar tanda tangan dan QR Code pada dokumen.
10. Sistem menghasilkan berkas akhir.
11. Sistem menghitung hash SHA-256 setiap berkas hasil yang disimpan.
12. Sistem menyimpan data penandatanganan, token, dan hash.
13. Status pengajuan berubah menjadi Ditandatangani.

### 6.4 Alur Verifikasi Publik

1. Pemeriksa memindai QR Code.
2. Sistem membuka halaman verifikasi publik.
3. Sistem membaca token dari URL.
4. Verification Service mencari data berdasarkan token.
5. Sistem menampilkan informasi dokumen dan status tanda tangan.

Halaman verifikasi dapat dibuka tanpa login.

### 6.5 Alur Pencabutan Tanda Tangan

1. Dosen membuka daftar dokumen yang telah ditandatangani.
2. Dosen memilih dokumen.
3. Dosen memilih tindakan Cabut Tanda Tangan.
4. Sistem meminta konfirmasi.
5. Sistem mengubah status tanda tangan menjadi Dicabut.
6. Status pencabutan bersifat permanen.
7. Halaman verifikasi publik menampilkan status Dicabut.

Dokumen yang telah dicabut tidak boleh kembali berstatus Valid melalui perubahan status biasa.

---

## 7. STATUS DOKUMEN

Gunakan status sesuai rancangan proposal.

| Status | Keterangan |
|---|---|
| Menunggu | Pengajuan telah dikirim dan menunggu keputusan dosen. |
| Ditandatangani | Dokumen telah berhasil ditandatangani. |
| Ditolak | Dosen menolak permintaan tanda tangan. |
| Dicabut | Tanda tangan yang sebelumnya diberikan telah dicabut. |

### Status verifikasi publik

| Status | Keterangan |
|---|---|
| Valid | Token dikenal, tanda tangan masih berlaku, dan dokumen sesuai dengan data hash yang tersimpan. |
| Dicabut | Token dikenal, tetapi tanda tangan telah dicabut oleh dosen. |
| Tidak Valid | Token tidak dikenal atau pemeriksaan dokumen tidak sesuai. |

Jangan menyamakan status pengajuan dengan status verifikasi. Keduanya memiliki fungsi yang berbeda.

---

## 8. MEKANISME QR CODE DAN SHA-256

Bagian ini merupakan inti dari SIGMA.

### 8.1 QR Code

QR Code digunakan sebagai media akses menuju halaman verifikasi publik.

QR Code tidak menyimpan seluruh informasi dokumen. QR Code hanya berisi URL yang membawa token acak.

Contoh bentuk URL:

```text
https://domain-sigma.com/verify/TOKEN_ACAK
```

Ketentuan:
- Token dibuat ketika proses penandatanganan berhasil.
- Token harus memiliki nilai acak dan tidak mudah ditebak.
- Token disimpan pada database.
- Token digunakan untuk mengambil informasi dokumen di server.
- QR Code yang disalin ke dokumen lain tetap mengarah ke data dokumen asal.

### 8.2 SHA-256

SHA-256 digunakan untuk memeriksa integritas berkas hasil.

Alur:
1. Sistem menghasilkan dokumen yang telah ditandatangani.
2. Sistem menghitung hash SHA-256 dari berkas hasil.
3. Hash disimpan di server.
4. Pemeriksa mengunggah dokumen melalui fitur Cek Keaslian File.
5. Sistem menghitung hash dari dokumen yang diunggah.
6. Sistem membandingkan hash tersebut dengan hash yang tersimpan.

Hasil:
- Hash cocok: berkas sama dengan berkas hasil yang tersimpan.
- Hash tidak cocok: berkas berbeda dari berkas hasil yang tersimpan.

**Penting:** Jangan menghitung hash dari gambar tanda tangan atau QR Code secara terpisah. Hash digunakan untuk membandingkan berkas hasil secara keseluruhan.

### 8.3 Perbedaan QR Code dan SHA-256

| Komponen | Fungsi |
|---|---|
| QR Code | Mengarahkan pemeriksa ke halaman verifikasi. |
| Token | Mengidentifikasi data penandatanganan pada server. |
| SHA-256 | Memeriksa kesamaan dan integritas berkas. |

QR Code dan SHA-256 tidak membuktikan identitas hukum orang yang menandatangani dokumen.

SIGMA juga tidak menggunakan sertifikat elektronik PSrE dan bukan pengganti tanda tangan elektronik tersertifikasi.

---

## 9. FORMAT DAN BATASAN DOKUMEN

### Format dokumen yang didukung

| Jenis | Format |
|---|---|
| PDF | `.pdf` |
| Word | `.doc`, `.docx` |
| Excel | `.xls`, `.xlsx` |
| PowerPoint | `.ppt`, `.pptx` |
| Gambar | `.png`, `.jpg`, `.jpeg` |

### Batasan upload

- Ukuran maksimal dokumen: 10 MB.
- Jumlah halaman maksimal: 30 halaman.
- Ukuran gambar tanda tangan: maksimal 2 MB.
- Format gambar tanda tangan: PNG atau JPG.

### Ketentuan pemrosesan

- Dokumen selain PDF harus dikonversi ke PDF sebelum ditandatangani.
- Konversi Word, Excel, dan PowerPoint menggunakan LibreOffice.
- Dokumen hasil dapat diunduh dalam format PDF, gambar, Word, dan ZIP sesuai hasil pemrosesan yang tersedia.
- Jangan mengubah berkas sumber secara langsung tanpa menyimpan salinan yang diperlukan untuk proses verifikasi.

---

## 10. HALAMAN DAN MENU APLIKASI

Implementasikan halaman berdasarkan 16 wireframe dalam proposal.

### A. Halaman Publik

1. Landing Page
   - Informasi singkat SIGMA.
   - Penjelasan fungsi sistem.
   - Tombol masuk dan daftar.
   - Akses ke informasi verifikasi.

2. Halaman Masuk dan Daftar
   - Login pengguna.
   - Registrasi mahasiswa.
   - Validasi input.
   - Tidak menyediakan registrasi publik untuk dosen atau admin.

3. Halaman Verifikasi Publik
   - Informasi dokumen.
   - Informasi penanda tangan.
   - Status verifikasi.
   - Tombol Cek Keaslian File.

### B. Halaman Mahasiswa

4. Dashboard Mahasiswa
   - Ringkasan pengajuan.
   - Jumlah pengajuan menunggu.
   - Jumlah dokumen ditandatangani.
   - Jumlah pengajuan ditolak.
   - Ringkasan status pengajuan.

5. Ajukan Surat
   - Pilihan dosen tujuan.
   - Upload dokumen.
   - Form informasi dokumen.
   - Validasi file.
   - Tombol kirim pengajuan.

6. Pengajuan Saya
   - Daftar dokumen yang diajukan.
   - Status pengajuan.
   - Informasi dosen tujuan.
   - Alasan penolakan.
   - Akses unduh hasil jika tersedia.

### C. Halaman Dosen

7. Ganti Kata Sandi Pertama
   - Wajib ditampilkan pada login pertama.
   - Dosen harus mengganti kata sandi awal sebelum mengakses dashboard.

8. Dashboard Dosen
   - Ringkasan permintaan masuk.
   - Jumlah dokumen menunggu.
   - Jumlah dokumen ditandatangani.
   - Jumlah dokumen ditolak.

9. Permintaan Masuk
   - Daftar pengajuan yang ditujukan kepada dosen.
   - Detail dokumen.
   - Tombol terima.
   - Tombol tolak.

10. Dialog Tolak Permintaan
    - Alasan penolakan opsional.
    - Konfirmasi penolakan.

11. Tanda Tangani Dokumen
    - Preview dokumen.
    - Pemilihan halaman.
    - Pengaturan posisi tanda tangan.
    - Pengaturan posisi QR Code.
    - Konfirmasi penandatanganan.

12. Daftar Dokumen
    - Daftar dokumen yang telah diproses.
    - Status dokumen.
    - Informasi tanda tangan.
    - Aksi unduh hasil.
    - Aksi melihat QR Code.
    - Aksi cabut tanda tangan.

13. Profil Dosen
    - Informasi nama.
    - Gelar.
    - Jabatan.
    - Email.
    - Informasi profil lainnya sesuai kebutuhan.

### D. Halaman Admin

14. Dashboard Admin
    - Ringkasan pengguna.
    - Jumlah mahasiswa.
    - Jumlah dosen.
    - Jumlah dokumen.
    - Jumlah akun aktif dan nonaktif.

15. Kelola Pengguna
    - Daftar pengguna.
    - Pencarian pengguna.
    - Membuat akun dosen.
    - Mengubah role.
    - Mengaktifkan atau menonaktifkan akun.
    - Dialog pembuatan akun dosen.
    - Dialog perubahan role.

16. Semua Dokumen
    - Melihat daftar seluruh dokumen.
    - Melihat informasi dokumen.
    - Melihat status dokumen.
    - Admin hanya memiliki akses melihat, bukan mengubah atau menandatangani dokumen.

Halaman verifikasi publik juga harus mendukung tiga keadaan: Valid, Dicabut, dan Tidak Valid.

**Catatan desain:** Panel Aktivitas Terbaru, audit log, notifikasi email, dan notifikasi dalam aplikasi tidak termasuk ruang lingkup penelitian. Jangan menambahkannya sebagai fitur utama.

---

## 11. DATABASE DAN KEBUTUHAN DATA

Periksa seluruh skema database lama sebelum melakukan migrasi.

Database perlu mendukung entitas berikut:

### Users
Menyimpan:
- ID pengguna.
- Nama lengkap.
- Email.
- Password hash.
- Role.
- Gelar.
- Jabatan.
- Path gambar tanda tangan dosen.
- Status aktif akun.
- Status wajib mengganti kata sandi.
- Timestamp.

### Documents
Menyimpan:
- ID dokumen.
- ID mahasiswa pemilik.
- ID dosen tujuan.
- Nama dokumen.
- Jenis dokumen.
- Informasi tambahan.
- Path berkas sumber.
- Path berkas hasil.
- Status pengajuan.
- Timestamp.

### Signing Requests
Menyimpan:
- ID permintaan.
- ID dokumen.
- ID mahasiswa.
- ID dosen tujuan.
- Status permintaan.
- Alasan penolakan.
- Timestamp pengajuan dan pemrosesan.

### Signatures
Menyimpan:
- ID penandatanganan.
- ID dokumen.
- ID dosen.
- Path gambar tanda tangan.
- Posisi tanda tangan.
- Halaman tanda tangan.
- Token verifikasi.
- Status tanda tangan.
- Waktu penandatanganan.
- Waktu pencabutan jika ada.

### Verification Records
Menyimpan:
- ID verifikasi.
- ID penandatanganan.
- Token.
- Hash SHA-256 berkas hasil.
- Format berkas.
- Path berkas hasil.
- Timestamp.

Struktur di atas merupakan kebutuhan konseptual. Sesuaikan nama tabel, relasi, dan pembagian database dengan arsitektur yang sudah ada. Hindari membuat data yang sama berulang kali tanpa kebutuhan.

---

## 12. KEAMANAN DAN VALIDASI

Implementasikan aturan berikut:

### Autentikasi
- Password disimpan dalam bentuk hash, bukan teks biasa.
- Gunakan JWT untuk autentikasi.
- Validasi token pada endpoint yang membutuhkan login.
- Pastikan token memiliki masa berlaku sesuai konfigurasi.

### Otorisasi
- Validasi role di backend, bukan hanya menyembunyikan menu di frontend.
- Mahasiswa hanya mengakses dokumen miliknya.
- Dosen hanya memproses pengajuan yang ditujukan kepadanya.
- Admin tidak boleh mengakses fungsi penandatanganan.
- Pengguna nonaktif tidak boleh melakukan autentikasi atau mengakses layanan terlindungi.

### Validasi Dokumen
- Validasi ekstensi dan tipe berkas.
- Validasi ukuran maksimal 10 MB.
- Validasi jumlah halaman maksimal 30.
- Validasi gambar tanda tangan maksimal 2 MB.
- Batasi format file sesuai proposal.
- Pastikan file tidak dapat diakses secara sembarangan oleh pengguna lain.

### Integritas
- Gunakan SHA-256 untuk setiap berkas hasil yang perlu diverifikasi.
- Simpan hash pada server.
- Jangan mengubah hash lama ketika dokumen telah ditandatangani.
- Pencabutan tanda tangan tidak boleh menghapus riwayat status sebelumnya yang diperlukan untuk verifikasi.
- Token yang tidak dikenal harus menghasilkan status Tidak Valid.

---

## 13. FITUR YANG TIDAK TERMASUK RUANG LINGKUP

Jangan memperluas proyek di luar batasan penelitian tanpa persetujuan.

Fitur yang tidak termasuk:

- Banyak penanda tangan untuk satu dokumen.
- Notifikasi email.
- Notifikasi dalam aplikasi.
- Panel Aktivitas Terbaru.
- Audit log.
- Rate limiting.
- Aplikasi mobile.
- Tanda tangan elektronik tersertifikasi.
- Integrasi PSrE.
- Pemeriksaan biometrik.
- Pembuktian identitas hukum penanda tangan.
- Pengujian beban.
- Penetration testing.
- Pengujian usability.

Pengajuan hanya untuk satu dokumen dan satu dosen tujuan.

---

## 14. TAHAPAN PENGEMBANGAN

Pengembangan mengikuti metode Prototype dalam proposal penelitian.

### Tahap 1 — Communication

- Pelajari proyek lama.
- Identifikasi fitur yang tersedia.
- Identifikasi masalah implementasi.
- Cocokkan sistem lama dengan kebutuhan proposal.
- Catat bagian yang perlu diperbaiki.

**Output:** daftar kebutuhan dan gap analysis.

### Tahap 2 — Quick Plan

- Tentukan prioritas refactoring.
- Tetapkan tiga role.
- Periksa arsitektur lima microservice.
- Tentukan pembagian pekerjaan.
- Siapkan skenario pengujian.

**Output:** rencana pengembangan.

### Tahap 3 — Modeling Quick Design

- Sesuaikan UI dengan 16 wireframe proposal.
- Rancang ulang alur mahasiswa.
- Rancang ulang alur dosen.
- Rancang dashboard admin.
- Sesuaikan struktur database.
- Rancang mekanisme token dan SHA-256.

**Output:** UI dan rancangan sistem yang sesuai proposal.

### Tahap 4 — Construction of Prototype

Kerjakan secara bertahap:

1. Refactoring UI dan navigasi.
2. Implementasi role dan hak akses.
3. Penyesuaian database.
4. Implementasi pengajuan dokumen.
5. Implementasi permintaan masuk dosen.
6. Implementasi penerimaan dan penolakan.
7. Implementasi penandatanganan.
8. Implementasi QR Code dan token.
9. Implementasi SHA-256.
10. Implementasi verifikasi publik.
11. Implementasi pencabutan tanda tangan.
12. Implementasi fitur admin.
13. Integrasi seluruh layanan.

**Output:** prototipe SIGMA yang dapat dijalankan secara lokal.

### Tahap 5 — Deployment, Delivery & Feedback

- Jalankan aplikasi secara lokal.
- Uji setiap fitur.
- Jalankan Black Box Testing.
- Catat hasil pengujian.
- Perbaiki kesalahan.
- Ulangi pengujian setelah perbaikan.

**Output:** prototipe yang telah diuji dan dokumentasi hasil pengujian.

---

## 15. SKENARIO BLACK BOX TESTING

Pengujian harus mencakup fungsi utama dan skenario penyalahgunaan.

### A. Pengujian Fungsional

| Kode | Skenario |
|---|---|
| TC-01 | Registrasi mahasiswa |
| TC-02 | Login mahasiswa |
| TC-03 | Pembuatan akun dosen oleh admin |
| TC-04 | Penonaktifan akun pengguna |
| TC-05 | Pengajuan dokumen kepada dosen |
| TC-06 | Pemantauan status pengajuan |
| TC-07 | Upload dokumen sesuai format |
| TC-08 | Validasi ukuran dan jumlah halaman |
| TC-09 | Penerimaan permintaan dosen |
| TC-10 | Penolakan permintaan dosen |
| TC-11 | Penempatan tanda tangan dan QR Code |
| TC-12 | Generate dokumen hasil |
| TC-13 | Unduh PDF, gambar, Word, dan ZIP |
| TC-14 | Verifikasi melalui QR Code |
| TC-15 | Cek Keaslian File |
| TC-16 | Pencabutan tanda tangan |

### B. Pengujian Penyalahgunaan

| Kode | Skenario | Hasil yang diharapkan |
|---|---|---|
| TC-17 | Berkas hasil diubah | Hash tidak cocok |
| TC-18 | QR Code disalin ke dokumen lain | QR tetap menampilkan data dokumen asal |
| TC-19 | Tanda tangan dicabut | Status menjadi Dicabut |
| TC-20 | Token tidak dikenal | Status Tidak Valid |
| TC-21 | Pengguna mengakses dokumen bukan miliknya | Akses ditolak |
| TC-22 | Dosen bukan tujuan mencoba menandatangani | Akses ditolak |
| TC-23 | Registrasi publik dengan role dosen | Ditolak |
| TC-24 | Registrasi publik dengan role admin | Ditolak |
| TC-25 | Mahasiswa mengakses fitur penandatanganan | Akses ditolak |
| TC-26 | Mahasiswa mengakses fitur admin | Akses ditolak |
| TC-27 | Dosen mengakses fitur admin | Akses ditolak |

Pengujian dilakukan melalui antarmuka aplikasi dan/atau Postman.

Keberhasilan pengujian penyalahgunaan berarti sistem berhasil menolak atau mendeteksi tindakan yang tidak diperbolehkan.

---

## 16. ATURAN UI/UX

Tampilan aplikasi harus terlihat profesional, konsisten, dan mudah digunakan.

### Prinsip desain

- Gunakan desain modern dan minimalis.
- Utamakan keterbacaan informasi.
- Gunakan layout dashboard yang konsisten.
- Gunakan sidebar untuk navigasi halaman pengguna.
- Gunakan card untuk ringkasan informasi.
- Gunakan tabel untuk daftar dokumen dan pengguna.
- Gunakan dialog untuk konfirmasi tindakan.
- Gunakan badge untuk status dokumen.
- Pastikan tampilan responsif.
- Gunakan komponen yang dapat digunakan kembali.

### Konsistensi antarmuka

- Setiap role memiliki dashboard dan menu sesuai hak akses.
- Sidebar mahasiswa, dosen, dan admin tidak boleh sama persis.
- Status Menunggu, Ditandatangani, Ditolak, dan Dicabut harus mudah dibedakan.
- Halaman verifikasi publik harus sederhana dan dapat diakses tanpa login.
- Preview dokumen harus mudah digunakan saat menentukan posisi tanda tangan.

Jangan mengubah keseluruhan desain tanpa terlebih dahulu membandingkannya dengan wireframe proposal.

---

## 17. ATURAN PENTING UNTUK AI CODING AGENT

Ketika mengerjakan proyek ini, ikuti ketentuan berikut.

### Sebelum coding

- Baca struktur proyek.
- Periksa file yang berkaitan dengan fitur.
- Periksa database dan API.
- Identifikasi dependency.
- Pahami alur kode yang sudah tersedia.

### Saat coding

- Gunakan komponen yang sudah ada jika masih relevan.
- Hindari duplikasi fungsi.
- Gunakan penamaan yang konsisten.
- Pisahkan tanggung jawab setiap service.
- Pastikan validasi berjalan di backend.
- Pastikan frontend terhubung dengan API yang benar.
- Jangan membuat data dummy sebagai pengganti integrasi backend.
- Jangan menghapus fungsi lama tanpa alasan yang jelas.

### Setelah coding

- Jalankan aplikasi.
- Periksa error frontend dan backend.
- Periksa komunikasi antarservice.
- Periksa database.
- Uji fungsi yang berubah.
- Pastikan fitur lama yang masih dibutuhkan tetap berjalan.
- Catat file yang diubah dan alasan perubahannya.

### Cara bekerja

Kerjakan satu bagian sampai selesai sebelum berpindah ke bagian lain.

Jangan langsung mengubah seluruh frontend dan backend dalam satu proses besar.

Jika menemukan konflik antara implementasi lama dan proposal:
1. Identifikasi konflik.
2. Jelaskan dampaknya.
3. Tentukan perubahan yang diperlukan.
4. Pertahankan data dan fitur yang masih relevan.
5. Lakukan migrasi secara aman.
6. Uji kembali fitur terkait.

---

## 18. KONFIGURASI DAN MENJALANKAN PROYEK

Sebelum menjalankan aplikasi, periksa struktur folder dan `package.json` pada setiap service.

### Persyaratan lingkungan

- Node.js.
- npm.
- PostgreSQL.
- LibreOffice.
- Browser modern.

### Instalasi dependency

Jalankan instalasi pada folder frontend dan setiap service yang memiliki `package.json`.

Contoh:

```bash
cd frontend
npm install
```

Lakukan hal serupa pada folder API Gateway dan microservice sesuai struktur proyek.

### Konfigurasi environment

Siapkan file `.env` berdasarkan kebutuhan setiap service.

Contoh variabel konfigurasi:

```env
NODE_ENV=development
PORT=5000

DATABASE_URL=postgresql://user:password@localhost:5432/sigma_db

JWT_SECRET=your_secret_key

FRONTEND_URL=http://localhost:5173
```

Nama variabel dan port harus mengikuti konfigurasi aktual masing-masing service.

Jangan memasukkan file `.env` yang berisi kredensial asli ke GitHub.

### Database

1. Pastikan PostgreSQL berjalan.
2. Buat database sesuai konfigurasi service.
3. Jalankan migration atau schema yang tersedia.
4. Jalankan seed script untuk membuat akun admin pertama.
5. Pastikan koneksi setiap service berhasil.

### Menjalankan aplikasi

Jalankan setiap service menggunakan script yang tersedia di `package.json`.

Contoh:

```bash
npm run dev
```

Perintah aktual dapat berbeda pada setiap folder.

**Catatan:** Pengujian penelitian dilakukan secara lokal menggunakan localhost tanpa Docker. Jangan menjadikan Docker sebagai persyaratan untuk menjalankan prototipe penelitian.

---

## 19. KRITERIA KEBERHASILAN PROYEK

SIGMA dinyatakan sesuai dengan target penelitian apabila:

- Mahasiswa dapat melakukan registrasi dan login.
- Admin dapat membuat akun dosen.
- Dosen wajib mengganti kata sandi awal.
- Mahasiswa dapat mengajukan dokumen kepada satu dosen tujuan.
- Dosen dapat menerima atau menolak pengajuan.
- Dosen dapat menempatkan tanda tangan dan QR Code.
- Sistem dapat menghasilkan dokumen dalam format yang ditentukan.
- Sistem dapat membuat token QR Code.
- Sistem dapat menyimpan hash SHA-256 berkas hasil.
- Pemeriksa dapat memverifikasi dokumen tanpa login.
- Sistem dapat mendeteksi perubahan berkas.
- Sistem dapat mendeteksi token yang tidak dikenal.
- Dosen dapat mencabut tanda tangan.
- Status Dicabut tetap ditampilkan pada verifikasi publik.
- Hak akses setiap role berjalan sesuai ketentuan.
- Skenario Black Box Testing dapat dijalankan dan didokumentasikan.

---

## 20. IDENTITAS PENELITIAN

**Judul Penelitian:**

Rancang Bangun Sistem Verifikasi Status Tanda Tangan dan Integritas Dokumen Akademik Berbasis QR Code dan Hash SHA-256.

**Nama Peneliti:**
- Juwita Sara Safitri
- Khaerul Akbar

**Program Studi:** Teknik Informatika  
**Fakultas:** Teknik dan Ilmu Komputer  
**Universitas:** Universitas Nahdlatul Ulama Indonesia  
**Tahun:** 2026

---

## PENUTUP

SIGMA dikembangkan sebagai sistem pengajuan, penandatanganan, dan verifikasi dokumen akademik berbasis QR Code dan SHA-256 dengan arsitektur microservice.

Fokus utama pengembangan adalah memastikan seluruh proses berjalan sesuai proposal penelitian, mulai dari pengajuan oleh mahasiswa, pemrosesan oleh dosen, pengelolaan akun oleh admin, hingga pemeriksaan status tanda tangan dan integritas dokumen oleh pihak luar.

**Gunakan proyek lama sebagai fondasi, proposal sebagai acuan, dan wireframe sebagai pedoman antarmuka. Jangan membangun ulang sistem dari nol tanpa alasan teknis yang jelas.**