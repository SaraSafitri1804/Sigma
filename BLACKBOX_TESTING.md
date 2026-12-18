# Dokumentasi Pengujian Black Box — SIGMA

Pengujian dijalankan terhadap seluruh 6 microservice backend (`gateway`, `auth-service`, `document-service`, `signing-service`, `qrpdf-service`, `verification-service`) yang terhubung ke PostgreSQL lokal (`auth_db`, `document_db`, `signing_db`), serta build produksi frontend (`vite build`) dan pemeriksaan proxy API Vite → Gateway.

> **Catatan cakupan lingkungan:**
> - **LibreOffice** tidak terpasang pada mesin pengujian lokal, sehingga konversi dokumen Office (`.doc`, `.docx`, `.xls`, `.xlsx`, `.ppt`, `.pptx`) tidak diuji secara langsung; unggah PDF dan gambar PNG/JPG serta ekspor PDF, PNG, Word (`.docx`), dan ZIP berjalan dan diuji penuh.
> - **Uji antarmuka browser interaktif (Chrome DevTools)** terblokir karena Chrome remote debugging (`DevToolsActivePort`) belum aktif pada lingkungan lokal; keterhubungan Vite (`http://localhost:5173`) dan proxy `/api/verify/...` ke Gateway diverifikasi melalui HTTP serta seluruh halaman frontend lulus `vite build`.

---

## A. Pengujian Fungsional

| Kode | Skenario | Endpoint / Mekanisme Uji | Hasil Aktual | Status |
|---|---|---|---|---|
| TC-01 | Registrasi mahasiswa | `POST /api/auth/register` (form-data) | HTTP `201`, role otomatis `mahasiswa`, JWT dikembalikan | Lulus |
| TC-02 | Login mahasiswa | `POST /api/auth/login` | HTTP `200`, JWT & profil mahasiswa dikembalikan | Lulus |
| TC-03 | Pembuatan akun dosen oleh admin & ganti sandi awal | `POST /api/auth/admin/users`, `GET /api/signatures` sebelum & sesudah `POST /api/auth/change-password` | Akun `dosen` dibuat dengan `must_change_password: true`; endpoint terlindungi menolak `403` sebelum ganti sandi dan terbuka (`200`) setelah ganti sandi | Lulus |
| TC-04 | Penonaktifan & pengaktifan ulang akun pengguna | `PATCH /api/auth/admin/users/:id/status` | Saat `is_active: false`, login dan JWT aktif ditolak Gateway (`403`); saat `true`, akses pulih | Lulus |
| TC-05 | Pengajuan dokumen kepada dosen | `POST /api/documents/submissions` | HTTP `201`, status awal `pending`, permintaan muncul di `GET /api/signatures/requests/incoming` dosen tujuan | Lulus |
| TC-06 | Pemantauan status pengajuan | `GET /api/documents/submissions` | Status terbarui ke `signed` (`signature_id` terisi) dan `rejected` beserta `rejection_reason` | Lulus |
| TC-07 | Upload dokumen sesuai format | `POST /api/documents/submissions` dengan `.pdf` dan `.png` | PDF dan PNG diterima (`201`) dan dikonversi menjadi PDF + pratinjau PNG | Lulus |
| TC-08 | Validasi format, ukuran, dan jumlah halaman | Upload `.txt`, file > 10 MB, PDF 31 halaman, serta gambar tanda tangan palsu | Format tak didukung & > 10 MB ditolak (`400`); PDF 31 halaman ditolak (`422`); gambar tanda tangan tidak valid ditolak (`400`) | Lulus |
| TC-09 | Penerimaan permintaan dosen | `POST /api/signatures/requests/:id/approve` | HTTP `200`, status permintaan berubah menjadi `approved` | Lulus |
| TC-10 | Penolakan permintaan dosen | `POST /api/signatures/requests/:id/reject` dengan `reason` | HTTP `200`, status menjadi `rejected`, alasan tersimpan, dan penandatanganan ulang ditolak (`409`) | Lulus |
| TC-11 | Penempatan tanda tangan dan QR Code | `POST /api/auth/me/signature`, `GET /api/documents/:id/preview/1`, `POST /api/signatures` | Gambar tanda tangan tersimpan, pratinjau PNG halaman 1 berhasil, tanda tangan + QR ditempel pada koordinat yang dipilih | Lulus |
| TC-12 | Generate dokumen hasil | `POST /api/signatures` + `qrpdf-service` | Token acak 96-bit (`sigma-...`, 24 hex) dibuat; PDF 2 halaman (dokumen + halaman *Description of The Signed Document*) & seluruh berkas hasil tersimpan dengan hash SHA-256 | Lulus |
| TC-13 | Unduh PDF, gambar, Word, dan ZIP | `GET /api/signatures/:id/download?format=pdf\|png\|docx\|zip` | Seluruh format (`%PDF`, PNG, DOCX `PK`, ZIP `PK`) berhasil diunduh (`200`) oleh penanda tangan, pengaju, dan admin | Lulus |
| TC-14 | Verifikasi melalui QR Code | `GET /api/verify/:token` (tanpa login) | HTTP `200`, status `valid`, metadata dokumen lengkap, `sha256_pdf` cocok dengan PDF hasil unduhan | Lulus |
| TC-15 | Cek Keaslian File | `POST /api/verify/:token/check-file` untuk berkas PDF, PNG, DOCX, dan ZIP hasil | HTTP `200`, `authentic: true`, `status: valid`, dan `matched_format` sesuai format masing-masing | Lulus |
| TC-16 | Pencabutan tanda tangan | `POST /api/signatures/:id/revoke` | HTTP `200`, status menjadi `revoked` beserta `revoke_reason`; pencabutan ulang ditolak (`409`) | Lulus |

---

## B. Pengujian Penyalahgunaan & Kontrol Akses

| Kode | Skenario | Hasil yang Diharapkan | Hasil Aktual | Status |
|---|---|---|---|---|
| TC-17 | Berkas hasil diubah (1 byte) atau berkas sumber sebelum ditandatangani | Hash tidak cocok (`authentic: false`) | `POST /api/verify/:token/check-file` mengembalikan `authentic: false` untuk keduanya | Lulus |
| TC-18 | QR Code / token digunakan untuk memeriksa dokumen lain | Tetap menampilkan data dokumen asal & menolak dokumen lain | `GET /api/verify/:token` menampilkan metadata dokumen asal; berkas berbeda ditolak (`authentic: false`) | Lulus |
| TC-19 | Tanda tangan dicabut | Status verifikasi menjadi `Dicabut` | `GET /api/verify/:token` dan `check-file` mengembalikan `status: revoked` beserta `revoke_reason` | Lulus |
| TC-20 | Token tidak dikenal / tidak valid | Status `Tidak Valid` | `GET /api/verify/:token` dan `check-file` mengembalikan HTTP `404` dengan `status: invalid` dan `authentic: false` | Lulus |
| TC-21 | Pengguna mengakses dokumen bukan miliknya | Akses ditolak (`403`) | Mahasiswa lain ditolak (`403`) saat mengakses detail, pratinjau, maupun unduhan | Lulus |
| TC-22 | Dosen bukan tujuan mencoba menyetujui, menolak, atau menandatangani | Akses ditolak (`403`) | Dosen lain ditolak (`403`) pada `/approve`, `/reject`, dan `POST /api/signatures` | Lulus |
| TC-23 | Registrasi publik dengan role `dosen` | Ditolak (`403`) | `POST /api/auth/register` dengan `role: "dosen"` ditolak HTTP `403` | Lulus |
| TC-24 | Registrasi publik dengan role `admin` | Ditolak (`403`) | `POST /api/auth/register` dengan `role: "admin"` ditolak HTTP `403` | Lulus |
| TC-25 | Mahasiswa / Admin mengakses fitur penandatanganan | Akses ditolak (`403`) | Akses mahasiswa dan admin ke `/api/signatures*` ditolak HTTP `403` | Lulus |
| TC-26 | Mahasiswa mengakses fitur admin | Akses ditolak (`403`) | Akses mahasiswa ke `/api/auth/admin/*` dan `/api/documents/admin/all` ditolak HTTP `403` | Lulus |
| TC-27 | Dosen mengakses fitur admin (+ proteksi akun admin sendiri) | Akses ditolak (`403`) | Akses dosen ke endpoint admin ditolak (`403`); admin ditolak (`403`) saat mencoba menonaktifkan/mengubah peran dirinya sendiri | Lulus |

### Pemeriksaan Tambahan
- **Blokir rute internal di Gateway:** permintaan ke `/api/auth/internal/users/:id` dan `/api/auth//internal/users/:id` diblokir Gateway dengan HTTP `404`.
- **Deteksi kerusakan berkas di server:** ketika berkas `signed.pdf` di storage server dimodifikasi, `GET /api/verify/:token` otomatis mengembalikan `status: invalid` (serta `check-file` melaporkan `status: invalid`).
- **Build produksi Frontend:** `npm run build -w frontend` berhasil (`140` modul).
