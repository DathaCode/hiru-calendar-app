import type { TFunction } from 'i18next';
import {
  localize,
  localizeAny,
  sriLankaInstant,
  type HiruEvent,
  type Lagna,
  type LagnaDay,
  type LagnaTone,
  type Language,
  type NekathYear,
  type SpecialDay,
} from '../content/types';
import { LAGNA_SIGN } from '../lagna/signs';
import { formatTime } from '../time';

/**
 * What the home screen widgets show, already translated, so the native widget code needs no
 * translations or content logic. Widgets work out "today" themselves from the phone's clock.
 * Read by app/android/.../widget/WidgetData.java and app/ios/HiruWidgets/HiruWidgets.swift:
 * add fields freely, but don't rename or remove them.
 */
export interface WidgetSnapshot {
  v: 1;
  generatedAt: string;
  lang: Language;
  months: string[];
  /** Monday first. */
  weekdays: string[];
  weekdaysLong: string[];
  labels: {
    poya: string;
    merc: string;
    holiday: string;
    today: string;
    tomorrow: string;
    /** Contains "{n}". */
    inDays: string;
    next: string;
    noSpecial: string;
    avurudu: string;
    days: string;
    hours: string;
    happyNewYear: string;
    comingSoon: string;
  };
  /** Special days of this year and next, sorted by date. */
  special: { d: string; t: 'poya' | 'holiday'; m: boolean; n: string }[];
  /** Up to 10 events that haven't ended, sorted by date. */
  events: { d: string; e?: string; time?: string; n: string }[];
  /** Countdown target; null when no Nekath times are published. */
  avurudu: { title: string; at: string; when: string } | null;
  /** True once this year's Nekath times have all passed (show the greeting). */
  avuruduDone: boolean;
  /** The user's own lagna on each published day (empty if none chosen). The widget picks today's by date. */
  lagna?: { d: string; sign: string; name: string; tone: LagnaTone; toneLabel: string; text: string }[];
}

const MAX_EVENTS = 10;

/** ISO instant without milliseconds: Swift's default ISO 8601 decoder rejects them. */
const isoSeconds = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

export function buildSnapshot(input: {
  lang: Language;
  t: TFunction;
  now: Date;
  /** Sri Lanka date, YYYY-MM-DD. */
  today: string;
  specialDays: SpecialDay[];
  events: HiruEvent[];
  nekathYears: NekathYear[];
  fullDate: (d: Date) => string;
  myLagna?: Lagna | null;
  lagnaDays?: LagnaDay[];
}): WidgetSnapshot {
  const { lang, t, now, today } = input;

  const special = [...input.specialDays]
    .sort((a, b) => a.date.localeCompare(b.date) || (a.type === 'poya' ? -1 : 1))
    .map((s) => ({ d: s.date, t: s.type, m: s.mercantile, n: localize(s.name, lang) }));

  const events = input.events
    .filter((e) => (e.endDate ?? e.date) >= today)
    .slice(0, MAX_EVENTS)
    .map((e) => ({ d: e.date, e: e.endDate, time: e.time, n: localize(e.title, lang) }));

  // Countdown: the highlighted Nekath of the first year with one still ahead, else the next one.
  let avurudu: WidgetSnapshot['avurudu'] = null;
  let avuruduDone = false;
  for (const year of input.nekathYears) {
    const items = year.items
      .map((i) => ({ i, at: sriLankaInstant(i.at.slice(0, 10), i.at.slice(11)) }))
      .filter((x) => x.at.getTime() > now.getTime())
      .sort((a, b) => a.at.getTime() - b.at.getTime());
    if (items.length === 0) continue;
    const target = items.find((x) => x.i.highlight) ?? items[0];
    avurudu = {
      title: localize(target.i.title, lang),
      at: isoSeconds(target.at),
      when: `${input.fullDate(new Date(`${target.i.at.slice(0, 10)}T00:00:00`))} · ${formatTime(target.i.at.slice(11))}`,
    };
    break;
  }
  if (!avurudu && input.nekathYears.length > 0) avuruduDone = true;

  return {
    v: 1,
    generatedAt: isoSeconds(now),
    lang,
    months: t('dates.months', { returnObjects: true }) as string[],
    weekdays: t('dates.weekdaysShort', { returnObjects: true }) as string[],
    weekdaysLong: t('dates.weekdaysLong', { returnObjects: true }) as string[],
    labels: {
      poya: t('badge.poya'),
      merc: t('badge.mercantile'),
      holiday: t('legend.holiday'),
      today: t('day.today'),
      tomorrow: t('day.tomorrow'),
      inDays: t('day.inDays', { n: '{n}' }),
      next: t('programs.next'),
      noSpecial: t('widgets.noSpecial'),
      avurudu: t('avurudu.title'),
      days: t('avurudu.days'),
      hours: t('avurudu.hours'),
      happyNewYear: t('avurudu.happyNewYear'),
      comingSoon: t('widgets.avuruduSoon'),
    },
    special,
    events,
    avurudu,
    avuruduDone,
    lagna: lagnaEntries(input.myLagna, input.lagnaDays ?? [], lang, t),
  };
}

function lagnaEntries(mine: Lagna | null | undefined, days: LagnaDay[], lang: Language, t: TFunction) {
  if (!mine) return [];
  return days.flatMap((day) => {
    const r = day.readings.find((x) => x.lagna === mine);
    if (!r) return [];
    return [
      {
        d: day.date,
        sign: LAGNA_SIGN[mine],
        name: t('lagna.fullName', { name: t(`lagna.names.${mine}`) }),
        tone: r.tone,
        toneLabel: t(`lagna.tone.${r.tone}`),
        // Widgets show two or three lines; keep the snapshot small.
        text: localizeAny(r.text, lang).slice(0, 240),
      },
    ];
  });
}
