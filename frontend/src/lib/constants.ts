import type { AppointmentStatus, ConsentStatus, PatientStatus } from '@/types';
import {
  Calendar,
  CalendarCheck,
  CalendarX,
  CheckCircle2,
  Clock3,
  HeartPulse,
  Phone,
  RefreshCcw,
  UserCheck,
  UserX,
} from 'lucide-react';

export const APPOINTMENT_STATUS_META: Record<
  AppointmentStatus,
  { label: string; color: string; bg: string; border: string; icon: typeof Clock3 }
> = {
  PROGRAMADA: { label: 'Programada', color: 'text-brand-700', bg: 'bg-brand-50', border: 'border-brand-200', icon: Calendar },
  PENDIENTE_CONFIRMACION: { label: 'Pendiente de confirmación', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', icon: Clock3 },
  CONFIRMADA: { label: 'Confirmada', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: CalendarCheck },
  CANCELADA: { label: 'Cancelada', color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', icon: CalendarX },
  REPROGRAMADA: { label: 'Reprogramada', color: 'text-violet-700', bg: 'bg-violet-50', border: 'border-violet-200', icon: RefreshCcw },
  ATENDIDA: { label: 'Atendida', color: 'text-navy-800', bg: 'bg-navy-50', border: 'border-navy-200', icon: UserCheck },
  AUSENTE: { label: 'Ausente', color: 'text-red-800', bg: 'bg-red-100', border: 'border-red-300', icon: UserX },
};

export const PATIENT_STATUS_META: Record<PatientStatus, { label: string; color: string; bg: string }> = {
  ACTIVO: { label: 'Activo', color: 'text-emerald-700', bg: 'bg-emerald-50' },
  INACTIVO: { label: 'Inactivo', color: 'text-slate-700', bg: 'bg-slate-100' },
  BLOQUEADO: { label: 'Bloqueado', color: 'text-red-700', bg: 'bg-red-50' },
};

export const CONSENT_STATUS_META: Record<ConsentStatus, { label: string; color: string; bg: string }> = {
  PENDIENTE: { label: 'Pendiente', color: 'text-amber-700', bg: 'bg-amber-50' },
  OTORGADO: { label: 'Autorizado', color: 'text-emerald-700', bg: 'bg-emerald-50' },
  RECHAZADO: { label: 'Rechazado', color: 'text-red-700', bg: 'bg-red-50' },
  REVOCADO: { label: 'Revocado', color: 'text-slate-700', bg: 'bg-slate-100' },
};

export const MESSAGE_STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  QUEUED: { label: 'En cola', color: 'text-slate-700', bg: 'bg-slate-100' },
  SENDING: { label: 'Enviando', color: 'text-amber-700', bg: 'bg-amber-50' },
  SENT: { label: 'Enviado', color: 'text-brand-700', bg: 'bg-brand-50' },
  DELIVERED: { label: 'Entregado', color: 'text-emerald-700', bg: 'bg-emerald-50' },
  READ: { label: 'Leído', color: 'text-emerald-800', bg: 'bg-emerald-100' },
  FAILED: { label: 'Fallido', color: 'text-red-700', bg: 'bg-red-50' },
  RECEIVED: { label: 'Recibido', color: 'text-brand-700', bg: 'bg-brand-50' },
  TEST_MODE: { label: 'Modo pruebas', color: 'text-amber-800', bg: 'bg-amber-100' },
  CANCELLED: { label: 'Cancelado', color: 'text-slate-700', bg: 'bg-slate-100' },
};

export const PERIODS = [
  { value: 'today', label: 'Hoy' },
  { value: '7d', label: 'Últimos 7 días' },
  { value: '30d', label: 'Últimos 30 días' },
  { value: 'month', label: 'Este mes' },
  { value: 'custom', label: 'Personalizado' },
];

export const SPECIALTIES_DEFAULT = [
  'Odontología general',
  'Ortodoncia',
  'Endodoncia',
  'Implantología',
  'Odontopediatría',
  'Prótesis',
  'Estética dental',
  'Curaciones',
];

export const SEVERITY_META = {
  INFO: { color: 'text-brand-700', bg: 'bg-brand-50', border: 'border-brand-200' },
  SUCCESS: { color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  WARNING: { color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  CRITICAL: { color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' },
};

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'LayoutDashboard', permission: 'dashboard:view' },
  { to: '/patients', label: 'Pacientes', icon: 'Users', permission: 'patients:view' },
  { to: '/appointments', label: 'Citas', icon: 'Calendar', permission: 'appointments:view' },
  { to: '/calendar', label: 'Calendario', icon: 'CalendarDays', permission: 'calendar:view' },
  { to: '/whatsapp', label: 'WhatsApp', icon: 'MessageCircle', permission: 'whatsapp:view' },
  { to: '/reminders', label: 'Recordatorios', icon: 'Bell', permission: 'reminders:view' },
  { to: '/waitlist', label: 'Lista de espera', icon: 'ListOrdered', permission: 'waitlist:view' },
  { to: '/reports', label: 'Reportes', icon: 'BarChart3', permission: 'reports:view' },
  { to: '/settings', label: 'Configuración', icon: 'Settings', permission: 'settings:view' },
];
