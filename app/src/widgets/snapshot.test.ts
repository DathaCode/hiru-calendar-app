import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import { buildSnapshot } from './snapshot';

const t = ((key: string, opts?: { returnObjects?: boolean; n?: string }) => {
  if (opts?.returnObjects) return key === 'dates.months' ? Array.from({ length: 12 }, (_, i) => `M${i + 1}`) : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  if (key === 'day.inDays') return `In ${opts?.n} days`;
  return key;
}) as unknown as TFunction;

const base = {
  lang: 'si' as const,
  t,
  now: new Date('2027-04-10T06:00:00.123Z'),
  today: '2027-04-10',
  fullDate: (d: Date) => `full ${d.getDate()}`,
};

describe('widget snapshot', () => {
  it('localizes names, sorts special days and keeps only events that have not ended', () => {
    const s = buildSnapshot({
      ...base,
      specialDays: [
        { date: '2027-04-14', type: 'holiday', mercantile: true, name: { en: 'New Year', si: 'අලුත් අවුරුදු' } },
        { date: '2027-04-11', type: 'poya', mercantile: false, name: { en: 'Bak Poya' } },
      ],
      events: [
        { id: 'old', date: '2027-04-01', title: { en: 'Old' } },
        { id: 'fair', date: '2027-04-08', endDate: '2027-04-12', title: { en: 'Fair' } },
        { id: 'show', date: '2027-04-20', time: '19:00', title: { en: 'Show', si: 'සංදර්ශනය' } },
      ],
      nekathYears: [],
    });
    expect(s.special.map((d) => d.n)).toEqual(['Bak Poya', 'අලුත් අවුරුදු']);
    expect(s.events.map((e) => e.n)).toEqual(['Fair', 'සංදර්ශනය']);
    expect(s.labels.inDays).toBe('In {n} days');
    expect(s.weekdays[0]).toBe('Mo');
    expect(s.generatedAt).toBe('2027-04-10T06:00:00Z'); // no milliseconds, for Swift's ISO decoder
    expect(s.avurudu).toBeNull();
    expect(s.avuruduDone).toBe(false);
  });

  it('counts down to the highlighted Nekath, else the next one; marks the season done after', () => {
    const items = [
      { id: 'a', at: '2027-04-14T02:53', order: 1, title: { en: 'Bathing' } },
      { id: 'b', at: '2027-04-14T09:14', order: 2, highlight: true, title: { en: 'Dawn' } },
    ];
    const s = buildSnapshot({ ...base, specialDays: [], events: [], nekathYears: [{ year: 2027, items }] });
    expect(s.avurudu).toEqual({ title: 'Dawn', at: '2027-04-14T03:44:00Z', when: 'full 14 · 9:14 AM' });

    const noHighlight = items.map((i) => ({ ...i, highlight: undefined }));
    expect(buildSnapshot({ ...base, specialDays: [], events: [], nekathYears: [{ year: 2027, items: noHighlight }] }).avurudu?.title).toBe('Bathing');

    const after = buildSnapshot({ ...base, now: new Date('2027-05-01T00:00:00Z'), specialDays: [], events: [], nekathYears: [{ year: 2027, items }] });
    expect(after.avurudu).toBeNull();
    expect(after.avuruduDone).toBe(true);
  });
});
