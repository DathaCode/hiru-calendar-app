import { createHash } from 'node:crypto';
import {
  contentPaths,
  type Channel,
  type ChannelsFile,
  type EventsFile,
  type HiruEvent,
  type HolidayYear,
  type LagnaDay,
  type LagnaReading,
  type Manifest,
  type NekathItem,
  type NekathYear,
  type ProgramDay,
  type ProgramSlot,
  type SpecialDay,
} from '../../../shared/content';
import type { StoredItem } from './db';

/** How far back events stay in events.json after they end. */
export const EVENT_KEEP_DAYS = 30;
/** Program days published: yesterday up to this many days ahead. */
export const PROGRAM_DAYS_AHEAD = 30;
/** Lagna days published: this many days back (so late readers still see them) up to a week ahead. */
export const LAGNA_DAYS_BACK = 3;
export const LAGNA_DAYS_AHEAD = 7;

export interface PublishedFileState {
  version: number;
  hash: string;
  /** No longer published; the version is kept so a returning file still beats phone caches. */
  removed?: boolean;
}

export interface PublishMeta {
  files: Record<string, PublishedFileState>;
  publishedAt?: string;
  publishedBy?: string;
}

export type ChangeStatus = 'new' | 'changed' | 'removed';

export interface FileChange {
  path: string;
  status: ChangeStatus;
  version: number;
  hash: string;
}

/** Today's date in Sri Lanka (UTC+05:30), as YYYY-MM-DD. */
export function sriLankaToday(now = new Date()): string {
  return new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const byOrderThenName = (a: { order: number; id: string }, b: { order: number; id: string }) =>
  a.order - b.order || a.id.localeCompare(b.id);

/**
 * Turns the stored drafts into the JSON files the app reads, keyed by path.
 * Pure: no AWS calls, so it is easy to test.
 */
export function buildContentFiles(items: StoredItem[], today: string): Map<string, unknown> {
  const files = new Map<string, unknown>();
  const channels: Channel[] = [];
  const events: HiruEvent[] = [];
  const holidays = new Map<number, SpecialDay[]>();
  const nekath = new Map<number, NekathItem[]>();
  const firstProgramDay = addDays(today, -1);
  const lastProgramDay = addDays(today, PROGRAM_DAYS_AHEAD);
  const oldestEventEnd = addDays(today, -EVENT_KEEP_DAYS);

  for (const item of items) {
    const [kind, arg] = item.pk.split('#');
    switch (kind) {
      case 'CHANNEL':
        channels.push({ ...(item.data as Omit<Channel, 'id'>), id: item.sk });
        break;
      case 'EVENT': {
        const ev = { ...(item.data as Omit<HiruEvent, 'id'>), id: item.sk };
        if ((ev.endDate ?? ev.date) >= oldestEventEnd) events.push(ev);
        break;
      }
      case 'HOLIDAY': {
        const year = Number(arg);
        const list = holidays.get(year) ?? [];
        list.push(item.data as SpecialDay);
        holidays.set(year, list);
        break;
      }
      case 'NEKATH': {
        const year = Number(arg);
        const list = nekath.get(year) ?? [];
        list.push({ ...(item.data as Omit<NekathItem, 'id'>), id: item.sk });
        nekath.set(year, list);
        break;
      }
      case 'PROGRAM': {
        const date = item.sk;
        if (date < firstProgramDay || date > lastProgramDay) break;
        const day: ProgramDay = {
          channel: arg,
          date,
          slots: (item.data as { slots: ProgramSlot[] }).slots,
        };
        files.set(contentPaths.programs(arg, date), day);
        break;
      }
      case 'LAGNA': {
        const date = item.sk;
        if (date < addDays(today, -LAGNA_DAYS_BACK) || date > addDays(today, LAGNA_DAYS_AHEAD)) break;
        const readings = (item.data as { readings: LagnaReading[] }).readings;
        if (readings.length === 0) break;
        const day: LagnaDay = { date, readings };
        files.set(contentPaths.lagna(date), day);
        break;
      }
      default:
        break; // META and anything unknown
    }
  }

  const channelsFile: ChannelsFile = { channels: channels.sort(byOrderThenName) };
  files.set(contentPaths.channels, channelsFile);

  const eventsFile: EventsFile = {
    events: events.sort(
      (a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''),
    ),
  };
  files.set(contentPaths.events, eventsFile);

  for (const [year, days] of holidays) {
    const file: HolidayYear = {
      year,
      // Same field order as the bundled files: date, type, mercantile, name.
      days: days
        .map((d) => ({ date: d.date, type: d.type, mercantile: d.mercantile, name: d.name }))
        .sort((a, b) => a.date.localeCompare(b.date) || (a.type === 'poya' ? -1 : 1)),
    };
    files.set(contentPaths.holidays(year), file);
  }

  for (const [year, list] of nekath) {
    const file: NekathYear = {
      year,
      items: list.sort((a, b) => a.order - b.order || a.at.localeCompare(b.at)),
    };
    files.set(contentPaths.nekath(year), file);
  }

  return files;
}

/** Stable text for hashing and upload: sorted object keys, no whitespace. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

export const hashOf = (text: string) => createHash('sha256').update(text).digest('hex');

/** Which files differ from what is published, and the version each will get. */
export function diffFiles(files: Map<string, unknown>, meta: PublishMeta): FileChange[] {
  const changes: FileChange[] = [];
  for (const [path, content] of files) {
    const hash = hashOf(stableStringify(content));
    const prev = meta.files[path];
    if (!prev || prev.removed) {
      changes.push({ path, status: 'new', version: (prev?.version ?? 0) + 1, hash });
    } else if (prev.hash !== hash) {
      changes.push({ path, status: 'changed', version: prev.version + 1, hash });
    }
  }
  for (const [path, prev] of Object.entries(meta.files)) {
    if (!prev.removed && !files.has(path)) {
      changes.push({ path, status: 'removed', version: prev.version, hash: prev.hash });
    }
  }
  return changes.sort((a, b) => a.path.localeCompare(b.path));
}

/** Publish state after applying the changes. */
export function applyChanges(meta: PublishMeta, changes: FileChange[]): PublishMeta {
  const files = { ...meta.files };
  for (const c of changes) {
    files[c.path] =
      c.status === 'removed'
        ? { version: c.version, hash: c.hash, removed: true }
        : { version: c.version, hash: c.hash };
  }
  return { ...meta, files };
}

export function buildManifest(meta: PublishMeta, now: Date): Manifest {
  const files: Manifest['files'] = {};
  for (const [path, state] of Object.entries(meta.files).sort(([a], [b]) => a.localeCompare(b))) {
    if (!state.removed) files[path] = { version: state.version };
  }
  return { schemaVersion: 1, updatedAt: now.toISOString(), files };
}
