import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { Plus, Search } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { errorMessage } from '@/lib/api';
import type { WaitlistEntry, Paginated } from '@/types';

export default function Waitlist() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patientId: '', specialtyId: '', preferredTime: 'INDIFERENTE', priority: 3, notes: '' });

  const { data: options } = useQuery({ queryKey: ['appointment-options'], queryFn: async () => (await api.get('/appointments/options')).data.data });
  const { data } = useQuery({
    queryKey: ['waitlist', page],
    queryFn: async () => {
      const res = await api.get(`/waitlist?page=${page}&pageSize=15`);
      return res.data as Paginated<WaitlistEntry>;
    },
  });

  const patients = options?.patients ?? [];
  const specialties = options?.specialties ?? [];

  const createMutation = useMutation({
    mutationFn: async () => api.post('/waitlist', form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['waitlist'] });
      setOpen(false);
      setForm({ patientId: '', specialtyId: '', preferredTime: 'INDIFERENTE', priority: 3, notes: '' });
    },
    onError: (err) => alert(errorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => api.put(`/waitlist/${id}`, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['waitlist'] }),
    onError: (err) => alert(errorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Lista de espera"
        description="Pacientes interesados en cupos liberados. La reasignación siempre requiere confirmación."
        icon={ListOrderedIcon}
        actions={
          <button onClick={() => setOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Agregar a lista
          </button>
        }
      />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="table-th">Paciente</th>
                <th className="table-th">Especialidad</th>
                <th className="table-th">Preferencia</th>
                <th className="table-th">Prioridad</th>
                <th className="table-th">Estado</th>
                <th className="table-th">Registrado</th>
                <th className="table-th text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {(data?.data ?? []).length === 0 && (
                <tr><td colSpan={7} className="py-10 text-center text-slate-500">Sin pacientes en lista de espera.</td></tr>
              )}
              {(data?.data ?? []).map((w) => (
                <tr key={w.id} className="border-b border-slate-100 last:border-0">
                  <td className="table-td font-semibold">{w.patient.firstName} {w.patient.lastName}</td>
                  <td className="table-td">{w.specialty.name}</td>
                  <td className="table-td text-slate-500">{w.preferredTime} · {(w.preferredDays ?? []).join(', ') || 'Cualquier día'}</td>
                  <td className="table-td text-center">{w.priority}</td>
                  <td className="table-td"><StatusBadge status={w.status} kind="patient" /></td>
                  <td className="table-td text-[12px] text-slate-500">{formatDateTime(w.createdAt, 'dd/MM/yyyy')}</td>
                  <td className="table-td text-right">
                    <select
                      value={w.status}
                      onChange={(e) => updateMutation.mutate({ id: w.id, payload: { status: e.target.value } })}
                      className="input-base w-auto py-1.5 text-[12px]"
                    >
                      {['ACTIVO', 'NOTIFICADO', 'CONTACTADO', 'AGENDADO', 'EXPIRADO', 'CANCELADO'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Agregar a lista de espera" size="md">
        <div className="space-y-4">
          <div>
            <label className="label">Paciente</label>
            <select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })} className="input-base">
              <option value="">Seleccione</option>
              {patients.map((p: any) => (
                <option key={p.id} value={p.id}>{p.code} · {p.firstName} {p.lastName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Especialidad</label>
            <select value={form.specialtyId} onChange={(e) => setForm({ ...form, specialtyId: e.target.value })} className="input-base">
              <option value="">Seleccione</option>
              {specialties.map((s: any) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Preferencia horaria</label>
              <select value={form.preferredTime} onChange={(e) => setForm({ ...form, preferredTime: e.target.value })} className="input-base">
                <option value="MANANA">Mañana</option>
                <option value="TARDE">Tarde</option>
                <option value="INDIFERENTE">Indiferente</option>
              </select>
            </div>
            <div>
              <label className="label">Prioridad (1-5)</label>
              <input type="number" min={1} max={5} value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })} className="input-base" />
            </div>
          </div>
          <div>
            <label className="label">Notas</label>
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-base min-h-[70px]" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setOpen(false)} className="btn-secondary">Cancelar</button>
            <button onClick={() => createMutation.mutate()} disabled={createMutation.isPending} className="btn-primary">
              {createMutation.isPending ? 'Guardando…' : 'Agregar'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ListOrderedIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></svg>;
}
