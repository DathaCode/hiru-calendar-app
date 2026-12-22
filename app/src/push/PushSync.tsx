import { useEffect } from 'react';
import { useIonRouter } from '@ionic/react';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications, type Token } from '@capacitor/push-notifications';
import { useSettings } from '../settings/context';
import { notificationId } from '../reminders/reminders';
import { API_URL, PUSH_ENABLED, platform } from './config';


let token: string | null = null;
let lastSent = '';
/** The user's latest language and topics; sent once a token exists. */
let prefs = { lang: 'en', topics: [] as string[] };

async function sendRegistration() {
  if (!token) return;
  const body = JSON.stringify({ token, platform: platform(), ...prefs });
  if (body === lastSent) return;
  // Native HTTP: the WebView's origin (capacitor://localhost on iOS) can't pass API Gateway CORS.
  const res = await CapacitorHttp.post({
    url: `${API_URL}/devices`,
    headers: { 'content-type': 'application/json' },
    data: JSON.parse(body),
  });
  if (res.status >= 300) throw new Error(`push registration ${res.status}`);
  lastSent = body;
}

/**
 * Registers the phone for push and keeps its topics and language up to date on the server.
 * Opens the right screen when a push is tapped. Renders nothing; mount once inside the router.
 */
export default function PushSync() {
  const router = useIonRouter();
  const { settings } = useSettings();
  const lang = settings.language ?? 'en';
  const topics = settings.pushTopics;
  const wantsPush = topics.length > 0;

  // Ask for permission and get a token (only once the user wants at least one topic).
  useEffect(() => {
    if (!PUSH_ENABLED || !wantsPush || token) return;
    const subs = [
      PushNotifications.addListener('registration', (t: Token) => {
        token = t.value;
        void sendRegistration().catch((err) => console.warn('[push]', err));
      }),
      PushNotifications.addListener('registrationError', (err) => console.warn('[push] registration', err)),
    ];
    void (async () => {
      let { receive } = await PushNotifications.checkPermissions();
      if (receive === 'prompt' || receive === 'prompt-with-rationale') {
        ({ receive } = await PushNotifications.requestPermissions());
      }
      if (receive !== 'granted') return;
      if (Capacitor.getPlatform() === 'android') {
        await PushNotifications.createChannel({ id: 'news', name: 'Hiru news', importance: 4, visibility: 1 });
      }
      await PushNotifications.register();
    })();
    return () => {
      subs.forEach((s) => void s.then((h) => h.remove()));
    };
  }, [wantsPush]);

  // Language or topics changed: tell the server (empty topics unsubscribes everything).
  useEffect(() => {
    prefs = { lang, topics };
    if (!PUSH_ENABLED) return;
    const id = setTimeout(() => {
      void sendRegistration().catch((err) => console.warn('[push]', err));
    }, 1500); // wait for the user to finish ticking boxes
    return () => clearTimeout(id);
  }, [lang, topics]);

  // Tap → open the screen. On Android a push that arrives while the app is open isn't shown,
  // so show it as a local notification.
  useEffect(() => {
    if (!PUSH_ENABLED) return;
    const subs = [
      PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const route = (action.notification.data as { route?: string } | undefined)?.route;
        if (route) router.push(route, 'root');
      }),
      PushNotifications.addListener('pushNotificationReceived', (n) => {
        if (Capacitor.getPlatform() !== 'android') return;
        const route = (n.data as { route?: string } | undefined)?.route;
        void LocalNotifications.schedule({
          notifications: [
            {
              id: notificationId(`push:${n.id ?? Date.now()}`),
              title: n.title ?? '',
              body: n.body ?? '',
              extra: { route },
              channelId: 'news',
            },
          ],
        });
      }),
    ];
    return () => {
      subs.forEach((s) => void s.then((h) => h.remove()));
    };
  }, [router]);

  return null;
}
