import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { contentStore, type ContentSnapshot } from './store';
import type { HolidayYear, SpecialDay } from './types';

/** The current content; re-renders when new content arrives. */
function useContent(): ContentSnapshot {
  useEffect(() => {
    void contentStore.init();
  }, []);
  return useSyncExternalStore(contentStore.subscribe, contentStore.getSnapshot);
}

/** Years that have a holidays/<year>.json file, sorted. */
export function useAvailableYears(): number[] {
  const { manifest } = useContent();
  return useMemo(
    () =>
      Object.keys(manifest?.files ?? {})
        .map((p) => /^holidays\/(\d{4})\.json$/.exec(p)?.[1])
        .filter((y): y is string => !!y)
        .map(Number)
        .sort((a, b) => a - b),
    [manifest],
  );
}

/** Special days for one year, grouped by date (YYYY-MM-DD). */
export function useSpecialDays(year: number): Map<string, SpecialDay[]> {
  const { files } = useContent();
  const data = files.get(`holidays/${year}.json`)?.data as HolidayYear | undefined;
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
