import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { downloadCsv } from '@/lib/utils';
import { formatPercent } from '@/lib/utils';
import { BarChart3, Download, CheckCircle2, Target, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReportsData } from '@/types';

export default function Reports() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['reports', from, to],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await api.get(`/reports?${params.toString()}`);
      return res.data.data as ReportsData;
    },
  });

  const m = data?.metrics;
  const ba = data?.beforeAfter;

  function exportCsv() {
    if (!data) return;
    const rows: string[][] = [];
    rows.push(['Indicador', 'Valor']);
    rows.push(['Citas programadas', String(m?.totalAppointments ?? 0)]);
    rows.push(['Tasa de ausentismo (%)', (m?.absenceRate ?? 0).toFixed(1)]);
    rows.push(['Tasa de confirmación (%)', (m?.confirmationRate ?? 0).toFixed(1)]);
    rows.push(['Tasa de cancelación (%)', (m?.cancellationRate ?? 0).toFixed(1)]);
    rows.push(['Tasa de reprogramación (%)', (m?.rescheduleRate ?? 0).toFixed(1)]);
    rows.push(['Tasa de entrega (%)', (m?.deliveryRate ?? 0).toFixed(1)]);
    rows.push(['Recuperación de cupos (%)', (m?.slotRecoveryRate ?? 0).toFixed(1)]);
    rows.push([]);
    rows.push(['Mes', 'Total', 'Atendidas', 'Ausentes', 'Canceladas', 'Confirmadas']);
    (data.series ?? []).forEach((s) => rows.push([s.label, String(s.total), String(s.attended), String(s.absent), String(s.cancelled), String(s.confirmed)]));
    downloadCsv(`reporte-dental-premium-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reportes e indicadores"
        description="Métricas de ausentismo, confirmación, cancelación, reprogramación y entrega."
        icon={BarChart3}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input-base w-auto py-2 text-[13px]" />
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input-base w-auto py-2 text-[13px]" />
            <button onClick={exportCsv} className="btn-secondary">
              <Download className="h-4 w-4" /> Exportar CSV
            </button>
          </div>
        }
      />

      {isLoading && <div className="py-20 text-center text-slate-500">Cargando reportes…</div>}

      {!isLoading && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Tasa de ausentismo" value={formatPercent(m?.absenceRate ?? 0)} hint="Ausentes / (atendidas + ausentes)" icon={BarChart3} tone="danger" />
            <StatCard label="Tasa de confirmación" value={formatPercent(m?.confirmationRate ?? 0)} hint="Citas confirmadas / que requerían confirmación" icon={CheckCircle2} tone="success" />
            <StatCard label="Tasa de cancelación" value={formatPercent(m?.cancellationRate ?? 0)} hint="Canceladas / total programadas" icon={BarChart3} tone="warning" />
            <StatCard label="Tasa de reprogramación" value={formatPercent(m?.rescheduleRate ?? 0)} hint="Reprogramadas / total programadas" icon={RefreshCw} tone="brand" />
            <StatCard label="Tasa de entrega" value={formatPercent(m?.deliveryRate ?? 0)} hint="Entregados o leídos / válidos" icon={BarChart3} tone="brand" />
            <StatCard label="Recuperación de cupos" value={formatPercent(m?.slotRecoveryRate ?? 0)} hint={`${m?.recoveredSlots ?? 0} de ${m?.cancelledSlots ?? 0}`} icon={Target} tone="success" />
          </div>

          {ba && (
            <div className="card p-5">
              <div className="section-title mb-4">Comparación antes / después de la implementación</div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Antes</div>
                  <div className="mt-2 text-[13px] text-navy-800">Ausentismo: <strong>{formatPercent(ba.absence.beforeRate)}</strong></div>
                  <div className="text-[13px] text-navy-800">Confirmación: <strong>{formatPercent(ba.confirmation.beforeRate)}</strong></div>
                  <div className="mt-1 text-[11.5px] text-slate-500">{ba.before.totalAppointments} citas</div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Después</div>
                  <div className="mt-2 text-[13px] text-emerald-800">Ausentismo: <strong>{formatPercent(ba.absence.afterRate)}</strong></div>
                  <div className="text-[13px] text-emerald-800">Confirmación: <strong>{formatPercent(ba.confirmation.afterRate)}</strong></div>
                  <div className="mt-1 text-[11.5px] text-emerald-700">{ba.after.totalAppointments} citas</div>
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4 text-[13px] text-brand-800">
                Reducción relativa del ausentismo: <strong>{ba.absence.relativeReduction.toFixed(1)}%</strong> ·
                Reducción en puntos porcentuales: <strong>{ba.absence.percentagePoints.toFixed(1)} pp</strong> ·
                Meta: {ba.absence.goalRelative}% {ba.absence.goalMet ? '✅ alcanzada' : '❌ pendiente'}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <div className="section-title mb-4">Evolución mensual</div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data?.series ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="total" name="Total" stroke="#176B87" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="attended" name="Atendidas" stroke="#16A34A" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="absent" name="Ausentes" stroke="#DC2626" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="cancelled" name="Canceladas" stroke="#64748B" strokeWidth={2} strokeDasharray="4 4" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <div className="section-title mb-4">Citas por especialidad</div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.bySpecialty ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} interval={0} angle={-20} textAnchor="end" height={60} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Bar dataKey="value" fill="#176B87" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <div className="section-title mb-3">Definiciones de indicadores</div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {Object.entries(data?.definitions ?? {}).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="text-[12px] font-bold text-navy-800">{k}</div>
                  <div className="mt-0.5 text-[12px] text-slate-500">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function RefreshCwIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 2v6h-6" /><path d="M3 12a9 9 0 0 1 15-6.7L21 8" /><path d="M3 22v-6h6" /><path d="M21 12a9 9 0 0 1-15 6.7L3 16" /></svg>;
}
