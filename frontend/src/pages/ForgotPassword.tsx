import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/api';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setSent(true);
      setDevToken(res.data?.data?.devToken ?? null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F8FA] px-4">
      <div className="w-full max-w-md card p-8">
        <h1 className="font-display text-[22px] font-extrabold text-navy-900">Recuperar contraseña</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Ingresa tu correo y te enviaremos un enlace de restablecimiento (si existe en el sistema).
        </p>

        {!sent ? (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="label">Correo electrónico</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-base" required />
            </div>
            {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{error}</div>}
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? 'Enviando…' : 'Enviar enlace'}
            </button>
          </form>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-700">
              Si el correo está registrado, recibirá un enlace de recuperación.
            </div>
            {devToken && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800">
                <strong>Modo desarrollo:</strong> token de prueba
                <div className="mt-1 break-all font-mono text-[11px]">{devToken}</div>
                <button
                  onClick={() => navigate(`/reset-password?token=${devToken}`)}
                  className="mt-2 font-semibold text-amber-900 underline"
                >
                  Usar token
                </button>
              </div>
            )}
          </div>
        )}

        <button onClick={() => navigate('/login')} className="mt-6 text-[12.5px] font-semibold text-brand-600 hover:text-brand-700">
          Volver al inicio de sesión
        </button>
      </div>
    </div>
  );
}
