import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import i18n from '../i18n';
import { SettingsContext, type Settings, type TextSize, type ThemeMode } from './context';

const STORAGE_KEY = 'settings';
const DEFAULTS: Settings = {
  language: null,
  theme: 'system',
  textSize: 'normal',
  poyaReminders: true,
  holidayReminders: true,
  pushTopics: ['events', 'avurudu', 'holidays'],
  myLagna: null,
};
const TEXT_SCALE: Record<TextSize, string> = { small: '90%', normal: '100%', large: '115%' };

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

function applyTheme(mode: ThemeMode) {
  const dark = mode === 'dark' || (mode === 'system' && darkQuery.matches);
  document.documentElement.classList.toggle('ion-palette-dark', dark);
  if (Capacitor.isNativePlatform()) {
    void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  // Read saved settings once.
  useEffect(() => {
    void Preferences.get({ key: STORAGE_KEY }).then(({ value }) => {
      if (value) {
        try {
          setSettings({ ...DEFAULTS, ...(JSON.parse(value) as Partial<Settings>) });
        } catch {
          /* corrupt value: keep defaults */
        }
      }
      setLoaded(true);
    });
  }, []);

  // Apply settings to the page.
  useEffect(() => {
    const lang = settings.language ?? 'en';
    void i18n.changeLanguage(lang);
    document.documentElement.lang = lang;
  }, [settings.language]);

  useEffect(() => {
    applyTheme(settings.theme);
    if (settings.theme !== 'system') return;
    const onChange = () => applyTheme('system');
    darkQuery.addEventListener('change', onChange);
    return () => darkQuery.removeEventListener('change', onChange);
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.style.fontSize = TEXT_SCALE[settings.textSize];
  }, [settings.textSize]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(next) });
      return next;
    });
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, loaded, update }}>{children}</SettingsContext.Provider>
  );
}
