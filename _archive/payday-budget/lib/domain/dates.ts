/** Calendar dates are YYYY-MM-DD strings. Math uses UTC day numbers so a timezone never shifts the day. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type DateParts = { y: number; m: number; d: number };

export function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isValidISODate(iso: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= lastDayOfMonth(y, m);
}

export function parseISODate(iso: string): DateParts {
  if (!isValidISODate(iso)) {
    throw new Error(`Invalid calendar date: ${iso}`);
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)!;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

export function formatISODate(year: number, month: number, day: number): string {
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (!isValidISODate(iso)) {
    throw new Error(`Invalid calendar date: ${iso}`);
  }
  return iso;
}

export function clampDay(year: number, month: number, day: number): string {
  const last = lastDayOfMonth(year, month);
  return formatISODate(year, month, Math.min(Math.max(day, 1), last));
}

function dayNumber(iso: string): number {
  const { y, m, d } = parseISODate(iso);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  const next = new Date((dayNumber(iso) + days) * 86_400_000);
  return formatISODate(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

export function diffDays(later: string, earlier: string): number {
  return dayNumber(later) - dayNumber(earlier);
}

export function addMonths(year: number, month: number, offset: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + offset;
  const nextYear = Math.floor(index / 12);
  const nextMonth = index - nextYear * 12 + 1;
  return { year: nextYear, month: nextMonth };
}

export function compareISO(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function todayISO(now: Date = new Date()): string {
  return formatISODate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function formatMonthYear(year: number, month: number): string {
  return `${MONTHS_FULL[month - 1]} ${year}`;
}

export function formatDisplayDate(iso: string): string {
  const { y, m, d } = parseISODate(iso);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function formatPeriodLabel(start: string, end: string): string {
  const a = parseISODate(start);
  const b = parseISODate(end);
  if (a.y === b.y && a.m === b.m) {
    return `${MONTHS[a.m - 1]} ${a.d} – ${b.d}, ${b.y}`;
  }
  if (a.y === b.y) {
    return `${MONTHS[a.m - 1]} ${a.d} – ${MONTHS[b.m - 1]} ${b.d}, ${b.y}`;
  }
  return `${formatDisplayDate(start)} – ${formatDisplayDate(end)}`;
}
