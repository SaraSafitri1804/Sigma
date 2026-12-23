import { useEffect, useState } from 'react';
import Modal from './Modal';
import Icon from './Icon';
import { useToast } from './Toast';
import { useAuth } from '../context/AuthContext';
import { auth, lettersApi, referenceApi } from '../lib/api';
import { ACCEPT_DOC_ATTR, ALLOWED_DOC_EXTS, MAX_DOC_BYTES, extOf } from '../lib/constants';
import { fmtSize, fullName } from '../lib/format';

const LETTER_TYPES = [
  'Surat Pemberitahuan',
  'Surat Undangan',
  'Surat Tugas',
  'Surat Keterangan',
  'Surat Edaran Fakultas',
];

export default function LetterPreview({ onClose, onSent }) {
  const { user } = useAuth();
  const toast = useToast();
  const [destination, setDestination] = useState('mahasiswa');
  const [students, setStudents] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [recipientId, setRecipientId] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [letterType, setLetterType] = useState(LETTER_TYPES[0]);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('pending');
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');

  const field =
    'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';

  useEffect(() => {
    let active = true;
    Promise.all([
      auth.students().catch(() => []),
      referenceApi.faculties().catch(() => []),
    ])
      .then(([stu, fac]) => {
        if (!active) return;
        setStudents(Array.isArray(stu) ? stu : []);
        setFaculties(Array.isArray(fac) ? fac : []);
      })
      .catch((err) => {
        if (active) setLoadError(err.message || 'Gagal memuat daftar penerima');
      });
    return () => {
      active = false;
    };
  }, []);

  const options = destination === 'mahasiswa' ? students : faculties;

  function handleSelectRecipient(e) {
    const id = e.target.value;
    setRecipientId(id);
    if (!id) {
      setRecipientName('');
      return;
    }
    const found = options.find((item) => item.id === id);
    if (found) {
      setRecipientName(destination === 'mahasiswa' ? found.full_name : `${found.code} — ${found.name}`);
    }
  }

  function handlePickFile(picked) {
    if (!picked) return;
    const ext = extOf(picked.name);
    if (!ALLOWED_DOC_EXTS.includes(ext)) {
      toast('Format file tidak didukung. Gunakan PDF, Word, Excel, PowerPoint, atau gambar PNG/JPG.', 'error');
      return;
    }
    if (picked.size > MAX_DOC_BYTES) {
      toast('Ukuran file maksimal 10 MB.', 'error');
      return;
    }
    setFile(picked);
  }

  function handleSubmitForm(e) {
    e.preventDefault();
    if (!recipientName.trim() || !title.trim()) {
      toast('Tujuan penerima dan judul surat wajib diisi.', 'error');
      return;
    }
    setPreview(true);
  }

  async function confirmSend() {
    setBusy(true);
    try {
      const created = await lettersApi.send({
        sender_id: user?.id,
        sender_name: fullName(user),
        sender_position: user?.position || 'Dosen',
        destination_type: destination,
        recipient_id: recipientId || null,
        recipient_name: recipientName.trim(),
        letter_type: letterType,
        title: title.trim(),
        summary: summary.trim() || null,
        file,
        status,
      });
      toast(status === 'draft' ? 'Surat disimpan sebagai draf.' : 'Surat berhasil dikirim.');
      if (onSent) onSent(created);
      onClose();
    } catch (err) {
      toast(err.message || 'Gagal mengirim surat', 'error');
      setBusy(false);
    }
  }

  return (
    <Modal
      title={preview ? 'Ringkasan Pengiriman Surat' : 'Kirim Surat'}
      onClose={onClose}
      footer={
        preview ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => setPreview(false)}
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
            >
              Kembali
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={confirmSend}
              className="inline-flex items-center gap-2 px-5 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer disabled:opacity-60"
            >
              <Icon name="send" className="text-title-md" />
              <span>{busy ? 'Mengirim…' : status === 'draft' ? 'Simpan Draf' : 'Kirim Sekarang'}</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              form="send-letter-form"
              className="inline-flex items-center gap-2 px-5 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer"
            >
              <Icon name="preview" className="text-title-md" />
              <span>Tinjau Ringkasan</span>
            </button>
          </>
        )
      }
    >
      {loadError && (
        <div role="alert" className="rounded-md bg-light-error-container text-light-on-error-container px-3 py-2 text-body-sm">
          {loadError}
        </div>
      )}

      {preview ? (
        <div className="flex flex-col gap-3">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Periksa kembali tujuan dan isi surat sebelum dikirim.
          </p>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 text-body-md">
            <div>
              <dt className="text-label-sm text-light-on-surface-variant">Pengirim</dt>
              <dd className="font-medium text-light-on-surface">{fullName(user)} ({user?.position || 'Dosen'})</dd>
            </div>
            <div>
              <dt className="text-label-sm text-light-on-surface-variant">Tujuan</dt>
              <dd className="font-medium text-light-on-surface">
                {destination === 'mahasiswa' ? 'Mahasiswa' : 'Fakultas'} · {recipientName}
              </dd>
            </div>
            <div>
              <dt className="text-label-sm text-light-on-surface-variant">Jenis Surat</dt>
              <dd>{letterType}</dd>
            </div>
            <div>
              <dt className="text-label-sm text-light-on-surface-variant">Status Awal</dt>
              <dd>{status === 'draft' ? 'Draf' : 'Menunggu'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-label-sm text-light-on-surface-variant">Judul Surat</dt>
              <dd className="font-medium text-light-on-surface">{title}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-label-sm text-light-on-surface-variant">Ringkasan</dt>
              <dd className="whitespace-pre-line">{summary || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-label-sm text-light-on-surface-variant">Berkas / Lampiran Surat</dt>
              <dd className="break-all">{file ? `${file.name} (${fmtSize(file.size)})` : 'Tidak ada berkas dilampirkan'}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <form id="send-letter-form" className="flex flex-col gap-4" onSubmit={handleSubmitForm}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-label-sm text-light-on-surface">
              <span>Jenis Tujuan</span>
              <select
                className={field}
                value={destination}
                onChange={(e) => {
                  setDestination(e.target.value);
                  setRecipientId('');
                  setRecipientName('');
                }}
              >
                <option value="mahasiswa">Mahasiswa</option>
                <option value="fakultas">Fakultas</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-label-sm text-light-on-surface">
              <span>Jenis Surat</span>
              <select className={field} value={letterType} onChange={(e) => setLetterType(e.target.value)}>
                {LETTER_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>

          {options.length > 0 ? (
            <label className="flex flex-col gap-1 text-label-sm text-light-on-surface">
              <span>Pilih {destination === 'mahasiswa' ? 'Mahasiswa' : 'Fakultas'}</span>
              <select required className={field} value={recipientId} onChange={handleSelectRecipient}>
                <option value="">— Pilih {destination === 'mahasiswa' ? 'Mahasiswa' : 'Fakultas'} —</option>
                {options.map((item) => (
                  <option key={item.id} value={item.id}>
                    {destination === 'mahasiswa' ? `${item.full_name} (${item.email})` : `${item.code} — ${item.name}`}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-label-sm text-light-on-surface">
              <span>Nama {destination === 'mahasiswa' ? 'Mahasiswa' : 'Fakultas'}</span>
              <input
                required
                className={field}
                placeholder={destination === 'mahasiswa' ? 'Nama mahasiswa penerima' : 'Nama fakultas tujuan'}
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
              />
            </label>
          )}

          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface">
            <span>Judul Surat</span>
            <input
              required
              className={field}
              placeholder="Contoh: Undangan Bimbingan Skripsi"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface">
            <span>Ringkasan</span>
            <textarea
              rows={3}
              className={field}
              placeholder="Ringkasan singkat isi atau tindak lanjut surat..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-label-sm text-light-on-surface">Berkas Isi Surat (Opsional, maks. 10 MB)</span>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handlePickFile(e.dataTransfer.files?.[0]);
              }}
              className="flex items-center justify-between gap-3 rounded border border-dashed border-brand-blue/50 bg-light-surface-container-low px-3.5 py-2.5 cursor-pointer hover:border-brand-blue transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0 text-body-sm text-light-on-surface">
                <Icon name="attach_file" className="text-title-md text-brand-blue shrink-0" />
                <span className="truncate">
                  {file ? `${file.name} (${fmtSize(file.size)})` : 'Pilih atau seret file PDF, Word, atau Gambar...'}
                </span>
              </span>
              {file ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setFile(null);
                  }}
                  className="text-label-sm text-action-red hover:underline shrink-0 cursor-pointer"
                >
                  Hapus
                </button>
              ) : (
                <span className="text-label-sm text-brand-blue shrink-0">Pilih File</span>
              )}
              <input
                type="file"
                accept={ACCEPT_DOC_ATTR}
                className="sr-only"
                onChange={(e) => handlePickFile(e.target.files?.[0])}
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-label-sm text-light-on-surface">
            <span>Simpan / Kirim Sebagai</span>
            <select className={field} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="pending">Kirim (Status: Menunggu)</option>
              <option value="draft">Simpan Draf (Status: Draf)</option>
            </select>
          </label>
        </form>
      )}
    </Modal>
  );
}
