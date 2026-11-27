import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { ArrowLeft, Phone, Mail, Calendar, ShieldCheck, MessageSquare, Plus } from 'lucide-react';
import { formatDateTime, patientName } from '@/lib/utils';
import { errorMessage } from '@/lib/api';
import type { Patient, Appointment, WhatsAppMessage, WaitlistEntry } from '@/types';

export default function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentStatus, setConsentStatus] = useState('OTORGADO');
  const [consentSource, setConsentSource] = useState('Recepción presencial');

  const { data: patient, isLoading } = useQuery({
    queryKey: ['patient', id],
    queryFn: async () => {
      const res = await api.get(`/patients/${id}`);
      return res.data.data as Patient;
    },
    enabled: Boolean(id),
  });

  const consentMutation = useMutation({
    mutationFn: async () =>
      api.patch(`/patients/${id}/consent`, { status: consentStatus, source: consentSource, evidence: 'Actualización manual' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient', id] });
      setConsentOpen(false);
    },
    onError: (err) => alert(errorMessage(err)),
  });

  if (isLoading || !patient) {
    return <div className="py-20 text-center text-slate-500">Cargando paciente…</div>;
  }

  const appointments = (patient.appointments ?? []) as Appointment[];
  const waitlist = (patient.waitlist ?? []) as WaitlistEntry[];
  const messages = [] as WhatsAppMessage[];

  return (
    <div className="space-y-5">
      <PageHeader
        title={patientName(patient)}
        description={`${patient.code} · ${patient.phone}`}
        icon={UsersIcon}
        actions={
          <>
            <button onClick={() => navigate('/patients')} className="btn-secondary">
              <ArrowLeft className="h-4 w-4" /> Volver
            </button>
            <button onClick={() => setConsentOpen(true)} className="btn-secondary">
              <ShieldCheck className="h-4 w-4" /> Consentimiento
            </button>
            <button onClick={() => navigate(`/appointments?patientId=${patient.id}`)} className="btn-primary">
              <Plus className="h-4 w-4" /> Nueva cita
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Datos del paciente</div>
          <div className="mt-4 space-y-3 text-[13px]">
            <Row icon={Phone} label="Teléfono" value={patient.phone} />
            <Row icon={Mail} label="Correo" value={patient.email || 'No registrado'} />
            <Row icon={Calendar} label="Registrado" value={formatDateTime(patient.createdAt, 'dd/MM/yyyy')} />
            <Row icon={ShieldCheck} label="Consentimiento" value={<StatusBadge status={patient.consentStatus} kind="consent" />} />
            <Row icon={UsersIcon} label="Estado" value={<StatusBadge status={patient.status} kind="patient" />} />
          </div>
          {patient.notes && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[12.5px] text-slate-600">
              <strong className="text-navy-800">Notas:</strong> {patient.notes}
            </div>
          )}
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div className="section-title">Estadísticas</div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MiniStat label="Total citas" value={patient.stats?.total ?? appointments.length} />
            <MiniStat label="Atendidas" value={patient.stats?.attended ?? appointments.filter((a) => a.status === 'ATENDIDA').length} />
            <MiniStat label="Ausentes" value={patient.stats?.absent ?? appointments.filter((a) => a.status === 'AUSENTE').length} />
            <MiniStat label="Canceladas" value={patient.stats?.cancelled ?? appointments.filter((a) => a.status === 'CANCELADA').length} />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-200/80 px-5 py-4">
          <div className="section-title">Historial de citas</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="table-th">Código</th>
                <th className="table-th">Fecha y hora</th>
                <th className="table-th">Especialidad</th>
                <th className="table-th">Odontólogo</th>
                <th className="table-th">Estado</th>
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[13px] text-slate-500">
                    Este paciente aún no tiene citas registradas.
                  </td>
                </tr>
              )}
              {appointments.map((a) => (
                <tr key={a.id} className="border-b border-slate-100 last:border-0">
                  <td className="table-td font-mono text-[12px] text-slate-500">{a.code}</td>
                  <td className="table-td font-semibold">{formatDateTime(a.startsAt)}</td>
                  <td className="table-td">{a.specialty.name}</td>
                  <td className="table-td text-slate-500">{a.dentist.firstName} {a.dentist.lastName}</td>
                  <td className="table-td"><StatusBadge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {waitlist.length > 0 && (
        <div className="card p-5">
          <div className="mb-3 section-title">Lista de espera</div>
          <div className="space-y-2">
            {waitlist.map((w) => (
              <div key={w.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[13px]">
                <div>
                  <div className="font-semibold text-navy-800">{w.specialty.name}</div>
                  <div className="text-[11.5px] text-slate-500">Prioridad {w.priority} · {w.preferredTime}</div>
                </div>
                <StatusBadge status={w.status} kind="patient" />
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={consentOpen} onClose={() => setConsentOpen(false)} title="Actualizar consentimiento" size="sm">
        <div className="space-y-4">
          <div>
            <label className="label">Estado</label>
            <select value={consentStatus} onChange={(e) => setConsentStatus(e.target.value)} className="input-base">
              <option value="OTORGADO">Autorizado</option>
              <option value="RECHAZADO">Rechazado</option>
              <option value="REVOCADO">Revocado</option>
              <option value="PENDIENTE">Pendiente</option>
            </select>
          </div>
          <div>
            <label className="label">Origen</label>
            <input value={consentSource} onChange={(e) => setConsentSource(e.target.value)} className="input-base" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setConsentOpen(false)} className="btn-secondary btn-sm">Cancelar</button>
            <button onClick={() => consentMutation.mutate()} disabled={consentMutation.isPending} className="btn-primary btn-sm">
              {consentMutation.isPending ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Row({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-slate-500">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-[12px] font-medium">{label}</span>
      </div>
      <div className="text-right text-[13px] font-semibold text-navy-800">{value}</div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1 font-display text-[20px] font-extrabold text-navy-900">{value}</div>
    </div>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
}
