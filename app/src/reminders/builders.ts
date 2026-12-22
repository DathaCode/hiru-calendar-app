import type { TFunction } from 'i18next';
import {
  localize,
  type Channel,
  type HiruEvent,
  type Language,
  type NekathItem,
  type ProgramSlot,
  type SpecialDay,
} from '../content/types';
import { addDays, formatTime, sriLankaInstant } from '../time';
import type { Reminder } from './reminders';

/** How early each kind of reminder fires. */
export const PROGRAM_LEAD_MIN = 10;
export const NEKATH_LEAD_MIN = 10;
export const EVENT_LEAD_MIN = 120;
/** Evening-before reminders for Poya and holidays, Sri Lanka time. */
export const EVE_TIME = '18:00';
/** Events without a time: remind that morning. */
export const EVENT_DAY_TIME = '09:00';

const minus = (d: Date, minutes: number) => new Date(d.getTime() - minutes * 60_000).toISOString();

export const eventKey = (id: string) => `event:${id}`;
export const programKey = (channel: string, date: string, slotId: string) =>
  `program:${channel}:${date}:${slotId}`;
export const nekathKey = (year: number, id: string) => `nekath:${year}:${id}`;
export const noteKey = (id: string) => `note:${id}`;

export function eventReminder(ev: HiruEvent, lang: Language, t: TFunction): Reminder {
  const at = ev.time
    ? minus(sriLankaInstant(ev.date, ev.time), EVENT_LEAD_MIN)
    : sriLankaInstant(ev.date, EVENT_DAY_TIME).toISOString();
  const venue = ev.venue ? localize(ev.venue, lang) : '';
  const when = ev.time ? t('reminders.eventAt', { time: formatTime(ev.time) }) : t('reminders.eventToday');
  return {
    key: eventKey(ev.id),
    kind: 'event',
    at,
    title: localize(ev.title, lang),
    body: venue ? `${when} · ${venue}` : when,
    route: `/events/${ev.id}`,
  };
}

export function programReminder(
  channel: Channel,
  date: string,
  slot: ProgramSlot,
  lang: Language,
  t: TFunction,
): Reminder {
  return {
    key: programKey(channel.id, date, slot.id),
    kind: 'program',
    at: minus(sriLankaInstant(date, slot.start), PROGRAM_LEAD_MIN),
    title: localize(slot.title, lang),
    body: t('reminders.programBody', { time: formatTime(slot.start), channel: localize(channel.name, lang) }),
    route: `/programs?channel=${channel.id}&date=${date}`,
  };
}

export function nekathReminder(year: number, item: NekathItem, lang: Language, t: TFunction): Reminder {
  const [date, time] = item.at.split('T');
  return {
    key: nekathKey(year, item.id),
    kind: 'nekath',
    at: minus(sriLankaInstant(date, time), NEKATH_LEAD_MIN),
    title: localize(item.title, lang),
    body: t('reminders.nekathBody', { time: formatTime(time), n: NEKATH_LEAD_MIN }),
    route: '/avurudu',
  };
}

/** Evening-before reminders for the Poya days and holidays in the next `days` days. */
export function eveReminders(
  specialDays: SpecialDay[],
  kind: 'poya' | 'holiday',
  from: string,
  days: number,
  lang: Language,
  t: TFunction,
): Reminder[] {
  const until = addDays(from, days);
  const byDate = new Map<string, SpecialDay>();
  for (const d of specialDays) {
    if (d.type === kind && d.date > from && d.date <= until && !byDate.has(d.date)) byDate.set(d.date, d);
  }
  return [...byDate.values()].map((d) => ({
    key: `auto:${kind}:${d.date}`,
    kind,
    at: sriLankaInstant(addDays(d.date, -1), EVE_TIME).toISOString(),
    title: t(kind === 'poya' ? 'reminders.poyaTitle' : 'reminders.holidayTitle', { name: localize(d.name, lang) }),
    body: t(kind === 'poya' ? 'reminders.poyaBody' : 'reminders.holidayBody'),
    route: `/calendar?date=${d.date}`,
  }));
}

/** A note's reminder uses the phone's own clock: it's the user's personal time. */
export function noteReminder(note: { id: string; date: string; time: string; text: string }, t: TFunction): Reminder {
  return {
    key: noteKey(note.id),
    kind: 'note',
    at: new Date(`${note.date}T${note.time}:00`).toISOString(),
    title: t('reminders.noteTitle'),
    body: note.text.slice(0, 200),
    route: `/calendar?date=${note.date}`,
  };
}
