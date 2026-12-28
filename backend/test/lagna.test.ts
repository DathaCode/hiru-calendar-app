import { describe, expect, it } from 'vitest';
import { buildContentFiles } from '../lambda/api/build';
import type { StoredItem } from '../lambda/api/db';
import { lagnaDaySchema } from '../lambda/api/schemas';

const item = (sk: string, readings: unknown[]): StoredItem => ({
  pk: 'LAGNA',
  sk,
  data: { readings },
  updatedAt: '2026-12-01T00:00:00Z',
  updatedBy: 'test',
});

const reading = { lagna: 'mesha', tone: 'good', text: { si: 'සුබ දවසක්' } };

describe('lagna', () => {
  it('publishes a few days back and a week ahead', () => {
    const files = buildContentFiles(
      [
        item('2026-12-28', [reading]),
        item('2026-12-25', [reading]), // 3 days back: kept
        item('2026-12-24', [reading]), // too old
        item('2027-01-04', [reading]), // 7 days ahead: kept
        item('2027-01-05', [reading]), // too far ahead
        item('2026-12-29', []), // nothing written yet
      ],
      '2026-12-28',
    );
    const lagnaFiles = [...files.keys()].filter((p) => p.startsWith('lagna/')).sort();
    expect(lagnaFiles).toEqual(['lagna/2026-12-25.json', 'lagna/2026-12-28.json', 'lagna/2027-01-04.json']);
    expect(files.get('lagna/2026-12-28.json')).toEqual({ date: '2026-12-28', readings: [reading] });
  });

  it('needs no English, drops empty lagnas and keeps the traditional order', () => {
    const parsed = lagnaDaySchema.parse({
      readings: [
        { lagna: 'meena', tone: 'caution', text: { si: 'පරිස්සමින්' }, luckyColour: { si: '' }, luckyNumber: '' },
        { lagna: 'kataka', tone: 'mixed', text: { en: '', si: '' } },
        { lagna: 'mesha', tone: 'good', text: { si: 'සුබයි' }, luckyNumber: '7' },
        { lagna: 'mesha', tone: 'good', text: { si: 'duplicate' } },
      ],
    });
    expect(parsed.readings.map((r) => r.lagna)).toEqual(['mesha', 'meena']);
    expect(parsed.readings[0].luckyNumber).toBe('7');
    expect(parsed.readings[1].luckyColour).toBeUndefined();
  });

  it('rejects unknown lagnas', () => {
    expect(() => lagnaDaySchema.parse({ readings: [{ lagna: 'pluto', tone: 'good', text: { si: 'x' } }] })).toThrow();
  });
});
