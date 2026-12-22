import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  useIonRouter,
} from '@ionic/react';
import { sparklesOutline } from 'ionicons/icons';
import { useChannels, useEvents } from '../content/hooks';
import { contentStore } from '../content/store';
import { useReminders } from '../reminders/reminders';
import { eventKey } from '../reminders/builders';
import { useLanguage } from '../settings/context';
import { sriLankaNow } from '../time';
import EventCard from './EventCard';
import './events.css';

type View = 'upcoming' | 'past';

export default function EventsPage() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const router = useIonRouter();
  const events = useEvents();
  const channels = useChannels();
  const reminders = useReminders();
  const [view, setView] = useState<View>('upcoming');
  const today = sriLankaNow().date;

  const { upcoming, past, featured } = useMemo(() => {
    const upcoming = events.filter((e) => (e.endDate ?? e.date) >= today);
    const past = events.filter((e) => (e.endDate ?? e.date) < today).reverse();
    return { upcoming, past, featured: upcoming.filter((e) => e.featured) };
  }, [events, today]);

  const list = view === 'upcoming' ? upcoming.filter((e) => !featured.includes(e)) : past;
  const open = (id: string) => router.push(`/events/${id}`);
  const channelOf = (id?: string) => channels.find((c) => c.id === id);

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>{t('events.title')}</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={view} onIonChange={(e) => setView(e.detail.value as View)}>
            <IonSegmentButton value="upcoming">
              <IonLabel><span>{t('events.upcoming')}</span></IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="past">
              <IonLabel><span>{t('events.past')}</span></IonLabel>
            </IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={(e) => void contentStore.refresh().then(() => e.detail.complete())}>
          <IonRefresherContent />
        </IonRefresher>
        <div className="events-wrap">
          {view === 'upcoming' && featured.length > 0 && (
            <div className={`events-featured-row${featured.length > 1 ? ' many' : ''}`}>
              {featured.map((ev) => (
                <EventCard
                  key={ev.id}
                  featured
                  event={ev}
                  lang={lang}
                  hasReminder={!!reminders[eventKey(ev.id)]}
                  onOpen={() => open(ev.id)}
                />
              ))}
            </div>
          )}

          {list.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              channel={channelOf(ev.presentedBy)}
              lang={lang}
              hasReminder={!!reminders[eventKey(ev.id)]}
              onOpen={() => open(ev.id)}
            />
          ))}

          {list.length === 0 && (view === 'past' || featured.length === 0) && (
            <div className="empty-state">
              <IonIcon icon={sparklesOutline} />
              <p>{view === 'upcoming' ? t('events.none') : t('events.nonePast')}</p>
            </div>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
}
