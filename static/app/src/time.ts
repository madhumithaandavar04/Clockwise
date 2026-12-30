const DAY = 86_400_000;
const pad = (value: number) => String(value).padStart(2, '0');

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

export const dayOf = (ms: number, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(ms);

export const clockOf = (ms: number, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }).format(ms);

export const weekday = (date: string) => new Date(date).getUTCDay();

export const weekStartOf = (date: string) => addDays(date, -((weekday(date) + 6) % 7));

export function listDays(from: string, to: string) {
  const days: string[] = [];
  for (let day = from; day <= to && days.length < 31; day = addDays(day, 1)) days.push(day);
  return days;
}

/** Converts a wall-clock date and time in a time zone to epoch milliseconds. */
export function zonedToUtc(date: string, time: string, timeZone: string) {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  const offset = (ms: number) =>
    Date.parse(`${dayOf(ms, timeZone)}T${clockOf(ms, timeZone)}:00Z`) - ms;
  const first = wanted - offset(wanted);
  return wanted - offset(first);
}

export function dayClass(day: string, timeZone: string) {
  if (day === dayOf(Date.now(), timeZone)) return 'today';
  return weekday(day) % 6 === 0 ? 'weekend' : '';
}

export const hhmm = (seconds: number) => {
  const minutes = Math.round(seconds / 60);
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
};

export type ValueFormat = 'time' | 'minutes' | 'hours' | 'mandays';

/** A workday is 8 hours, matching Jira's own default for converting time estimates to days. */
export function formatSeconds(seconds: number, format: ValueFormat) {
  switch (format) {
    case 'minutes': return String(Math.round(seconds / 60));
    case 'hours': return (seconds / 3600).toFixed(2);
    case 'mandays': return (seconds / 3600 / 8).toFixed(2);
    default: return hhmm(seconds);
  }
}

export type Period = 'day' | 'week' | 'month' | 'quarter';

/** Buckets a calendar day into the key of the period it falls in. */
export function periodKeyOf(day: string, period: Period): string {
  if (period === 'day') return day;
  if (period === 'week') return weekStartOf(day);
  if (period === 'month') return day.slice(0, 7);
  const month = Number(day.slice(5, 7));
  return `${day.slice(0, 4)}-Q${Math.floor((month - 1) / 3) + 1}`;
}

/** Accepts "2h 30m", "45m", "2:30" or "1.5" (hours). Returns seconds, or 0 when unreadable. */
export function parseDuration(text: string) {
  const value = text.trim().toLowerCase();
  const clock = value.match(/^(\d+):([0-5]\d)$/);
  if (clock) return Number(clock[1]) * 3600 + Number(clock[2]) * 60;
  if (/^\d+(\.\d+)?$/.test(value)) return Math.round(Number(value) * 60) * 60;
  const units = value.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/);
  return units ? Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 : 0;
}
