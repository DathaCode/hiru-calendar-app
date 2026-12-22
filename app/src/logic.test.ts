import { describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';

// Capacitor plugins aren't needed for the pure logic under test.
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: {} }));
vi.mock('@capacitor/preferences', () => ({ Preferences: { get: async () => ({ value: null }), set: async () => {} } }));

const { findNowNext, timeSlots } = await import('./programs/schedule');
const { eventReminder, eveReminders, nekathReminder, programReminder } = await import('./reminders/builders');
const { notificationId } = await import('./reminders/reminders');
const { toIcs } = await import('./lib/external');
const { formatTime, sriLankaNow } = await import('./time');

/** A fake t() that shows the key and its values, so tests can check what was asked for. */
const t = ((key: string, values?: Record<string, unknown>) =>
  values ? `${key} ${JSON.stringify(values)}` : key) as unknown as TFunction;

const slot = (id: string, start: string, end?: string) => ({ id, start, end, title: { en: id } });

describe('program schedule', () => {
  it('runs a slot without an end until the next one starts', () => {
    const s = timeSlots([slot('b', '19:00'), slot('a', '18:00'), slot('c', '23:30')]);
    expect(s.map((x) => [x.slot.id, x.start, x.end])).toEqual([
      ['a', 1080, 1140],
      ['b', 1140, 1410],
      ['c', 1410, 1470],
    ]);
  });

  it('finds what is on now and next, with progress', () => {
    const r = findNowNext([slot('news', '19:00', '19:30'), slot('drama', '19:30', '20:00')], [], 19 * 60 + 15);
    expect(r.now?.slot.id).toBe('news');
    expect(r.progress).toBeCloseTo(0.5);
    expect(r.next?.slot.id).toBe('drama');
  });

  it("carries yesterday's late show past midnight", () => {
    const r = findNowNext([slot('morning', '06:00')], [slot('late', '23:30', '00:30')], 15);
    expect(r.now?.slot.id).toBe('late');
    expect(r.next?.slot.id).toBe('morning');
  });

  it('has nothing on in a gap', () => {
    const r = findNowNext([slot('a', '06:00', '07:00'), slot('b', '09:00', '10:00')], [], 8 * 60);
    expect(r.now).toBeNull();
    expect(r.next?.slot.id).toBe('b');
  });
});

describe('reminder times (Sri Lanka time, whatever the phone zone)', () => {
  it('programs: 10 minutes before the start', () => {
    const channel = { id: 'hiru-tv', type: 'tv' as const, name: { en: 'Hiru TV' }, order: 1 };
    const r = programReminder(channel, '2027-01-05', slot('news', '19:00'), 'en', t);
    expect(r.at).toBe('2027-01-05T13:20:00.000Z'); // 18:50 +05:30
    expect(r.key).toBe('program:hiru-tv:2027-01-05:news');
    expect(r.route).toBe('/programs?channel=hiru-tv&date=2027-01-05');
  });

  it('events: 2 hours before, or 9 AM on the day without a time', () => {
    const ev = { id: 'abba', date: '2026-12-19', time: '19:00', title: { en: 'ABBA' }, venue: { en: 'Havelock' } };
    expect(eventReminder(ev, 'en', t).at).toBe('2026-12-19T11:30:00.000Z'); // 17:00 SL
    expect(eventReminder(ev, 'en', t).body).toContain('Havelock');
    const { time: _time, ...noTime } = ev;
    expect(eventReminder(noTime, 'en', t).at).toBe('2026-12-19T03:30:00.000Z'); // 09:00 SL
  });

  it('Nekath: 10 minutes before', () => {
    const r = nekathReminder(2027, { id: 'n1', at: '2027-04-14T08:41', title: { en: 'Dawn' }, order: 1 }, 'en', t);
    expect(r.at).toBe('2027-04-14T03:01:00.000Z'); // 08:31 SL
  });

  it('Poya eve: 6 PM the day before, only inside the window, one per date', () => {
    const days = [
      { date: '2027-01-02', type: 'poya' as const, mercantile: false, name: { en: 'Duruthu' } },
      { date: '2027-01-02', type: 'poya' as const, mercantile: true, name: { en: 'Duruthu (dup)' } },
      { date: '2027-01-15', type: 'holiday' as const, mercantile: true, name: { en: 'Thai Pongal' } },
      { date: '2027-03-30', type: 'poya' as const, mercantile: false, name: { en: 'Far away' } },
    ];
    const r = eveReminders(days, 'poya', '2027-01-01', 45, 'en', t);
    expect(r).toHaveLength(1);
    expect(r[0].at).toBe('2027-01-01T12:30:00.000Z'); // 18:00 SL on 1 Jan
    expect(r[0].key).toBe('auto:poya:2027-01-02');
  });
});

describe('helpers', () => {
  it('notification ids are stable positive ints', () => {
    const id = notificationId('event:abba');
    expect(id).toBe(notificationId('event:abba'));
    expect(id).toBeGreaterThan(0);
    expect(id).toBeLessThan(2 ** 31);
    expect(notificationId('event:abbb')).not.toBe(id);
  });

  it('Sri Lanka clock from a UTC instant', () => {
    expect(sriLankaNow(new Date('2026-12-31T18:45:00Z'))).toEqual({ date: '2027-01-01', time: '00:15', minutes: 15 });
  });

  it('12-hour times', () => {
    expect(formatTime('00:05')).toBe('12:05 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');
    expect(formatTime('19:30')).toBe('7:30 PM');
  });

  it('ics: timed events in UTC, all-day with an exclusive end, escaped text', () => {
    const timed = toIcs({ id: 'abba', title: 'ABBA, live', date: '2026-12-19', time: '19:00', location: 'Havelock; Colombo' });
    expect(timed).toContain('DTSTART:20261219T133000Z');
    expect(timed).toContain('DTEND:20261219T163000Z');
    expect(timed).toContain('SUMMARY:ABBA\\, live');
    expect(timed).toContain('LOCATION:Havelock\\; Colombo');
    const allDay = toIcs({ id: 'x', title: 'Fair', date: '2027-01-30', endDate: '2027-01-31' });
    expect(allDay).toContain('DTSTART;VALUE=DATE:20270130');
    expect(allDay).toContain('DTEND;VALUE=DATE:20270201');
  });
});
