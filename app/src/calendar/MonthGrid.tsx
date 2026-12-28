import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { createGesture } from '@ionic/react';
import { localize, type Language, type SpecialDay } from '../content/types';
import { useDateNames } from '../i18n/dates';
import { buildMonthGrid } from './grid';

interface Props {
  year: number;
  month: number;
  specialDays: Map<string, SpecialDay[]>;
  /** Days with a personal note. */
  noteDays?: ReadonlySet<string>;
  /** Days with a Hiru event. */
  eventDays?: ReadonlySet<string>;
  today: string;
  lang: Language;
  /** -1 or 1: the direction of the last month change, for the slide animation. */
  direction: number;
  onSelectDay: (iso: string) => void;
  onSwipe: (delta: -1 | 1) => void;
}

const SWIPE_DISTANCE = 50;
const SWIPE_VELOCITY = 0.3;

export default function MonthGrid({
  year,
  month,
  specialDays,
  noteDays,
  eventDays,
  today,
  lang,
  direction,
  onSelectDay,
  onSwipe,
}: Props) {
  const { t } = useTranslation();
  const cells = useMemo(() => buildMonthGrid(year, month), [year, month]);
  const names = useDateNames();

  // Horizontal swipe changes month.
  const ref = useRef<HTMLDivElement>(null);
  const swipeRef = useRef(onSwipe);
  useEffect(() => {
    swipeRef.current = onSwipe;
  }, [onSwipe]);
  useEffect(() => {
    if (!ref.current) return;
    const gesture = createGesture({
      el: ref.current,
      gestureName: 'month-swipe',
      direction: 'x',
      threshold: 15,
      onEnd: ({ deltaX, velocityX }) => {
        if (deltaX < -SWIPE_DISTANCE || velocityX < -SWIPE_VELOCITY) swipeRef.current(1);
        else if (deltaX > SWIPE_DISTANCE || velocityX > SWIPE_VELOCITY) swipeRef.current(-1);
      },
    });
    gesture.enable();
    return () => gesture.destroy();
  }, []);

  return (
    <div className="cal-card" ref={ref} data-no-tab-swipe>
      <div className="cal-weekdays" aria-hidden="true">
        {names.weekdaysShort.map((w, i) => (
          <div key={i} className={i >= 5 ? 'weekend' : undefined}>
            {w}
          </div>
        ))}
      </div>
      <div
        key={`${year}-${month}`}
        className={`cal-grid ${direction > 0 ? 'slide-next' : direction < 0 ? 'slide-prev' : ''}`}
      >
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
          const dayNames = items.map((d) => localize(d.name, lang));
          return (
            <button
              type="button"
              key={cell.iso}
              className={classes}
              disabled={!cell.inMonth}
              onClick={() => onSelectDay(cell.iso)}
              aria-label={[names.fullDate(new Date(`${cell.iso}T00:00:00`)), ...dayNames].join(', ')}
            >
              <span className="day-num">{cell.day}</span>
              {(isPoya || isMerc) && (
                <span className="day-badges">
                  {isPoya && <span className="badge badge-poya">{t('badge.poya')}</span>}
                  {isMerc && <span className="badge badge-merc">{t('badge.mercantile')}</span>}
                </span>
              )}
              {dayNames.length > 0 && <span className="day-names">{dayNames.join(' · ')}</span>}
              {cell.inMonth && (noteDays?.has(cell.iso) || eventDays?.has(cell.iso)) && (
                <span className="day-dots" aria-hidden="true">
                  {eventDays?.has(cell.iso) && <i className="dot-event" />}
                  {noteDays?.has(cell.iso) && <i className="dot-note" />}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
