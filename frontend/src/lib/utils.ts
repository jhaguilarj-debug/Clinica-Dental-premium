import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDateTime(value: string | Date | null | undefined, fmt = 'dd/MM/yyyy HH:mm') {
  if (!value) return '—';
  const d = typeof value === 'string' ? parseISO(value) : value;
  return format(d, fmt, { locale: es });
}

export function formatDate(value: string | Date | null | undefined, fmt = 'dd/MM/yyyy') {
  if (!value) return '—';
  const d = typeof value === 'string' ? parseISO(value) : value;
  return format(d, fmt, { locale: es });
}

export function formatTime(value: string | Date | null | undefined, fmt = 'HH:mm') {
  if (!value) return '—';
  const d = typeof value === 'string' ? parseISO(value) : value;
  return format(d, fmt, { locale: es });
}

export function relativeTime(value: string | Date | null | undefined) {
  if (!value) return '';
  const d = typeof value === 'string' ? parseISO(value) : value;
  return formatDistanceToNow(d, { locale: es, addSuffix: true });
}

export function initials(firstName?: string, lastName?: string) {
  return `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase();
}

export function formatCurrency(value: number, currency = 'PEN') {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency }).format(value);
}

export function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

export function patientName(p?: { firstName: string; lastName: string } | null) {
  if (!p) return '—';
  return `${p.firstName} ${p.lastName}`;
}

export function dentistName(d?: { firstName: string; lastName: string } | null) {
  if (!d) return '—';
  return `Dr(a). ${d.firstName} ${d.lastName}`;
}

export function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
