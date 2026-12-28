import { useCallback, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLoading,
  IonPage,
  IonSkeletonText,
  IonToast,
  IonToolbar,
} from '@ionic/react';
import { caretDown, chevronBack, chevronForward, downloadOutline } from 'ionicons/icons';
import { useAvailableYears, useEvents, useSpecialDays } from '../content/hooks';
import { localize } from '../content/types';
import { mondayIndex, useDateNames } from '../i18n/dates';
import { useNotesByDate } from '../notes/notes';
import { useLanguage } from '../settings/context';
import { addDays } from '../time';
import { todayIso } from './grid';
import MonthGrid from './MonthGrid';
import DaySheet from './DaySheet';
import MonthPicker from './MonthPicker';
import TodayHero from './TodayHero';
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
  const { t } = useTranslation();
  const lang = useLanguage();
  const names = useDateNames();

  const years = useAvailableYears();
  const [selected, setSelected] = useState<MonthRef>(thisMonth);
  const [direction, setDirection] = useState(0);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const [pdfSaved, setPdfSaved] = useState(false);

  // A notification can open a day: /calendar?date=2027-04-13
  const location = useLocation();
  const [handledSearch, setHandledSearch] = useState('');
  if (location.search !== handledSearch) {
    setHandledSearch(location.search);
    const date = new URLSearchParams(location.search).get('date');
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setSelected({ year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) - 1 });
      setOpenDay(date);
    }
  }

  const notesByDate = useNotesByDate();
  const noteDays = useMemo(() => new Set(notesByDate.keys()), [notesByDate]);
  const events = useEvents();
  const eventDays = useMemo(() => {
    const days = new Set<string>();
    for (const ev of events) {
      // Multi-day events mark every day, up to a month.
      for (let d = ev.date, i = 0; d <= (ev.endDate ?? ev.date) && i < 31; d = addDays(d, 1), i++) days.add(d);
    }
    return days;
  }, [events]);

  // Keep the view inside the years that have data.
  const current = clampToYears(selected, years);
  const specialDays = useSpecialDays(current.year);
  const today = todayIso();

  const first = years[0];
  const last = years[years.length - 1];
  const canGoBack = years.length > 0 && (current.year > first || current.month > 0);
  const canGoForward = years.length > 0 && (current.year < last || current.month < 11);

  const goTo = (ref: MonthRef) => {
    const next = clampToYears(ref, years);
    const delta = next.year * 12 + next.month - (current.year * 12 + current.month);
    setDirection(Math.sign(delta));
    setSelected(next);
  };

  const step = useCallback(
    (delta: -1 | 1) => {
      if ((delta < 0 && !canGoBack) || (delta > 0 && !canGoForward)) return;
      const d = new Date(current.year, current.month + delta, 1);
      setDirection(delta);
      setSelected({ year: d.getFullYear(), month: d.getMonth() });
    },
    [current.year, current.month, canGoBack, canGoForward],
  );

  const downloadPdf = async () => {
    setPdfBusy(true);
    setPdfProgress('');
    try {
      const { downloadYearPdf } = await import('./pdf');
      const result = await downloadYearPdf({
        year: current.year,
        specialDays,
        lang,
        names,
        title: `${t('appName')} ${current.year}`,
        labels: {
          poya: t('legend.poya'),
          holiday: t('legend.holiday'),
          mercantile: t('legend.mercantile'),
          badgePoya: t('badge.poya'),
          badgeMerc: t('badge.mercantile'),
        },
        onProgress: (done, total) => setPdfProgress(` ${done}/${total}`),
      });
      if (result === 'saved') setPdfSaved(true);
    } catch (err) {
      // Closing the share sheet is not an error.
      if (!/cancel/i.test(String(err))) {
        console.error('[pdf]', err);
        setPdfError(true);
      }
    } finally {
      setPdfBusy(false);
    }
  };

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
            <IonButton onClick={() => goTo(thisMonth())}>{t('calendar.today')}</IonButton>
            <IonButton
              onClick={downloadPdf}
              disabled={years.length === 0 || pdfBusy}
              aria-label={t('calendar.downloadPdf', { year: current.year })}
            >
              <IonIcon slot="icon-only" icon={downloadOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent fullscreen>
        <div className="cal-shell">
          {years.length === 0 ? (
            <CalendarSkeleton label={t('calendar.loading')} />
          ) : (
            <div className="cal-layout">
              <div className="cal-main">
                <TodayHero today={today} onOpenDay={setOpenDay} />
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
                  <button
                    type="button"
                    className="month-title"
                    onClick={() => setPickerOpen(true)}
                    aria-label={t('calendar.jumpTo')}
                  >
                    {names.months[current.month]} <span className="month-year">{current.year}</span>
                    <IonIcon icon={caretDown} className="month-caret" />
                  </button>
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

                <MonthGrid
                  year={current.year}
                  month={current.month}
                  specialDays={specialDays}
                  noteDays={noteDays}
                  eventDays={eventDays}
                  today={today}
                  lang={lang}
                  direction={direction}
                  onSelectDay={setOpenDay}
                  onSwipe={step}
                />

                <div className="legend">
                  <span><i className="swatch poya" />{t('legend.poya')}</span>
                  <span><i className="swatch holiday" />{t('legend.holiday')}</span>
                  <span><i className="swatch merc" />{t('legend.mercantile')}</span>
                </div>
              </div>

              <section className="month-list">
                <h2>{t('calendar.thisMonth')}</h2>
                {monthList.length === 0 ? (
                  <p className="empty">{t('calendar.noSpecialDays')}</p>
                ) : (
                  <ul>
                    {monthList.map(([date, items]) => {
                      const d = new Date(`${date}T00:00:00`);
                      const isPoya = items.some((x) => x.type === 'poya');
                      return (
                        <li key={date}>
                          <button type="button" onClick={() => setOpenDay(date)}>
                            <div className={`date-chip ${isPoya ? 'poya' : 'holiday'}`}>
                              <strong>{d.getDate()}</strong>
                              <small>
                                {names.weekdaysShort[mondayIndex(d)]}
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
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>

        <DaySheet
          date={openDay}
          items={openDay ? specialDays.get(openDay) ?? [] : []}
          today={today}
          lang={lang}
          onClose={() => setOpenDay(null)}
        />
        <MonthPicker
          isOpen={pickerOpen}
          years={years}
          year={current.year}
          month={current.month}
          onSelect={(year, month) => {
            goTo({ year, month });
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
        <IonLoading isOpen={pdfBusy} message={`${t('calendar.pdfPreparing', { year: current.year })}${pdfProgress}`} />
        <IonToast
          isOpen={pdfSaved}
          message={t('calendar.pdfSaved', { year: current.year })}
          duration={4000}
          onDidDismiss={() => setPdfSaved(false)}
        />
        <IonToast
          isOpen={pdfError}
          message={t('calendar.pdfFailed')}
          duration={3000}
          onDidDismiss={() => setPdfError(false)}
        />
      </IonContent>
    </IonPage>
  );
}

function CalendarSkeleton({ label }: { label: string }) {
  return (
    <div className="cal-skeleton" aria-busy="true" aria-label={label}>
      <IonSkeletonText animated className="sk-title" />
      <div className="cal-card sk-grid">
        {Array.from({ length: 35 }, (_, i) => (
          <IonSkeletonText key={i} animated className="sk-cell" />
        ))}
      </div>
    </div>
  );
}
