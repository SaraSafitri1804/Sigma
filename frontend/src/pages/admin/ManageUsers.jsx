import { useCallback, useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { adminApi } from '../../lib/api';
import { LECTURER_POSITIONS } from '../../lib/constants';
import { fullName, roleLabel } from '../../lib/format';

const PAGE_SIZE = 6;
const inputCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';

export function CreateLecturerModal({ onClose, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({
    full_name: '',
    title: '',
    position: LECTURER_POSITIONS[0],
    email: '',
    password: '',
  });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!form.full_name.trim() || !form.email.trim() || !form.password) {
      return toast('Nama lengkap, email, dan kata sandi awal wajib diisi.', 'error');
    }
    if (form.password.length < 6) {
      return toast('Kata sandi awal minimal 6 karakter.', 'error');
    }
    setBusy(true);
    try {
      await adminApi.createLecturer({
        full_name: form.full_name.trim(),
        title: form.title.trim() || null,
        position: form.position,
        email: form.email.trim(),
        password: form.password,
      });
      toast('Akun dosen berhasil dibuat.');
      onDone();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  }

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Modal
      title="Buat Akun Dosen"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="create-lecturer-form"
            disabled={busy}
            className="px-5 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Menyimpan…' : 'Simpan'}
          </button>
        </>
      }
    >
      <form id="create-lecturer-form" onSubmit={submit} className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-light-on-surface">Nama Lengkap</span>
          <input required value={form.full_name} onChange={set('full_name')} placeholder="Contoh: Budi Santoso" className={inputCls} />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-light-on-surface">Gelar</span>
            <input value={form.title} onChange={set('title')} placeholder="Contoh: Dr., M.Kom." className={inputCls} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-light-on-surface">Jabatan</span>
            <select value={form.position} onChange={set('position')} className={inputCls}>
              {LECTURER_POSITIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-light-on-surface">Email</span>
          <input type="email" required value={form.email} onChange={set('email')} placeholder="nama@univ.ac.id" className={inputCls} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-light-on-surface">Kata Sandi Awal</span>
          <input
            type="password"
            required
            minLength={6}
            value={form.password}
            onChange={set('password')}
            placeholder="Masukkan kata sandi awal"
            className={inputCls}
          />
        </label>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Dosen wajib mengganti kata sandi saat masuk pertama kali.
        </p>
      </form>
    </Modal>
  );
}

export function ChangeRoleModal({ targetUser, onClose, onDone }) {
  const toast = useToast();
  const [role, setRole] = useState(targetUser.role === 'dosen' ? 'dosen' : 'mahasiswa');
  const [title, setTitle] = useState(targetUser.title || '');
  const [position, setPosition] = useState(targetUser.position || LECTURER_POSITIONS[0]);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await adminApi.updateUserRole(targetUser.id, {
        role,
        title: role === 'dosen' ? title.trim() || null : null,
        position: role === 'dosen' ? position : null,
      });
      toast('Peran pengguna diperbarui.');
      onDone();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Ubah Peran"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="change-role-form"
            disabled={busy}
            className="px-5 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Menyimpan…' : 'Simpan'}
          </button>
        </>
      }
    >
      <p className="font-body text-body-sm text-light-on-surface-variant">
        Pengguna: <strong className="text-light-on-surface">{fullName(targetUser)}</strong>
      </p>
      <form id="change-role-form" onSubmit={submit} className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-2">
          <span className="font-body text-label-sm text-light-on-surface">Pilih Peran</span>
          {[
            ['mahasiswa', 'Mahasiswa'],
            ['dosen', 'Dosen'],
          ].map(([val, lbl]) => (
            <label
              key={val}
              className={`flex items-center gap-3 p-3 rounded border cursor-pointer transition-colors ${
                role === val ? 'border-brand-blue bg-light-primary-container/25' : 'border-light-outline-variant bg-light-surface-container-lowest'
              }`}
            >
              <input
                type="radio"
                name="role"
                value={val}
                checked={role === val}
                onChange={() => setRole(val)}
                className="text-brand-blue focus:ring-brand-blue"
              />
              <span className="font-body text-body-md font-medium text-light-on-surface">{lbl}</span>
            </label>
          ))}
        </div>

        {role === 'dosen' && (
          <div className="rounded border border-light-outline-variant bg-light-surface-container-low p-3.5 flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-sm text-light-on-surface">Gelar</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: M.Kom." className={inputCls} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-sm text-light-on-surface">Jabatan</span>
              <select value={position} onChange={(e) => setPosition(e.target.value)} className={inputCls}>
                {LECTURER_POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </form>
    </Modal>
  );
}

export function EditUserModal({ targetUser, onClose, onDone }) {
  const toast = useToast();
  const isDosen = targetUser.role === 'dosen';
  const [form, setForm] = useState({
    full_name: targetUser.full_name || '',
    email: targetUser.email || '',
    title: targetUser.title || '',
    position: targetUser.position || LECTURER_POSITIONS[0],
  });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!form.full_name.trim() || !form.email.trim()) {
      return toast('Nama lengkap dan email wajib diisi.', 'error');
    }
    setBusy(true);
    try {
      await adminApi.updateUser(targetUser.id, {
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        ...(isDosen ? { title: form.title.trim() || null, position: form.position } : {}),
      });
      toast('Informasi akun diperbarui.');
      onDone();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  }

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  return (
    <Modal
      title="Edit Informasi Akun"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="edit-user-form"
            disabled={busy}
            className="px-5 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Menyimpan…' : 'Simpan'}
          </button>
        </>
      }
    >
      <form id="edit-user-form" onSubmit={submit} className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-light-on-surface">Nama Lengkap</span>
          <input required value={form.full_name} onChange={set('full_name')} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-light-on-surface">Email</span>
          <input type="email" required value={form.email} onChange={set('email')} className={inputCls} />
        </label>
        {isDosen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-sm text-light-on-surface">Gelar</span>
              <input value={form.title} onChange={set('title')} placeholder="Contoh: M.Kom." className={inputCls} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-sm text-light-on-surface">Jabatan</span>
              <select value={form.position} onChange={set('position')} className={inputCls}>
                {LECTURER_POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </form>
    </Modal>
  );
}

export function ResetPasswordModal({ targetUser, onClose, onDone }) {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (password.length < 6) {
      return toast('Kata sandi sementara minimal 6 karakter.', 'error');
    }
    setBusy(true);
    try {
      await adminApi.resetUserPassword(targetUser.id, password);
      toast('Kata sandi sementara berhasil diatur.');
      onDone();
    } catch (err) {
      toast(err.message, 'error');
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Reset Kata Sandi"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-lg cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="reset-pw-form"
            disabled={busy}
            className="px-5 py-2 rounded bg-action-red text-on-action-red hover:bg-light-tertiary-container hover:text-light-on-tertiary-container font-body text-label-lg cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Memproses…' : 'Reset Kata Sandi'}
          </button>
        </>
      }
    >
      <p className="font-body text-body-sm text-light-on-surface-variant">
        Pengguna: <strong className="text-light-on-surface">{fullName(targetUser)}</strong> ({targetUser.email})
      </p>
      <form id="reset-pw-form" onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-body text-label-sm text-light-on-surface">Kata Sandi Sementara</span>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimal 6 karakter"
            className={inputCls}
          />
        </label>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Pengguna akan diminta mengganti kata sandi ini saat masuk berikutnya.
        </p>
      </form>
    </Modal>
  );
}

export default function ManageUsers() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [notice, setNotice] = useState('');
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [roleTarget, setRoleTarget] = useState(null);

  const load = useCallback(() => {
    adminApi
      .users()
      .then((rows) => setList(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setList([]);
        if (e.status === 404 || e.status === 501) {
          setNotice('Endpoint manajemen pengguna Admin akan aktif setelah integrasi backend Fase 3.');
        } else {
          toast(e.message, 'error');
        }
      });
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (list || []).filter((u) => {
      return (
        (!roleFilter || u.role === roleFilter) &&
        (!term || u.full_name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term))
      );
    });
  }, [list, q, roleFilter]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const rows = filtered.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);

  async function toggleActive(u) {
    try {
      await adminApi.updateUserStatus(u.id, !u.is_active);
      toast(u.is_active ? 'Akun dinonaktifkan.' : 'Akun diaktifkan kembali.');
      load();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Kelola Pengguna"
        subtitle="Kelola akun mahasiswa dan dosen."
        actions={
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue transition-colors shadow-sm font-body text-label-lg cursor-pointer"
          >
            <Icon name="person_add" className="text-title-md" />
            <span>Buat Akun Dosen</span>
          </button>
        }
      />

      {notice && (
        <div role="status" className="rounded-md bg-light-primary-container text-light-on-primary-container px-4 py-3 font-body text-body-sm">
          {notice}
        </div>
      )}

      <section className="bg-light-surface-container-lowest rounded-md shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col">
        <div className="p-5 border-b border-light-outline-variant flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md flex items-center">
            <Icon name="search" className="text-title-md text-light-outline absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau email pengguna..."
              className={`${inputCls} pl-9 pr-3`}
            />
          </div>
          <label className="flex items-center gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant shrink-0">Peran:</span>
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className={`${inputCls} w-auto`}
            >
              <option value="">Semua</option>
              <option value="mahasiswa">Mahasiswa</option>
              <option value="dosen">Dosen</option>
              <option value="admin">Admin</option>
            </select>
          </label>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                {['Nama', 'Email', 'Peran', 'Gelar', 'Jabatan', 'Status'].map((h) => (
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
              {rows.map((u) => {
                const isSelf = u.id === currentUser?.id;
                const isAdmin = u.role === 'admin';
                const blocked = isSelf || isAdmin;
                return (
                  <tr key={u.id} className="hover:bg-light-surface-container-low transition-colors">
                    <td className="py-3.5 px-4 font-body text-body-md font-medium text-light-on-surface">{fullName(u)}</td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">{u.email}</td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface">{roleLabel(u.role)}</td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">{u.title || '—'}</td>
                    <td className="py-3.5 px-4 font-body text-body-md text-light-on-surface-variant">{u.position || '—'}</td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={u.is_active === false ? 'inactive' : 'active'} />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col items-end gap-1">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={blocked}
                            title={isSelf ? 'Tidak dapat mengubah akun sendiri' : isAdmin ? 'Informasi admin tidak dapat diubah' : 'Edit informasi akun'}
                            onClick={() => setEditTarget(u)}
                            className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={blocked}
                            title={isSelf ? 'Tidak dapat mereset akun sendiri' : isAdmin ? 'Kata sandi admin tidak dapat direset' : 'Reset kata sandi'}
                            onClick={() => setResetTarget(u)}
                            className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            Reset Sandi
                          </button>
                          <button
                            type="button"
                            disabled={blocked}
                            title={isSelf ? 'Tidak dapat mengubah akun sendiri' : isAdmin ? 'Peran admin tidak dapat diubah' : 'Ubah peran'}
                            onClick={() => setRoleTarget(u)}
                            className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            Ubah Peran
                          </button>
                          <button
                            type="button"
                            disabled={blocked}
                            title={isSelf ? 'Tidak dapat mengubah akun sendiri' : isAdmin ? 'Akun admin tidak dapat dinonaktifkan' : undefined}
                            onClick={() => toggleActive(u)}
                            className={`px-2.5 py-1.5 rounded border font-body text-label-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              u.is_active === false
                                ? 'border-status-valid/40 text-status-valid hover:bg-status-valid-container'
                                : 'border-status-revoked/40 text-action-red hover:bg-status-revoked-container'
                            }`}
                          >
                            {u.is_active === false ? 'Aktifkan' : 'Nonaktifkan'}
                          </button>
                        </div>
                        {isSelf && (
                          <span className="font-body text-[11px] text-light-on-surface-variant">
                            Tidak dapat mengubah akun sendiri
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {list && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    {list.length === 0 ? 'Belum ada pengguna terdaftar.' : 'Tidak ada pengguna yang cocok.'}
                  </td>
                </tr>
              )}
              {!list && (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center font-body text-body-sm text-light-on-surface-variant">
                    Memuat pengguna…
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
          noun="pengguna"
          onPageChange={setPage}
        />
      </section>

      {showCreate && (
        <CreateLecturerModal
          onClose={() => setShowCreate(false)}
          onDone={() => {
            setShowCreate(false);
            load();
          }}
        />
      )}

      {roleTarget && (
        <ChangeRoleModal
          targetUser={roleTarget}
          onClose={() => setRoleTarget(null)}
          onDone={() => {
            setRoleTarget(null);
            load();
          }}
        />
      )}

      {editTarget && (
        <EditUserModal
          targetUser={editTarget}
          onClose={() => setEditTarget(null)}
          onDone={() => {
            setEditTarget(null);
            load();
          }}
        />
      )}

      {resetTarget && (
        <ResetPasswordModal
          targetUser={resetTarget}
          onClose={() => setResetTarget(null)}
          onDone={() => {
            setResetTarget(null);
            load();
          }}
        />
      )}
    </>
  );
}
