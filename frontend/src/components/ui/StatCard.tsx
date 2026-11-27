import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'brand',
  trend,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: 'brand' | 'success' | 'danger' | 'warning' | 'navy';
  trend?: { value: string; positive?: boolean };
}) {
  const tones = {
    brand: 'from-brand-50 to-brand-100 text-brand-600',
    success: 'from-emerald-50 to-emerald-100 text-emerald-600',
    danger: 'from-red-50 to-red-100 text-red-600',
    warning: 'from-amber-50 to-amber-100 text-amber-600',
    navy: 'from-navy-50 to-navy-100 text-navy-600',
  };

  return (
    <div className="card card-hover relative overflow-hidden p-5">
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br from-white/0 to-slate-100/40" />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-slate-500">{label}</div>
          <div className="kpi-value mt-2">{value}</div>
          {hint && <div className="mt-1.5 text-[11.5px] text-slate-500">{hint}</div>}
        </div>
        <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br', tones[tone])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {trend && (
        <div className={cn('mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', trend.positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700')}>
          {trend.value}
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm">
        <Icon className="h-6 w-6" />
      </div>
      <div className="font-display text-[15px] font-bold text-navy-800">{title}</div>
      {description && <p className="mt-1 max-w-sm text-[12.5px] text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
