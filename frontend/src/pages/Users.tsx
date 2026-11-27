import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { Plus, KeyRound } from 'lucide-react';
import { errorMessage } from '@/lib/api';

export default function Users() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<any>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [form, setForm] = useState({ email: '', firstName: '', lastName: '', phone: '', roleCode: 'RECEPCIONISTA', password: '' });

  const { data } = useQuery({ queryKey: ['users'], queryFn: async () => (await api.get('/users')).data.data });

  const createMutation = useMutation({
    mutationFn: async () => api.post('/users', form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setOpen(false);
      setForm({ email: '', firstName: '', lastName: '', phone: '', roleCode: 'RECEPCIONISTA', password: '' });
    },
    onError: (err) => alert(errorMessage(err)),
  });

  const resetMutation = useMutation({
    mutationFn: async (id: string) => (await api.post(`/users/${id}/reset-password`)).data,
    onSuccess: (res) => setTempPassword(res.data?.temporaryPassword ?? ''),
    onError: (err) => alert(errorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Usuarios y roles" description="Gestión de cuentas y permisos del sistema." icon={UsersIcon} actions={<button onClick={() => setOpen(true)} className="btn-primary"><Plus className="h-4 w-4" /> Nuevo usuario</button>} />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50/80">
              <tr>
                <th className="table-th">Código</th>
                <th className="table-th">Nombre</th>
                <th className="table-th">Correo</th>
                <th className="table-th">Rol</th>
                <th className="table-th">Estado</th>
                <th className="table-th">Último acceso</th>
                <th className="table-th text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((u: any) => (
                <tr key={u.id} className="border-b border-slate-100 last:border-0">
                  <td className="table-td font-mono text-[12px] text-slate-500">{u.code}</td>
                  <td className="table-td font-semibold">{u.firstName} {u.lastName}</td>
                  <td className="table-td text-slate-500">{u.email}</td>
                  <td className="table-td">{u.roleName}</td>
                  <td className="table-td">{u.status}</td>
                  <td className="table-td text-[12px] text-slate-500">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('es-PE') : '—'}</td>
                  <td className="table-td text-right">
                    <button
                      onClick={() => { setResetTarget(u); setTempPassword(''); }}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-800"
                      title="Restablecer contraseña"
                    >
                      <KeyRound className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Nuevo usuario" size="md">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nombres" value={form.firstName} onChange={(v) => setForm({ ...form, firstName: v })} />
            <Field label="Apellidos" value={form.lastName} onChange={(v) => setForm({ ...form, lastName: v })} />
            <Field label="Correo" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
            <Field label="Teléfono" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
            <div>
              <label className="label">Rol</label>
              <select value={form.roleCode} onChange={(e) => setForm({ ...form, roleCode: e.target.value })} className="input-base">
                <option value="ADMIN">Administrador</option>
                <option value="RECEPCIONISTA">Recepcionista</option>
                <option value="SOPORTE">Soporte técnico</option>
              </select>
            </div>
            <Field label="Contraseña inicial" value={form.password} onChange={(v) => setForm({ ...form, password: v })} />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setOpen(false)} className="btn-secondary">Cancelar</button>
            <button onClick={() => createMutation.mutate()} disabled={createMutation.isPending} className="btn-primary">
              {createMutation.isPending ? 'Creando…' : 'Crear usuario'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(resetTarget)} onClose={() => { setResetTarget(null); setTempPassword(''); }} title="Restablecer contraseña" size="sm">
        <div className="space-y-4">
          <p className="text-[13px] text-slate-600">Se generará una contraseña temporal para {resetTarget?.firstName} {resetTarget?.lastName}.</p>
          {tempPassword && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 font-mono text-[13px] text-emerald-800">
              {tempPassword}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button onClick={() => { setResetTarget(null); setTempPassword(''); }} className="btn-secondary">Cerrar</button>
            <button onClick={() => resetMutation.mutate(resetTarget.id)} disabled={resetMutation.isPending} className="btn-primary">
              {resetMutation.isPending ? 'Generando…' : 'Generar temporal'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="input-base" />
    </div>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
}
