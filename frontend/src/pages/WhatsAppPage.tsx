import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/StatCard';
import { Plus, Send, MessageSquare, RefreshCcw, Wifi, WifiOff, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { errorMessage } from '@/lib/api';
import type { WhatsAppOverview, WhatsAppMessage, WhatsAppTemplate } from '@/types';
import { useForm } from 'react-hook-form';

export default function WhatsAppPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'overview' | 'messages' | 'templates' | 'conversations'>('overview');
  const [sendOpen, setSendOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WhatsAppTemplate | null>(null);

  const { data: overview } = useQuery({
    queryKey: ['whatsapp-overview'],
    queryFn: async () => (await api.get('/whatsapp/overview')).data.data as WhatsAppOverview,
    refetchInterval: 20000,
  });

  const { data: messages } = useQuery({
    queryKey: ['whatsapp-messages'],
    queryFn: async () => (await api.get('/whatsapp/messages?pageSize=40')).data,
    enabled: tab === 'messages',
  });

  const { data: conversations } = useQuery({
    queryKey: ['whatsapp-conversations'],
    queryFn: async () => (await api.get('/whatsapp/conversations')).data.data,
    enabled: tab === 'conversations',
  });

  const conn = overview?.connection;
  const templates = overview?.templates ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="WhatsApp Cloud API"
        description="Conexión oficial de Meta, mensajería, plantillas y conversaciones."
        icon={MessageSquare}
        actions={
          <button onClick={() => setSendOpen(true)} className="btn-primary">
            <Send className="h-4 w-4" /> Enviar mensaje
          </button>
        }
      />

      <div className="flex gap-2">
        {(['overview', 'messages', 'templates', 'conversations'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-xl px-4 py-2 text-[13px] font-semibold transition ${
              tab === t ? 'bg-brand-500 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t === 'overview' ? 'Resumen' : t === 'messages' ? 'Mensajes' : t === 'templates' ? 'Plantillas' : 'Conversaciones'}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <div className="section-title">Estado de conexión</div>
                {conn?.testMode ? (
                  <span className="badge border border-amber-200 bg-amber-50 text-amber-800"><WifiOff className="h-3 w-3" /> Modo pruebas</span>
                ) : conn?.configured ? (
                  <span className="badge border border-emerald-200 bg-emerald-50 text-emerald-700"><Wifi className="h-3 w-3" /> Conectado</span>
                ) : (
                  <span className="badge border border-red-200 bg-red-50 text-red-700"><WifiOff className="h-3 w-3" /> Sin configurar</span>
                )}
              </div>
              <div className="mt-4 space-y-2 text-[13px]">
                <Row label="Versión API" value={conn?.apiVersion ?? '—'} />
                <Row label="Phone Number ID" value={conn?.phoneNumberId ?? 'No configurado'} />
                <Row label="WABA ID" value={conn?.wabaId ?? 'No configurado'} />
                <Row label="Token de acceso" value={conn?.tokenConfigured ? 'Configurado' : 'Faltante'} />
                <Row label="Verify Token" value={conn?.verifyTokenConfigured ? 'Configurado' : 'Faltante'} />
                <Row label="App Secret (firma)" value={conn?.appSecretConfigured ? 'Configurado' : 'Faltante'} />
                <Row label="Webhook URL" value={conn?.webhookUrl ?? '—'} mono />
                <Row label="Plantilla 24 h" value={conn?.templates.h24 ?? '—'} />
                <Row label="Plantilla 3 h" value={conn?.templates.h3 ?? '—'} />
              </div>
              {conn?.testMode && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-800">
                  <strong>Modo pruebas:</strong> {conn.modeLabel}. Los mensajes se registran con estado "Modo pruebas" y no se envían a Meta ni se marcan como entregados.
                </div>
              )}
            </div>

            <div className="card p-5">
              <div className="section-title">Métricas de mensajería</div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <MiniStat label="Enviados" value={overview?.metrics.sent ?? 0} />
                <MiniStat label="Entregados" value={overview?.metrics.delivered ?? 0} />
                <MiniStat label="Leídos" value={overview?.metrics.read ?? 0} />
                <MiniStat label="Fallidos" value={overview?.metrics.failed ?? 0} />
                <MiniStat label="Modo pruebas" value={overview?.metrics.testMode ?? 0} />
                <MiniStat label="Recibidos" value={overview?.metrics.received ?? 0} />
              </div>
            </div>
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="section-title">Plantillas configuradas</div>
              <button onClick={() => { setEditingTemplate(null); setTemplateOpen(true); }} className="btn-secondary btn-sm">
                <Plus className="h-3.5 w-3.5" /> Nueva plantilla
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {templates.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-navy-900">{t.name}</div>
                    <StatusBadge status={t.status} kind="consent" />
                  </div>
                  <div className="mt-1 text-[11.5px] text-slate-500">{t.language} · {t.category}</div>
                  <div className="mt-2 line-clamp-3 text-[12.5px] text-slate-600">{t.body}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {tab === 'messages' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="table-th">Fecha</th>
                  <th className="table-th">Dirección</th>
                  <th className="table-th">Paciente</th>
                  <th className="table-th">Tipo</th>
                  <th className="table-th">Estado</th>
                  <th className="table-th">Contenido</th>
                </tr>
              </thead>
              <tbody>
                {(messages?.data ?? []).length === 0 && (
                  <tr><td colSpan={6}><EmptyState icon={MessageSquare} title="Sin mensajes" description="Aún no se registran mensajes de WhatsApp." /></td></tr>
                )}
                {(messages?.data ?? []).map((m: WhatsAppMessage) => (
                  <tr key={m.id} className="border-b border-slate-100 last:border-0">
                    <td className="table-td text-[12px] text-slate-500">{formatDateTime(m.createdAt)}</td>
                    <td className="table-td">{m.direction === 'OUTBOUND' ? 'Saliente' : 'Entrante'}</td>
                    <td className="table-td font-semibold">{m.patient ? `${m.patient.firstName} ${m.patient.lastName}` : '—'}</td>
                    <td className="table-td text-slate-500">{m.type}</td>
                    <td className="table-td"><StatusBadge status={m.status} kind="message" /></td>
                    <td className="table-td max-w-[260px] truncate text-slate-600">{m.body}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="section-title">Plantillas de mensajes</div>
            <button onClick={() => { setEditingTemplate(null); setTemplateOpen(true); }} className="btn-primary btn-sm">
              <Plus className="h-3.5 w-3.5" /> Nueva plantilla
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {templates.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-navy-900">{t.name}</div>
                  <StatusBadge status={t.status} kind="consent" />
                </div>
                <div className="mt-1 text-[11.5px] text-slate-500">{t.language} · {t.category} · {t.active ? 'Activa' : 'Inactiva'}</div>
                <div className="mt-2 line-clamp-4 text-[12.5px] text-slate-600">{t.body}</div>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => { setEditingTemplate(t); setTemplateOpen(true); }} className="btn-secondary btn-sm">Editar</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'conversations' && (
        <div className="card p-5">
          <div className="section-title mb-4">Conversaciones activas</div>
          <div className="space-y-3">
            {(conversations ?? []).length === 0 && <div className="py-10 text-center text-slate-500">Sin conversaciones recientes.</div>}
            {(conversations ?? []).map((c: any) => (
              <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-navy-900">{c.patient.firstName} {c.patient.lastName}</div>
                  <span className="badge border border-brand-200 bg-brand-50 text-brand-700">{c.state}</span>
                </div>
                <div className="mt-1 text-[12px] text-slate-500">{c.patient.phone} · {c.appointment ? `Cita ${c.appointment.code}` : 'Sin cita'}</div>
                {c.lastMessage && (
                  <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600">
                    {c.lastMessage.direction === 'INBOUND' ? '📩 ' : '📤 '} {c.lastMessage.body}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Enviar mensaje */}
      <SendModal open={sendOpen} onClose={() => setSendOpen(false)} onDone={() => { qc.invalidateQueries({ queryKey: ['whatsapp-messages'] }); qc.invalidateQueries({ queryKey: ['whatsapp-overview'] }); }} />

      {/* Plantilla */}
      <TemplateModal
        open={templateOpen}
        onClose={() => { setTemplateOpen(false); setEditingTemplate(null); }}
        template={editingTemplate}
        onDone={() => { qc.invalidateQueries({ queryKey: ['whatsapp-overview'] }); setTemplateOpen(false); setEditingTemplate(null); }}
      />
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

function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0">
      <span className="text-[12.5px] text-slate-500">{label}</span>
      <span className={`text-right text-[12.5px] font-semibold text-navy-800 ${mono ? 'font-mono text-[11px]' : ''}`}>{value}</span>
    </div>
  );
}

function SendModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const form = useForm<any>({ defaultValues: { type: 'TEXT', templateLanguage: 'es' } });
  const patients = useQuery({ queryKey: ['patients-all'], queryFn: async () => (await api.get('/patients?pageSize=500')).data.data });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(values: any) {
    setError('');
    setLoading(true);
    try {
      await api.post('/whatsapp/messages', values);
      onDone();
      onClose();
      form.reset();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Enviar mensaje por WhatsApp" size="md">
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <div>
          <label className="label">Paciente</label>
          <select {...form.register('patientId')} className="input-base">
            <option value="">Seleccione</option>
            {(patients.data ?? []).map((p: any) => (
              <option key={p.id} value={p.id}>{p.code} · {p.firstName} {p.lastName}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Tipo</label>
          <select {...form.register('type')} className="input-base">
            <option value="TEXT">Texto</option>
            <option value="TEMPLATE">Plantilla</option>
          </select>
        </div>
        {form.watch('type') === 'TEXT' ? (
          <div>
            <label className="label">Texto</label>
            <textarea {...form.register('text')} className="input-base min-h-[90px]" />
          </div>
        ) : (
          <>
            <div>
              <label className="label">Nombre de plantilla</label>
              <input {...form.register('templateName')} className="input-base" placeholder="recordatorio_cita_24h" />
            </div>
            <div>
              <label className="label">Parámetros (separados por coma)</label>
              <input
                onChange={(e) => form.setValue('parameters', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
                className="input-base"
                placeholder="María, 28/11/2026, 10:30"
              />
            </div>
          </>
        )}
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{error}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Enviando…' : 'Enviar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function TemplateModal({ open, onClose, template, onDone }: { open: boolean; onClose: () => void; template: WhatsAppTemplate | null; onDone: () => void }) {
  const form = useForm<any>({
    defaultValues: template ?? { language: 'es', category: 'UTILITY', status: 'LOCAL', active: true, buttons: [] },
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    form.reset(template ?? { language: 'es', category: 'UTILITY', status: 'LOCAL', active: true, buttons: [] });
  }, [template, form]);

  async function submit(values: any) {
    setError('');
    setLoading(true);
    try {
      if (template) await api.put(`/whatsapp/templates/${template.id}`, values);
      else await api.post('/whatsapp/templates', values);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={template ? 'Editar plantilla' : 'Nueva plantilla'} size="lg">
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Nombre</label>
            <input {...form.register('name')} className="input-base" />
          </div>
          <div>
            <label className="label">Idioma</label>
            <input {...form.register('language')} className="input-base" />
          </div>
          <div>
            <label className="label">Categoría</label>
            <select {...form.register('category')} className="input-base">
              <option value="UTILITY">Utility</option>
              <option value="MARKETING">Marketing</option>
              <option value="AUTHENTICATION">Authentication</option>
            </select>
          </div>
          <div>
            <label className="label">Estado Meta</label>
            <select {...form.register('status')} className="input-base">
              <option value="LOCAL">Local</option>
              <option value="PENDING">Pendiente</option>
              <option value="APPROVED">Aprobada</option>
              <option value="REJECTED">Rechazada</option>
              <option value="PAUSED">Pausada</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">Cuerpo (use {"{{1}}"}, {"{{2}}"}...)</label>
          <textarea {...form.register('body')} className="input-base min-h-[100px]" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Encabezado (opcional)</label>
            <input {...form.register('headerText')} className="input-base" />
          </div>
          <div>
            <label className="label">Pie (opcional)</label>
            <input {...form.register('footerText')} className="input-base" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-[13px] font-medium text-navy-800">
          <input type="checkbox" {...form.register('active')} className="h-4 w-4 rounded border-slate-300 text-brand-500" />
          Plantilla activa
        </label>
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{error}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancelar</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Guardando…' : 'Guardar plantilla'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
