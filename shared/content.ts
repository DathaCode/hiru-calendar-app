/**
 * Shapes of the published content files, shared by the mobile app, the admin panel
 * and the backend. Changing a published shape needs care: phones with an older app
 * version keep reading the same files. Add fields; don't rename or remove them.
 */

/** Text in the three app languages. English is required; the others fall back to English. */
export interface LocalizedText {
  en: string;
  si?: string;
  ta?: string;
}

export type Language = keyof LocalizedText;

/** manifest.json: every content file and its version. */
export interface Manifest {
  schemaVersion: number;
  updatedAt: string;
  files: Record<string, { version: number }>;
}

// ---------- holidays/<year>.json ----------

export type SpecialDayType = 'poya' | 'holiday';

export interface SpecialDay {
  /** YYYY-MM-DD */
  date: string;
  type: SpecialDayType;
  /** Also a mercantile holiday. */
  mercantile: boolean;
  name: LocalizedText;
}

export interface HolidayYear {
  year: number;
  source?: string;
  days: SpecialDay[];
}

// ---------- channels.json ----------

export type ChannelType = 'tv' | 'fm';

export interface Channel {
  /** URL-safe id, e.g. "hiru-tv", "gold-fm". Never change it once published. */
  id: string;
  type: ChannelType;
  name: LocalizedText;
  /** Logo URL on the content CDN. */
  logo?: string;
  /** Live stream or website link. */
  streamUrl?: string;
  /** Brand colour, e.g. "#d78f26". */
  color?: string;
  /** Sort order in the app (lower first). */
  order: number;
}

export interface ChannelsFile {
  channels: Channel[];
}

// ---------- events.json ----------

export interface HiruEvent {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, Sri Lanka time. */
  time?: string;
  /** YYYY-MM-DD, for events over several days. */
  endDate?: string;
  title: LocalizedText;
  description?: LocalizedText;
  venue?: LocalizedText;
  /** Channel id, e.g. "gold-fm". */
  presentedBy?: string;
  image?: string;
  /** Tickets or details link. */
  link?: string;
  /** Show as the large banner at the top of Events. */
  featured?: boolean;
}

export interface EventsFile {
  events: HiruEvent[];
}

// ---------- programs/<channel>/<date>.json ----------

export interface ProgramSlot {
  id: string;
  /** HH:mm, Sri Lanka time. */
  start: string;
  /** HH:mm; may be past midnight-wrapped (e.g. start 23:30, end 00:30). */
  end?: string;
  title: LocalizedText;
  description?: LocalizedText;
  category?: string;
  image?: string;
}

export interface ProgramDay {
  channel: string;
  /** YYYY-MM-DD */
  date: string;
  slots: ProgramSlot[];
}

// ---------- nekath/<year>.json ----------

export interface NekathItem {
  id: string;
  /** Local Sri Lanka date-time, "YYYY-MM-DDTHH:mm". */
  at: string;
  title: LocalizedText;
  description?: LocalizedText;
  /** Direction to face, e.g. "East". */
  direction?: LocalizedText;
  /** Auspicious colour, e.g. "White". */
  colour?: LocalizedText;
  order: number;
  /** The main moment (dawn of the New Year); the app's countdown counts down to it. */
  highlight?: boolean;
}

export interface NekathYear {
  year: number;
  items: NekathItem[];
}

// ---------- lagna/<date>.json (daily Lagna predictions) ----------

/** The 12 lagnas, in the traditional order. Ids never change once published. */
export const LAGNAS = [
  'mesha',
  'vrushabha',
  'mithuna',
  'kataka',
  'sinha',
  'kanya',
  'thula',
  'vruschika',
  'dhanu',
  'makara',
  'kumbha',
  'meena',
] as const;
export type Lagna = (typeof LAGNAS)[number];

/** How the day looks for a lagna: favourable, challenging or risky. */
export type LagnaTone = 'good' | 'mixed' | 'caution';

/**
 * Text written mainly in Sinhala. Unlike LocalizedText no language is required;
 * the app shows the reader's language, then Sinhala, then English, then Tamil.
 */
export type AnyText = Partial<LocalizedText>;

export interface LagnaReading {
  lagna: Lagna;
  tone: LagnaTone;
  text: AnyText;
  luckyColour?: AnyText;
  luckyNumber?: string;
}

export interface LagnaDay {
  /** YYYY-MM-DD */
  date: string;
  /** Readings for some or all of the 12 lagnas, in LAGNAS order. */
  readings: LagnaReading[];
}

export function localizeAny(text: AnyText | undefined, lang: Language): string {
  if (!text) return '';
  return text[lang] || text.si || text.en || text.ta || '';
}

/** Path helpers, so every part of the system names files the same way. */
export const contentPaths = {
  manifest: 'manifest.json',
  holidays: (year: number) => `holidays/${year}.json`,
  channels: 'channels.json',
  events: 'events.json',
  programs: (channel: string, date: string) => `programs/${channel}/${date}.json`,
  nekath: (year: number) => `nekath/${year}.json`,
  lagna: (date: string) => `lagna/${date}.json`,
};

// ---------- push notifications ----------

/** Push topics a phone can subscribe to. */
export const PUSH_TOPICS = ['events', 'programs', 'avurudu', 'holidays'] as const;
export type PushTopic = (typeof PUSH_TOPICS)[number];

/** Sri Lanka is UTC+05:30 all year (no daylight saving). */
export const SRI_LANKA_OFFSET_MINUTES = 330;

/** "YYYY-MM-DD" + "HH:mm" in Sri Lanka time → the real instant. */
export function sriLankaInstant(date: string, time = '00:00'): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - SRI_LANKA_OFFSET_MINUTES * 60_000);
}

export function localize(text: LocalizedText, lang: Language): string {
  return text[lang] || text.en;
}
