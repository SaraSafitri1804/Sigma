# Dokumentasi Pengujian Black Box — SIGMA

Pengujian dijalankan terhadap seluruh 6 microservice backend (`gateway`, `auth-service`, `document-service`, `signing-service`, `qrpdf-service`, `verification-service`) menggunakan server terpadu (`server.js` dengan fallback `mock-pg.js` saat PostgreSQL lokal tidak tersambung), koleksi Postman (`postman/sigma.postman_collection.json`, **8 folder**), serta build produksi frontend (`vite build`, **151 modul**).

> **Catatan cakupan lingkungan:**
> - **LibreOffice** (`C:\Program Files\LibreOffice\program\soffice.exe`) terdeteksi di lingkungan Windows lokal dan telah diuji untuk konversi `.docx` dan `.xlsx` ke PDF. Pengujian `.pptx` otomatis belum dijalankan karena generator sampel CLI tidak mengekspor `.pptx`; uji manual dapat dilakukan melalui Postman (`Convert Document to PDF`).
> - **Uji visual & interaksi layar ponsel/browser** untuk fitur pemrosesan tanda tangan transparan (foto kertas putih & PNG transparan) dan gestur *drag/resize* blok tanda tangan perlu diverifikasi manual di browser setelah server dijalankan.

---

## A. Pengujian Fungsional

| Kode | Skenario | Endpoint / Mekanisme Uji | Hasil Aktual | Status |
|---|---|---|---|---|
| TC-01 | Registrasi mahasiswa | `POST /api/auth/register` | HTTP `201`, role otomatis `mahasiswa`, JWT dikembalikan | Lulus |
| TC-02 | Login mahasiswa, dosen, dan admin | `POST /api/auth/login` | HTTP `200`, JWT & profil dikembalikan | Lulus |
| TC-03 | Pembuatan akun dosen oleh admin & ganti sandi awal | `POST /api/auth/admin/users`, `POST /api/auth/change-password` | Akun `dosen` dibuat dengan `must_change_password: true`; rute terlindungi menolak `403` sebelum ganti sandi dan terbuka setelah ganti sandi | Lulus |
| TC-04 | Penonaktifan & pengaktifan ulang akun pengguna | `PATCH /api/auth/admin/users/:id/status` | Saat `is_active: false`, akses ditolak (`403`); saat `true`, akses pulih | Lulus |
| TC-05 | Perbarui profil & unggah foto profil | `PUT /api/auth/me`, `POST /api/auth/me/avatar` | HTTP `200`, kolom `identity_number`, `faculty`, `study_program`, `semester`, `whatsapp`, serta `has_avatar: true` tersimpan; foto tampil di topbar | Lulus |
| TC-06 | Kelola jabatan & fakultas oleh admin | `GET/POST /api/auth/admin/positions`, `GET/POST /api/auth/admin/faculties` | HTTP `200`/`201`, data jabatan & fakultas tersimpan dan tersedia untuk referensi | Lulus |
| TC-07 | Unggah dokumen langsung oleh dosen | `POST /api/documents` | HTTP `201`, PDF tersimpan tanpa error setelah perbaikan blok notifikasi | Lulus |
| TC-08 | Pengajuan surat umum dengan & tanpa berkas | `POST /api/documents/submissions` | HTTP `201` baik dengan berkas maupun tanpa berkas (lembar pengajuan PDF 1 halaman dibuat otomatis, pratinjau `200 image/png`) | Lulus |
| TC-09 | Konversi dokumen Office ke PDF (LibreOffice) | `POST /api/documents/convert` (`multipart/form-data`, maks. 15 MB) | Tanpa file / file kosong / `.txt` ditolak (`400`); `.docx` (`12701` bytes) & `.xlsx` (`33143` bytes) menghasilkan `200 application/pdf` (`%PDF-`) | Lulus |
| TC-10 | Pengajuan surat magang individu & kelompok | `POST /api/documents/internship-requests` | Individu `201` (`Menunggu Persetujuan`); kelompok valid `201` (anggota tersimpan); NIM duplikat ditolak (`400`) | Lulus |
| TC-11 | Proses, tolak, dan terbitkan surat magang oleh dosen | `PATCH .../status`, `POST .../generate-letter`, `POST /api/signatures` | Tolak tanpa alasan ditolak (`400`); `Diproses Dosen` (`200`); `generate-letter` menghasilkan `Surat Sedang Dibuat` (`200`); setelah ditandatangani otomatis berubah menjadi `Surat Telah Diterbitkan` | Lulus |
| TC-12 | Penempatan blok tanda tangan elektronik (`width` relatif) | `POST /api/signatures` (`page,x,y,width`) | Blok minimalis `180 × 80` (QR + `SCAN UNTUK VERIFIKASI` di kiri, tanda tangan & identitas di kanan) ditempel langsung di halaman asli tanpa halaman tambahan; `width: 0.1` ditolak (`400`); `width: 0.55` diterima (`201`) | Lulus |
| TC-13 | Pengiriman surat resmi langsung ke mahasiswa | `POST /api/documents/letters` | Pengiriman `Terkirim` tanpa tanda tangan ditolak (`400`); pengiriman dengan `signature_id` berhasil (`201`), masuk ke **Surat Masuk** & memicu notifikasi | Lulus |
| TC-14 | Pratinjau, status `Dibaca`, & unduh PDF surat resmi oleh mahasiswa | `GET /api/documents/letters/:id/pdf`, `PATCH .../status` | Mahasiswa dapat mengunduh (`200`, `authentic: true`), status berubah ke `Dibaca`, dan pratinjau PDF tampil *inline* di modal | Lulus |
| TC-15 | Kirim surat dengan lampiran & unduh lampiran | `POST /api/documents/letters` (`file`), `GET .../attachment` | Unggah lampiran PDF berhasil (`201`), unduh lampiran mengembalikan `200` | Lulus |
| TC-16 | Pusat notifikasi & tandai sudah dibaca | `GET /api/documents/notifications`, `POST .../read-all` | HTTP `200`, indikator belum dibaca & status baca tersimpan; klik item menandai dibaca & *scroll* ke bagian tujuan | Lulus |
| TC-17 | Verifikasi QR Code & Cek Keaslian File (SHA-256) | `GET /api/verify/:token`, `POST /api/verify/:token/check-file` | HTTP `200`, `status: valid`, nama penanda tangan sesuai akun, `authentic: true`, `matched_format: pdf` | Lulus |
| TC-18 | Pencabutan tanda tangan | `POST /api/signatures/:id/revoke` | HTTP `200`, status menjadi `revoked` beserta `revoke_reason`; pencabutan ulang ditolak (`409`) | Lulus |

---

## B. Pengujian Penyalahgunaan, Validasi & Kontrol Akses

| Kode | Skenario | Hasil yang Diharapkan | Hasil Aktual | Status |
|---|---|---|---|---|
| TC-19 | Berkas hasil diubah (1 byte) atau berkas sumber sebelum ditandatangani | Hash tidak cocok (`authentic: false`) | `POST /api/verify/:token/check-file` mengembalikan `authentic: false` | Lulus |
| TC-20 | Token tidak dikenal / tidak valid | Status `Tidak Valid` | `GET /api/verify/:token` mengembalikan HTTP `404` (`status: invalid`) | Lulus |
| TC-21 | Mahasiswa mencoba mengunggah gambar tanda tangan | Ditolak (`403`) | `POST /api/auth/me/signature` dengan JWT mahasiswa mengembalikan HTTP `403` | Lulus |
| TC-22 | Registrasi publik dengan role `dosen` atau `admin` | Ditolak (`403`) | Ditolak HTTP `403` | Lulus |
| TC-23 | Mahasiswa / Admin mengakses fitur penandatanganan | Ditolak (`403`) | Akses ke `/api/signatures*` ditolak HTTP `403` | Lulus |
| TC-24 | Mahasiswa / Dosen mengakses fitur admin | Ditolak (`403`) | Akses ke `/api/auth/admin/*` dan `/api/documents/admin/all` ditolak HTTP `403` | Lulus |
| TC-25 | Validasi `width` blok tanda tangan di luar rentang (`0.22–0.9`) | Ditolak (`400`) | `POST /api/signatures` dengan `width: 0.1` mengembalikan HTTP `400` | Lulus |
| TC-26 | Validasi anti-duplikasi QR pada PDF yang sudah distempel | Tidak menggandakan blok QR | Metadata `SIGMA-QR-STAMPED` mencegah penambahan blok kedua pada `renderSignedPdf` | Lulus |
| TC-27 | Build produksi Frontend setelah seluruh perubahan UI | Lulus tanpa error | `npm run build:frontend` berhasil (`vite build`, `151` modul dalam `3.54s`) | Lulus |
