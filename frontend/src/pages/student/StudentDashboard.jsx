import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import DownloadMenu from '../../components/DownloadMenu';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { docs, requestsApi } from '../../lib/api';
import { fmtDate, fullName } from '../../lib/format';

const card = 'bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)]';

export default function StudentDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    requestsApi
      .listMine()
      .then((rows) => setList(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        if (e.status === 404 || e.status === 501) {
          setList([]);
          setNotice('Endpoint pengajuan mahasiswa akan aktif setelah integrasi backend Fase 4.');
        } else {
          setError(e.message);
          setList([]);
        }
      });
  }, []);

  const stats = useMemo(() => {
    const l = list || [];
    const norm = (s) => String(s || '').toLowerCase();
    return {
      total: l.length,
      pending: l.filter((d) => ['pending', 'menunggu', 'approved'].includes(norm(d.status))).length,
      signed: l.filter((d) => ['signed', 'ditandatangani', 'valid'].includes(norm(d.status))).length,
      rejected: l.filter((d) => norm(d.status) === 'rejected' || norm(d.status) === 'ditolak').length,
    };
  }, [list]);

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
        title="Dashboard"
        subtitle={`Pantau pengajuan surat Anda, ${fullName(user)}.`}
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
      {notice && (
        <div role="status" className="rounded-md bg-light-primary-container text-light-on-primary-container px-4 py-3 font-body text-body-sm">
          {notice}
        </div>
      )}

      <section aria-label="Ringkasan pengajuan mahasiswa" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Total Pengajuan" value={stats.total} icon="description" tone="red" loading={!list} />
        <StatCard label="Menunggu" value={stats.pending} icon="schedule" tone="secondary" loading={!list} />
        <StatCard label="Ditandatangani" value={stats.signed} icon="verified" tone="blue" loading={!list} />
        <StatCard label="Ditolak" value={stats.rejected} icon="cancel" tone="neutral" loading={!list} />
      </section>

      <section className={`${card} p-6 flex flex-col gap-4`}>
        <header className="flex items-center justify-between gap-4">
          <h2 className="font-headline text-headline-sm text-light-on-surface">Pengajuan Terbaru</h2>
          <Link to="/ajukan-surat#pengajuan-saya" className="font-body text-label-sm text-brand-blue hover:underline shrink-0">
            Lihat semua
          </Link>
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
              {(list || []).slice(0, 5).map((d) => {
                const st = String(d.status || '').toLowerCase();
                const token = d.verify_token || d.token;
                const canDownload = ['signed', 'ditandatangani', 'valid'].includes(st) && (d.signature_id || token);
                return (
                  <tr key={d.id} className="hover:bg-light-surface-container-low transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-body text-body-md font-medium text-light-on-surface">{d.name}</div>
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
                      {fmtDate(d.created_at || d.submitted_at)}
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
              {list && list.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Belum ada pengajuan surat. Klik &ldquo;+ Ajukan Surat&rdquo; untuk memulai.
                  </td>
                </tr>
              )}
              {!list && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Memuat pengajuan…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
