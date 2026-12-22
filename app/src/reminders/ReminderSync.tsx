import { useEffect, useMemo } from 'react';
import { useIonRouter } from '@ionic/react';
import { LocalNotifications } from '@capacitor/local-notifications';
import i18n from '../i18n';
import { useChannels, useContent, useEvents, useNekathYears } from '../content/hooks';
import { contentPaths, type HolidayYear, type ProgramDay } from '../content/types';
import { useSettings } from '../settings/context';
import { sriLankaNow } from '../time';
import {
  eventReminder,
  eveReminders,
  nekathReminder,
  programReminder,
} from './builders';
import { getReminders, setUpReminders, syncReminders, type Reminder } from './reminders';

/** How far ahead automatic Poya / holiday reminders are scheduled. Re-checked at every launch. */
const AUTO_DAYS = 45;

/**
 * Keeps scheduled reminders in step with the content and the settings, and opens the
 * right screen when a notification is tapped. Renders nothing; mount once inside the router.
 */
export default function ReminderSync() {
  const router = useIonRouter();
  const { settings } = useSettings();
  const lang = settings.language ?? 'en';
  const { files } = useContent();
  const events = useEvents();
  const channels = useChannels();
  const nekathYears = useNekathYears();
  const hasEvents = files.has(contentPaths.events);

  useEffect(() => {
    void setUpReminders();
  }, []);

  // Tapping a notification opens its screen.
  useEffect(() => {
    const sub = LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
      const route = (action.notification.extra as { route?: string } | undefined)?.route;
      if (route) router.push(route, 'root');
    });
    return () => {
      void sub.then((s) => s.remove());
    };
  }, [router]);

  const specialDays = useMemo(() => {
    const year = Number(sriLankaNow().date.slice(0, 4));
    return [year, year + 1].flatMap(
      (y) => (files.get(contentPaths.holidays(y))?.data as HolidayYear | undefined)?.days ?? [],
    );
  }, [files]);

  // Automatic evening-before reminders.
  useEffect(() => {
    const t = i18n.getFixedT(lang);
    const today = sriLankaNow().date;
    const poya = settings.poyaReminders ? eveReminders(specialDays, 'poya', today, AUTO_DAYS, lang, t) : [];
    const holiday = settings.holidayReminders
      ? eveReminders(specialDays, 'holiday', today, AUTO_DAYS, lang, t)
      : [];
    void (async () => {
      await syncReminders('auto:poya:', poya);
      await syncReminders('auto:holiday:', holiday);
    })();
  }, [specialDays, settings.poyaReminders, settings.holidayReminders, lang]);

  // Reminders the user set: follow edits to the content (new time, renamed, removed).
  useEffect(() => {
    const t = i18n.getFixedT(lang);
    const set = Object.values(getReminders());
    const keep = (r: Reminder) => r;

    const eventWanted = set
      .filter((r) => r.kind === 'event')
      .flatMap((r) => {
        const ev = events.find((e) => `event:${e.id}` === r.key);
        if (ev) return [eventReminder(ev, lang, t)];
        return hasEvents ? [] : [keep(r)]; // removed from the app, or not loaded yet
      });

    const programWanted = set
      .filter((r) => r.kind === 'program')
      .flatMap((r) => {
        const [, channelId, date, slotId] = r.key.split(':');
        const day = files.get(contentPaths.programs(channelId, date))?.data as ProgramDay | undefined;
        const channel = channels.find((c) => c.id === channelId);
        if (!day || !channel) return [keep(r)]; // line-up no longer published: keep as set
        const slot = day.slots.find((s) => s.id === slotId);
        return slot ? [programReminder(channel, date, slot, lang, t)] : [];
      });

    const nekathWanted = set
      .filter((r) => r.kind === 'nekath')
      .flatMap((r) => {
        const [, year, id] = r.key.split(':');
        const file = nekathYears.find((y) => String(y.year) === year);
        if (!file) return [keep(r)];
        const item = file.items.find((i) => i.id === id);
        return item ? [nekathReminder(file.year, item, lang, t)] : [];
      });

    void (async () => {
      await syncReminders('event:', eventWanted);
      await syncReminders('program:', programWanted);
      await syncReminders('nekath:', nekathWanted);
    })();
  }, [events, hasEvents, channels, nekathYears, files, lang]);

  return null;
}
