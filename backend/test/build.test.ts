import { describe, expect, it } from 'vitest';
import {
  addDays,
  applyChanges,
  buildContentFiles,
  buildManifest,
  diffFiles,
  sriLankaToday,
  type PublishMeta,
} from '../lambda/api/build';
import type { StoredItem } from '../lambda/api/db';

const item = (pk: string, sk: string, data: unknown): StoredItem => ({
  pk,
  sk,
  data,
  updatedAt: '2026-12-01T00:00:00Z',
  updatedBy: 'test',
});

const TODAY = '2026-12-18';

const items: StoredItem[] = [
  item('CHANNEL', 'gold-fm', { type: 'fm', name: { en: 'Gold FM' }, order: 3 }),
  item('CHANNEL', 'hiru-tv', { type: 'tv', name: { en: 'Hiru TV' }, order: 1 }),
  item('EVENT', 'abba', { date: '2026-12-19', time: '19:00', title: { en: 'The 70s Show Ft. ABBA & Baccara' } }),
  item('EVENT', 'old', { date: '2026-10-01', title: { en: 'Long past' } }),
  item('EVENT', 'early', { date: '2026-12-19', time: '09:00', title: { en: 'Morning' } }),
  item('HOLIDAY#2027', 'a', { date: '2027-05-19', type: 'poya', mercantile: false, name: { en: 'Vesak' } }),
  item('HOLIDAY#2027', 'b', { date: '2027-01-15', type: 'holiday', mercantile: true, name: { en: 'Thai Pongal' } }),
  item('NEKATH#2027', 'n2', { at: '2027-04-14T09:00', title: { en: 'Second' }, order: 2 }),
  item('NEKATH#2027', 'n1', { at: '2027-04-13T20:00', title: { en: 'First' }, order: 1 }),
  item('PROGRAM#hiru-tv', '2026-12-18', { slots: [{ id: 's1', start: '19:00', title: { en: 'News' } }] }),
  item('PROGRAM#hiru-tv', '2026-12-01', { slots: [] }), // too old
  item('PROGRAM#hiru-tv', '2027-03-01', { slots: [] }), // too far ahead
  item('META', 'publish', { files: {} }),
];

describe('dates', () => {
  it('uses Sri Lanka time for today', () => {
    // 20:00 UTC is 01:30 the next day in Sri Lanka.
    expect(sriLankaToday(new Date('2026-12-18T20:00:00Z'))).toBe('2026-12-19');
    expect(sriLankaToday(new Date('2026-12-18T10:00:00Z'))).toBe('2026-12-18');
  });
  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('buildContentFiles', () => {
  const files = buildContentFiles(items, TODAY);

  it('sorts channels by order and adds ids', () => {
    const { channels } = files.get('channels.json') as { channels: { id: string }[] };
    expect(channels.map((c) => c.id)).toEqual(['hiru-tv', 'gold-fm']);
  });

  it('drops old events and sorts by date and time', () => {
    const { events } = files.get('events.json') as { events: { id: string }[] };
    expect(events.map((e) => e.id)).toEqual(['early', 'abba']);
  });

  it('builds one holiday file per year, sorted by date', () => {
    const file = files.get('holidays/2027.json') as { year: number; days: { date: string }[] };
    expect(file.year).toBe(2027);
    expect(file.days.map((d) => d.date)).toEqual(['2027-01-15', '2027-05-19']);
  });

  it('sorts Nekath times by order', () => {
    const file = files.get('nekath/2027.json') as { items: { id: string }[] };
    expect(file.items.map((i) => i.id)).toEqual(['n1', 'n2']);
  });

  it('publishes only program days in the window', () => {
    const programs = [...files.keys()].filter((p) => p.startsWith('programs/'));
    expect(programs).toEqual(['programs/hiru-tv/2026-12-18.json']);
  });
});

describe('diff and versions', () => {
  it('marks everything new on first publish, then nothing changed', () => {
    const files = buildContentFiles(items, TODAY);
    const first = diffFiles(files, { files: {} });
    expect(first.every((c) => c.status === 'new' && c.version === 1)).toBe(true);

    const meta = applyChanges({ files: {} }, first);
    expect(diffFiles(files, meta)).toEqual([]);
  });

  it('bumps only the edited file', () => {
    const files = buildContentFiles(items, TODAY);
    const meta = applyChanges({ files: {} }, diffFiles(files, { files: {} }));
    const edited = items.map((i) =>
      i.sk === 'abba' ? item('EVENT', 'abba', { ...(i.data as object), venue: { en: 'Havelock' } }) : i,
    );
    const changes = diffFiles(buildContentFiles(edited, TODAY), meta);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ path: 'events.json', status: 'changed', version: 2 });
  });

  it('beats the copy bundled in the app on first publish', () => {
    const files = buildContentFiles(items, TODAY);
    const meta: PublishMeta = { files: { 'holidays/2027.json': { version: 1, hash: 'bundled-in-app' } } };
    const change = diffFiles(files, meta).find((c) => c.path === 'holidays/2027.json');
    expect(change).toMatchObject({ status: 'changed', version: 2 });
  });

  it('removes files from the manifest but remembers their version', () => {
    const files = buildContentFiles(items, TODAY);
    let meta = applyChanges({ files: {} }, diffFiles(files, { files: {} }));
    const withoutNekath = buildContentFiles(items.filter((i) => !i.pk.startsWith('NEKATH')), TODAY);
    const removal = diffFiles(withoutNekath, meta);
    expect(removal).toEqual([expect.objectContaining({ path: 'nekath/2027.json', status: 'removed' })]);

    meta = applyChanges(meta, removal);
    expect(buildManifest(meta, new Date()).files['nekath/2027.json']).toBeUndefined();

    // Coming back gets a higher version than before, so phones don't keep the old copy.
    const back = diffFiles(files, meta).find((c) => c.path === 'nekath/2027.json');
    expect(back).toMatchObject({ status: 'new', version: 2 });
  });
});
