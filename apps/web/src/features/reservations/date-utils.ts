import {
  DAY_OF_WEEK_LABELS,
  isValidCalendarDateString,
} from '@cafe/shared';

export function addDaysToCalendarDate(dateStr: string, days: number): string {
  if (!isValidCalendarDateString(dateStr)) {
    return dateStr;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
  const year = String(utc.getUTCFullYear()).padStart(4, '0');
  const month = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utc.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatCalendarDateLabel(dateStr: string): string {
  if (!isValidCalendarDateString(dateStr)) {
    return dateStr;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const weekday = DAY_OF_WEEK_LABELS[utc.getUTCDay()] ?? '';
  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(utc);
  return weekday ? `${weekday}, ${formatted}` : formatted;
}
