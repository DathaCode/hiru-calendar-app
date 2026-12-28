import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { IonIcon, useIonRouter } from '@ionic/react';
import { chevronForward, moonOutline, sparklesOutline } from 'ionicons/icons';
import { useEvents, useLagnaDay, useLagnaDates, useSpecialDays } from '../content/hooks';
import { localize, localizeAny, type SpecialDay } from '../content/types';
import { mondayIndex, useDateNames } from '../i18n/dates';
import { lagnaArtUrl } from '../../../shared/lagnaArt';
import { useLanguage, useSettings } from '../settings/context';
import { sriLankaNow } from '../time';

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Big "today" card at the top of the calendar: the date, today's or the next special day, and quick links. */
export default function TodayHero({ today, onOpenDay }: { today: string; onOpenDay: (date: string) => void }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const names = useDateNames();
  const router = useIonRouter();
  const { settings } = useSettings();
  const year = Number(today.slice(0, 4));
  const thisYear = useSpecialDays(year);
  const nextYear = useSpecialDays(year + 1);
  const events = useEvents();
  const lagnaDate = sriLankaNow().date;
  const lagnaPublished = useLagnaDates().includes(lagnaDate);
  const lagnaDay = useLagnaDay(lagnaPublished ? lagnaDate : undefined);

  const { todays, next } = useMemo(() => {
    const todays = thisYear.get(today) ?? [];
    let next: { date: string; items: SpecialDay[] } | null = null;
    for (const map of [thisYear, nextYear]) {
      for (const [date, items] of [...map.entries()].sort(([a], [b]) => a.localeCompare(b))) {
        if (date > today) {
          next = { date, items };
          break;
        }
      }
      if (next) break;
    }
    return { todays, next };
  }, [thisYear, nextYear, today]);

  const nextEvent = events.find((e) => (e.endDate ?? e.date) >= today);
  const d = new Date(`${today}T00:00:00`);
  const special = todays[0] ?? next?.items[0];
  const mine = settings.myLagna;
  const myReading = mine ? lagnaDay?.readings.find((r) => r.lagna === mine) : undefined;

  return (
    <section className="today-hero">
      <div className="today-hero-glow" aria-hidden="true" />
      <button type="button" className="today-hero-main" onClick={() => onOpenDay(today)}>
        <span className="today-hero-day">{d.getDate()}</span>
        <span className="today-hero-text">
          <strong>{names.weekdaysLong[mondayIndex(d)]}</strong>
          <small>{names.monthYear(d.getMonth(), d.getFullYear())}</small>
        </span>
      </button>

      {special && (
        <button
          type="button"
          className={`today-hero-special ${special.type}`}
          onClick={() => onOpenDay(todays.length ? today : next!.date)}
        >
          <small>{todays.length ? t('day.today') : `${t('programs.next')} · ${names.relativeDays(daysBetween(today, next!.date))}`}</small>
          <span>{localize(special.name, lang)}</span>
        </button>
      )}

      <div className="today-hero-links">
        <button type="button" onClick={() => router.push('/lagna', 'none')}>
          <span className="today-hero-icon">{mine ? <img src={lagnaArtUrl(mine)} alt="" /> : <IonIcon icon={moonOutline} />}</span>
          <span className="grow">
            {myReading ? (
              <>
                <small>{t('lagna.myLagna')} · {t(`lagna.tone.${myReading.tone}`)}</small>
                <span className="clamp">{localizeAny(myReading.text, lang)}</span>
              </>
            ) : (
              <span>{t('lagna.title')}</span>
            )}
          </span>
          <IonIcon icon={chevronForward} />
        </button>
        {nextEvent && (
          <button type="button" onClick={() => router.push(`/events/${nextEvent.id}`)}>
            <span className="today-hero-icon"><IonIcon icon={sparklesOutline} /></span>
            <span className="grow">
              <small>{names.relativeDays(Math.max(0, daysBetween(today, nextEvent.date)))}</small>
              <span className="clamp">{localize(nextEvent.title, lang)}</span>
            </span>
            <IonIcon icon={chevronForward} />
          </button>
        )}
      </div>
    </section>
  );
}
