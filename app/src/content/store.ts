import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type { Manifest } from './types';

/**
 * Content comes from three places, best first:
 *   1. Remote: VITE_CONTENT_BASE_URL (CloudFront), when set and online
 *   2. Cache: the last remote copy, saved on the phone
 *   3. Bundled: public/content/, shipped inside the app (always works offline)
 * A file is downloaded again only when its version in manifest.json goes up.
 */

const REMOTE_BASE = (import.meta.env.VITE_CONTENT_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '';
const BUNDLED_BASE = `${import.meta.env.BASE_URL}content`;
const CACHE_PREFIX = 'content:';
const MANIFEST_PATH = 'manifest.json';
const FETCH_TIMEOUT_MS = 8000;
const DOWNLOAD_CONCURRENCY = 6;

/** Runs fn over items with at most `limit` running at once. Rejects if any call fails. */
async function forEachLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await fn(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

interface CachedFile {
  version: number;
  data: unknown;
}

type Listener = () => void;

/** Immutable view of the content. A new object after every change, so React can compare by identity. */
export interface ContentSnapshot {
  manifest: Manifest | null;
  files: ReadonlyMap<string, CachedFile>;
}

async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function readCache(path: string): Promise<CachedFile | null> {
  const { value } = await Preferences.get({ key: CACHE_PREFIX + path });
  if (!value) return null;
  try {
    return JSON.parse(value) as CachedFile;
  } catch {
    return null;
  }
}

async function writeCache(path: string, file: CachedFile): Promise<void> {
  await Preferences.set({ key: CACHE_PREFIX + path, value: JSON.stringify(file) });
}

class ContentStore {
  private manifest: Manifest | null = null;
  private files = new Map<string, CachedFile>();
  private listeners = new Set<Listener>();
  private snapshot: ContentSnapshot = { manifest: null, files: new Map() };
  private ready: Promise<void> | null = null;
  private refreshing: Promise<void> | null = null;
  private bundledPaths = new Set<string>();

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    this.snapshot = { manifest: this.manifest, files: new Map(this.files) };
    this.listeners.forEach((l) => l());
  }

  getSnapshot = (): ContentSnapshot => this.snapshot;

  /** Loads the newer of the cached and bundled copies, then checks the CDN in the background. */
  init(): Promise<void> {
    if (!this.ready) {
      this.ready = this.loadLocal().then(() => {
        void this.refresh();
        // Check again whenever the app comes back to the foreground.
        if (Capacitor.isNativePlatform()) void App.addListener('resume', () => void this.refresh());
      });
    }
    return this.ready;
  }

  private async loadLocal() {
    const bundled = await fetchJson<Manifest>(`${BUNDLED_BASE}/${MANIFEST_PATH}`);
    const cached = (await readCache(MANIFEST_PATH))?.data as Manifest | undefined;
    // Start from the bundled manifest; a cached file wins only if its version is newer.
    const files: Manifest['files'] = { ...bundled.files };
    if (cached) {
      for (const [path, info] of Object.entries(cached.files)) {
        if (!files[path] || info.version > files[path].version) files[path] = info;
      }
    }
    this.bundledPaths = new Set(Object.keys(bundled.files));
    this.manifest = { ...bundled, files };

    await Promise.all(
      Object.entries(files).map(async ([path, info]) => {
        const fromCache = await readCache(path);
        if (fromCache && fromCache.version >= info.version) {
          this.files.set(path, fromCache);
        } else if (bundled.files[path]) {
          const data = await fetchJson<unknown>(`${BUNDLED_BASE}/${path}`);
          this.files.set(path, { version: bundled.files[path].version, data });
        }
      }),
    );
    this.emit();
  }

  /** Downloads files whose version on the CDN is newer than what we have. Safe to call any time. */
  refresh(): Promise<void> {
    if (!REMOTE_BASE) return Promise.resolve();
    // One refresh at a time; a call during a refresh shares it.
    this.refreshing ??= this.doRefresh().finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  private async doRefresh(): Promise<void> {
    try {
      const remote = await fetchJson<Manifest>(`${REMOTE_BASE}/${MANIFEST_PATH}`);
      const stale = Object.entries(remote.files).filter(([path, info]) => {
        const have = this.files.get(path);
        return !have || have.version < info.version;
      });
      let changed = false;
      await forEachLimit(stale, DOWNLOAD_CONCURRENCY, async ([path, info]) => {
        const data = await fetchJson<unknown>(`${REMOTE_BASE}/${path}?v=${info.version}`);
        const file = { version: info.version, data };
        this.files.set(path, file);
        await writeCache(path, file);
        changed = true;
      });

      // Forget files the CDN no longer lists (e.g. yesterday's line-up), unless bundled in the app.
      for (const path of [...this.files.keys()]) {
        if (remote.files[path] || this.bundledPaths.has(path)) continue;
        this.files.delete(path);
        await Preferences.remove({ key: CACHE_PREFIX + path });
        changed = true;
      }

      // Save the manifest last, so a failed download is retried next time.
      await writeCache(MANIFEST_PATH, { version: 0, data: remote });
      const files = { ...remote.files };
      for (const path of this.bundledPaths) {
        const have = this.files.get(path);
        if (!files[path] && have) files[path] = { version: have.version };
      }
      this.manifest = { ...remote, files };
      if (changed) this.emit();
    } catch (err) {
      console.warn('[content] refresh failed, using local copy', err);
    }
  }
}

export const contentStore = new ContentStore();
