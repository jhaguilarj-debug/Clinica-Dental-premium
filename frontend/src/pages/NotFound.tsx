import { useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F8FA] px-4">
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <AlertTriangle className="h-8 w-8" />
        </div>
        <h1 className="font-display text-[44px] font-extrabold text-navy-900">404</h1>
        <p className="mt-2 text-[14px] text-slate-500">La página que buscas no existe o fue movida.</p>
        <button onClick={() => navigate('/dashboard')} className="btn-primary mt-6">
          Volver al dashboard
        </button>
      </div>
    </div>
  );
}
