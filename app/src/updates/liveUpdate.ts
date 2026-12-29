import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { BUILTIN, parseLatest, planUpdate } from './plan';

/**
 * Self-hosted live updates. Nothing goes to Capgo's servers: the plugin runs in
 * manual mode, and we read app/latest.json from our own CloudFront.
 *
 * A downloaded bundle is applied the next time the app goes to the background,
 * so a reader is never interrupted. If a new bundle fails to call
 * notifyAppReady() within the timeout, the plugin rolls back by itself.
 */
const BASE = (import.meta.env.VITE_CONTENT_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '';
const LATEST_URL = BASE ? `${BASE}/app/latest.json` : '';
const MIN_CHECK_GAP_MS = 30 * 60 * 1000;

let started = false;
let checking = false;
let lastCheck = 0;

export function startLiveUpdates(): void {
  if (started || !Capacitor.isNativePlatform()) return;
  started = true;

  // First, before any network: tell the plugin this bundle booted fine.
  void CapacitorUpdater.notifyAppReady().catch(() => undefined);

  if (!LATEST_URL) return;
  void check();
  void App.addListener('resume', () => {
    if (Date.now() - lastCheck > MIN_CHECK_GAP_MS) void check();
  });
}

async function check(): Promise<void> {
  if (checking) return;
  checking = true;
  lastCheck = Date.now();
  try {
    const res = await fetch(LATEST_URL, { cache: 'no-store' });
    if (!res.ok) return;
    const latest = parseLatest(await res.json());

    const [{ bundle }, next, info] = await Promise.all([
      CapacitorUpdater.current(),
      CapacitorUpdater.getNextBundle().catch(() => null),
      App.getInfo(),
    ]);
    const queued = next && next.id !== bundle.id ? next.version : undefined;
    const plan = planUpdate(latest, {
      current: bundle.id === BUILTIN ? BUILTIN : bundle.version,
      queued,
      nativeBuild: Number.parseInt(info.build, 10) || 0,
      nativeVersion: info.version,
    });

    if (plan.kind === 'download') {
      const downloaded = await CapacitorUpdater.download({
        url: plan.url,
        version: plan.version,
        checksum: plan.checksum,
      });
      await CapacitorUpdater.next({ id: downloaded.id });
    } else if (plan.kind === 'rollback') {
      // Back to the files inside the store build, applied on next background.
      await CapacitorUpdater.next({ id: BUILTIN });
    }
  } catch {
    // Offline or a bad download: try again on a later resume.
  } finally {
    checking = false;
  }
}
