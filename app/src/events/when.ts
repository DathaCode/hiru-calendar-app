import type { HiruEvent } from '../content/types';
import { useDateNames } from '../i18n/dates';
import { formatTime } from '../time';

export const parse = (iso: string) => new Date(`${iso}T00:00:00`);

export function useEventWhen() {
  const names = useDateNames();
  return (ev: HiruEvent) => {
    const start = names.fullDate(parse(ev.date));
    const range = ev.endDate && ev.endDate !== ev.date ? `${start} – ${names.fullDate(parse(ev.endDate))}` : start;
    return ev.time ? `${range} · ${formatTime(ev.time)}` : range;
  };
}
