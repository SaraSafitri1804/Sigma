import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { PageHeader } from '../../components/Layout';
import QuickAccess from '../../components/QuickAccess';
import FilesTable, { FileName } from '../../components/FilesTable';
import Modal from '../../components/Modal';
import Donut from '../../components/Donut';
import StatusBadge from '../../components/StatusBadge';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { adminApi } from '../../lib/api';
import { fmtDate, fmtDateTime, fullName, pct, roleLabel } from '../../lib/format';
import { ChangeRoleModal } from './ManageUsers';

const card = 'bg-light-surface-container-lowest rounded-md p-6 shadow-[0_4px_16px_rgba(11,79,158,0.06)]';

export default function AdminDashboard() {
  const { user: currentUser, refresh } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [docsList, setDocsList] = useState(null);
  const [notice, setNotice] = useState('');
  const [detail, setDetail] = useState(null);
  const { version, openPrimary } = useOutletContext();
  const [roleTarget, setRoleTarget] = useState(null);

  const loadAll = useCallback(() => {
    adminApi
      .users()
      .then((rows) => setUsers(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setUsers([]);
        if (e.status === 404 || e.status === 501) {
          setNotice('Endpoint Admin (Kelola Pengguna & Semua Dokumen) akan aktif setelah integrasi backend Fase 3–4.');
        }
      });

    adminApi
      .documents()
      .then((rows) => setDocsList(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setDocsList([]);
        if (e.status === 403) refresh().catch(() => {});
      });
  }, [refresh]);

  useEffect(() => {
    loadAll();
  }, [loadAll, version]);

  const stats = useMemo(() => {
    const u = users || [];
    const d = docsList || [];
    const norm = (s) => String(s || '').toLowerCase();
    const signedValid = d.filter((x) => ['signed', 'ditandatangani', 'valid'].includes(norm(x.status))).length;
    const revoked = d.filter((x) => ['revoked', 'dicabut'].includes(norm(x.status))).length;
    return {
      totalUsers: u.length,
      students: u.filter((x) => x.role === 'mahasiswa').length,
      lecturers: u.filter((x) => x.role === 'dosen').length,
      inactive: u.filter((x) => x.is_active === false).length,
      totalDocs: d.length,
      signedValid,
      revoked,
      signedTotal: signedValid + revoked,
    };
  }, [users, docsList]);

  async function toggleActive(u) {
    try {
      await adminApi.updateUserStatus(u.id, !u.is_active);
      toast(u.is_active ? 'Akun dinonaktifkan.' : 'Akun diaktifkan kembali.');
      loadAll();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Ringkasan pengguna dan dokumen."
        actions={
          <button type="button" onClick={openPrimary} aria-label="Buat Akun Dosen" title="Buat Akun Dosen"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-blue text-white hover:bg-accent-blue cursor-pointer">
            <Icon name="person_add" className="text-title-md" />
          </button>
        }
      />

      {notice && (
        <div role="status" className="rounded-md bg-light-primary-container text-light-on-primary-container px-4 py-3 font-body text-body-sm">
          {notice}
        </div>
      )}

      <QuickAccess items={[
        { title: 'Kelola Pengguna', icon: 'group', to: '/kelola-pengguna',
          hint: users ? `${stats.totalUsers} akun, ${stats.inactive} nonaktif` : 'Memuat…' },
        { title: 'Data Mahasiswa', icon: 'school', to: '/kelola-pengguna',
          hint: users ? `${stats.students} mahasiswa` : 'Memuat…' },
        { title: 'Data Dosen', icon: 'badge', to: '/kelola-pengguna',
          hint: users ? `${stats.lecturers} dosen` : 'Memuat…' },
        { title: 'Semua Dokumen', icon: 'folder_open', to: '/semua-dokumen',
          hint: docsList ? `${stats.totalDocs} dokumen` : 'Memuat…' },
      ]} />

      <FilesTable
        rows={docsList}
        empty="Belum ada dokumen di sistem."
        searchText={(d) => `${d.name || ''} ${d.student_name || d.requester_name || ''} ${d.type || ''}`}
        columns={[
          { label: 'Nama Dokumen', render: (d) => <FileName name={d.name} type={d.type} /> },
          { label: 'Pemilik', render: (d) => d.student_name || d.requester_name || '—' },
          { label: 'Jenis', render: (d) => d.type || '—' },
          { label: 'Terakhir Diperbarui', render: (d) => fmtDateTime(d.updated_at || d.signed_at || d.created_at) },
          { label: 'Status', render: (d) => <StatusBadge status={d.status} /> },
          { label: 'Aksi', render: (d) => <button type="button" className="rounded-full border border-light-outline-variant px-3 py-1.5 text-label-sm text-brand-blue hover:bg-[#EAF1FC] cursor-pointer whitespace-nowrap" onClick={() => setDetail(d)}>Detail</button> },
        ]}
      />

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <article className={`lg:col-span-4 ${card} flex flex-col gap-4`}>
          <header className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Dokumen ditandatangani: Valid vs Dicabut</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">Seluruh dokumen di sistem</p>
          </header>
          <div className="flex flex-col items-center gap-4 py-2">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <Donut
                total={stats.signedTotal}
                track="#E0E2E6"
                label={`Grafik donat: ${pct(stats.signedValid, stats.signedTotal, 0)} persen valid`}
                segments={[
                  { value: stats.signedValid, color: '#0B4F9E' },
                  { value: stats.revoked, color: '#D71920' },
                ]}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">{stats.signedTotal}</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">Total</span>
              </div>
            </div>
            <div className="flex items-center justify-center gap-5 font-body text-body-sm">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-brand-blue" />
                Valid: {stats.signedValid}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-action-red" />
                Dicabut: {stats.revoked}
              </span>
            </div>
          </div>
        </article>

        <article className={`lg:col-span-8 ${card} flex flex-col gap-4`}>
          <header className="flex items-center justify-between gap-4">
            <h2 className="font-headline text-headline-sm text-light-on-surface">Pengguna Terbaru</h2>
            <Link to="/kelola-pengguna" className="font-body text-label-sm text-brand-blue hover:underline shrink-0">
              Kelola Pengguna
            </Link>
          </header>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                  {['Nama', 'Peran', 'Email', 'Tgl Daftar', 'Status'].map((h) => (
                    <th key={h} scope="col" className="py-3 px-3 font-body text-label-sm text-light-on-surface-variant whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                  <th scope="col" className="py-3 px-3 font-body text-label-sm text-light-on-surface-variant text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {(users || []).slice(0, 5).map((u) => {
                  const blocked = u.id === currentUser?.id || u.role === 'admin';
                  return (
                    <tr key={u.id} className="hover:bg-light-surface-container-low transition-colors">
                      <td className="py-3 px-3 font-body text-body-md font-medium text-light-on-surface">{fullName(u)}</td>
                      <td className="py-3 px-3 font-body text-body-sm text-light-on-surface">{roleLabel(u.role)}</td>
                      <td className="py-3 px-3 font-body text-body-sm text-light-on-surface-variant">{u.email}</td>
                      <td className="py-3 px-3 font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                        {fmtDate(u.created_at)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={u.is_active === false ? 'inactive' : 'active'} />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={blocked}
                            onClick={() => setRoleTarget(u)}
                            className="px-2.5 py-1 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            Ubah Peran
                          </button>
                          <button
                            type="button"
                            disabled={blocked}
                            onClick={() => toggleActive(u)}
                            className="px-2.5 py-1 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {u.is_active === false ? 'Aktifkan' : 'Nonaktifkan'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {users && users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                      Belum ada data pengguna.
                    </td>
                  </tr>
                )}
                {!users && (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                      Memuat pengguna…
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {detail && (
        <Modal title="Detail Dokumen" onClose={() => setDetail(null)}
          footer={detail.token && (
            <a href={`/verify/${detail.token}`} target="_blank" rel="noreferrer" className="rounded-full bg-brand-blue px-4 py-2 text-label-lg text-white">Buka Halaman Verifikasi</a>
          )}
        >
          <h3 className="text-headline-sm break-words">{detail.name}</h3>
          <div><StatusBadge status={detail.status} /></div>
          <dl className="grid grid-cols-2 gap-4 text-body-sm">
            <div><dt className="text-light-on-surface-variant">Pemilik</dt><dd>{detail.student_name || detail.requester_name || '—'}</dd></div>
            <div><dt className="text-light-on-surface-variant">Jenis</dt><dd>{detail.type || '—'}</dd></div>
            <div><dt className="text-light-on-surface-variant">Penanda Tangan</dt><dd>{detail.lecturer_name || detail.signer_name || '—'}</dd></div>
            <div><dt className="text-light-on-surface-variant">Dibuat</dt><dd>{fmtDate(detail.created_at)}</dd></div>
          </dl>
          {detail.rejection_reason && <p className="text-body-sm text-action-red">Alasan penolakan: {detail.rejection_reason}</p>}
        </Modal>
      )}

      {roleTarget && (
        <ChangeRoleModal
          targetUser={roleTarget}
          onClose={() => setRoleTarget(null)}
          onDone={() => {
            setRoleTarget(null);
            loadAll();
          }}
        />
      )}
    </>
  );
}
