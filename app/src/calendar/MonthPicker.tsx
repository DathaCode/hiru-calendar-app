import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IonContent, IonModal, IonSegment, IonSegmentButton, IonLabel } from '@ionic/react';
import { useDateNames } from '../i18n/dates';

interface Props {
  isOpen: boolean;
  years: number[];
  year: number;
  month: number;
  onSelect: (year: number, month: number) => void;
  onClose: () => void;
}

/** Sheet to jump straight to any month of any available year. */
export default function MonthPicker({ isOpen, years, year, month, onSelect, onClose }: Props) {
  const { t } = useTranslation();
  const { months } = useDateNames();
  const [pickedYear, setPickedYear] = useState(year);

  return (
    <IonModal
      isOpen={isOpen}
      onWillPresent={() => setPickedYear(year)}
      onDidDismiss={onClose}
      initialBreakpoint={0.6}
      breakpoints={[0, 0.6, 0.9]}
      className="month-picker"
    >
      <IonContent className="ion-padding">
        <h2 className="picker-title">{t('calendar.jumpTo')}</h2>
        {years.length > 1 && (
          <IonSegment
            value={String(pickedYear)}
            onIonChange={(e) => setPickedYear(Number(e.detail.value))}
            scrollable
          >
            {years.map((y) => (
              <IonSegmentButton key={y} value={String(y)}>
                <IonLabel>{y}</IonLabel>
              </IonSegmentButton>
            ))}
          </IonSegment>
        )}
        <div className="picker-months">
          {Array.from({ length: 12 }, (_, m) => (
            <button
              type="button"
              key={m}
              className={pickedYear === year && m === month ? 'active' : undefined}
              onClick={() => onSelect(pickedYear, m)}
            >
              {months[m]}
            </button>
          ))}
        </div>
      </IonContent>
    </IonModal>
  );
}
