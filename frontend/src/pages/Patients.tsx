import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/StatCard';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Plus, Search, Pencil, Trash2, Phone, Mail, Calendar, ShieldCheck, Users } from 'lucide-react';
import { formatDateTime, patientName } from '@/lib/utils';
import { errorMessage } from '@/lib/api';
import type { Patient, Paginated } from '@/types';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const patientSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  phone: z.string().min(9),
  email: z.string().email().optional().or(z.literal('')),
  documentType: z.string().optional(),
  documentNumber: z.string().optional(),
  birthDate: z.string().optional(),
  notes: z.string().optional(),
  consent: z.boolean().optional(),
  consentSource: z.string().optional(),
  status: z.enum(['ACTIVO', 'INACTIVO', 'BLOQUEADO']).optional(),
});

type PatientForm = z.infer<typeof patientSchema>;

export default function Patients() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [consent, setConsent] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [deleting, setDeleting] = useState<Patient | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading } = useQuery({
    queryKey: ['patients', debounced, status, consent, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), pageSize: '12' });
      if (debounced) params.set('search', debounced);
      if (status) params.set('status', status);
      if (consent) params.set('consentStatus', consent);
      const res = await api.get(`/patients?${params.toString()}`);
      return res.data as Paginated<Patient>;
    },
  });

  const form = useForm<PatientForm>({ resolver: zodResolver(patientSchema) });

  const createMutation = useMutation({
    mutationFn: async (values: PatientForm) => {
      if (editing) {
        await api.put(`/patients/${editing.id}`, values);
      } else {
        await api.post('/patients', values);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patients'] });
      setOpen(false);
      setEditing(null);
      form.reset();
    },
    onError: (err) => alert(errorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/patients/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patients'] });
      setDeleting(null);
    },
    onError: (err) => alert(errorMessage(err)),
  });

  function openCreate() {
    setEditing(null);
    form.reset({ consent: true, consentSource: 'Recepción presencial', status: 'ACTIVO' });
    setOpen(true);
  }

  function openEdit(p: Patient) {
    setEditing(p);
    form.reset({
      firstName: p.firstName,
      lastName: p.lastName,
      phone: p.phone,
      email: p.email ?? '',
      documentType: p.documentType ?? 'DNI',
      documentNumber: p.documentNumber ?? '',
      birthDate: p.birthDate ? p.birthDate.slice(0, 10) : '',
      notes: p.notes ?? '',
      status: p.status,
    });
    setOpen(true);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pacientes"
        description="Registro, consentimiento y seguimiento de pacientes de la clínica."
        icon={Users}
        actions={
          <button onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" /> Nuevo paciente
          </button>
        }
      />

      <div className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por nombre, código, teléfono o DNI…"
              className="input-base pl-10"
            />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-base w-full lg:w-40">
            <option value="">Todos los estados</option>
            <option value="ACTIVO">Activo</option>
            <option value="INACTIVO">Inactivo</option>
            <option value="BLOQUEADO">Bloqueado</option>
          </select>
          <select value={consent} onChange={(e) => { setConsent(e.target.value); setPage(1); }} className="input-base w-full lg:w-44">
            <option value="">Todo consentimiento</option>
            <option value="OTORGADO">Autorizado</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="REVOCADO">Revocado</option>
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="table-th">Código</th>
                <th className="table-th">Paciente</th>
                <th className="table-th">Teléfono / WhatsApp</th>
                <th className="table-th">Consentimiento</th>
                <th className="table-th">Estado</th>
                <th className="table-th">Citas</th>
                <th className="table-th text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[13px] text-slate-500">
                    Cargando pacientes…
                  </td>
                </tr>
              )}
              {!isLoading && (data?.data ?? []).length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <EmptyState icon={Users} title="Sin pacientes" description="Registra el primer paciente para comenzar." />
                  </td>
                </tr>
              )}
              {(data?.data ?? []).map((p) => (
                <tr key={p.id} className="border-b border-slate-100 transition hover:bg-slate-50/60 last:border-0">
                  <td className="table-td font-mono text-[12px] text-slate-500">{p.code}</td>
                  <td className="table-td">
                    <div className="font-semibold text-navy-900">{patientName(p)}</div>
                    <div className="text-[11.5px] text-slate-500">{p.email || 'Sin correo'}</div>
                  </td>
                  <td className="table-td">
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {p.phone}
                    </div>
                  </td>
                  <td className="table-td">
                    <StatusBadge status={p.consentStatus} kind="consent" />
                  </td>
                  <td className="table-td">
                    <StatusBadge status={p.status} kind="patient" />
                  </td>
                  <td className="table-td text-center">
                    <span className="badge border border-slate-200 bg-slate-100 text-slate-700">{p._count?.appointments ?? 0}</span>
                  </td>
                  <td className="table-td text-right">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => openEdit(p)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-800">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setDeleting(p)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600">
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
            <span className="text-[12px] text-slate-500">
              {data?.total ?? 0} pacientes · Página {data?.page} de {data?.totalPages}
            </span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary btn-sm">
                Anterior
              </button>
              <button disabled={page >= (data?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)} className="btn-secondary btn-sm">
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      <Modal open={open} onClose={() => { setOpen(false); setEditing(null); }} title={editing ? 'Editar paciente' : 'Nuevo paciente'} size="lg">
        <form onSubmit={form.handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Nombres</label>
              <input {...form.register('firstName')} className="input-base" />
            </div>
            <div>
              <label className="label">Apellidos</label>
              <input {...form.register('lastName')} className="input-base" />
            </div>
            <div>
              <label className="label">Teléfono / WhatsApp</label>
              <input {...form.register('phone')} className="input-base" placeholder="987654321" />
            </div>
            <div>
              <label className="label">Correo (opcional)</label>
              <input {...form.register('email')} className="input-base" />
            </div>
            <div>
              <label className="label">Tipo de documento</label>
              <select {...form.register('documentType')} className="input-base">
                <option value="DNI">DNI</option>
                <option value="CE">CE</option>
                <option value="PASAPORTE">Pasaporte</option>
              </select>
            </div>
            <div>
              <label className="label">Número de documento</label>
              <input {...form.register('documentNumber')} className="input-base" />
            </div>
            <div>
              <label className="label">Fecha de nacimiento</label>
              <input type="date" {...form.register('birthDate')} className="input-base" />
            </div>
            {editing && (
              <div>
                <label className="label">Estado</label>
                <select {...form.register('status')} className="input-base">
                  <option value="ACTIVO">Activo</option>
                  <option value="INACTIVO">Inactivo</option>
                  <option value="BLOQUEADO">Bloqueado</option>
                </select>
              </div>
            )}
          </div>
          <div>
            <label className="label">Notas administrativas</label>
            <textarea {...form.register('notes')} className="input-base min-h-[80px]" />
          </div>
          {!editing && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <label className="flex items-center gap-3 text-[13px] font-medium text-navy-800">
                <input type="checkbox" {...form.register('consent')} className="h-4 w-4 rounded border-slate-300 text-brand-500 focus:ring-brand-500" />
                El paciente otorga consentimiento informado para recibir recordatorios por WhatsApp (Ley N.º 29733).
              </label>
              <input {...form.register('consentSource')} placeholder="Origen del consentimiento" className="input-base mt-3" />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => { setOpen(false); setEditing(null); }} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={createMutation.isPending} className="btn-primary">
              {createMutation.isPending ? 'Guardando…' : editing ? 'Actualizar' : 'Registrar paciente'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Desactivar paciente"
        message={`¿Desactivar a ${deleting ? patientName(deleting) : ''}? Si tiene citas asociadas, se marcará como inactivo en lugar de eliminarse.`}
        confirmLabel="Desactivar"
        danger
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
