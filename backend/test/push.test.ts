import { describe, expect, it } from 'vitest';
import { isScheduledPush, snsMessage } from '../lambda/api/push';
import { deviceSchema, nekathSchema, pushSchema } from '../lambda/api/schemas';
import { sriLankaInstant } from '../../shared/content';

describe('snsMessage', () => {
  it('builds FCM v1 and APNs payloads with the route as data', () => {
    const msg = JSON.parse(snsMessage('ABBA tonight', 'Gates open at 6 PM', '/events/abba'));
    const fcm = JSON.parse(msg.GCM).fcmV1Message.message;
    expect(fcm.notification).toEqual({ title: 'ABBA tonight', body: 'Gates open at 6 PM' });
    expect(fcm.data).toEqual({ route: '/events/abba' });
    expect(fcm.android.notification.channel_id).toBe('news');
    const apns = JSON.parse(msg.APNS);
    expect(apns.aps.alert.title).toBe('ABBA tonight');
    expect(apns.route).toBe('/events/abba');
    expect(msg.APNS_SANDBOX).toBe(msg.APNS);
  });

  it('omits the route when there is none', () => {
    const msg = JSON.parse(snsMessage('Hi', 'There'));
    expect(JSON.parse(msg.GCM).fcmV1Message.message.data).toEqual({});
  });
});

describe('push schemas', () => {
  const token = 'fcm-token_abc:DEF-1234567890.xyz';

  it('accepts a device registration and removes duplicate topics', () => {
    const d = deviceSchema.parse({ token, platform: 'android', lang: 'si', topics: ['events', 'events', 'avurudu'] });
    expect(d.topics).toEqual(['events', 'avurudu']);
  });

  it('rejects unknown topics, platforms and odd tokens', () => {
    expect(() => deviceSchema.parse({ token, platform: 'android', lang: 'en', topics: ['spam'] })).toThrow();
    expect(() => deviceSchema.parse({ token, platform: 'windows', lang: 'en', topics: [] })).toThrow();
    expect(() => deviceSchema.parse({ token: 'short', platform: 'ios', lang: 'en', topics: [] })).toThrow();
    expect(() => deviceSchema.parse({ token: `${token}<script>`, platform: 'ios', lang: 'en', topics: [] })).toThrow();
  });

  it('accepts a push with an app route and optional send time', () => {
    const p = pushSchema.parse({
      topic: 'events',
      title: { en: 'ABBA tonight', si: '' },
      body: { en: 'Gates open at 6 PM' },
      route: '/events/abba',
      sendAt: '',
    });
    expect(p.sendAt).toBeUndefined();
    expect(p.title.si).toBeUndefined();
  });

  it('rejects routes that are not app paths', () => {
    const base = { topic: 'events', title: { en: 'x' }, body: { en: 'y' } };
    expect(() => pushSchema.parse({ ...base, route: 'https://evil.example' })).toThrow();
    expect(() => pushSchema.parse({ ...base, route: '/events?x=<b>' })).toThrow();
  });

  it('keeps the Nekath highlight flag only when true', () => {
    const base = { at: '2027-04-14T08:41', title: { en: 'Dawn of the New Year' }, order: 1 };
    expect(nekathSchema.parse({ ...base, highlight: true }).highlight).toBe(true);
    expect(nekathSchema.parse({ ...base, highlight: false }).highlight).toBeUndefined();
  });
});

describe('scheduled push events', () => {
  it('are told apart from API calls', () => {
    expect(isScheduledPush({ source: 'hiru-push', pushId: 'x', push: {} })).toBe(true);
    expect(isScheduledPush({ requestContext: {} })).toBe(false);
    expect(isScheduledPush(null)).toBe(false);
  });
});

describe('sriLankaInstant', () => {
  it('converts Sri Lanka wall time (UTC+05:30) to the real instant', () => {
    expect(sriLankaInstant('2027-04-14', '08:41').toISOString()).toBe('2027-04-14T03:11:00.000Z');
    expect(sriLankaInstant('2027-01-01').toISOString()).toBe('2026-12-31T18:30:00.000Z');
  });
});
