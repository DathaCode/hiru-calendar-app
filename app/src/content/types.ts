/** Text in the three app languages. English is required; the others fall back to English. */
export interface LocalizedText {
  en: string;
  si?: string;
  ta?: string;
}

export type Language = keyof LocalizedText;

/** manifest.json: lists every content file and its version. */
export interface Manifest {
  schemaVersion: number;
  updatedAt: string;
  files: Record<string, { version: number }>;
}

export type SpecialDayType = 'poya' | 'holiday';

/** One entry in holidays/<year>.json. A date can have several entries. */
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

export function localize(text: LocalizedText, lang: Language): string {
  return text[lang] || text.en;
}
