import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonTitle,
  IonToolbar,
  useIonToast,
} from '@ionic/react';
import {
  calendarOutline,
  locationOutline,
  notifications,
  notificationsOutline,
  openOutline,
  shareSocialOutline,
  timeOutline,
} from 'ionicons/icons';
import i18n from '../i18n';
import { useChannels, useEvents } from '../content/hooks';
import { localize } from '../content/types';
import { addToCalendar, mapsUrl, openExternal, shareText } from '../lib/external';
import { eventKey, eventReminder } from '../reminders/builders';
import { useReminderToggle } from '../reminders/useReminderToggle';
import { useLanguage } from '../settings/context';
import { sriLankaNow } from '../time';
import { useEventWhen } from './when';
import './events.css';

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const lang = useLanguage();
  const [toast] = useIonToast();
  const events = useEvents();
  const channels = useChannels();
  const { reminders, toggle } = useReminderToggle();
  const when = useEventWhen();
  const event = events.find((e) => e.id === id);

  if (!event) {
    return (
      <IonPage>
        <IonHeader className="ion-no-border">
          <IonToolbar>
            <IonButtons slot="start">
              <IonBackButton defaultHref="/events" text="" />
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent>
          <div className="empty-state">
            <p>{t('events.notFound')}</p>
          </div>
        </IonContent>
      </IonPage>
    );
  }

  const title = localize(event.title, lang);
  const venue = event.venue ? localize(event.venue, lang) : '';
  const description = event.description ? localize(event.description, lang) : '';
  const channel = channels.find((c) => c.id === event.presentedBy);
  const isPast = (event.endDate ?? event.date) < sriLankaNow().date;
  const reminderOn = !!reminders[eventKey(event.id)];

  const share = async () => {
    const text = [title, when(event), venue].filter(Boolean).join('\n');
    const ok = await shareText(title, text, event.link);
    if (!ok) void toast({ message: t('events.shareFailed'), duration: 2000 });
  };

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/events" text="" />
          </IonButtons>
          <IonTitle>{title}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={() => void share()} aria-label={t('events.share')}>
              <IonIcon slot="icon-only" icon={shareSocialOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        {event.image && <img className="event-hero" src={event.image} alt="" />}
        <div className="event-detail">
          <h1>{title}</h1>
          {channel && (
            <div className="event-presenter">
              {channel.logo && <img src={channel.logo} alt="" />}
              <span>{t('events.presentedBy', { name: localize(channel.name, lang) })}</span>
            </div>
          )}

          <ul className="event-facts">
            <li>
              <IonIcon icon={timeOutline} />
              <span>{when(event)}</span>
            </li>
            {venue && (
              <li>
                <IonIcon icon={locationOutline} />
                <button type="button" className="link" onClick={() => openExternal(mapsUrl(venue))}>
                  {venue}
                </button>
              </li>
            )}
          </ul>

          {!isPast && (
            <div className="event-actions">
              <IonButton
                expand="block"
                fill={reminderOn ? 'solid' : 'outline'}
                onClick={() => void toggle(eventReminder(event, lang, i18n.getFixedT(lang)))}
              >
                <IonIcon slot="start" icon={reminderOn ? notifications : notificationsOutline} />
                {reminderOn ? t('reminders.on') : t('reminders.remindMe')}
              </IonButton>
              <IonButton
                expand="block"
                fill="outline"
                onClick={() =>
                  void addToCalendar({
                    id: event.id,
                    title,
                    description,
                    location: venue,
                    date: event.date,
                    time: event.time,
                    endDate: event.endDate,
                  })
                }
              >
                <IonIcon slot="start" icon={calendarOutline} />
                {t('events.addToCalendar')}
              </IonButton>
            </div>
          )}

          {description && <p className="event-description">{description}</p>}

          {event.link && (
            <IonButton expand="block" onClick={() => openExternal(event.link!)}>
              <IonIcon slot="end" icon={openOutline} />
              {t('events.moreInfo')}
            </IonButton>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
}
