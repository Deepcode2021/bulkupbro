const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const parsed = new Date(y, m - 1, d, 12, 0, 0, 0);
  return (
    parsed.getFullYear() === y &&
    parsed.getMonth() === m - 1 &&
    parsed.getDate() === d
  );
}

/**
 * Formats a Date into a local YYYY-MM-DD calendar string without UTC shifting.
 */
export function formatLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses YYYY-MM-DD to a Date anchored at local noon to avoid DST edge cases.
 */
export function parseLocalDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}

export function addDays(dateKey: string, deltaDays: number): string {
  const date = parseLocalDateKey(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return formatLocalDateKey(date);
}

export function getTodayKey(): string {
  return formatLocalDateKey(new Date());
}

export function getLocalTimeLabel(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function getGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatHeaderDate(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export function formatFullDate(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatShortDate(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatWeekdayShort(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
  }).format(date);
}

export function formatMonthYear(year: number, monthIndex: number): string {
  const date = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * Returns Monday-anchored week start (YYYY-MM-DD) for a given local dateKey.
 */
export function getWeekStartKey(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  const day = date.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diffToMonday);
  return formatLocalDateKey(date);
}

export function getWeekDates(weekStartKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStartKey, i));
}

export function getRangeDates(startKey: string, endKey: string): string[] {
  const dates: string[] = [];
  let cursor = startKey;
  let guard = 0;
  while (cursor <= endKey && guard < 1500) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return dates;
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

/**
 * Builds a Monday-first 6-row (or 5-row) calendar grid for a month.
 */
export function getMonthCalendarGrid(
  year: number,
  monthIndex: number
): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const lastOfMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0);

  const firstWeekday = firstOfMonth.getDay(); // 0=Sun .. 6=Sat
  const leadingDays = firstWeekday === 0 ? 6 : firstWeekday - 1;
  const totalMonthDays = lastOfMonth.getDate();

  const totalCells = Math.ceil((leadingDays + totalMonthDays) / 7) * 7;
  const startGridDate = new Date(year, monthIndex, 1 - leadingDays, 12, 0, 0, 0);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(startGridDate);
    cellDate.setDate(startGridDate.getDate() + i);
    cells.push({
      dateKey: formatLocalDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function daysBetween(startKey: string, endKey: string): number {
  const start = parseLocalDateKey(startKey);
  const end = parseLocalDateKey(endKey);
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}
