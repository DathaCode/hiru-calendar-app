import { describe, expect, it } from 'vitest';
import { getUser } from '../lambda/api/auth';
import type { ApiEvent } from '../lambda/api/http';
import { eventSchema, programDaySchema, specialDaySchema } from '../lambda/api/schemas';

const withClaims = (claims: Record<string, unknown>) =>
  ({ requestContext: { authorizer: { jwt: { claims } } } }) as unknown as ApiEvent;

describe('getUser', () => {
  it('reads groups in the HTTP API "[a b]" format', () => {
    const u = getUser(withClaims({ username: 'nimal', 'cognito:groups': '[editors publishers]' }));
    expect(u).toMatchObject({ username: 'nimal', canEdit: true, canPublish: true });
  });
  it('editors cannot publish', () => {
    const u = getUser(withClaims({ username: 'x', 'cognito:groups': '[editors]' }));
    expect(u).toMatchObject({ canEdit: true, canPublish: false });
  });
  it('no groups means no access', () => {
    const u = getUser(withClaims({ username: 'x' }));
    expect(u).toMatchObject({ canEdit: false, canPublish: false });
  });
});

describe('schemas', () => {
  it('accepts the ABBA concert and drops empty optional fields', () => {
    const ev = eventSchema.parse({
      date: '2026-12-19',
      time: '19:00',
      endDate: '',
      title: { en: 'The 70s Show Ft. ABBA and Baccara', si: '', ta: '' },
      venue: { en: 'Havelock Sports Ground, Colombo' },
      presentedBy: 'gold-fm',
      image: '',
    });
    expect(ev.title).toEqual({ en: 'The 70s Show Ft. ABBA and Baccara' });
    expect(ev.endDate).toBeUndefined();
    expect(ev.image).toBeUndefined();
  });

  it('rejects impossible dates and end-before-start', () => {
    expect(() => specialDaySchema.parse({ date: '2027-02-30', type: 'poya', mercantile: false, name: { en: 'x' } })).toThrow();
    expect(() =>
      eventSchema.parse({ date: '2026-12-19', endDate: '2026-12-18', title: { en: 'x' } }),
    ).toThrow(/End date/);
  });

  it('requires English text', () => {
    expect(() => specialDaySchema.parse({ date: '2027-01-15', type: 'holiday', mercantile: true, name: { en: '', si: 'තෛ පොංගල්' } })).toThrow();
  });

  it('rejects links that are not https', () => {
    expect(() => eventSchema.parse({ date: '2026-12-19', title: { en: 'x' }, link: 'http://example.com' })).toThrow();
  });

  it('sorts program slots by start time', () => {
    const day = programDaySchema.parse({
      slots: [
        { id: 'b', start: '20:00', title: { en: 'Late' } },
        { id: 'a', start: '06:30', title: { en: 'Early' } },
      ],
    });
    expect(day.slots.map((s) => s.id)).toEqual(['a', 'b']);
  });
});
