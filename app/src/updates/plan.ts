/**
 * Live (over-the-air) web bundle updates: the pure decision part.
 *
 * The admin side publishes `app/latest.json` on the content CDN:
 *   { "version": "2.0.3", "url": ".../app/bundles/2.0.3.zip", "checksum": "<sha256 hex>", "minNative": 1 }
 * or, to roll every phone back to the web code shipped inside the store build:
 *   { "version": "builtin" }
 */
export interface LatestBundle {
  version: string;
  url?: string;
  checksum?: string;
  /** Lowest native build number (Android versionCode / iOS build) this bundle runs on. */
  minNative?: number;
  /** Highest native build number, for bundles that must not reach newer store builds. */
  maxNative?: number;
}

export interface UpdateState {
  /** Version of the web bundle running now ('builtin' for the store build's own files). */
  current: string;
  /** Version already downloaded and queued with next(), if any. */
  queued?: string;
  /** Native build number of the installed store app. */
  nativeBuild: number;
  /** Version name of the installed store app (its built-in web code has this version). */
  nativeVersion: string;
}

export type UpdatePlan =
  | { kind: 'none'; reason: string }
  | { kind: 'download'; version: string; url: string; checksum: string }
  | { kind: 'rollback' };

export const BUILTIN = 'builtin';

const VERSION_RE = /^[0-9A-Za-z][0-9A-Za-z.+-]{0,63}$/;
const SHA256_RE = /^[0-9a-f]{64}$/;

/** Compares dotted versions numerically: 2.0.10 > 2.0.9. Non-numeric parts compare as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.+-]/).map((x) => Number.parseInt(x, 10) || 0);
  const pb = b.split(/[.+-]/).map((x) => Number.parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function parseLatest(raw: unknown): LatestBundle | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.version !== 'string' || !VERSION_RE.test(r.version)) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : undefined);
  return {
    version: r.version,
    url: typeof r.url === 'string' ? r.url : undefined,
    checksum: typeof r.checksum === 'string' ? r.checksum.toLowerCase() : undefined,
    minNative: num(r.minNative),
    maxNative: num(r.maxNative),
  };
}

export function planUpdate(latest: LatestBundle | null, state: UpdateState): UpdatePlan {
  if (!latest) return { kind: 'none', reason: 'no-manifest' };

  if (latest.version === BUILTIN) {
    return state.current === BUILTIN && !state.queued ? { kind: 'none', reason: 'already-builtin' } : { kind: 'rollback' };
  }

  // A bundle built for another store build would call native code that isn't there.
  if (latest.minNative !== undefined && state.nativeBuild < latest.minNative) {
    return { kind: 'none', reason: 'native-too-old' };
  }
  if (latest.maxNative !== undefined && state.nativeBuild > latest.maxNative) {
    return { kind: 'none', reason: 'native-too-new' };
  }
  // A newer store build already contains newer web code than this bundle.
  if (compareVersions(latest.version, state.nativeVersion) <= 0) {
    return state.current === BUILTIN && !state.queued ? { kind: 'none', reason: 'older-than-store' } : { kind: 'rollback' };
  }
  if (latest.version === state.current || latest.version === state.queued) {
    return { kind: 'none', reason: 'up-to-date' };
  }
  if (!latest.url || !latest.url.startsWith('https://')) return { kind: 'none', reason: 'bad-url' };
  if (!latest.checksum || !SHA256_RE.test(latest.checksum)) return { kind: 'none', reason: 'bad-checksum' };

  return { kind: 'download', version: latest.version, url: latest.url, checksum: latest.checksum };
}
