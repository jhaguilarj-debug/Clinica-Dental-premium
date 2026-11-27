import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { LogIn, ShieldCheck, Sparkles, Stethoscope } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { errorMessage } from '@/lib/api';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@dentalpremium.pe');
  const [password, setPassword] = useState('Admin123*');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: async () => login(email.trim(), password),
    onSuccess: () => navigate('/dashboard', { replace: true }),
    onError: (err) => setError(errorMessage(err)),
  });

  return (
    <div className="relative min-h-screen overflow-hidden bg-brand-gradient">
      <div className="pointer-events-none absolute inset-0 grid-fade opacity-30" />
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-brand-300/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-success/15 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl items-center justify-center px-4 py-10">
        <div className="grid w-full grid-cols-1 overflow-hidden rounded-3xl bg-white shadow-float lg:grid-cols-2">
          {/* Left hero */}
          <div className="relative hidden flex-col justify-between bg-brand-gradient p-10 text-white lg:flex">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" /> Plataforma clínica · WhatsApp Cloud API
              </div>
              <h1 className="mt-6 font-display text-[34px] font-extrabold leading-[1.05] tracking-tight">
                Clínica Dental Premium
                <br />
                <span className="text-brand-200">Gestión inteligente de citas</span>
              </h1>
              <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-white/75">
                Administra pacientes, citas y recordatorios automáticos por WhatsApp. Reduce el ausentismo, recupera cupos
                liberados y mide el impacto con indicadores reales.
              </p>
            </div>

            <div className="space-y-3">
              {[
                { icon: ShieldCheck, text: 'API oficial de Meta · sin automatizaciones no oficiales' },
                { icon: Stethoscope, text: 'Recordatorios 24 h y 3 h antes, en America/Lima' },
                { icon: LogIn, text: 'Confirmación, cancelación y reprogramación desde WhatsApp' },
              ].map((b, i) => (
                <div key={i} className="flex items-center gap-3 rounded-xl bg-white/8 px-4 py-3 ring-1 ring-white/10">
                  <b.icon className="h-4 w-4 text-brand-200" />
                  <span className="text-[13px] text-white/85">{b.text}</span>
                </div>
              ))}
            </div>

            <div className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/40">
              © 2026 Premium Clinica Dental S.L.P
            </div>
          </div>

          {/* Form */}
          <div className="flex flex-col justify-center p-8 sm:p-10">
            <div className="mb-7">
              <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-card">
                <svg viewBox="0 0 64 64" className="h-7 w-7">
                  <path
                    d="M32 13c-5.2 0-7.4 2.4-11 2.4-2.6 0-4.4 1.8-4.4 4.8 0 4.2 1.4 7 2.6 11.2 1 3.6 1.3 6.2 1.8 10.2.4 3.4 1.5 7.4 3.9 7.4 2.5 0 2.6-4.2 3.1-8 .5-3.6 1.4-6.2 4-6.2s3.5 2.6 4 6.2c.5 3.8.6 8 3.1 8 2.4 0 3.5-4 3.9-7.4.5-4 .8-6.6 1.8-10.2 1.2-4.2 2.6-7 2.6-11.2 0-3-1.8-4.8-4.4-4.8-3.6 0-5.8-2.4-11-2.4Z"
                    fill="white"
                  />
                  <circle cx="32" cy="22" r="3.2" fill="#16A34A" />
                </svg>
              </div>
              <h2 className="font-display text-[26px] font-extrabold tracking-tight text-navy-900">Iniciar sesión</h2>
              <p className="mt-1 text-[13.5px] text-slate-500">Accede con tu cuenta corporativa para gestionar la clínica.</p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setError('');
                mutation.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <label className="label">Correo electrónico</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-base"
                  placeholder="usuario@dentalpremium.pe"
                  required
                  autoComplete="email"
                />
              </div>
              <div>
                <label className="label">Contraseña</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-base"
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{error}</div>
              )}

              <button
                type="submit"
                disabled={mutation.isPending}
                className="btn-primary w-full py-3 text-[14px]"
              >
                {mutation.isPending ? 'Ingresando…' : 'Ingresar al sistema'}
              </button>

              <div className="flex items-center justify-between text-[12.5px]">
                <a
                  href="/forgot-password"
                  className="font-semibold text-brand-600 hover:text-brand-700"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/forgot-password');
                  }}
                >
                  ¿Olvidaste tu contraseña?
                </a>
                <span className="text-slate-400">v1.0.0</span>
              </div>
            </form>

            <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Cuentas de demostración</div>
              <div className="space-y-1 text-[12px] text-navy-700">
                <div><span className="font-semibold">admin@dentalpremium.pe</span> / Admin123*</div>
                <div><span className="font-semibold">recepcion@dentalpremium.pe</span> / Recepcion123*</div>
                <div><span className="font-semibold">soporte@dentalpremium.pe</span> / Soporte123*</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
