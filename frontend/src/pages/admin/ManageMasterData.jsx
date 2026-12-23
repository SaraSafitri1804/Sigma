import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import Icon from '../../components/Icon';
import { useToast } from '../../components/Toast';
import { adminApi } from '../../lib/api';

const card = 'bg-light-surface-container-lowest rounded-md p-6 shadow-[0_4px_16px_rgba(11,79,158,0.06)] flex flex-col gap-4';
const inputCls =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2 font-body text-body-md text-light-on-surface focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none';

export default function ManageMasterData() {
  const toast = useToast();
  const [positions, setPositions] = useState(null);
  const [faculties, setFaculties] = useState(null);
  const [posName, setPosName] = useState('');
  const [facCode, setFacCode] = useState('');
  const [facName, setFacName] = useState('');
  const [busyPos, setBusyPos] = useState(false);
  const [busyFac, setBusyFac] = useState(false);

  const load = useCallback(() => {
    adminApi
      .positions()
      .then((rows) => setPositions(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setPositions([]);
        toast(e.message, 'error');
      });

    adminApi
      .faculties()
      .then((rows) => setFaculties(Array.isArray(rows) ? rows : []))
      .catch((e) => {
        setFaculties([]);
        toast(e.message, 'error');
      });
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function addPosition(e) {
    e.preventDefault();
    if (!posName.trim()) return;
    setBusyPos(true);
    try {
      await adminApi.createPosition(posName.trim());
      setPosName('');
      toast('Jabatan berhasil ditambahkan.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyPos(false);
    }
  }

  async function togglePosition(item) {
    try {
      await adminApi.updatePosition(item.id, { is_active: !item.is_active });
      toast(item.is_active ? 'Jabatan dinonaktifkan.' : 'Jabatan diaktifkan.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function removePosition(item) {
    try {
      await adminApi.deletePosition(item.id);
      toast('Jabatan dihapus.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function addFaculty(e) {
    e.preventDefault();
    if (!facCode.trim() || !facName.trim()) return;
    setBusyFac(true);
    try {
      await adminApi.createFaculty({ code: facCode.trim().toUpperCase(), name: facName.trim() });
      setFacCode('');
      setFacName('');
      toast('Fakultas berhasil ditambahkan.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyFac(false);
    }
  }

  async function toggleFaculty(item) {
    try {
      await adminApi.updateFaculty(item.id, { is_active: !item.is_active });
      toast(item.is_active ? 'Fakultas dinonaktifkan.' : 'Fakultas diaktifkan.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function removeFaculty(item) {
    try {
      await adminApi.deleteFaculty(item.id);
      toast('Fakultas dihapus.');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Jabatan & Fakultas"
        subtitle="Kelola daftar jabatan dosen (seperti Dekan dan Kaprodi) serta daftar fakultas tujuan surat."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className={card} aria-label="Kelola Jabatan">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">Daftar Jabatan</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Jabatan aktif akan muncul pada pilihan profil dan akun dosen.
            </p>
          </div>

          <form onSubmit={addPosition} className="flex flex-col sm:flex-row gap-2">
            <input
              required
              value={posName}
              onChange={(e) => setPosName(e.target.value)}
              placeholder="Contoh: Dekan, Kaprodi, Wakil Dekan"
              aria-label="Nama jabatan baru"
              className={inputCls}
            />
            <button
              type="submit"
              disabled={busyPos}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Icon name="add" className="text-title-md" />
              <span>{busyPos ? 'Menambah…' : 'Tambah'}</span>
            </button>
          </form>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                  <th className="py-2.5 px-3 font-body text-label-sm text-light-on-surface-variant">Jabatan</th>
                  <th className="py-2.5 px-3 font-body text-label-sm text-light-on-surface-variant">Status</th>
                  <th className="py-2.5 px-3 font-body text-label-sm text-light-on-surface-variant text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {!positions && (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-body-sm text-light-on-surface-variant">Memuat jabatan…</td>
                  </tr>
                )}
                {positions && positions.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-body-sm text-light-on-surface-variant">Belum ada data jabatan.</td>
                  </tr>
                )}
                {(positions || []).map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3 font-body text-body-md font-medium text-light-on-surface">{p.name}</td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={p.is_active ? 'active' : 'inactive'} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => togglePosition(p)}
                          className="h-8 px-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer"
                        >
                          {p.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => removePosition(p)}
                          aria-label={`Hapus ${p.name}`}
                          className="h-8 px-2.5 rounded border border-status-revoked/30 text-action-red hover:bg-status-revoked-container font-body text-label-sm cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={card} aria-label="Kelola Fakultas">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">Daftar Fakultas</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Fakultas aktif tersedia sebagai pilihan tujuan saat mengirim surat.
            </p>
          </div>

          <form onSubmit={addFaculty} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              required
              value={facCode}
              onChange={(e) => setFacCode(e.target.value)}
              placeholder="Kode (FT)"
              aria-label="Kode fakultas"
              className={`${inputCls} sm:col-span-3`}
            />
            <input
              required
              value={facName}
              onChange={(e) => setFacName(e.target.value)}
              placeholder="Nama Fakultas"
              aria-label="Nama fakultas baru"
              className={`${inputCls} sm:col-span-6`}
            />
            <button
              type="submit"
              disabled={busyFac}
              className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-brand-blue text-light-on-primary hover:bg-accent-blue font-body text-label-lg cursor-pointer disabled:opacity-60"
            >
              <Icon name="add" className="text-title-md" />
              <span>{busyFac ? 'Menambah…' : 'Tambah'}</span>
            </button>
          </form>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low">
                  <th className="py-2.5 px-3 font-body text-label-sm text-light-on-surface-variant">Kode</th>
                  <th className="py-2.5 px-3 font-body text-label-sm text-light-on-surface-variant">Fakultas</th>
                  <th className="py-2.5 px-3 font-body text-label-sm text-light-on-surface-variant">Status</th>
                  <th className="py-2.5 px-3 font-body text-label-sm text-light-on-surface-variant text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {!faculties && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-body-sm text-light-on-surface-variant">Memuat fakultas…</td>
                  </tr>
                )}
                {faculties && faculties.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-body-sm text-light-on-surface-variant">Belum ada data fakultas.</td>
                  </tr>
                )}
                {(faculties || []).map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 px-3 font-body text-label-lg text-brand-blue">{f.code}</td>
                    <td className="py-2.5 px-3 font-body text-body-md font-medium text-light-on-surface">{f.name}</td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={f.is_active ? 'active' : 'inactive'} />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleFaculty(f)}
                          className="h-8 px-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-body text-label-sm cursor-pointer"
                        >
                          {f.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFaculty(f)}
                          aria-label={`Hapus ${f.name}`}
                          className="h-8 px-2.5 rounded border border-status-revoked/30 text-action-red hover:bg-status-revoked-container font-body text-label-sm cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
