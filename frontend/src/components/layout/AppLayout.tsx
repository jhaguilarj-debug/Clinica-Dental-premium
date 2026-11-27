import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { NAV_ITEMS } from '@/lib/constants';
import {
  LayoutDashboard,
  Users,
  Calendar,
  CalendarDays,
  MessageCircle,
  Bell,
  ListOrdered,
  BarChart3,
  Settings,
  Menu,
  X,
  LogOut,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { NotificationItem } from '@/types';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  Calendar,
  CalendarDays,
  MessageCircle,
  Bell,
  ListOrdered,
  BarChart3,
  Settings,
};

export default function AppLayout() {
  const { user, logout, hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const { data: notifications } = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: async () => {
      const res = await api.get('/notifications?unread=true');
      return res.data as { data: NotificationItem[]; unread: number };
    },
    refetchInterval: 30000,
  });

  const unread = notifications?.unread ?? 0;

  const nav = NAV_ITEMS.filter((n) => hasPermission(n.permission));

  return (
    <div className="flex min-h-screen">
      {/* Sidebar desktop */}
      <aside className="no-print hidden w-[272px] shrink-0 flex-col bg-brand-gradient shadow-sidebar lg:flex">
        <div className="flex h-16 items-center gap-3 px-6">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
            <svg viewBox="0 0 64 64" className="h-7 w-7">
              <path
                d="M32 13c-5.2 0-7.4 2.4-11 2.4-2.6 0-4.4 1.8-4.4 4.8 0 4.2 1.4 7 2.6 11.2 1 3.6 1.3 6.2 1.8 10.2.4 3.4 1.5 7.4 3.9 7.4 2.5 0 2.6-4.2 3.1-8 .5-3.6 1.4-6.2 4-6.2s3.5 2.6 4 6.2c.5 3.8.6 8 3.1 8 2.4 0 3.5-4 3.9-7.4.5-4 .8-6.6 1.8-10.2 1.2-4.2 2.6-7 2.6-11.2 0-3-1.8-4.8-4.4-4.8-3.6 0-5.8-2.4-11-2.4Z"
                fill="white"
              />
              <circle cx="32" cy="22" r="3.2" fill="#16A34A" />
            </svg>
          </div>
          <div>
            <div className="font-display text-[15px] font-bold tracking-tight text-white">Clínica Dental Premium</div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/60">Gestión de citas</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-4">
          <div className="px-3 pb-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/40">Menú principal</div>
          {nav.map((item) => {
            const Icon = ICONS[item.icon];
            const active = location.pathname.startsWith(item.to);
            return (
              <button
                key={item.to}
                onClick={() => navigate(item.to)}
                className={`nav-item ${active ? 'nav-item-active' : ''} w-full text-left`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span>{item.label}</span>
                {active && <ChevronRight className="ml-auto h-3.5 w-3.5 opacity-70" />}
              </button>
            );
          })}

          {hasPermission('users:view') && (
            <>
              <div className="mt-5 px-3 pb-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/40">Administración</div>
              <button
                onClick={() => navigate('/users')}
                className={`nav-item ${location.pathname.startsWith('/users') ? 'nav-item-active' : ''} w-full text-left`}
              >
                <ShieldCheck className="h-[18px] w-[18px]" />
                <span>Usuarios y roles</span>
              </button>
              <button
                onClick={() => navigate('/audit-logs')}
                className={`nav-item ${location.pathname.startsWith('/audit-logs') ? 'nav-item-active' : ''} w-full text-left`}
              >
                <BarChart3 className="h-[18px] w-[18px]" />
                <span>Auditoría</span>
              </button>
            </>
          )}
        </nav>

        <div className="border-t border-white/10 px-4 py-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.06] px-3 py-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-400/30 text-[12px] font-bold text-white ring-1 ring-white/20">
              {user ? (user.firstName[0] + user.lastName[0]).toUpperCase() : 'DP'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-white">
                {user ? `${user.firstName} ${user.lastName}` : 'Invitado'}
              </div>
              <div className="truncate text-[11px] text-white/55">{user?.roleName}</div>
            </div>
            <button
              onClick={() => {
                void logout();
              }}
              className="rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
              title="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 px-1 text-center watermark text-white/30">© 2026 Premium Clinica Dental S.L.P</div>
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-[290px] flex-col bg-brand-gradient shadow-float">
            <div className="flex items-center justify-between px-5 py-4">
              <div className="font-display text-[16px] font-bold text-white">Clínica Dental Premium</div>
              <button onClick={() => setOpen(false)} className="rounded-lg p-2 text-white/80 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-4">
              {nav.map((item) => {
                const Icon = ICONS[item.icon];
                const active = location.pathname.startsWith(item.to);
                return (
                  <button
                    key={item.to}
                    onClick={() => {
                      navigate(item.to);
                      setOpen(false);
                    }}
                    className={`nav-item ${active ? 'nav-item-active' : ''} w-full text-left`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setOpen(true)}
                className="rounded-xl p-2 text-navy-700 hover:bg-navy-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="font-display text-[17px] font-bold tracking-tight text-navy-900">
                  {NAV_ITEMS.find((n) => location.pathname.startsWith(n.to))?.label ||
                    (location.pathname.startsWith('/users') ? 'Usuarios y roles' : '') ||
                    (location.pathname.startsWith('/audit-logs') ? 'Auditoría' : '') ||
                    (location.pathname.startsWith('/patients/') ? 'Detalle de paciente' : '') ||
                    'Dental Premium'}
                </h1>
                <p className="hidden text-[12px] text-slate-500 sm:block">
                  {user?.roleName} · {new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate('/dashboard')}
                className="hidden rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-navy-700 transition hover:border-slate-300 hover:bg-slate-50 sm:inline-flex"
              >
                <Bell className="mr-2 h-4 w-4" />
                Alertas
                {unread > 0 && (
                  <span className="ml-2 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1.5 text-[10.5px] font-bold text-white">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </button>
              <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-[12px] font-bold text-brand-700 ring-1 ring-brand-200 sm:flex">
                {user ? (user.firstName[0] + user.lastName[0]).toUpperCase() : 'DP'}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6">
          <Outlet />
        </main>

        <footer className="no-print border-t border-slate-200/70 bg-white/60 px-6 py-3 text-center watermark">
          © 2026 Premium Clinica Dental S.L.P
        </footer>
      </div>
    </div>
  );
}
