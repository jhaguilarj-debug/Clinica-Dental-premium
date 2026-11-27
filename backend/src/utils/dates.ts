import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import 'dayjs/locale/es';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.locale('es');

export const CLINIC_TZ = 'America/Lima';

export const dayjsLima = (input?: dayjs.ConfigType) =>
  input ? dayjs(input).tz(CLINIC_TZ) : dayjs().tz(CLINIC_TZ);

/** Inicio y fin (exclusivo) de un día en America/Lima, devueltos como Date UTC. */
export function limaDayRange(date: string | Date) {
  const base = dayjsLima(date);
  const start = base.startOf('day');
  return {
    start: start.toDate(),
    end: start.add(1, 'day').toDate(),
  };
}

export function limaMonthRange(year: number, month: number) {
  const start = dayjs.tz(`${year}-${String(month).padStart(2, '0')}-01 00:00`, CLINIC_TZ);
  return { start: start.toDate(), end: start.add(1, 'month').toDate() };
}

/** Convierte fecha local de Lima + hora HH:mm a Date UTC. */
export function limaDateTime(date: string, time: string): Date {
  return dayjs.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', CLINIC_TZ).toDate();
}

export function formatLima(date: Date | string, format = 'DD/MM/YYYY HH:mm') {
  return dayjsLima(date).format(format);
}

export function periodRange(period: string, from?: string, to?: string) {
  const now = dayjsLima();
  switch (period) {
    case 'today':
      return { start: now.startOf('day').toDate(), end: now.endOf('day').toDate() };
    case '7d':
      return { start: now.subtract(6, 'day').startOf('day').toDate(), end: now.endOf('day').toDate() };
    case '30d':
      return { start: now.subtract(29, 'day').startOf('day').toDate(), end: now.endOf('day').toDate() };
    case 'month':
      return { start: now.startOf('month').toDate(), end: now.endOf('month').toDate() };
    case 'custom':
      return {
        start: dayjsLima(from || now.subtract(29, 'day')).startOf('day').toDate(),
        end: dayjsLima(to || now).endOf('day').toDate(),
      };
    default:
      return { start: now.subtract(29, 'day').startOf('day').toDate(), end: now.endOf('day').toDate() };
  }
}
