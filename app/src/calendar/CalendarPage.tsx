import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonSpinner,
  IonToolbar,
} from '@ionic/react';
import { chevronBack, chevronForward } from 'ionicons/icons';
import { useAvailableYears, useSpecialDays } from '../content/hooks';
import { localize, type Language } from '../content/types';
import { intlLocale } from '../i18n';
import { buildMonthGrid, monthName, todayIso, weekdayNames } from './grid';
import './calendar.css';

interface MonthRef {
  year: number;
  month: number; // 0-based
}

function thisMonth(): MonthRef {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function clampToYears(ref: MonthRef, years: number[]): MonthRef {
  if (years.length === 0) return ref;
  const min = years[0];
  const max = years[years.length - 1];
  if (ref.year < min) return { year: min, month: 0 };
  if (ref.year > max) return { year: max, month: 11 };
  return ref;
}

export default function CalendarPage() {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language as Language) || 'en';
  const locale = intlLocale[lang] ?? 'en-GB';

  const years = useAvailableYears();
  const [selected, setSelected] = useState<MonthRef>(thisMonth);
  // Keep the view inside the years that have data.
  const current = clampToYears(selected, years);

  const specialDays = useSpecialDays(current.year);
  const cells = useMemo(() => buildMonthGrid(current.year, current.month), [current]);
  const weekdays = useMemo(() => weekdayNames(locale), [locale]);
  const today = todayIso();

  const canGoBack = years.length > 0 && (current.year > years[0] || current.month > 0);
  const canGoForward =
    years.length > 0 && (current.year < years[years.length - 1] || current.month < 11);

  const step = (delta: number) => {
    const d = new Date(current.year, current.month + delta, 1);
    setSelected(clampToYears({ year: d.getFullYear(), month: d.getMonth() }, years));
  };

  const goToday = () => setSelected(clampToYears(thisMonth(), years));

  const monthPrefix = `${current.year}-${String(current.month + 1).padStart(2, '0')}`;
  const monthList = [...specialDays.entries()]
    .filter(([date]) => date.startsWith(monthPrefix))
    .sort(([a], [b]) => a.localeCompare(b));

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar className="cal-toolbar">
          <div className="brand-row" slot="start">
            <img src="assets/logo.png" alt="Hiru TV" className="brand-logo" />
            <img src="assets/hiru_fm_logo.png" alt="Hiru FM" className="brand-logo" />
          </div>
          <IonButtons slot="end">
            <IonButton fill="clear" onClick={goToday}>
              {t('calendar.today')}
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent fullscreen>
        {years.length === 0 ? (
          <div className="cal-loading">
            <IonSpinner name="crescent" />
            <p>{t('calendar.loading')}</p>
          </div>
        ) : (
          <div className="cal-shell">
            <div className="month-nav">
              <IonButton
                fill="clear"
                shape="round"
                disabled={!canGoBack}
                onClick={() => step(-1)}
                aria-label={t('calendar.previousMonth')}
              >
                <IonIcon slot="icon-only" icon={chevronBack} />
              </IonButton>
              <h1 className="month-title">
                {monthName(locale, current.month)} <span className="month-year">{current.year}</span>
              </h1>
              <IonButton
                fill="clear"
                shape="round"
                disabled={!canGoForward}
                onClick={() => step(1)}
                aria-label={t('calendar.nextMonth')}
              >
                <IonIcon slot="icon-only" icon={chevronForward} />
              </IonButton>
            </div>

            <div className="cal-card">
              <div className="cal-weekdays">
                {weekdays.map((w, i) => (
                  <div key={i} className={i >= 5 ? 'weekend' : undefined}>
                    {w}
                  </div>
                ))}
              </div>
              <div className="cal-grid">
                {cells.map((cell) => {
                  const items = cell.inMonth ? specialDays.get(cell.iso) ?? [] : [];
                  const isPoya = items.some((d) => d.type === 'poya');
                  const isHoliday = items.some((d) => d.type === 'holiday');
                  const isMerc = items.some((d) => d.mercantile);
                  const classes = [
                    'cal-day',
                    !cell.inMonth && 'out',
                    cell.weekend && 'weekend',
                    isPoya && 'poya',
                    isHoliday && 'holiday',
                    isMerc && 'merc',
                    cell.iso === today && 'today',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <div key={cell.iso} className={classes}>
                      <span className="day-num">{cell.day}</span>
                      {(isPoya || isMerc) && (
                        <span className="day-badges">
                          {isPoya && <span className="badge badge-poya">{t('badge.poya')}</span>}
                          {isMerc && <span className="badge badge-merc">{t('badge.mercantile')}</span>}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="legend">
              <span><i className="swatch poya" />{t('legend.poya')}</span>
              <span><i className="swatch holiday" />{t('legend.holiday')}</span>
              <span><i className="swatch merc" />{t('legend.mercantile')}</span>
            </div>

            <section className="month-list">
              <h2>{t('calendar.thisMonth')}</h2>
              {monthList.length === 0 ? (
                <p className="empty">{t('calendar.noSpecialDays')}</p>
              ) : (
                <ul>
                  {monthList.map(([date, items]) => {
                    const d = new Date(`${date}T00:00:00`);
                    return (
                      <li key={date}>
                        <div className="date-chip">
                          <strong>{d.getDate()}</strong>
                          <small>
                            {new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d)}
                          </small>
                        </div>
                        <div className="names">
                          {items.map((item, i) => (
                            <div key={i} className={`name ${item.type}`}>
                              {localize(item.name, lang)}
                              {item.mercantile && (
                                <span className="badge badge-merc">{t('badge.mercantile')}</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        )}
      </IonContent>
    </IonPage>
  );
}
