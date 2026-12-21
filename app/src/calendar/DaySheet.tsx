import { useTranslation } from 'react-i18next';
import { IonContent, IonModal } from '@ionic/react';
import { localize, type Language, type SpecialDay } from '../content/types';
import { mondayIndex, useDateNames } from '../i18n/dates';

interface Props {
  /** YYYY-MM-DD, or null when closed. */
  date: string | null;
  items: SpecialDay[];
  today: string;
  lang: Language;
  onClose: () => void;
}

const DAY_MS = 86_400_000;

function daysBetween(fromIso: string, toIso: string): number {
  // Noon avoids daylight-saving edge cases.
  const a = new Date(`${fromIso}T12:00:00`).getTime();
  const b = new Date(`${toIso}T12:00:00`).getTime();
  return Math.round((b - a) / DAY_MS);
}

/** Bottom sheet with the details of one day. */
export default function DaySheet({ date, items, today, lang, onClose }: Props) {
  const { t } = useTranslation();
  const d = date ? new Date(`${date}T00:00:00`) : null;
  const diff = date ? daysBetween(today, date) : 0;
  const names = useDateNames();

  return (
    <IonModal
      isOpen={!!date}
      onDidDismiss={onClose}
      initialBreakpoint={0.45}
      breakpoints={[0, 0.45, 0.8]}
      handleBehavior="cycle"
      className="day-sheet"
    >
      <IonContent className="ion-padding">
        {d && (
          <div className="day-sheet-body">
            <div className="day-sheet-head">
              <div className="day-sheet-num">{d.getDate()}</div>
              <div>
                <div className="day-sheet-weekday">
                  {names.weekdaysLong[mondayIndex(d)]}
                </div>
                <div className="day-sheet-month">
                  {names.monthYear(d.getMonth(), d.getFullYear())}
                </div>
                <div className="day-sheet-relative">{names.relativeDays(diff)}</div>
              </div>
            </div>

            {items.length === 0 ? (
              <p className="day-sheet-empty">{t('day.noSpecial')}</p>
            ) : (
              <ul className="day-sheet-list">
                {items.map((item, i) => (
                  <li key={i} className={item.type}>
                    <span className={`dot ${item.type}`} />
                    <div>
                      <div className="name">{localize(item.name, lang)}</div>
                      <div className="kinds">
                        {item.type === 'poya' ? t('legend.poya') : t('legend.holiday')}
                        {item.mercantile && ` · ${t('legend.mercantile')}`}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </IonContent>
    </IonModal>
  );
}
