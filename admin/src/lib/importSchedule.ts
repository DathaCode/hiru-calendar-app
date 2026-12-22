import Papa from 'papaparse';
import { readSheet } from 'read-excel-file/browser';
import type { ProgramSlot } from '../types';
import { newId } from '../hooks/useCollection';

/**
 * Line-up import from CSV or Excel (.xlsx). One row per program; the first row is the header.
 *
 *   channel | date       | start | end   | title_en | title_si | title_ta | description_en | … | category
 *   hiru-tv | 2027-01-05 | 19:00 | 19:30 | News     | ප්‍රවෘත්ති  | செய்திகள் |                |   | news
 *
 * Importing replaces each channel-day that appears in the file.
 */
export const TEMPLATE_COLUMNS = [
  'channel',
  'date',
  'start',
  'end',
  'title_en',
  'title_si',
  'title_ta',
  'description_en',
  'description_si',
  'description_ta',
  'category',
] as const;

export const TEMPLATE_CSV =
  TEMPLATE_COLUMNS.join(',') +
  '\n' +
  [
    'hiru-tv,2027-01-05,06:00,07:00,Morning Show,,,,,,entertainment',
    'hiru-tv,2027-01-05,19:00,19:30,Hiru News,හිරු ප්‍රවෘත්ති,ஹிரு செய்திகள்,,,,news',
    'hiru-fm,2027-01-05,05:00,09:00,Breakfast Show,,,,,,music',
  ].join('\n') +
  '\n';

export interface ImportedDay {
  channel: string;
  date: string;
  slots: ProgramSlot[];
}

export interface ImportResult {
  days: ImportedDay[];
  rows: number;
  errors: { row: number; message: string }[];
}

type Cell = string | number | boolean | Date | null | undefined;
const pad = (n: number) => String(n).padStart(2, '0');

function toDate(v: Cell): string | null {
  if (v instanceof Date) return v.toISOString().slice(0, 10); // Excel dates arrive as UTC midnight
  const s = String(v ?? '').trim();
  let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) return validDate(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(s))) return validDate(+m[3], +m[2], +m[1]); // DD/MM/YYYY
  return null;
}

/** Rejects impossible dates such as 2027-13-40 or 31/02/2027. */
function validDate(y: number, mo: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

function toTime(v: Cell): string | null {
  if (v instanceof Date) return `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`;
  if (typeof v === 'number' && v >= 0 && v < 1) {
    const mins = Math.round(v * 1440); // Excel stores times as a fraction of a day
    return `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`;
  }
  const s = String(v ?? '').trim().toLowerCase();
  const m = /^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/.exec(s);
  if (!m) return null;
  let h = +m[1];
  if (m[3] === 'pm' && h < 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  return h < 24 && +m[2] < 60 ? `${pad(h)}:${m[2]}` : null;
}

const text = (v: Cell) => (v === null || v === undefined ? '' : String(v).trim());

async function readRows(file: File): Promise<Record<string, Cell>[]> {
  if (/\.xlsx$/i.test(file.name)) {
    const data = await readSheet(file);
    const [header, ...rows] = data;
    const keys = (header ?? []).map((h) => text(h as Cell).toLowerCase());
    return rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] as Cell])));
  }
  const parsed = Papa.parse<Record<string, string>>(await file.text(), {
    header: true,
    // Keep blank lines so error row numbers match the spreadsheet; parseScheduleFile skips them.
    skipEmptyLines: false,
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  return parsed.data;
}

export async function parseScheduleFile(file: File, knownChannels: string[]): Promise<ImportResult> {
  const rows = await readRows(file);
  const errors: ImportResult['errors'] = [];
  const days = new Map<string, ImportedDay>();

  rows.forEach((r, i) => {
    const rowNo = i + 2; // +1 for the header, +1 for 1-based numbering
    const channel = text(r.channel).toLowerCase();
    const date = toDate(r.date);
    const start = toTime(r.start);
    const end = text(r.end) ? toTime(r.end) : undefined;
    const title = text(r.title_en);

    if (!channel && !title) return; // blank row
    if (!knownChannels.includes(channel)) return void errors.push({ row: rowNo, message: `Unknown channel "${channel}"` });
    if (!date) return void errors.push({ row: rowNo, message: `Date "${text(r.date)}" is not YYYY-MM-DD or DD/MM/YYYY` });
    if (!start) return void errors.push({ row: rowNo, message: `Start time "${text(r.start)}" is not HH:mm` });
    if (end === null) return void errors.push({ row: rowNo, message: `End time "${text(r.end)}" is not HH:mm` });
    if (!title) return void errors.push({ row: rowNo, message: 'title_en is empty' });

    const key = `${channel}|${date}`;
    const day = days.get(key) ?? { channel, date, slots: [] };
    const description = { en: text(r.description_en), si: text(r.description_si), ta: text(r.description_ta) };
    day.slots.push({
      id: newId(),
      start,
      end,
      title: { en: title, si: text(r.title_si) || undefined, ta: text(r.title_ta) || undefined },
      description: description.en ? description : undefined,
      category: text(r.category) || undefined,
    });
    days.set(key, day);
  });

  for (const d of days.values()) d.slots.sort((a, b) => a.start.localeCompare(b.start));
  return {
    days: [...days.values()].sort((a, b) => a.channel.localeCompare(b.channel) || a.date.localeCompare(b.date)),
    rows: rows.length,
    errors,
  };
}
