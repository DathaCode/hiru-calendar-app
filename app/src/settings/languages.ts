import type { Language } from '../content/types';

/** Each option is written in its own language, so anyone can find theirs. */
export const LANGUAGE_OPTIONS: { code: Language; label: string; hint: string }[] = [
  { code: 'si', label: 'සිංහල', hint: 'Sinhala' },
  { code: 'ta', label: 'தமிழ்', hint: 'Tamil' },
  { code: 'en', label: 'English', hint: 'English' },
];

