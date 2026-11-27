import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/api';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setToken(params.get('token') ?? '');
  }, [params]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Las contraseñas no coinciden');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      setSuccess(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F8FA] px-4">
      <div className="w-full max-w-md card p-8">
        <h1 className="font-display text-[22px] font-extrabold text-navy-900">Restablecer contraseña</h1>
        <p className="mt-1 text-[13px] text-slate-500">Ingresa el token y tu nueva contraseña.</p>

        {success ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-700">
              Contraseña actualizada. Ya puedes iniciar sesión.
            </div>
            <button onClick={() => navigate('/login')} className="btn-primary w-full py-3">
              Ir al inicio de sesión
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="label">Token</label>
              <input value={token} onChange={(e) => setToken(e.target.value)} className="input-base font-mono text-[12px]" required />
            </div>
            <div>
              <label className="label">Nueva contraseña</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-base" required />
            </div>
            <div>
              <label className="label">Confirmar contraseña</label>
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input-base" required />
            </div>
            {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{error}</div>}
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? 'Actualizando…' : 'Actualizar contraseña'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
