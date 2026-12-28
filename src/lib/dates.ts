const MS_DAY = 86_400_000;

export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAYS_MIN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const TIMEZONES = [
  'Africa/Lagos',
  'Africa/Accra',
  'Africa/Nairobi',
  'Africa/Johannesburg',
  'Africa/Cairo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Madrid',
  'Europe/Rome',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Sao_Paulo',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
  'UTC',
];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= daysInMonth(y, m - 1);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function fromParts(year: number, monthIndex: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function dateKeyToUtcDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function utcDateToKey(date: Date): string {
  return fromParts(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function addDays(key: string, amount: number): string {
  const d = dateKeyToUtcDate(key);
  d.setUTCDate(d.getUTCDate() + amount);
  return utcDateToKey(d);
}

export function addMonthsToKey(key: string, amount: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const targetMonth = m - 1 + amount;
  const targetYear = y + Math.floor(targetMonth / 12);
  const monthIndex = ((targetMonth % 12) + 12) % 12;
  const day = Math.min(d, daysInMonth(targetYear, monthIndex));
  return fromParts(targetYear, monthIndex, day);
}

export function addYearsToKey(key: string, amount: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const targetYear = y + amount;
  const day = Math.min(d, daysInMonth(targetYear, m - 1));
  return fromParts(targetYear, m - 1, day);
}

export function diffDays(fromKey: string, toKey: string): number {
  return Math.round((dateKeyToUtcDate(toKey).getTime() - dateKeyToUtcDate(fromKey).getTime()) / MS_DAY);
}

export function weekdayIndex(key: string): number {
  return dateKeyToUtcDate(key).getUTCDay();
}

export function keyParts(key: string): { year: number; month: number; day: number } {
  const [year, month, day] = key.split('-').map(Number);
  return { year, month, day };
}

export function monthKey(key: string): string {
  return key.slice(0, 7);
}

export function monthRange(month: string, weekStartsOn: 0 | 1 = 1): string[] {
  const [y, m] = month.split('-').map(Number);
  const total = daysInMonth(y, m - 1);
  return Array.from({ length: total }, (_, i) => fromParts(y, m - 1, i + 1));
}

export function getMonthGrid(year: number, monthIndex: number, weekStartsOn: 0 | 1 = 1): string[] {
  const firstKey = fromParts(year, monthIndex, 1);
  const offset = (weekdayIndex(firstKey) - weekStartsOn + 7) % 7;
  const start = addDays(firstKey, -offset);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function weekStartKey(key: string, weekStartsOn: 0 | 1 = 1): string {
  const offset = (weekdayIndex(key) - weekStartsOn + 7) % 7;
  return addDays(key, -offset);
}

export function weekDates(startKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(startKey, i));
}

export function getWeekdayOrder(weekStartsOn: 0 | 1 = 1): number[] {
  return Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7);
}

export function formatDateKey(
  key: string,
  options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' },
): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(date);
}

export function formatShortDate(key: string): string {
  return formatDateKey(key, { month: 'short', day: 'numeric' });
}

export function formatMediumDate(key: string): string {
  return formatDateKey(key, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatLongDate(key: string): string {
  return formatDateKey(key, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function formatMonthYear(month: string | number, year?: number): string {
  if (typeof month === 'number') {
    return `${MONTHS[month]} ${year ?? ''}`.trim();
  }
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function relativeDayLabel(key: string, today: string): string {
  const diff = diffDays(today, key);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  const sameYear = key.slice(0, 4) === today.slice(0, 4);
  return formatDateKey(key, { weekday: 'short', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

export function parseTime(time?: string): number | null {
  if (!time) return null;
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function minutesToTime(total: number): string {
  const normalized = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(normalized / 60))}:${pad2(normalized % 60)}`;
}

export function formatTime12(time?: string): string {
  const mins = parseTime(time);
  if (mins === null) return '';
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad2(m)} ${suffix}`;
}

export function formatTimeRange(start?: string, end?: string): string {
  if (start && end) return `${formatTime12(start)} – ${formatTime12(end)}`;
  if (start) return formatTime12(start);
  if (end) return `until ${formatTime12(end)}`;
  return 'All day';
}

export function durationLabel(start?: string, end?: string): string {
  const s = parseTime(start);
  const e = parseTime(end);
  if (s === null || e === null || e <= s) return '';
  const mins = e - s;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateKey: string;
  time: string;
  minutes: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = formatterCache.get(timeZone);
  if (!fmt) {
    try {
      fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
    } catch {
      fmt = new Intl.DateTimeFormat('en-GB', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
    }
    formatterCache.set(timeZone, fmt);
  }
  return fmt;
}

export function getZonedParts(date: Date, timeZone: string, fallbackLocal = true): ZonedParts {
  try {
    const parts = getFormatter(timeZone).formatToParts(date);
    const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const year = get('year');
    const month = get('month');
    const day = get('day');
    const hour = get('hour') % 24;
    const minute = get('minute');
    const second = get('second');
    return {
      year, month, day, hour, minute, second,
      dateKey: fromParts(year, month - 1, day),
      time: `${pad2(hour)}:${pad2(minute)}`,
      minutes: hour * 60 + minute,
    };
  } catch {
    if (!fallbackLocal) throw new Error(`Invalid timezone: ${timeZone}`);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hour = date.getHours();
    const minute = date.getMinutes();
    return {
      year, month, day, hour, minute, second: date.getSeconds(),
      dateKey: fromParts(year, month - 1, day),
      time: `${pad2(hour)}:${pad2(minute)}`,
      minutes: hour * 60 + minute,
    };
  }
}

export function todayInTimezone(timeZone: string, now: Date = new Date()): string {
  return getZonedParts(now, timeZone).dateKey;
}

export function nowPartsInTimezone(timeZone: string, now: Date = new Date()): ZonedParts {
  return getZonedParts(now, timeZone);
}

/** Convert a wall-clock date + time in an IANA timezone to the correct UTC instant. */
export function zonedDateTimeToUtc(dateKey: string, time: string, timeZone: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  const target = Date.UTC(y, m - 1, d, h, min, 0);
  if (!isValidTimezone(timeZone) || timeZone === 'UTC') return new Date(target);
  const wallAsUtc = (ts: number) => {
    const p = getZonedParts(new Date(ts), timeZone);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  };
  let ts = target - (wallAsUtc(target) - target);
  const secondOffset = wallAsUtc(ts) - ts;
  const adjusted = target - secondOffset;
  if (Math.abs(adjusted - ts) > 1000) ts = adjusted;
  return new Date(ts);
}

export function isoToDateKeyInTimezone(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return getZonedParts(date, timeZone).dateKey;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function makeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function getGreeting(hour: number): string {
  if (hour < 5) return 'Still dreaming';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Winding down';
}

export function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function formatMinutes(minutes: number): string {
  if (!minutes) return '0m';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

export function getDaysInRange(startKey: string, endKey: string): string[] {
  const out: string[] = [];
  let cur = startKey;
  let guard = 0;
  while (cur <= endKey && guard < 4000) {
    out.push(cur);
    cur = addDays(cur, 1);
    guard += 1;
  }
  return out;
}

export function lastNDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, -(n - 1 - i)));
}

export function nextNDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i));
}

export function periodKeyWeekly(dateKey: string, weekStartsOn: 0 | 1 = 1): string {
  return weekStartKey(dateKey, weekStartsOn);
}

export function yearsAround(currentYear: number, span = 6): number[] {
  return Array.from({ length: span * 2 + 1 }, (_, i) => currentYear - span + i);
}
