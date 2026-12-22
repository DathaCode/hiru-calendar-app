import { useEffect, useState } from 'react';
import { SRI_LANKA_OFFSET_MINUTES, sriLankaInstant } from './content/types';

export { sriLankaInstant };

/** Wall-clock time in Sri Lanka, whatever time zone the phone is set to. */
export function sriLankaNow(now = new Date()): { date: string; time: string; minutes: number } {
  const local = new Date(now.getTime() + SRI_LANKA_OFFSET_MINUTES * 60_000);
  const iso = local.toISOString();
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16), minutes };
}

export const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "19:30" → "7:30 PM". Sri Lankan audiences mostly read 12-hour times. */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** The current time, updated every `everyMs` (default one minute) while mounted. */
export function useNow(everyMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}
