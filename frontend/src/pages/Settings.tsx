import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { errorMessage } from '@/lib/api';
import type { ClinicSettings } from '@/types';

export default function Settings() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get('/settings')).data.data,
  });

  const settings = data?.clinic as ClinicSettings | undefined;
  const [form, setForm] = useState<any>(null);

  const current = form ?? settings ?? {};

  const mutation = useMutation({
    mutationFn: async (payload: any) => api.put('/settings', payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
    onError: (err) => alert(errorMessage(err)),
  });

  function updateField(key: string, value: any) {
    setForm({ ...current, [key]: value });
  }

  function save() {
    mutation.mutate({
      clinicName: current.clinicName,
      branch: current.branch,
      address: current.address,
      phone: current.phone,
      mapsUrl: current.mapsUrl,
      timezone: current.timezone,
      reminderHours: current.reminderHours,
      implementationDate: current.implementationDate,
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Configuración" description="Datos de la clínica, zona horaria, recordatorios y conexión de WhatsApp." icon={SettingsIcon} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5 space-y-4">
          <div className="section-title">Datos de la clínica</div>
          <Field label="Nombre" value={current.clinicName} onChange={(v) => updateField('clinicName', v)} />
          <Field label="Sede" value={current.branch} onChange={(v) => updateField('branch', v)} />
          <Field label="Dirección" value={current.address} onChange={(v) => updateField('address', v)} />
          <Field label="Teléfono" value={current.phone} onChange={(v) => updateField('phone', v)} />
          <Field label="Enlace Google Maps" value={current.mapsUrl} onChange={(v) => updateField('mapsUrl', v)} />
          <Field label="Zona horaria" value={current.timezone} onChange={(v) => updateField('timezone', v)} />
          <Field label="Fecha de implementación (YYYY-MM-DD)" value={current.implementationDate?.slice(0, 10)} onChange={(v) => updateField('implementationDate', v)} />
          <Field label="Horas de recordatorio (coma)" value={(current.reminderHours ?? []).join(', ')} onChange={(v) => updateField('reminderHours', v.split(',').map((x: string) => Number(x.trim())).filter(Boolean))} />
          <div className="flex justify-end">
            <button onClick={save} disabled={mutation.isPending} className="btn-primary">
              {mutation.isPending ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </div>

        <div className="card p-5 space-y-4">
          <div className="section-title">WhatsApp Cloud API</div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] text-slate-600">
            La configuración de credenciales se realiza mediante variables de entorno del backend
            (<code className="font-mono text-[11.5px]">META_PHONE_NUMBER_ID</code>, <code className="font-mono text-[11.5px]">META_ACCESS_TOKEN</code>,
            <code className="font-mono text-[11.5px]">META_VERIFY_TOKEN</code>, <code className="font-mono text-[11.5px]">META_APP_SECRET</code>).
            Nunca se exponen en el frontend.
          </div>
          <div className="space-y-2 text-[13px]">
            <Row label="Modo" value={data?.whatsapp?.testMode ? 'Pruebas' : 'Producción'} />
            <Row label="Configurado" value={data?.whatsapp?.configured ? 'Sí' : 'No'} />
            <Row label="Phone Number ID" value={data?.whatsapp?.phoneNumberId ?? '—'} />
            <Row label="Webhook URL" value={data?.whatsapp?.webhookUrl ?? '—'} mono />
            <Row label="Token" value={data?.whatsapp?.tokenConfigured ? 'Configurado' : 'Faltante'} />
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-800">
            Para habilitar envíos reales, complete las variables en el backend y reinicie el servicio. Desactive <code>WHATSAPP_TEST_MODE</code>.
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="section-title mb-3">Recordatorios</div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <MiniStat label="Pendientes" value={data?.reminders?.pending ?? 0} />
          <MiniStat label="Enviados" value={data?.reminders?.sent ?? 0} />
          <MiniStat label="Fallidos" value={data?.reminders?.failed ?? 0} />
          <MiniStat label="Omitidos" value={data?.reminders?.skipped ?? 0} />
        </div>
      </div>

      <div className="card p-5">
        <div className="section-title mb-2">Seguridad y cumplimiento</div>
        <ul className="space-y-1.5 text-[13px] text-slate-600">
          <li>• Autenticación JWT con control de roles (Administrador, Recepcionista, Soporte).</li>
          <li>• Consentimiento informado para mensajería (Ley N.º 29733).</li>
          <li>• Minimización de datos: no se almacena información clínica sensible en los mensajes.</li>
          <li>• Rate limiting, CORS restringido, auditoría de operaciones y logs.</li>
          <li>• Los tokens secretos de Meta se mantienen únicamente en el backend.</li>
        </ul>
      </div>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: any; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="input-base" />
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0">
      <span className="text-[12.5px] text-slate-500">{label}</span>
      <span className={`text-right text-[12.5px] font-semibold text-navy-800 ${mono ? 'font-mono text-[11px]' : ''}`}>{value}</span>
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

function SettingsIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></svg>;
}
