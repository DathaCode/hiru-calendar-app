export interface GridCell {
  /** YYYY-MM-DD */
  iso: string;
  day: number;
  inMonth: boolean;
  weekend: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function isoDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

export function todayIso(): string {
  const d = new Date();
  return isoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Cells for one month, weeks starting Monday. Includes the trailing days of the
 * previous month and leading days of the next, and only as many weeks as needed (4–6).
 * `month` is 0-based.
 */
export function buildMonthGrid(year: number, month: number): GridCell[] {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((startOffset + daysInMonth) / 7);
  const cells: GridCell[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(year, month, 1 - startOffset + i);
    const col = i % 7;
    cells.push({
      iso: isoDate(d.getFullYear(), d.getMonth(), d.getDate()),
      day: d.getDate(),
      inMonth: d.getMonth() === month,
      weekend: col >= 5,
    });
  }
  return cells;
}

/** Monday-first weekday names in the given locale. */
export function weekdayNames(locale: string, style: 'short' | 'narrow' = 'short'): string[] {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: style });
  // 2024-01-01 was a Monday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 1 + i)));
}

export function monthName(locale: string, month: number): string {
  return new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2024, month, 1));
}
