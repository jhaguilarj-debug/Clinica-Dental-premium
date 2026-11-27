import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatDateTime } from '@/lib/utils';

export default function AuditLogs() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data } = useQuery({
    queryKey: ['audit-logs', search, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (search) params.set('search', search);
      const res = await api.get(`/audit-logs?${params.toString()}`);
      return res.data;
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Auditoría" description="Registro de operaciones realizadas en el sistema." icon={ShieldIcon} />

      <div className="card p-4">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar por acción, entidad o usuario…" className="input-base" />
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="table-th">Fecha</th>
                <th className="table-th">Usuario</th>
                <th className="table-th">Rol</th>
                <th className="table-th">Acción</th>
                <th className="table-th">Entidad</th>
                <th className="table-th">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {(data?.data ?? []).map((l: any) => (
                <tr key={l.id} className="border-b border-slate-100 last:border-0">
                  <td className="table-td text-[12px] text-slate-500">{formatDateTime(l.createdAt)}</td>
                  <td className="table-td font-semibold">{l.user ? `${l.user.firstName} ${l.user.lastName}` : 'Sistema'}</td>
                  <td className="table-td text-slate-500">{l.user?.role?.code ?? '—'}</td>
                  <td className="table-td font-mono text-[11.5px]">{l.action}</td>
                  <td className="table-td text-slate-500">{l.entity}</td>
                  <td className="table-td max-w-[260px] truncate text-[11.5px] text-slate-500">{l.details ? JSON.stringify(l.details) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(data?.totalPages ?? 1) > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <span className="text-[12px] text-slate-500">{data?.total ?? 0} registros · Página {data?.page} de {data?.totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary btn-sm">Anterior</button>
              <button disabled={page >= (data?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)} className="btn-secondary btn-sm">Siguiente</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
}
