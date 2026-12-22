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
}

export interface NekathYear {
  year: number;
  items: NekathItem[];
}

/** Path helpers, so every part of the system names files the same way. */
export const contentPaths = {
  manifest: 'manifest.json',
  holidays: (year: number) => `holidays/${year}.json`,
  channels: 'channels.json',
  events: 'events.json',
  programs: (channel: string, date: string) => `programs/${channel}/${date}.json`,
  nekath: (year: number) => `nekath/${year}.json`,
};

export function localize(text: LocalizedText, lang: Language): string {
  return text[lang] || text.en;
}
