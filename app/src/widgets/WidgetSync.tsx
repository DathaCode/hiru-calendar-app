import { useEffect, useMemo } from 'react';
import { useIonRouter } from '@ionic/react';
import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import i18n from '../i18n';
import { useContent, useEvents, useLagnaDates, useNekathYears } from '../content/hooks';
import { contentPaths, type HolidayYear, type LagnaDay } from '../content/types';
import { makeDateNames } from '../i18n/dates';
import { useSettings } from '../settings/context';
import { sriLankaNow } from '../time';
import { buildSnapshot } from './snapshot';

/** Native side: android/.../widget/WidgetBridgePlugin.java and ios/App/App/CapacitorView.swift. */
interface WidgetBridge {
  update(options: { snapshot: string }): Promise<void>;
}
const WidgetBridge = registerPlugin<WidgetBridge>('WidgetBridge');

/** Links from widgets: hirucalendar://open/<screen>. Only these screens can be opened. */
const WIDGET_ROUTE = /^\/(calendar|events|programs|lagna|avurudu)$/;
/** The launch URL is read once per app start (this effect re-runs on every navigation). */
let launchUrlHandled = false;

/**
 * Keeps the home screen widgets' data up to date and opens the screen a widget links to.
 * Renders nothing; mount once inside the router.
 */
export default function WidgetSync() {
  const router = useIonRouter();
  const { settings } = useSettings();
  const lang = settings.language ?? 'en';
  const { files } = useContent();
  const events = useEvents();
  const nekathYears = useNekathYears();
  const lagnaDates = useLagnaDates();
  const lagnaDays = useMemo(
    () =>
      lagnaDates
        .map((d) => files.get(contentPaths.lagna(d))?.data as LagnaDay | undefined)
        .filter((d): d is LagnaDay => !!d),
    [files, lagnaDates],
  );
  const myLagna = settings.myLagna;

  const specialDays = useMemo(() => {
    const year = Number(sriLankaNow().date.slice(0, 4));
    return [year, year + 1].flatMap(
      (y) => (files.get(contentPaths.holidays(y))?.data as HolidayYear | undefined)?.days ?? [],
    );
  }, [files]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const id = setTimeout(() => {
      const t = i18n.getFixedT(lang);
      const now = new Date();
      const snapshot = buildSnapshot({
        lang,
        t,
        now,
        today: sriLankaNow(now).date,
        specialDays,
        events,
        nekathYears,
        fullDate: makeDateNames(t).fullDate,
        myLagna,
        lagnaDays,
      });
      void WidgetBridge.update({ snapshot: JSON.stringify(snapshot) }).catch((err) =>
        console.warn('[widgets]', err),
      );
    }, 1000); // content often arrives in several steps at start-up
    return () => clearTimeout(id);
  }, [lang, specialDays, events, nekathYears, myLagna, lagnaDays]);

  useEffect(() => {
    const open = (url?: string) => {
      if (!url) return;
      try {
        const u = new URL(url);
        if (u.protocol === 'hirucalendar:' && u.host === 'open' && WIDGET_ROUTE.test(u.pathname)) {
          router.push(u.pathname, 'root');
        }
      } catch {
        /* not a URL we know */
      }
    };
    // A tap that started the app arrives as the launch URL; later taps as appUrlOpen.
    if (Capacitor.isNativePlatform() && !launchUrlHandled) {
      launchUrlHandled = true;
      void App.getLaunchUrl().then((launch) => open(launch?.url));
    }
    const sub = App.addListener('appUrlOpen', ({ url }) => open(url));
    return () => {
      void sub.then((s) => s.remove());
    };
  }, [router]);

  return null;
}
