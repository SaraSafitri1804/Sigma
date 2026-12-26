import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from './Icon';
import Pagination from './Pagination';

const PAGE_SIZE = 6;

export function FileName({ name, type }) {
  const value = `${name || ''} ${type || ''}`.toLowerCase();
  const [icon, color] = /\.(png|jpe?g)\b/.test(value)
    ? ['image', 'text-orange-500']
    : /\.pdf\b/.test(value)
      ? ['picture_as_pdf', 'text-action-red']
      : /\.xlsx?\b/.test(value)
        ? ['table', 'text-status-valid']
        : ['description', 'text-brand-blue'];
  return (
    <span className="flex min-w-[11rem] items-center gap-2.5">
      <Icon name={icon} fill className={`shrink-0 text-headline-sm ${color}`} />
      <span className="break-words font-medium">{name || '—'}</span>
    </span>
  );
}

// columns: [{ label, render(row) }]. searchText(row) dipakai oleh kotak pencarian di header.
export default function FilesTable({ columns, rows, searchText, empty }) {
  const [params] = useSearchParams();
  const query = (params.get('q') || '').trim().toLowerCase();
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [query]);

  const filtered = (rows || []).filter((r) => !query || searchText(r).toLowerCase().includes(query));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <section aria-labelledby="all-files-title" className="min-w-0">
      <h2 id="all-files-title" className="mb-4 text-title-md !font-medium uppercase">All Files</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[46rem] border-collapse text-left text-body-sm">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.label} scope="col" className="px-3 py-2.5 whitespace-nowrap">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {shown.map((row) => (
              <tr key={row.key || row.id}>
                {columns.map((c) => (
                  <td key={c.label} className="px-3 py-3 align-middle">{c.render(row)}</td>
                ))}
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-center text-light-on-surface-variant">
                  {!rows ? 'Memuat dokumen…' : query ? 'Tidak ada dokumen yang cocok dengan pencarian.' : empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows && filtered.length > 0 && (
        <Pagination page={current} totalPages={pages} totalItems={filtered.length} shownCount={shown.length}
          pageSize={PAGE_SIZE} noun="dokumen" onPageChange={setPage} />
      )}
    </section>
  );
}
