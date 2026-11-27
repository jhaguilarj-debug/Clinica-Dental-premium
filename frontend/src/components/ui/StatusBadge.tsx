import { APPOINTMENT_STATUS_META, CONSENT_STATUS_META, MESSAGE_STATUS_META, PATIENT_STATUS_META } from '@/lib/constants';
import { cn } from '@/lib/utils';

export function StatusBadge({ status, kind = 'appointment' }: { status: string; kind?: 'appointment' | 'patient' | 'consent' | 'message' }) {
  let meta: { label: string; color: string; bg: string; border?: string } | undefined;
  if (kind === 'appointment') meta = APPOINTMENT_STATUS_META[status as keyof typeof APPOINTMENT_STATUS_META];
  if (kind === 'patient') meta = PATIENT_STATUS_META[status as keyof typeof PATIENT_STATUS_META];
  if (kind === 'consent') meta = CONSENT_STATUS_META[status as keyof typeof CONSENT_STATUS_META];
  if (kind === 'message') meta = MESSAGE_STATUS_META[status];

  if (!meta) {
    return (
      <span className={cn('badge border border-slate-200 bg-slate-100 text-slate-600')}>
        {status}
      </span>
    );
  }

  return (
    <span className={cn('badge border', meta.bg, meta.color, meta.border ?? 'border-transparent')}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {meta.label}
    </span>
  );
}
