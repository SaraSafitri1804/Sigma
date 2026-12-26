import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import Icon from '../../components/Icon';
import StatusBadge from '../../components/StatusBadge';
import DownloadMenu from '../../components/DownloadMenu';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import { useToast } from '../../components/Toast';
import { docs, internshipApi, requestsApi } from '../../lib/api';
import { fmtDate, fmtDateTime } from '../../lib/format';

const PAGE_SIZE = 8;
const field =
  'rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';
const card = 'bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col';

export default function MySubmissions() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [internships, setInternships] = useState(null);
  const [selectedInternship, setSelectedInternship] = useState(null);
  const [error, setError] = useState('');
  const [f, setF] = useState({ status: '', q: '' });
  const [page, setPage] = useState(1);

  const loadMine = useCallback(() => {
    requestsApi
      .listMine()
      .then((rows) => {
        setList(Array.isArray(rows) ? rows : []);
        setError('');
      })
      .catch((e) => {
        setList([]);
        setError(e.message);
      });

    internshipApi
      .listMine()
      .then((rows) => setInternships(Array.isArray(rows) ? rows : []))
      .catch(() => setInternships([]));
  }, []);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return (list || []).filter((d) => {
      const st = String(d.status || '').toLowerCase();
      const statusOk = !f.status || st === f.status;
      const qOk =
        !q ||
        (d.name || '').toLowerCase().includes(q) ||
        (d.type || '').toLowerCase().includes(q) ||
        (d.lecturer_label || d.lecturer_name || d.signer_name || '').toLowerCase().includes(q);
      return statusOk && qOk;
    });
  }, [list, f]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const rows = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);

  const set = (k) => (e) => {
    setF((prev) => ({ ...prev, [k]: e.target.value }));
    setPage(1);
  };

  async function handleDownload(doc, fmt) {
    try {
      await docs.download(doc.signature_id || doc.id, fmt.key, doc.name);
      toast(`Mengunduh ${fmt.label}…`);
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Pengajuan Saya"
        subtitle="Pantau status pengajuan dokumen Anda dan unduh hasil yang telah ditandatangani."
        actions={
          <Link
            to="/ajukan-surat"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container transition-colors shadow-sm font-body text-label-lg"
          >
            <Icon name="add" className="text-title-md" />
            <span>Ajukan Surat</span>
          </Link>
        }
      />

      {error && (
        <div role="alert" className="rounded-md bg-light-error-container text-light-on-error-container px-4 py-3 font-body text-body-sm">
          {error}
        </div>
      )}

      <section className={card}>
        <header className="p-5 border-b border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md flex items-center">
            <Icon name="search" className="text-title-md text-light-on-surface-variant absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={f.q}
              onChange={set('q')}
              placeholder="Cari nama dokumen atau dosen tujuan..."
              aria-label="Cari pengajuan"
              className={`${field} w-full pl-9 pr-3`}
            />
          </div>
          <div className="flex items-center gap-2">
            <select value={f.status} onChange={set('status')} aria-label="Filter status" className={field}>
              <option value="">Semua Status</option>
              <option value="draft">Draf</option>
              <option value="pending">Menunggu</option>
              <option value="reviewing">Dalam Peninjauan</option>
              <option value="approved">Diterima</option>
              <option value="signed">Ditandatangani</option>
              <option value="completed">Selesai</option>
              <option value="rejected">Ditolak</option>
              <option value="cancelled">Dibatalkan</option>
              <option value="revoked">Dicabut</option>
            </select>
          </div>
        </header>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {['Nama Dokumen', 'Penanda Tangan Tujuan', 'Tanggal Diajukan', 'Status'].map((h) => (
                  <th key={h} scope="col" className="py-3.5 px-4 font-body text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    {h}
                  </th>
                ))}
                <th scope="col" className="py-3.5 px-4 font-body text-label-sm text-light-on-surface-variant text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {rows.map((d) => {
                const st = String(d.status || '').toLowerCase();
                const token = d.verify_token || d.token;
                const canDownload = ['signed', 'ditandatangani', 'valid'].includes(st) && (d.signature_id || token);
                return (
                  <tr key={d.id} className="hover:bg-light-surface-container-low transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-body text-body-md font-medium text-light-on-surface">{d.name}</div>
                      {(d.type || d.field_of_study) && (
                        <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                          {[d.type, d.field_of_study].filter(Boolean).join(' • ')}
                        </p>
                      )}
                      {(st === 'rejected' || st === 'ditolak') && d.rejection_reason && (
                        <p className="font-body text-body-sm text-action-red mt-0.5">
                          Alasan ditolak: {d.rejection_reason}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">
                      {d.lecturer_label || d.signer_name || '-'}
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      <div>{fmtDate(d.created_at || d.submitted_at)}</div>
                      <div className="text-label-sm text-light-on-surface-variant/80">
                        Diperbarui: {fmtDateTime(d.updated_at || d.processed_at || d.created_at || d.submitted_at)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {canDownload || token ? (
                        <div className="flex items-center justify-end gap-2">
                          {token && (
                            <a
                              href={`/verify/${token}`}
                              target="_blank"
                              rel="noreferrer"
                              className="h-8 px-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container inline-flex items-center gap-1 font-body text-label-sm"
                            >
                              <Icon name="visibility" className="text-title-md" />
                              <span>Lihat</span>
                            </a>
                          )}
                          {canDownload && <DownloadMenu doc={d} onPick={handleDownload} compact />}
                        </div>
                      ) : (
                        <span className="font-body text-body-md text-light-on-surface-variant">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {list && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    {allEmptyMessage(list, f)}
                  </td>
                </tr>
              )}
              {!list && (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Memuat pengajuan…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={cur}
          totalPages={pages}
          totalItems={filtered.length}
          shownCount={rows.length}
          pageSize={PAGE_SIZE}
          noun="pengajuan"
          onPageChange={setPage}
        />
      </section>

      <section id="magang" className={`${card} scroll-mt-6`} aria-label="Riwayat Pengajuan Surat Magang">
        <header className="p-5 border-b border-light-outline-variant flex items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">Pengajuan Surat Magang</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Pantau status permohonan surat pengantar magang individu maupun kelompok.
            </p>
          </div>
        </header>
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {['Instansi Tujuan', 'Jenis', 'Periode Magang', 'Status', 'Diperbarui'].map((h) => (
                  <th key={h} scope="col" className="py-3.5 px-4 font-body text-label-sm text-light-on-surface-variant whitespace-nowrap">
                    {h}
                  </th>
                ))}
                <th scope="col" className="py-3.5 px-4 font-body text-label-sm text-light-on-surface-variant text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {!internships && (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-body-sm text-light-on-surface-variant">
                    Memuat pengajuan magang…
                  </td>
                </tr>
              )}
              {internships && internships.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-body-sm text-light-on-surface-variant">
                    Belum ada pengajuan surat magang.
                  </td>
                </tr>
              )}
              {(internships || []).map((item) => (
                <tr key={item.id} className="hover:bg-light-surface-container-low">
                  <td className="py-3.5 px-4">
                    <div className="font-body text-body-md font-medium text-light-on-surface">{item.nama_instansi}</div>
                    <div className="font-body text-body-sm text-light-on-surface-variant">
                      {item.nama_penerima} · {item.jabatan_penerima}
                    </div>
                    {item.status === 'Ditolak' && item.alasan_penolakan && (
                      <div className="font-body text-body-sm text-action-red mt-0.5">
                        Alasan ditolak: {item.alasan_penolakan}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-body text-body-sm text-light-on-surface-variant capitalize whitespace-nowrap">
                    {item.jenis_pengajuan === 'kelompok' ? `Kelompok (+${item.anggota?.length || 0})` : 'Individu'}
                  </td>
                  <td className="py-3.5 px-4 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap tabular-nums">
                    {item.tanggal_mulai} s.d. {item.tanggal_selesai}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="py-3.5 px-4 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap tabular-nums">
                    {fmtDateTime(item.updated_at || item.created_at)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedInternship(item)}
                        className="h-8 px-2.5 rounded border border-light-outline-variant bg-white text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer"
                      >
                        Detail
                      </button>
                      {item.status === 'Surat Telah Diterbitkan' && item.signature_id && (
                        <DownloadMenu
                          doc={{ id: item.document_id, signature_id: item.signature_id, name: `Surat_Magang_${item.nama_instansi}` }}
                          onPick={handleDownload}
                          compact
                        />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {selectedInternship && (
        <Modal
          title="Detail Pengajuan Surat Magang"
          maxWidth="max-w-2xl"
          onClose={() => setSelectedInternship(null)}
          footer={
            <button
              type="button"
              onClick={() => setSelectedInternship(null)}
              className="px-4 py-2 rounded border border-light-outline-variant bg-white text-light-on-surface font-body text-label-lg cursor-pointer"
            >
              Tutup
            </button>
          }
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-headline text-headline-sm text-light-on-surface">{selectedInternship.nama_instansi}</h3>
              <StatusBadge status={selectedInternship.status} />
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md bg-light-surface-container-low p-4 text-body-sm">
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Penerima</dt>
                <dd>{selectedInternship.nama_penerima} ({selectedInternship.jabatan_penerima})</dd>
              </div>
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Periode Magang</dt>
                <dd>{selectedInternship.tanggal_mulai} s.d. {selectedInternship.tanggal_selesai}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Jenis Pengajuan</dt>
                <dd className="capitalize">{selectedInternship.jenis_pengajuan}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-light-on-surface-variant">Dosen Tujuan</dt>
                <dd>{selectedInternship.lecturer_name || '-'}</dd>
              </div>
            </dl>
            {selectedInternship.alasan_penolakan && (
              <p className="rounded bg-light-error-container text-light-on-error-container px-3 py-2 text-body-sm">
                Alasan Penolakan: {selectedInternship.alasan_penolakan}
              </p>
            )}
            {selectedInternship.jenis_pengajuan === 'kelompok' && selectedInternship.anggota?.length > 0 && (
              <div className="flex flex-col gap-2">
                <h4 className="font-headline text-title-sm text-light-on-surface">Daftar Anggota Kelompok</h4>
                <ul className="divide-y divide-light-outline-variant rounded border border-light-outline-variant">
                  {selectedInternship.anggota.map((a) => (
                    <li key={a.id} className="px-3 py-2 text-body-sm flex flex-wrap justify-between gap-2">
                      <span className="font-medium">{a.nama}</span>
                      <span className="text-light-on-surface-variant">{a.nim} · {a.program_studi}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

function allEmptyMessage(list, f) {
  if (!list || list.length === 0) return 'Belum ada pengajuan surat. Klik "Ajukan Surat" untuk memulai.';
  if (f.q || f.status) return 'Tidak ada pengajuan yang cocok dengan filter pencarian.';
  return 'Belum ada pengajuan surat.';
}
