import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/StatCard';
import { Plus, Search, Pencil, Trash2, Calendar, Clock, Stethoscope, User, Building2 } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { errorMessage } from '@/lib/api';
import type { Appointment, AppointmentStatus, Paginated } from '@/types';
import { useForm } from 'react-hook-form';

const STATUSES: AppointmentStatus[] = [
  'PROGRAMADA',
  'PENDIENTE_CONFIRMACION',
  'CONFIRMADA',
  'CANCELADA',
  'REPROGRAMADA',
  'ATENDIDA',
  'AUSENTE',
];

export default function Appointments() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [dentist, setDentist] = useState('');
  const [page, setPage] = useState(1);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [deleting, setDeleting] = useState<Appointment | null>(null);
  const [statusTarget, setStatusTarget] = useState<Appointment | null>(null);
  const [newStatus, setNewStatus] = useState<AppointmentStatus>('CONFIRMADA');
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data: options } = useQuery({
    queryKey: ['appointment-options'],
    queryFn: async () => (await api.get('/appointments/options')).data.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['appointments', debounced, status, specialty, dentist, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), pageSize: '12' });
      if (debounced) params.set('search', debounced);
      if (status) params.set('status', status);
      if (specialty) params.set('specialtyId', specialty);
      if (dentist) params.set('dentistId', dentist);
      const res = await api.get(`/appointments?${params.toString()}`);
      return res.data as Paginated<Appointment>;
    },
  });

  const form = useForm<any>({ defaultValues: { durationMin: 45, status: 'PROGRAMADA' } });
  const rescheduleForm = useForm<any>({ defaultValues: { durationMin: 45 } });

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.reset({
        patientId: editing.patientId,
        specialtyId: editing.specialtyId,
        dentistId: editing.dentistId,
        officeId: editing.officeId,
        date: editing.startsAt.slice(0, 10),
        time: editing.startsAt.slice(11, 16),
        durationMin: editing.durationMin,
        status: editing.status,
        observations: editing.observations ?? '',
      });
    } else {
      form.reset({ durationMin: 45, status: 'PROGRAMADA', date: new Date().toISOString().slice(0, 10), time: '09:00' });
    }
  }, [open, editing, form]);

  const specialties = options?.specialties ?? [];
  const dentists = options?.dentists ?? [];
  const offices = options?.offices ?? [];
  const patients = options?.patients ?? [];

  const filteredDentists = useMemo(
    () => dentists.filter((d: any) => !form.watch('specialtyId') || d.specialtyId === form.watch('specialtyId')),
    [dentists, form],
  );

  const saveMutation = useMutation({
    mutationFn: async (values: any) => {
      if (editing) await api.put(`/appointments/${editing.id}`, values);
      else await api.post('/appointments', values);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      setOpen(false);
      setEditing(null);
    },
    onError: (err) => alert(errorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: async () => {
      if (!statusTarget) return;
      await api.patch(`/appointments/${statusTarget.id}/status`, { status: newStatus, reason: 'Actualización manual desde panel' });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      setStatusTarget(null);
    },
    onError: (err) => alert(errorMessage(err)),
  });

  const rescheduleMutation = useMutation({
    mutationFn: async (values: any) => {
      if (!rescheduleTarget) return;
      await api.patch(`/appointments/${rescheduleTarget.id}/reschedule`, values);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      setRescheduleTarget(null);
    },
    onError: (err) => alert(errorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/appointments/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      setDeleting(null);
    },
    onError: (err) => alert(errorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Citas odontológicas"
        description="Programación, confirmación, cancelación y reprogramación de citas."
        icon={Calendar}
        actions={
          <button
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" /> Nueva cita
          </button>
        }
      />

      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar paciente, código, odontólogo…" className="input-base pl-10" />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-base">
            <option value="">Todos los estados</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
            ))}
          </select>
          <select value={specialty} onChange={(e) => { setSpecialty(e.target.value); setPage(1); }} className="input-base">
            <option value="">Todas las especialidades</option>
            {specialties.map((s: any) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select value={dentist} onChange={(e) => { setDentist(e.target.value); setPage(1); }} className="input-base">
            <option value="">Todos los odontólogos</option>
            {dentists.map((d: any) => (
              <option key={d.id} value={d.id}>Dr(a). {d.firstName} {d.lastName}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="table-th">Código</th>
                <th className="table-th">Fecha / Hora</th>
                <th className="table-th">Paciente</th>
                <th className="table-th">Especialidad</th>
                <th className="table-th">Odontólogo</th>
                <th className="table-th">Consultorio</th>
                <th className="table-th">Estado</th>
                <th className="table-th text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={8} className="py-10 text-center text-slate-500">Cargando citas…</td></tr>}
              {!isLoading && (data?.data ?? []).length === 0 && (
                <tr><td colSpan={8}><EmptyState icon={Calendar} title="Sin citas" description="No se encontraron citas con los filtros aplicados." /></td></tr>
              )}
              {(data?.data ?? []).map((a) => (
                <tr key={a.id} className="border-b border-slate-100 transition hover:bg-slate-50/60 last:border-0">
                  <td className="table-td font-mono text-[12px] text-slate-500">{a.code}</td>
                  <td className="table-td">
                    <div className="font-semibold">{formatDateTime(a.startsAt)}</div>
                    <div className="text-[11px] text-slate-400">{a.durationMin} min</div>
                  </td>
                  <td className="table-td">
                    <div className="font-semibold text-navy-900">{a.patient.firstName} {a.patient.lastName}</div>
                    <div className="text-[11px] text-slate-500">{a.patient.phone}</div>
                  </td>
                  <td className="table-td text-slate-600">{a.specialty.name}</td>
                  <td className="table-td text-slate-600">Dr(a). {a.dentist.firstName} {a.dentist.lastName}</td>
                  <td className="table-td text-slate-500">{a.office.name}</td>
                  <td className="table-td"><StatusBadge status={a.status} /></td>
                  <td className="table-td text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => { setStatusTarget(a); setNewStatus('CONFIRMADA'); }}
                        className="rounded-lg p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600"
                        title="Cambiar estado"
                      >
                        <CheckIcon />
                      </button>
                      <button
                        onClick={() => { setRescheduleTarget(a); rescheduleForm.reset({ date: a.startsAt.slice(0, 10), time: a.startsAt.slice(11, 16), dentistId: a.dentistId, officeId: a.officeId, durationMin: a.durationMin }); }}
                        className="rounded-lg p-2 text-slate-500 hover:bg-brand-50 hover:text-brand-600"
                        title="Reprogramar"
                      >
                        <Clock className="h-4 w-4" />
                      </button>
                      <button onClick={() => { setEditing(a); setOpen(true); }} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-800" title="Editar">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setDeleting(a)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Eliminar">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(data?.totalPages ?? 1) > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <span className="text-[12px] text-slate-500">{data?.total ?? 0} citas · Página {data?.page} de {data?.totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary btn-sm">Anterior</button>
              <button disabled={page >= (data?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)} className="btn-secondary btn-sm">Siguiente</button>
            </div>
          </div>
        )}
      </div>

      {/* Create / edit */}
      <Modal open={open} onClose={() => { setOpen(false); setEditing(null); }} title={editing ? 'Editar cita' : 'Nueva cita'} size="lg">
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Paciente</label>
              <select {...form.register('patientId')} className="input-base">
                <option value="">Seleccione un paciente</option>
                {patients.map((p: any) => (
                  <option key={p.id} value={p.id}>{p.code} · {p.firstName} {p.lastName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Especialidad</label>
              <select {...form.register('specialtyId')} className="input-base">
                <option value="">Seleccione</option>
                {specialties.map((s: any) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Odontólogo</label>
              <select {...form.register('dentistId')} className="input-base">
                <option value="">Seleccione</option>
                {filteredDentists.map((d: any) => (
                  <option key={d.id} value={d.id}>Dr(a). {d.firstName} {d.lastName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Consultorio</label>
              <select {...form.register('officeId')} className="input-base">
                <option value="">Seleccione</option>
                {offices.map((o: any) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Estado inicial</label>
              <select {...form.register('status')} className="input-base">
                {STATUSES.slice(0, 3).map((s) => (
                  <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Fecha</label>
              <input type="date" {...form.register('date')} className="input-base" />
            </div>
            <div>
              <label className="label">Hora</label>
              <input type="time" {...form.register('time')} className="input-base" />
            </div>
            <div>
              <label className="label">Duración (min)</label>
              <input type="number" min={15} max={240} {...form.register('durationMin', { valueAsNumber: true })} className="input-base" />
            </div>
          </div>
          <div>
            <label className="label">Observaciones</label>
            <textarea {...form.register('observations')} className="input-base min-h-[70px]" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => { setOpen(false); setEditing(null); }} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
              {saveMutation.isPending ? 'Guardando…' : editing ? 'Actualizar cita' : 'Registrar cita'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Cambio de estado */}
      <Modal open={Boolean(statusTarget)} onClose={() => setStatusTarget(null)} title="Cambiar estado de la cita" size="sm">
        <div className="space-y-4">
          <div>
            <label className="label">Nuevo estado</label>
            <select value={newStatus} onChange={(e) => setNewStatus(e.target.value as AppointmentStatus)} className="input-base">
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setStatusTarget(null)} className="btn-secondary btn-sm">Cancelar</button>
            <button onClick={() => statusMutation.mutate()} disabled={statusMutation.isPending} className="btn-primary btn-sm">
              {statusMutation.isPending ? 'Aplicando…' : 'Aplicar'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Reprogramar */}
      <Modal open={Boolean(rescheduleTarget)} onClose={() => setRescheduleTarget(null)} title="Reprogramar cita" size="md">
        <form onSubmit={rescheduleForm.handleSubmit((v) => rescheduleMutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Nueva fecha</label>
              <input type="date" {...rescheduleForm.register('date')} className="input-base" />
            </div>
            <div>
              <label className="label">Nueva hora</label>
              <input type="time" {...rescheduleForm.register('time')} className="input-base" />
            </div>
            <div>
              <label className="label">Odontólogo</label>
              <select {...rescheduleForm.register('dentistId')} className="input-base">
                {dentists.map((d: any) => (
                  <option key={d.id} value={d.id}>Dr(a). {d.firstName} {d.lastName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Consultorio</label>
              <select {...rescheduleForm.register('officeId')} className="input-base">
                {offices.map((o: any) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Duración (min)</label>
              <input type="number" {...rescheduleForm.register('durationMin', { valueAsNumber: true })} className="input-base" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Motivo</label>
              <input {...rescheduleForm.register('reason')} className="input-base" placeholder="Ej. paciente solicitó cambio de horario" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRescheduleTarget(null)} className="btn-secondary">Cancelar</button>
            <button type="submit" disabled={rescheduleMutation.isPending} className="btn-primary">
              {rescheduleMutation.isPending ? 'Reprogramando…' : 'Reprogramar'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Eliminar cita"
        message={`¿Eliminar la cita ${deleting?.code}? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        danger
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

function CheckIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}
