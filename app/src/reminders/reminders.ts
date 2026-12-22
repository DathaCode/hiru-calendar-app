import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PersistedValue, usePersisted } from '../lib/persisted';

/**
 * Reminders are local notifications scheduled on the phone; they work offline.
 * Each has a stable key ("event:<id>", "program:<channel>:<date>:<slot>", "note:<id>",
 * "nekath:<year>:<id>", "auto:poya:<date>") so the app can tell what is already set.
 */
export type ReminderKind = 'event' | 'program' | 'note' | 'nekath' | 'poya' | 'holiday';

export interface Reminder {
  key: string;
  kind: ReminderKind;
  /** When the notification fires (ISO instant). */
  at: string;
  title: string;
  body: string;
  /** App screen opened by tapping the notification, e.g. "/events/abc". */
  route: string;
}

type Stored = Record<string, Reminder>;

const store = new PersistedValue<Stored>('reminders', {});

/** iOS keeps at most 64 scheduled notifications per app; leave room for the rest. */
const IOS_LIMIT = 60;

/** Stable positive 31-bit id for a key (Android needs an int). */
export function notificationId(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 1) || 1;
}

export type PermissionResult = 'granted' | 'denied';

/** Asks for notification permission if needed. */
export async function ensurePermission(): Promise<PermissionResult> {
  let { display } = await LocalNotifications.checkPermissions();
  if (display === 'prompt' || display === 'prompt-with-rationale') {
    ({ display } = await LocalNotifications.requestPermissions());
  }
  return display === 'granted' ? 'granted' : 'denied';
}

async function hasPermission(): Promise<boolean> {
  try {
    return (await LocalNotifications.checkPermissions()).display === 'granted';
  } catch {
    return false;
  }
}

/** Android 12+ may only fire at the exact minute if the user allows "Alarms & reminders". */
export async function exactAlarmsAllowed(): Promise<boolean> {
  if (Capacitor.getPlatform() !== 'android') return true;
  try {
    return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted';
  } catch {
    return true;
  }
}

export async function openExactAlarmSettings(): Promise<void> {
  await LocalNotifications.changeExactNotificationSetting();
}

async function schedule(list: Reminder[]) {
  if (list.length === 0) return;
  await LocalNotifications.schedule({
    notifications: list.map((r) => ({
      id: notificationId(r.key),
      title: r.title,
      body: r.body,
      schedule: { at: new Date(r.at), allowWhileIdle: true },
      extra: { route: r.route, key: r.key },
      channelId: CHANNEL_ID,
    })),
  });
}

async function unschedule(keys: string[]) {
  if (keys.length === 0) return;
  await LocalNotifications.cancel({ notifications: keys.map((k) => ({ id: notificationId(k) })) });
}

const CHANNEL_ID = 'reminders';

/** Android notification channel; call once at start-up. */
export async function setUpReminders(): Promise<void> {
  await store.load();
  if (Capacitor.getPlatform() === 'android') {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Reminders',
      importance: 4,
      visibility: 1,
      vibration: true,
    }).catch(() => {});
  }
  // Drop reminders that have already fired.
  const now = Date.now();
  const current = store.get();
  const past = Object.keys(current).filter((k) => Date.parse(current[k].at) <= now);
  if (past.length) {
    await store.set((prev) => {
      const next = { ...prev };
      past.forEach((k) => delete next[k]);
      return next;
    });
  }
}

export type SetResult = 'set' | 'denied' | 'past';

/** Schedules (or re-schedules) one reminder, asking for permission if needed. */
export async function setReminder(reminder: Reminder): Promise<SetResult> {
  if (Date.parse(reminder.at) <= Date.now()) return 'past';
  if ((await ensurePermission()) !== 'granted') return 'denied';
  await unschedule([reminder.key]);
  await schedule([reminder]);
  await store.set((prev) => ({ ...prev, [reminder.key]: reminder }));
  return 'set';
}

/** Sets several at once (e.g. "remind me for all Nekath times"); skips past ones. */
export async function setReminders(reminders: Reminder[]): Promise<SetResult> {
  const future = reminders.filter((r) => Date.parse(r.at) > Date.now());
  if (future.length === 0) return 'past';
  if ((await ensurePermission()) !== 'granted') return 'denied';
  await unschedule(future.map((r) => r.key));
  await schedule(future);
  await store.set((prev) => ({ ...prev, ...Object.fromEntries(future.map((r) => [r.key, r])) }));
  return 'set';
}

export async function cancelReminder(key: string): Promise<void> {
  await cancelReminders([key]);
}

export async function cancelReminders(keys: string[]): Promise<void> {
  await unschedule(keys);
  await store.set((prev) => {
    const next = { ...prev };
    keys.forEach((k) => delete next[k]);
    return next;
  });
}

/**
 * Makes the reminders whose key starts with `prefix` match `wanted`: adds new ones,
 * moves changed ones (e.g. an event's time was edited) and removes the rest.
 * Never asks for permission: used for automatic reminders and content changes.
 */
export async function syncReminders(prefix: string, wanted: Reminder[]): Promise<void> {
  await store.load();
  if (!(await hasPermission())) return;
  const now = Date.now();
  let future = wanted.filter((r) => r.key.startsWith(prefix) && Date.parse(r.at) > now);
  const current = Object.values(store.get()).filter((r) => r.key.startsWith(prefix));
  const wantedKeys = new Set(future.map((r) => r.key));

  if (Capacitor.getPlatform() === 'ios') {
    const others = Object.keys(store.get()).length - current.length;
    future = future.slice(0, Math.max(0, IOS_LIMIT - others));
  }

  const toRemove = current.filter((r) => !wantedKeys.has(r.key)).map((r) => r.key);
  const toAdd = future.filter((r) => {
    const have = store.get()[r.key];
    return !have || have.at !== r.at || have.title !== r.title || have.body !== r.body;
  });
  if (toRemove.length === 0 && toAdd.length === 0) return;

  await unschedule([...toRemove, ...toAdd.map((r) => r.key)]);
  await schedule(toAdd);
  await store.set((prev) => {
    const next = { ...prev };
    toRemove.forEach((k) => delete next[k]);
    toAdd.forEach((r) => (next[r.key] = r));
    return next;
  });
}

/** All reminders that are set, by key. */
export function useReminders(): Stored {
  return usePersisted(store);
}

export const getReminders = () => store.get();
