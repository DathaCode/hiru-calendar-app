import { describe, expect, it } from 'vitest';
import { parseScheduleFile, TEMPLATE_CSV } from './importSchedule';

const csv = (text: string) => new File([text], 'lineup.csv', { type: 'text/csv' });
const CHANNELS = ['hiru-tv', 'hiru-fm'];

describe('parseScheduleFile (CSV)', () => {
  it('reads the template into channel-days', async () => {
    const r = await parseScheduleFile(csv(TEMPLATE_CSV), CHANNELS);
    expect(r.errors).toEqual([]);
    expect(r.days.map((d) => `${d.channel} ${d.date} ${d.slots.length}`)).toEqual([
      'hiru-fm 2027-01-05 1',
      'hiru-tv 2027-01-05 2',
    ]);
    const news = r.days[1].slots[1];
    expect(news).toMatchObject({ start: '19:00', end: '19:30', title: { en: 'Hiru News', si: 'හිරු ප්‍රවෘත්ති' }, category: 'news' });
  });

  it('accepts DD/MM/YYYY dates, h:mm and am/pm times, and sorts by start', async () => {
    const r = await parseScheduleFile(
      csv('Channel,Date,Start,End,Title_EN\nhiru-tv,05/01/2027,7:30 pm,8.00 PM,Drama\nhiru-tv,05/01/2027,6:05,,Morning\n'),
      CHANNELS,
    );
    expect(r.errors).toEqual([]);
    expect(r.days[0].date).toBe('2027-01-05');
    expect(r.days[0].slots.map((s) => [s.start, s.end])).toEqual([
      ['06:05', undefined],
      ['19:30', '20:00'],
    ]);
  });

  it('reports bad rows with their spreadsheet row number and skips blank rows', async () => {
    const r = await parseScheduleFile(
      csv('channel,date,start,end,title_en\nsun-fm,2027-01-05,10:00,,X\n,,,,\nhiru-tv,2027-13-40,10:00,,Y\nhiru-tv,2027-01-05,25:00,,Z\nhiru-tv,2027-01-05,10:00,,\n'),
      CHANNELS,
    );
    expect(r.days).toEqual([]);
    expect(r.errors.map((e) => e.row)).toEqual([2, 4, 5, 6]);
    expect(r.errors[0].message).toMatch(/Unknown channel "sun-fm"/);
  });
});
