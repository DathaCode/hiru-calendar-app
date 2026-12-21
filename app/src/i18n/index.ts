import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import si from './locales/si.json';
import ta from './locales/ta.json';
import type { Language } from '../content/types';

/** BCP 47 tags for Intl date formatting (month and weekday names). */
export const intlLocale: Record<Language, string> = {
  en: 'en-GB',
  si: 'si-LK',
  ta: 'ta-LK',
};

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    si: { translation: si },
    ta: { translation: ta },
  },
  // The language picker comes in Phase 1; until then the app starts in English.
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
