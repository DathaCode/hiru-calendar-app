import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { contentStore, type ContentSnapshot } from './store';
import {
  contentPaths,
  type Channel,
  type ChannelsFile,
  type EventsFile,
  type HiruEvent,
  type HolidayYear,
  type LagnaDay,
  type NekathYear,
  type ProgramDay,
  type SpecialDay,
} from './types';

/** The current content; re-renders when new content arrives. */
export function useContent(): ContentSnapshot {
  useEffect(() => {
    void contentStore.init();
  }, []);
  return useSyncExternalStore(contentStore.subscribe, contentStore.getSnapshot);
}

/** Years that have a file matching `prefix/<year>.json`, sorted. */
function yearsWith(manifest: ContentSnapshot['manifest'], prefix: string): number[] {
  const re = new RegExp(`^${prefix}/(\\d{4})\\.json$`);
  return Object.keys(manifest?.files ?? {})
    .map((p) => re.exec(p)?.[1])
    .filter((y): y is string => !!y)
    .map(Number)
    .sort((a, b) => a - b);
}

/** Years that have a holidays/<year>.json file, sorted. */
export function useAvailableYears(): number[] {
  const { manifest } = useContent();
  return useMemo(() => yearsWith(manifest, 'holidays'), [manifest]);
}

/** Special days for one year, grouped by date (YYYY-MM-DD). */
export function useSpecialDays(year: number): Map<string, SpecialDay[]> {
  const { files } = useContent();
  const data = files.get(contentPaths.holidays(year))?.data as HolidayYear | undefined;
  return useMemo(() => {
    const map = new Map<string, SpecialDay[]>();
    for (const day of data?.days ?? []) {
      const list = map.get(day.date) ?? [];
      list.push(day);
      map.set(day.date, list);
    }
    return map;
  }, [data]);
}

const NO_CHANNELS: Channel[] = [];
const NO_EVENTS: HiruEvent[] = [];

export function useChannels(): Channel[] {
  const { files } = useContent();
  return (files.get(contentPaths.channels)?.data as ChannelsFile | undefined)?.channels ?? NO_CHANNELS;
}

/** All published events, sorted by date. */
export function useEvents(): HiruEvent[] {
  const { files } = useContent();
  return (files.get(contentPaths.events)?.data as EventsFile | undefined)?.events ?? NO_EVENTS;
}

/** Events on a date (including multi-day events that span it). */
export function useEventsOn(date: string): HiruEvent[] {
  const events = useEvents();
  return useMemo(() => events.filter((e) => e.date <= date && (e.endDate ?? e.date) >= date), [events, date]);
}

/** One channel's line-up for one day; null if not published. */
export function useProgramDay(channel: string | undefined, date: string): ProgramDay | null {
  const { files } = useContent();
  if (!channel) return null;
  return (files.get(contentPaths.programs(channel, date))?.data as ProgramDay | undefined) ?? null;
}

/** Dates (sorted) that have a published line-up for the channel. */
export function useProgramDates(channel: string | undefined): string[] {
  const { manifest } = useContent();
  return useMemo(() => {
    if (!channel) return [];
    const prefix = `programs/${channel}/`;
    return Object.keys(manifest?.files ?? {})
      .filter((p) => p.startsWith(prefix))
      .map((p) => p.slice(prefix.length, -'.json'.length))
      .sort();
  }, [manifest, channel]);
}

/** Every published Nekath year, newest last. */
export function useNekathYears(): NekathYear[] {
  const { files, manifest } = useContent();
  return useMemo(
    () =>
      yearsWith(manifest, 'nekath')
        .map((y) => files.get(contentPaths.nekath(y))?.data as NekathYear | undefined)
        .filter((y): y is NekathYear => !!y && y.items.length > 0),
    [files, manifest],
  );
}

/** Dates (sorted) that have published Lagna predictions. */
export function useLagnaDates(): string[] {
  const { manifest } = useContent();
  return useMemo(
    () =>
      Object.keys(manifest?.files ?? {})
        .map((p) => /^lagna\/(\d{4}-\d{2}-\d{2})\.json$/.exec(p)?.[1])
        .filter((d): d is string => !!d)
        .sort(),
    [manifest],
  );
}

/** One day's Lagna predictions; null if not published (or not downloaded yet). */
export function useLagnaDay(date: string | undefined): LagnaDay | null {
  const { files } = useContent();
  if (!date) return null;
  return (files.get(contentPaths.lagna(date))?.data as LagnaDay | undefined) ?? null;
}
