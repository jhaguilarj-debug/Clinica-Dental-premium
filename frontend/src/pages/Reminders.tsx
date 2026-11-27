import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/StatCard';
import { Play, RefreshCw, RotateCcw, Bell, AlertTriangle } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { errorMessage } from '@/lib/api';
import type { ReminderJob, Paginated } from '@/types';

export default function Reminders() {
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);

  const { data: stats } = useQuery({
    queryKey: ['reminder-stats'],
    queryFn: async () => (await api.get('/reminders/stats')).data.data,
    refetchInterval: 15000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['reminders', status, type, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), pageSize: '15' });
      if (status) params.set('status', status);
      if (type) params.set('type', type);
      const res = await api.get(`/reminders?${params.toString()}`);
      return res.data as Paginated<ReminderJob>;
    },
  });

  const runMutation = useMutation({
    mutationFn: async () => (await api.post('/reminders/run')).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reminders'] });
      qc.invalidateQueries({ queryKey: ['reminder-stats'] });
    },
    onError: (err) => alert(errorMessage(err)),
  });

  const ensureMutation = useMutation({
    mutationFn: async () => (await api.post('/reminders/ensure')).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reminders'] });
      qc.invalidateQueries({ queryKey: ['reminder-stats'] });
    },
    onError: (err) => alert(errorMessage(err)),
  });

  const retryMutation = useMutation({
    mutationFn: async (id: string) => (await api.post(`/reminders/${id}/retry`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reminders'] });
      qc.invalidateQueries({ queryKey: ['reminder-stats'] });
    },
    onError: (err) => alert(errorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Recordatorios automáticos"
        description="Motor de tareas programadas: envíos 24 h y 3 h antes, con control de duplicados y reintentos."
        icon={Bell}
        actions={
          <>
            <button onClick={() => ensureMutation.mutate()} disabled={ensureMutation.isPending} className="btn-secondary">
              <RefreshCw className="h-4 w-4" /> Asegurar jobs
            </button>
            <button onClick={() => runMutation.mutate()} disabled={runMutation.isPending} className="btn-primary">
              <Play className="h-4 w-4" /> Ejecutar ahora
            </button>
          </>
        }
      />

      {stats?.testMode && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span><strong>Modo pruebas:</strong> los recordatorios vencidos se procesan pero no se envían a Meta; quedan como "Modo pruebas/Omitido".</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MiniStat label="Pendientes" value={stats?.pending ?? 0} tone="warning" />
        <MiniStat label="Enviados" value={stats?.sent ?? 0} tone="success" />
        <MiniStat label="Fallidos" value={stats?.failed ?? 0} tone="danger" />
        <MiniStat label="Omitidos" value={stats?.skipped ?? 0} tone="muted" />
      </div>

      <div className="card p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-base w-full md:w-44">
            <option value="">Todos los estados</option>
            {['PENDING', 'PROCESSING', 'SENT', 'FAILED', 'SKIPPED', 'CANCELLED'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="input-base w-full md:w-44">
            <option value="">Todos los tipos</option>
            <option value="REMINDER_24H">24 horas</option>
            <option value="REMINDER_3H">3 horas</option>
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="table-th">Programado</th>
                <th className="table-th">Tipo</th>
                <th className="table-th">Cita</th>
                <th className="table-th">Paciente</th>
                <th className="table-th">Estado</th>
                <th className="table-th">Intentos</th>
                <th className="table-th">Último error</th>
                <th className="table-th text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={8} className="py-10 text-center text-slate-500">Cargando recordatorios…</td></tr>}
              {!isLoading && (data?.data ?? []).length === 0 && (
                <tr><td colSpan={8}><EmptyState icon={Bell} title="Sin recordatorios" description="No hay jobs que coincidan con los filtros." /></td></tr>
              )}
              {(data?.data ?? []).map((r) => (
                <tr key={r.id} className="border-b border-slate-100 last:border-0">
                  <td className="table-td text-[12px]">{formatDateTime(r.scheduledFor)}</td>
                  <td className="table-td font-semibold">{r.type === 'REMINDER_24H' ? '24 h antes' : '3 h antes'}</td>
                  <td className="table-td font-mono text-[12px] text-slate-500">{r.appointment?.code}</td>
                  <td className="table-td">{r.appointment?.patient.firstName} {r.appointment?.patient.lastName}</td>
                  <td className="table-td"><StatusBadge status={r.status} kind="message" /></td>
                  <td className="table-td text-center">{r.attempts}/{r.maxAttempts}</td>
                  <td className="table-td max-w-[220px] truncate text-[11.5px] text-slate-500">{r.lastError || '—'}</td>
                  <td className="table-td text-right">
                    {r.status !== 'SENT' && (
                      <button onClick={() => retryMutation.mutate(r.id)} disabled={retryMutation.isPending} className="rounded-lg p-2 text-slate-500 hover:bg-brand-50 hover:text-brand-600" title="Reintentar">
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(data?.totalPages ?? 1) > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <span className="text-[12px] text-slate-500">{data?.total ?? 0} recordatorios · Página {data?.page} de {data?.totalPages}</span>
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

function MiniStat({ label, value, tone }: { label: string; value: number; tone: 'success' | 'danger' | 'warning' | 'muted' }) {
  const colors = {
    success: 'text-emerald-700',
    danger: 'text-red-700',
    warning: 'text-amber-700',
    muted: 'text-slate-600',
  };
  return (
    <div className="card p-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-1 font-display text-[24px] font-extrabold ${colors[tone]}`}>{value}</div>
    </div>
  );
}
