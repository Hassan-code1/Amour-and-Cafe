import { DEFAULT_TIMEZONE } from '@cafe/shared';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function assertValidTimezone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return timeZone;
  } catch {
    throw new Error(`Invalid IANA timezone: ${timeZone}`);
  }
}

export function isValidTimeString(time: string): boolean {
  return TIME_HHMM_REGEX.test(time);
}

/**
 * Parses a YYYY-MM-DD calendar date into UTC midnight for PostgreSQL @db.Date columns.
 */
export function parseDateOnlyUtc(dateStr: string): Date {
  const match = DATE_ONLY_REGEX.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid YYYY-MM-DD date string: ${dateStr}`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Non-existent calendar date: ${dateStr}`);
  }

  return date;
}

export function formatDateOnlyUtc(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toCafeDateString(
  date: Date,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  assertValidTimezone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error('Failed to format date in cafe timezone');
  }
  return `${year}-${month}-${day}`;
}

export function toCafeTimeString(
  date: Date,
  timeZone: string = DEFAULT_TIMEZONE,
): string {
  assertValidTimezone(timeZone);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === 'hour')?.value;
  const minute = parts.find((p) => p.type === 'minute')?.value;

  if (!hour || !minute) {
    throw new Error('Failed to format time in cafe timezone');
  }
  return `${hour}:${minute}`;
}

export function getCafeDayOfWeek(
  date: Date,
  timeZone: string = DEFAULT_TIMEZONE,
): number {
  assertValidTimezone(timeZone);
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
  }).format(date);

  const index = WEEKDAY_INDEX[weekday];
  if (index === undefined) {
    throw new Error(`Unexpected weekday output: ${weekday}`);
  }
  return index;
}

export function parseTimeToMinutes(hhmm: string): number {
  const match = TIME_HHMM_REGEX.exec(hhmm);
  if (!match) {
    throw new Error(`Invalid HH:mm time string: ${hhmm}`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatMinutesToHhmm(totalMinutes: number): string {
  const normalized = Math.max(0, Math.min(23 * 60 + 59, Math.floor(totalMinutes)));
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const base = parseDateOnlyUtc(dateStr);
  const shifted = new Date(base.getTime() + days * 86_400_000);
  return formatDateOnlyUtc(shifted);
}

export function diffDateStringsInDays(
  targetDateStr: string,
  baseDateStr: string,
): number {
  const target = parseDateOnlyUtc(targetDateStr).getTime();
  const base = parseDateOnlyUtc(baseDateStr).getTime();
  return Math.round((target - base) / 86_400_000);
}

function getTimeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);

  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  const rawHour = Number(parts.find((p) => p.type === 'hour')?.value);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value);
  const second = Number(parts.find((p) => p.type === 'second')?.value);

  const asUtcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);
  const instantSecondsMs = Math.floor(instant.getTime() / 1000) * 1000;
  return asUtcMs - instantSecondsMs;
}

/**
 * Converts a local wall-clock calendar date (YYYY-MM-DD) and time (HH:mm)
 * in the configured cafe IANA timezone into a UTC Date instant.
 */
export function zonedDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string = DEFAULT_TIMEZONE,
): Date {
  assertValidTimezone(timeZone);
  const dateUtc = parseDateOnlyUtc(dateStr);
  const match = TIME_HHMM_REGEX.exec(timeStr);
  if (!match) {
    throw new Error(`Invalid HH:mm time string: ${timeStr}`);
  }

  const targetAsUtcMs = Date.UTC(
    dateUtc.getUTCFullYear(),
    dateUtc.getUTCMonth(),
    dateUtc.getUTCDate(),
    Number(match[1]),
    Number(match[2]),
    0,
    0,
  );

  const firstOffsetMs = getTimeZoneOffsetMs(new Date(targetAsUtcMs), timeZone);
  const candidateMs = targetAsUtcMs - firstOffsetMs;
  const secondOffsetMs = getTimeZoneOffsetMs(new Date(candidateMs), timeZone);
  return new Date(targetAsUtcMs - secondOffsetMs);
}
