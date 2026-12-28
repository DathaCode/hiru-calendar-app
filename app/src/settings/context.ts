import { createContext, useContext } from 'react';
import type { Lagna, Language, PushTopic } from '../content/types';

export type ThemeMode = 'system' | 'light' | 'dark';
export type TextSize = 'small' | 'normal' | 'large';

export interface Settings {
  /** null until the user has picked a language on first launch. */
  language: Language | null;
  theme: ThemeMode;
  textSize: TextSize;
  /** Reminder the evening before each Poya day. */
  poyaReminders: boolean;
  /** Reminder the evening before each public holiday. */
  holidayReminders: boolean;
  /** Push notification topics the user wants. */
  pushTopics: PushTopic[];
  /** The user's own lagna, pinned at the top of the Lagna tab and shown on the widget. */
  myLagna: Lagna | null;
}

export interface SettingsContextValue {
  settings: Settings;
  /** False until saved settings have been read. */
  loaded: boolean;
  update: (patch: Partial<Settings>) => void;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}

/** The current UI language (English until one is chosen). */
export function useLanguage(): Language {
  return useSettings().settings.language ?? 'en';
}
