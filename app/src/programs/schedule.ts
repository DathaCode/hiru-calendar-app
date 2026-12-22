import type { ProgramSlot } from '../content/types';
import { minutesOf } from '../time';

/** A slot with no end time is assumed to last this long if it's the last of the day. */
export const DEFAULT_SLOT_MIN = 60;
const DAY_MIN = 24 * 60;

export interface TimedSlot {
  slot: ProgramSlot;
  /** Minutes from the start of its day; end may pass 1440 (after midnight). */
  start: number;
  end: number;
}

/** Start and end of each slot in minutes; a missing end runs until the next slot starts. */
export function timeSlots(slots: ProgramSlot[]): TimedSlot[] {
  const sorted = [...slots].sort((a, b) => a.start.localeCompare(b.start));
  return sorted.map((slot, i) => {
    const start = minutesOf(slot.start);
    let end: number;
    if (slot.end) {
      end = minutesOf(slot.end);
      if (end <= start) end += DAY_MIN; // e.g. 23:30 – 00:30
    } else {
      end = i + 1 < sorted.length ? minutesOf(sorted[i + 1].start) : start + DEFAULT_SLOT_MIN;
    }
    return { slot, start, end };
  });
}

export interface NowNext {
  now: TimedSlot | null;
  /** 0–1, how far through the current slot. */
  progress: number;
  next: TimedSlot | null;
}

/**
 * What's on at `minute` (0–1439) today. A late show from yesterday that runs past
 * midnight counts as "now"; its times are shifted back by a day.
 */
export function findNowNext(today: ProgramSlot[], yesterday: ProgramSlot[], minute: number): NowNext {
  const t = timeSlots(today);
  const carried = timeSlots(yesterday)
    .filter((s) => s.end > DAY_MIN && s.end - DAY_MIN > minute)
    .map((s) => ({ ...s, start: s.start - DAY_MIN, end: s.end - DAY_MIN }));
  const all = [...carried, ...t];
  const nowIdx = all.findIndex((s) => s.start <= minute && minute < s.end);
  const now = nowIdx >= 0 ? all[nowIdx] : null;
  const next = all.find((s) => s.start > minute) ?? null;
  const progress = now ? (minute - now.start) / (now.end - now.start) : 0;
  return { now, progress, next };
}
