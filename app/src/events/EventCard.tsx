import { useTranslation } from 'react-i18next';
import { IonIcon, IonRippleEffect } from '@ionic/react';
import { notifications } from 'ionicons/icons';
import { localize, type Channel, type HiruEvent, type Language } from '../content/types';
import { useDateNames } from '../i18n/dates';
import { parse, useEventWhen } from './when';

interface Props {
  event: HiruEvent;
  channel?: Channel;
  lang: Language;
  hasReminder: boolean;
  /** Large image card for the featured banner. */
  featured?: boolean;
  onOpen: () => void;
}

export default function EventCard({ event, channel, lang, hasReminder, featured, onOpen }: Props) {
  const { t } = useTranslation();
  const names = useDateNames();
  const when = useEventWhen();
  const d = parse(event.date);
  const venue = event.venue ? localize(event.venue, lang) : '';

  if (featured) {
    return (
      <button type="button" className="event-featured ion-activatable" onClick={onOpen}>
        {event.image ? <img src={event.image} alt="" loading="lazy" /> : <div className="event-featured-fallback" />}
        <div className="event-featured-shade">
          <span className="event-chip">{t('events.featured')}</span>
          <h2>{localize(event.title, lang)}</h2>
          <p>{when(event)}</p>
          {venue && <p className="muted">{venue}</p>}
        </div>
        <IonRippleEffect />
      </button>
    );
  }

  return (
    <button type="button" className="event-card ion-activatable" onClick={onOpen}>
      <div className="event-date">
        <span className="event-date-day">{d.getDate()}</span>
        <span className="event-date-month">{names.months[d.getMonth()].slice(0, 3)}</span>
      </div>
      {event.image && <img className="event-thumb" src={event.image} alt="" loading="lazy" />}
      <div className="event-card-text">
        <h3>{localize(event.title, lang)}</h3>
        <p>{when(event)}</p>
        {venue && <p className="muted">{venue}</p>}
        {channel && (
          <p className="event-presented">
            {t('events.presentedBy', { name: localize(channel.name, lang) })}
          </p>
        )}
      </div>
      {hasReminder && <IonIcon className="event-bell" icon={notifications} aria-label={t('reminders.on')} />}
      <IonRippleEffect />
    </button>
  );
}
