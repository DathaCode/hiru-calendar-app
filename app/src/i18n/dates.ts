import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

/**
 * Month and weekday names come from our translation files, not from Intl:
 * browsers and Android WebViews often have no Sinhala date data and fall back to English.
 */
export interface DateNames {
  months: string[];
  /** Monday first. */
  weekdaysShort: string[];
  /** Monday first. */
  weekdaysLong: string[];
  /** "Monday, 14 April" in the current language. */
  fullDate: (d: Date) => string;
  /** "April 2027" in the current language. */
  monthYear: (month: number, year: number) => string;
  /** "Today", "Tomorrow", "In 5 days", "3 days ago". */
  relativeDays: (days: number) => string;
}

/** 0 = Monday … 6 = Sunday. */
export const mondayIndex = (d: Date) => (d.getDay() + 6) % 7;

export function makeDateNames(t: TFunction): DateNames {
  const months = t('dates.months', { returnObjects: true }) as string[];
  const weekdaysShort = t('dates.weekdaysShort', { returnObjects: true }) as string[];
  const weekdaysLong = t('dates.weekdaysLong', { returnObjects: true }) as string[];
  return {
    months,
    weekdaysShort,
    weekdaysLong,
    fullDate: (d) =>
      t('dates.fullDate', {
        weekday: weekdaysLong[mondayIndex(d)],
        day: d.getDate(),
        month: months[d.getMonth()],
      }),
    monthYear: (month, year) => t('dates.monthYear', { month: months[month], year }),
    relativeDays: (days) => {
      if (days === 0) return t('day.today');
      if (days === 1) return t('day.tomorrow');
      if (days === -1) return t('day.yesterday');
      return days > 0 ? t('day.inDays', { n: days }) : t('day.daysAgo', { n: -days });
    },
  };
}

export function useDateNames(): DateNames {
  const { i18n } = useTranslation(); // re-renders when the language changes
  const lang = i18n.language;
  return useMemo(() => makeDateNames(i18n.getFixedT(lang)), [i18n, lang]);
}
