import { describe, expect, it } from 'vitest';
import { compareVersions, parseLatest, planUpdate } from './plan';

const sum = 'a'.repeat(64);
const latest = { version: '2.0.3', url: 'https://cdn.example/app/bundles/2.0.3.zip', checksum: sum, minNative: 1 };

describe('parseLatest', () => {
  it('rejects junk', () => {
    expect(parseLatest(null)).toBeNull();
    expect(parseLatest({ version: '../x' })).toBeNull();
    expect(parseLatest({ version: 3 })).toBeNull();
  });
  it('keeps known fields and lower-cases the checksum', () => {
    expect(parseLatest({ ...latest, checksum: sum.toUpperCase(), extra: 1 })).toEqual(latest);
  });
});

describe('compareVersions', () => {
  it('compares numerically', () => {
    expect(compareVersions('2.0.10', '2.0.9')).toBeGreaterThan(0);
    expect(compareVersions('2.0', '2.0.0')).toBe(0);
    expect(compareVersions('1.9.9', '2.0.0')).toBeLessThan(0);
  });
});

describe('planUpdate', () => {
  const state = { current: 'builtin', nativeBuild: 1, nativeVersion: '2.0.0' };

  it('downloads a new compatible bundle', () => {
    expect(planUpdate(parseLatest(latest), state)).toEqual({
      kind: 'download',
      version: '2.0.3',
      url: latest.url,
      checksum: sum,
    });
  });

  it('skips what is running or already queued', () => {
    expect(planUpdate(latest, { ...state, current: '2.0.3' }).kind).toBe('none');
    expect(planUpdate(latest, { ...state, queued: '2.0.3' }).kind).toBe('none');
  });

  it('respects native build limits', () => {
    expect(planUpdate({ ...latest, minNative: 2 }, state)).toEqual({ kind: 'none', reason: 'native-too-old' });
    expect(planUpdate({ ...latest, maxNative: 0 }, state)).toEqual({ kind: 'none', reason: 'native-too-new' });
  });

  it('refuses http and missing checksums', () => {
    expect(planUpdate({ ...latest, url: 'http://x/a.zip' }, state).kind).toBe('none');
    expect(planUpdate({ ...latest, checksum: undefined }, state).kind).toBe('none');
  });

  it('never downgrades a newer store build', () => {
    expect(planUpdate(latest, { ...state, nativeVersion: '2.1.0' })).toEqual({ kind: 'none', reason: 'older-than-store' });
    expect(planUpdate(latest, { ...state, nativeVersion: '2.0.3' }).kind).toBe('none');
    expect(planUpdate(latest, { ...state, nativeVersion: '2.1.0', current: '2.0.3' })).toEqual({ kind: 'rollback' });
  });

  it('rolls back to the store build', () => {
    expect(planUpdate({ version: 'builtin' }, { ...state, current: '2.0.3' })).toEqual({ kind: 'rollback' });
    expect(planUpdate({ version: 'builtin' }, state).kind).toBe('none');
  });
});
