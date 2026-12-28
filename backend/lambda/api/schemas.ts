import { z } from 'zod';
import { LAGNAS, PUSH_TOPICS } from '../../../shared/content';

/** Empty strings from form fields become "not set". */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

const localized = (max = 200) =>
  z.object({
    en: z.string().trim().min(1, 'English text is required').max(max),
    si: optionalText(max),
    ta: optionalText(max),
  });

const optionalLocalized = (max: number) =>
  z
    .object({ en: optionalText(max), si: optionalText(max), ta: optionalText(max) })
    .optional()
    .transform((v) => (v && (v.en || v.si || v.ta) ? { en: v.en ?? '', si: v.si, ta: v.ta } : undefined))
    .refine((v) => !v || v.en, 'English text is required when other languages are filled in');

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), 'Not a real date');

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:mm, e.g. 19:30');

const url = z
  .string()
  .trim()
  .url()
  .refine((u) => u.startsWith('https://'), 'Links must start with https://')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,39}$/, 'Lowercase letters, numbers and dashes only');
export const itemId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Invalid id');

export const channelSchema = z.object({
  type: z.enum(['tv', 'fm']),
  name: localized(80),
  logo: url,
  streamUrl: url,
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #d78f26')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  order: z.number().int().min(0).max(999),
});

export const eventSchema = z
  .object({
    date: isoDate,
    time: time.optional().or(z.literal('').transform(() => undefined)),
    endDate: isoDate.optional().or(z.literal('').transform(() => undefined)),
    title: localized(150),
    description: optionalLocalized(2000),
    venue: optionalLocalized(200),
    presentedBy: slug.optional().or(z.literal('').transform(() => undefined)),
    image: url,
    link: url,
    featured: z.boolean().optional(),
  })
  .refine((e) => !e.endDate || e.endDate >= e.date, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  });

export const specialDaySchema = z.object({
  date: isoDate,
  type: z.enum(['poya', 'holiday']),
  mercantile: z.boolean(),
  name: localized(150),
});

export const nekathSchema = z.object({
  at: z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/, 'Use YYYY-MM-DDTHH:mm'),
  title: localized(150),
  description: optionalLocalized(1000),
  direction: optionalLocalized(60),
  colour: optionalLocalized(60),
  order: z.number().int().min(0).max(999),
  highlight: z.boolean().optional().transform((v) => v || undefined),
});

const pushTopic = z.enum(PUSH_TOPICS);

/** App route a push opens, e.g. "/events/abc". Only in-app paths. */
const route = z
  .string()
  .regex(/^\/[A-Za-z0-9/_-]{0,120}$/, 'Use an app path such as /events or /avurudu')
  .optional()
  .or(z.literal('').transform(() => undefined));

/** A phone registering for push. Public: no sign-in, so keep it strict. */
export const deviceSchema = z.object({
  token: z.string().min(20).max(4096).regex(/^[A-Za-z0-9:_\-.]+$/, 'Invalid token'),
  platform: z.enum(['android', 'ios', 'ios-sandbox']),
  lang: z.enum(['en', 'si', 'ta']),
  topics: z.array(pushTopic).max(PUSH_TOPICS.length).transform((t) => [...new Set(t)]),
});

export const pushSchema = z.object({
  topic: pushTopic,
  title: localized(80),
  body: localized(240),
  route,
  /** Sri Lanka time "YYYY-MM-DDTHH:mm"; empty = send now. */
  sendAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/, 'Use YYYY-MM-DDTHH:mm')
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

export const programDaySchema = z.object({
  slots: z
    .array(
      z.object({
        id: itemId,
        start: time,
        end: time.optional().or(z.literal('').transform(() => undefined)),
        title: localized(150),
        description: optionalLocalized(1000),
        category: optionalText(40),
        image: url,
      }),
    )
    .max(150)
    .transform((slots) => [...slots].sort((a, b) => a.start.localeCompare(b.start))),
});

export const uploadRequestSchema = z.object({
  fileName: z.string().min(1).max(120),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

/** Text with no required language (Lagna predictions are written mainly in Sinhala). */
const anyText = (max: number) =>
  z
    .object({ en: optionalText(max), si: optionalText(max), ta: optionalText(max) })
    .optional()
    .transform((v) => (v && (v.en || v.si || v.ta) ? v : undefined));

/** One day's Lagna predictions. Lagnas left empty are dropped. */
export const lagnaDaySchema = z.object({
  readings: z
    .array(
      z.object({
        lagna: z.enum(LAGNAS),
        tone: z.enum(['good', 'mixed', 'caution']),
        text: anyText(1500),
        luckyColour: anyText(40),
        luckyNumber: optionalText(20),
      }),
    )
    .max(LAGNAS.length)
    .transform((list) =>
      list
        .filter((r) => r.text)
        .sort((a, b) => LAGNAS.indexOf(a.lagna) - LAGNAS.indexOf(b.lagna))
        .filter((r, i, all) => i === 0 || all[i - 1].lagna !== r.lagna),
    ),
});
