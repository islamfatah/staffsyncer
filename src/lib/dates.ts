// Dates are handled as "YYYY-MM-DD" strings. Monday = weekday 0.

export const DAY_SHORT = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];
export const DAY_LONG = ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"];
const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
export const MONTHS_LONG = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

function parse(d: string): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function isISODate(d: unknown): d is string {
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
}

export function todayISO(timeZone = "Europe/Amsterdam"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function addDays(d: string, n: number): string {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fmt(x);
}

/** 0 = monday ... 6 = sunday */
export function weekdayIndex(d: string): number {
  return (parse(d).getUTCDay() + 6) % 7;
}

export function weekStartOf(d: string): string {
  return addDays(d, -weekdayIndex(d));
}

export function weekDates(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function isoWeekNumber(d: string): number {
  const x = parse(d);
  const day = (x.getUTCDay() + 6) % 7;
  x.setUTCDate(x.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(x.getUTCFullYear(), 0, 4));
  const diff = (x.getTime() - firstThursday.getTime()) / 86400000;
  return 1 + Math.round((diff - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

export function shortDate(d: string): string {
  const x = parse(d);
  return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`;
}

export function weekLabel(start: string): string {
  const end = addDays(start, 6);
  return `Week ${isoWeekNumber(start)} · ${shortDate(start)} – ${shortDate(end)}`;
}

export function monthDates(year: number, month0: number): string[] {
  const days = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => fmt(new Date(Date.UTC(year, month0, i + 1))));
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function shiftHours(start: string, end: string): number {
  let mins = timeToMinutes(end) - timeToMinutes(start);
  if (mins <= 0) mins += 24 * 60;
  return mins / 60;
}

export function hhmm(t: string): string {
  return t.slice(0, 5);
}

export function daysUntil(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}
