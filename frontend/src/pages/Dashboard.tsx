import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/StatCard';
import { PERIODS } from '@/lib/constants';
import { formatDateTime, formatPercent } from '@/lib/utils';
import {
  Users,
  CalendarCheck,
  CalendarX,
  UserX,
  Bell,
  Send,
  AlertTriangle,
  TrendingUp,
  CheckCircle2,
  Activity,
  RefreshCcw,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardData } from '@/types';

const COLORS = ['#176B87', '#7C3AED', '#DC2626', '#0F766E', '#EA580C', '#475569', '#DB2777', '#16A34A'];

export default function Dashboard() {
  const [period, setPeriod] = useState('30d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['dashboard', period, from, to],
    queryFn: async () => {
      const params = new URLSearchParams({ period });
      if (period === 'custom') {
        if (from) params.set('from', from);
        if (to) params.set('to', to);
      }
      const res = await api.get(`/dashboard?${params.toString()}`);
      return res.data.data as DashboardData;
    },
  });

  const m = data?.metrics;
  const beforeAfter = data?.beforeAfter;

  const monthlyData = useMemo(() => data?.charts.monthly ?? [], [data]);
  const specialtyData = useMemo(() => data?.charts.bySpecialty ?? [], [data]);
  const statusData = useMemo(
    () =>
      (data?.charts.statusDistribution ?? []).map((s) => ({
        name: s.status.replace(/_/g, ' '),
        value: s.value,
      })),
    [data],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard operativo"
        description="Indicadores reales calculados a partir de citas, mensajes y recordatorios."
        icon={Activity}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="input-base w-auto py-2 text-[13px]"
            >
              {PERIODS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            {period === 'custom' && (
              <>
                <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input-base w-auto py-2 text-[13px]" />
                <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input-base w-auto py-2 text-[13px]" />
              </>
            )}
            <button onClick={() => refetch()} className="btn-secondary btn-sm">
              Actualizar
            </button>
          </div>
        }
      />

      {data?.testMode && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            <strong>Modo pruebas de WhatsApp activo.</strong> Los recordatorios se registran como "Modo pruebas" y no se envían a Meta ni se marcan como entregados.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pacientes registrados" value={m?.totalPatients ?? 0} hint={`${m?.newPatients ?? 0} nuevos en el periodo`} icon={Users} tone="brand" />
        <StatCard label="Citas programadas" value={m?.scheduled ?? 0} hint={`${m?.confirmed ?? 0} confirmadas`} icon={CalendarCheck} tone="navy" />
        <StatCard label="Citas atendidas" value={m?.attended ?? 0} hint={`Ausencias: ${m?.absent ?? 0}`} icon={CheckCircle2} tone="success" />
        <StatCard label="Citas canceladas" value={m?.cancelled ?? 0} hint={`Reprogramadas: ${m?.rescheduled ?? 0}`} icon={CalendarX} tone="danger" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tasa de ausentismo" value={formatPercent(m?.absenceRate ?? 0)} hint="Meta: reducción relativa ≥ 15%" icon={UserX} tone="danger" />
        <StatCard label="Tasa de confirmación" value={formatPercent(m?.confirmationRate ?? 0)} hint="Citas con confirmación registrada" icon={CalendarCheck} tone="success" />
        <StatCard label="Tasa de entrega" value={formatPercent(m?.deliveryRate ?? 0)} hint="Mensajes entregados o leídos" icon={Send} tone="brand" />
        <StatCard label="Recuperación de cupos" value={formatPercent(m?.slotRecoveryRate ?? 0)} hint={`${m?.recoveredSlots ?? 0} de ${m?.cancelledSlots ?? 0} cupos`} icon={RefreshCcw} tone="warning" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="section-title">Asistencia y ausentismo mensual</div>
              <div className="text-[12px] text-slate-500">Últimos 6 meses</div>
            </div>
            <TrendingUp className="h-4 w-4 text-brand-500" />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData}>
                <defs>
                  <linearGradient id="gAttended" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16A34A" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gAbsent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#DC2626" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#DC2626" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="attended" name="Atendidas" stroke="#16A34A" fill="url(#gAttended)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="absent" name="Ausentes" stroke="#DC2626" fill="url(#gAbsent)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="cancelled" name="Canceladas" stroke="#64748B" fill="transparent" strokeWidth={2} strokeDasharray="4 4" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <div className="section-title">Citas por especialidad</div>
            <div className="text-[12px] text-slate-500">Periodo seleccionado</div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={specialtyData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                  {specialtyData.map((entry, index) => (
                    <Cell key={entry.name} fill={entry.color || COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5">
          <div className="mb-4">
            <div className="section-title">Estado de citas</div>
            <div className="text-[12px] text-slate-500">Distribución en el periodo</div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis dataKey="name" type="category" width={150} tick={{ fontSize: 10.5, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="value" fill="#176B87" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="section-title">Antes vs. después de la implementación</div>
              <div className="text-[12px] text-slate-500">
                Ventanas de 90 días alrededor del {beforeAfter ? new Date(beforeAfter.implementationDate).toLocaleDateString('es-PE') : '—'}
              </div>
            </div>
            {beforeAfter?.absence.goalMet && (
              <span className="badge border border-emerald-200 bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-3 w-3" /> Meta de reducción alcanzada
              </span>
            )}
          </div>
          {beforeAfter ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Ausentismo antes</div>
                <div className="kpi-value mt-1">{formatPercent(beforeAfter.absence.beforeRate)}</div>
                <div className="mt-1 text-[11.5px] text-slate-500">Confirmación: {formatPercent(beforeAfter.confirmation.beforeRate)}</div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Ausentismo después</div>
                <div className="kpi-value mt-1 text-emerald-700">{formatPercent(beforeAfter.absence.afterRate)}</div>
                <div className="mt-1 text-[11.5px] text-emerald-700">Confirmación: {formatPercent(beforeAfter.confirmation.afterRate)}</div>
              </div>
              <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Reducción</div>
                <div className="kpi-value mt-1 text-brand-700">
                  {beforeAfter.absence.relativeReduction.toFixed(1)}%
                </div>
                <div className="mt-1 text-[11.5px] text-brand-700">
                  {beforeAfter.absence.percentagePoints.toFixed(1)} puntos porcentuales · Meta {beforeAfter.absence.goalRelative}%
                </div>
              </div>
            </div>
          ) : (
            <div className="text-[13px] text-slate-500">Configure la fecha de implementación en Configuración para ver la comparación.</div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="section-title">Citas de hoy</div>
            <span className="badge border border-brand-200 bg-brand-50 text-brand-700">{data?.todayAppointments.length ?? 0}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="table-th">Hora</th>
                  <th className="table-th">Paciente</th>
                  <th className="table-th">Especialidad</th>
                  <th className="table-th">Estado</th>
                </tr>
              </thead>
              <tbody>
                {(data?.todayAppointments ?? []).slice(0, 8).map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 last:border-0">
                    <td className="table-td font-semibold">{formatDateTime(a.startsAt, 'HH:mm')}</td>
                    <td className="table-td">{a.patient.firstName} {a.patient.lastName}</td>
                    <td className="table-td text-slate-500">{a.specialty.name}</td>
                    <td className="table-td"><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
                {(data?.todayAppointments ?? []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[13px] text-slate-500">
                      No hay citas programadas para hoy.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="section-title">Alertas recientes</div>
            <Bell className="h-4 w-4 text-slate-400" />
          </div>
          <div className="space-y-2">
            {(data?.alerts ?? []).length === 0 && (
              <div className="py-8 text-center text-[13px] text-slate-500">Sin alertas pendientes.</div>
            )}
            {(data?.alerts ?? []).map((n) => (
              <div key={n.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      n.severity === 'CRITICAL'
                        ? 'bg-red-50 text-red-600'
                        : n.severity === 'WARNING'
                          ? 'bg-amber-50 text-amber-600'
                          : n.severity === 'SUCCESS'
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-brand-50 text-brand-600'
                    }`}
                  >
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-navy-800">{n.title}</div>
                    <div className="mt-0.5 line-clamp-2 text-[12px] text-slate-500">{n.message}</div>
                    <div className="mt-1 text-[10.5px] text-slate-400">{formatDateTime(n.createdAt)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
