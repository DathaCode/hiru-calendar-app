import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { addDays, sriLankaInstant } from '../time';

/**
 * Opens a link outside the app. On phones the system decides: the browser, or an app
 * that owns the link (YouTube, Google Calendar, Maps).
 */
export function openExternal(url: string): void {
  window.open(url, '_blank', 'noopener');
}

export function mapsUrl(place: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

/** Shares text (and a link) with the phone's share sheet. Returns false if sharing isn't possible. */
export async function shareText(title: string, text: string, url?: string): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, url, dialogTitle: title });
      return true;
    }
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return true;
    }
    await navigator.clipboard.writeText([text, url].filter(Boolean).join('\n'));
    return true;
  } catch (err) {
    // The user closing the share sheet is not an error.
    if (err instanceof Error && /cancel|abort/i.test(err.message + err.name)) return true;
    return false;
  }
}

export interface CalendarEntry {
  id: string;
  title: string;
  description?: string;
  location?: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm Sri Lanka time; all-day when missing. */
  time?: string;
  /** YYYY-MM-DD, for multi-day entries. */
  endDate?: string;
  /** Length when a time is given. */
  durationMinutes?: number;
}

const utcStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const compactDate = (iso: string) => iso.replace(/-/g, '');

function calendarRange(e: CalendarEntry): { start: string; end: string; allDay: boolean } {
  if (e.time) {
    const start = sriLankaInstant(e.date, e.time);
    const end = new Date(start.getTime() + (e.durationMinutes ?? 180) * 60_000);
    return { start: utcStamp(start), end: utcStamp(end), allDay: false };
  }
  // All-day: the end date is exclusive.
  return { start: compactDate(e.date), end: compactDate(addDays(e.endDate ?? e.date, 1)), allDay: true };
}

function googleCalendarUrl(e: CalendarEntry): string {
  const { start, end } = calendarRange(e);
  const params = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${start}/${end}` });
  if (e.description) params.set('details', e.description);
  if (e.location) params.set('location', e.location);
  params.set('ctz', 'Asia/Colombo');
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

const icsEscape = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

export function toIcs(e: CalendarEntry): string {
  const { start, end, allDay } = calendarRange(e);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Hiru TV//Hiru Calendar//EN',
    'BEGIN:VEVENT',
    `UID:${e.id}@calendar.hirutv.lk`,
    `DTSTAMP:${utcStamp(new Date())}`,
    allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART:${start}`,
    allDay ? `DTEND;VALUE=DATE:${end}` : `DTEND:${end}`,
    `SUMMARY:${icsEscape(e.title)}`,
    e.location && `LOCATION:${icsEscape(e.location)}`,
    e.description && `DESCRIPTION:${icsEscape(e.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
  return lines.join('\r\n');
}

/** Hands the entry to the phone's calendar app. */
export async function addToCalendar(e: CalendarEntry): Promise<void> {
  if (Capacitor.getPlatform() !== 'ios') {
    openExternal(googleCalendarUrl(e));
    return;
  }
  const file = await Filesystem.writeFile({
    path: `event-${e.id}.ics`,
    data: toIcs(e),
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  await Share.share({ title: e.title, files: [file.uri] });
}
