import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime, formatDate } from '@/lib/utils';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import type { Appointment } from '@/types';

const VIEWS = ['day', 'week', 'month'] as const;

export default function CalendarPage() {
  const [view, setView] = useState<(typeof VIEWS)[number]>('week');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const { data, isLoading } = useQuery({
    queryKey: ['calendar', view, date],
    queryFn: async () => {
      const res = await api.get(`/calendar?view=${view}&date=${date}`);
      return res.data.data as { view: string; start: string; end: string; appointments: Appointment[]; summary: any };
    },
  });

  const appointments = data?.appointments ?? [];

  function shift(days: number) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    setDate(d.toISOString().slice(0, 10));
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Calendario de citas"
        description="Vista diaria, semanal y mensual por profesional y consultorio."
        icon={CalendarIcon}
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              {VIEWS.map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition ${
                    view === v ? 'bg-brand-500 text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {v === 'day' ? 'Día' : v === 'week' ? 'Semana' : 'Mes'}
                </button>
              ))}
            </div>
            <button onClick={() => shift(view === 'month' ? -30 : view === 'week' ? -7 : -1)} className="btn-secondary btn-sm">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input-base w-auto py-2 text-[13px]" />
            <button onClick={() => shift(view === 'month' ? 30 : view === 'week' ? 7 : 1)} className="btn-secondary btn-sm">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        }
      />

      <div className="card p-4">
        <div className="mb-4 flex flex-wrap items-center gap-3 text-[12.5px]">
          <span className="badge border border-slate-200 bg-slate-100 text-slate-700">Total {data?.summary?.total ?? 0}</span>
          <span className="badge border border-emerald-200 bg-emerald-50 text-emerald-700">Confirmadas {data?.summary?.confirmed ?? 0}</span>
          <span className="badge border border-amber-200 bg-amber-50 text-amber-700">Pendientes {data?.summary?.pending ?? 0}</span>
          <span className="badge border border-red-200 bg-red-50 text-red-700">Canceladas {data?.summary?.cancelled ?? 0}</span>
        </div>

        {isLoading && <div className="py-16 text-center text-slate-500">Cargando calendario…</div>}

        {!isLoading && view === 'day' && (
          <div className="space-y-2">
            {appointments.length === 0 && <div className="py-10 text-center text-slate-500">Sin citas en este día.</div>}
            {appointments.map((a) => (
              <div key={a.id} className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
                <div className="w-20 shrink-0 text-center">
                  <div className="font-display text-[15px] font-bold text-navy-900">{formatDateTime(a.startsAt, 'HH:mm')}</div>
                  <div className="text-[11px] text-slate-400">{a.durationMin} min</div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-navy-900">{a.patient.firstName} {a.patient.lastName}</div>
                  <div className="text-[12px] text-slate-500">
                    {a.specialty.name} · Dr(a). {a.dentist.firstName} {a.dentist.lastName} · {a.office.name}
                  </div>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        )}

        {!isLoading && view === 'week' && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
            {Array.from({ length: 7 }).map((_, i) => {
              const d = new Date(data?.start ?? date);
              d.setDate(d.getDate() + i);
              const dayStr = d.toISOString().slice(0, 10);
              const dayAppts = appointments.filter((a) => a.startsAt.slice(0, 10) === dayStr);
              return (
                <div key={dayStr} className="rounded-xl border border-slate-200 bg-slate-50/60 p-2">
                  <div className="mb-2 text-center">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{d.toLocaleDateString('es-PE', { weekday: 'short' })}</div>
                    <div className="font-display text-[15px] font-bold text-navy-900">{d.getDate()}</div>
                  </div>
                  <div className="space-y-1.5">
                    {dayAppts.map((a) => (
                      <div key={a.id} className="rounded-lg bg-white p-2 text-[11px] shadow-sm ring-1 ring-slate-200">
                        <div className="font-bold text-navy-900">{formatDateTime(a.startsAt, 'HH:mm')}</div>
                        <div className="truncate text-slate-600">{a.patient.firstName} {a.patient.lastName}</div>
                        <div className="truncate text-slate-400">{a.specialty.name}</div>
                      </div>
                    ))}
                    {dayAppts.length === 0 && <div className="py-3 text-center text-[10px] text-slate-400">Libre</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!isLoading && view === 'month' && (
          <div>
            <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
                <div key={d} className="py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: 42 }).map((_, i) => {
                const base = new Date(data?.start ?? date);
                const cell = new Date(base);
                cell.setDate(base.getDate() + i);
                const cellStr = cell.toISOString().slice(0, 10);
                const inMonth = cell.getMonth() === new Date(date).getMonth();
                const cellAppts = appointments.filter((a) => a.startsAt.slice(0, 10) === cellStr);
                return (
                  <button
                    key={cellStr}
                    onClick={() => { setDate(cellStr); setView('day'); }}
                    className={`min-h-[78px] rounded-lg border p-1.5 text-left transition ${
                      inMonth ? 'border-slate-200 bg-white hover:border-brand-300' : 'border-slate-100 bg-slate-50/60 text-slate-400'
                    }`}
                  >
                    <div className={`text-[11px] font-bold ${inMonth ? 'text-navy-800' : 'text-slate-400'}`}>{cell.getDate()}</div>
                    <div className="mt-1 space-y-0.5">
                      {cellAppts.slice(0, 3).map((a) => (
                        <div key={a.id} className="truncate rounded bg-brand-50 px-1 text-[9.5px] font-semibold text-brand-700">
                          {formatDateTime(a.startsAt, 'HH:mm')} {a.patient.lastName}
                        </div>
                      ))}
                      {cellAppts.length > 3 && (
                        <div className="text-[9.5px] font-semibold text-slate-500">+{cellAppts.length - 3} más</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
