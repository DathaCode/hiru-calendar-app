import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import {
  IonButton,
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
} from '@ionic/react';
import { notifications, notificationsOutline, playCircle, radioOutline, tvOutline } from 'ionicons/icons';
import i18n from '../i18n';
import { useChannels, useProgramDates, useProgramDay } from '../content/hooks';
import { contentStore } from '../content/store';
import { localize, type ChannelType } from '../content/types';
import { useDateNames } from '../i18n/dates';
import { openExternal } from '../lib/external';
import { programKey, programReminder } from '../reminders/builders';
import { useReminderToggle } from '../reminders/useReminderToggle';
import { useLanguage } from '../settings/context';
import { addDays, formatTime, sriLankaInstant, sriLankaNow, useNow } from '../time';
import { findNowNext, timeSlots } from './schedule';
import './programs.css';

interface Picked {
  type?: ChannelType;
  channel?: string;
  date?: string;
}

export default function ProgramsPage() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const names = useDateNames();
  const location = useLocation();
  const channels = useChannels();
  const now = useNow();
  const sl = sriLankaNow(now);
  const { reminders, toggle } = useReminderToggle();

  // A notification can open a given channel and day: /programs?channel=hiru-tv&date=2027-01-05
  const query = useMemo(() => new URLSearchParams(location.search), [location.search]);
  // What the user tapped; reset when a new link (e.g. from a notification) opens the page.
  const [choice, setChoice] = useState<Picked & { search: string }>({ search: location.search });
  const picked: Picked = choice.search === location.search ? choice : {};
  const setPicked = (p: Picked) => setChoice({ ...p, search: location.search });
  const queryChannel = channels.find((c) => c.id === query.get('channel'));

  const types = useMemo(() => [...new Set(channels.map((c) => c.type))], [channels]);
  const channel =
    channels.find((c) => c.id === picked.channel) ??
    queryChannel ??
    channels.find((c) => c.type === (picked.type ?? types[0]));
  const type = channel?.type ?? picked.type ?? types[0];

  const dates = useProgramDates(channel?.id).filter((d) => d >= sl.date);
  const wantedDate = picked.date ?? query.get('date') ?? sl.date;
  const date = dates.includes(wantedDate) ? wantedDate : (dates[0] ?? sl.date);

  const day = useProgramDay(channel?.id, date);
  const yesterday = useProgramDay(channel?.id, addDays(sl.date, -1));
  const todayDay = useProgramDay(channel?.id, sl.date);
  const isToday = date === sl.date;

  const nowNext = findNowNext(todayDay?.slots ?? [], yesterday?.slots ?? [], sl.minutes);
  const slots = useMemo(() => timeSlots(day?.slots ?? []), [day]);

  const dayLabel = (iso: string) => {
    const diff = Math.round((Date.parse(iso) - Date.parse(sl.date)) / 86_400_000);
    if (diff <= 1) return names.relativeDays(diff);
    const d = new Date(`${iso}T00:00:00`);
    return `${names.weekdaysShort[(d.getDay() + 6) % 7]} ${d.getDate()}`;
  };

  // Open today's schedule at the show that's on now, not at midnight.
  const hasSlots = slots.length > 0;
  useEffect(() => {
    if (!isToday || !hasSlots) return;
    const id = requestAnimationFrame(() =>
      document.querySelector('.slot.live, .slot:not(.past)')?.scrollIntoView({ block: 'center' }),
    );
    return () => cancelAnimationFrame(id);
  }, [channel?.id, isToday, hasSlots]);

  const channelsOfType = channels.filter((c) => c.type === type);
  const tf = i18n.getFixedT(lang);

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>{t('programs.title')}</IonTitle>
        </IonToolbar>
        {types.length > 1 && (
          <IonToolbar>
            <IonSegment
              value={type}
              onIonChange={(e) => setPicked({ type: e.detail.value as ChannelType })}
            >
              {types.map((ty) => (
                <IonSegmentButton key={ty} value={ty}>
                  <IonIcon icon={ty === 'tv' ? tvOutline : radioOutline} />
                  <IonLabel><span>{t(`programs.type.${ty}`)}</span></IonLabel>
                </IonSegmentButton>
              ))}
            </IonSegment>
          </IonToolbar>
        )}
      </IonHeader>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={(e) => void contentStore.refresh().then(() => e.detail.complete())}>
          <IonRefresherContent />
        </IonRefresher>

        <div className="chip-row channel-row">
          {channelsOfType.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip${c.id === channel?.id ? ' selected' : ''}`}
              onClick={() => setPicked({ channel: c.id })}
            >
              {c.logo && <img src={c.logo} alt="" />}
              {localize(c.name, lang)}
            </button>
          ))}
        </div>

        <div className="page-wrap programs-wrap">
          {channel && isToday && (nowNext.now || nowNext.next) && (
            <section className="now-card card">
              {nowNext.now && (
                <>
                  <div className="now-label">{t('programs.onNow')}</div>
                  <h2>{localize(nowNext.now.slot.title, lang)}</h2>
                  <div className="now-progress">
                    <span style={{ width: `${Math.round(nowNext.progress * 100)}%` }} />
                  </div>
                </>
              )}
              {nowNext.next && (
                <p className="now-next">
                  {t('programs.next')}: <strong>{localize(nowNext.next.slot.title, lang)}</strong> ·{' '}
                  {formatTime(nowNext.next.slot.start)}
                </p>
              )}
              {channel.streamUrl && (
                <IonButton size="small" onClick={() => openExternal(channel.streamUrl!)}>
                  <IonIcon slot="start" icon={playCircle} />
                  {channel.type === 'tv' ? t('programs.watchLive') : t('programs.listenLive')}
                </IonButton>
              )}
            </section>
          )}
        </div>

        {dates.length > 1 && (
          <div className="chip-row">
            {dates.slice(0, 14).map((d) => (
              <button
                key={d}
                type="button"
                className={`chip${d === date ? ' selected' : ''}`}
                onClick={() => setPicked({ channel: channel?.id, date: d })}
              >
                {dayLabel(d)}
              </button>
            ))}
          </div>
        )}

        <div className="page-wrap programs-wrap">
          {slots.length === 0 ? (
            <div className="empty-state">
              <IonIcon icon={tvOutline} />
              <p>{channels.length === 0 ? t('programs.noChannels') : t('programs.noLineup')}</p>
            </div>
          ) : (
            <ul className="slot-list">
              {slots.map(({ slot, start, end }) => {
                const live = isToday && start <= sl.minutes && sl.minutes < end;
                const past = isToday ? end <= sl.minutes : date < sl.date;
                const key = channel ? programKey(channel.id, date, slot.id) : '';
                const canRemind = sriLankaInstant(date, slot.start).getTime() > now.getTime();
                const on = !!reminders[key];
                return (
                  <li key={slot.id} className={`slot card${live ? ' live' : ''}${past ? ' past' : ''}`}>
                    <div className="slot-time">
                      {formatTime(slot.start)}
                      {live && <span className="live-dot">{t('programs.live')}</span>}
                    </div>
                    <div className="slot-text">
                      <h3>{localize(slot.title, lang)}</h3>
                      {slot.category && <span className="slot-category">{slot.category}</span>}
                      {slot.description && <p>{localize(slot.description, lang)}</p>}
                    </div>
                    {channel && canRemind && (
                      <IonButton
                        fill="clear"
                        className="slot-bell"
                        aria-label={on ? t('reminders.on') : t('reminders.remindMe')}
                        onClick={() => void toggle(programReminder(channel, date, slot, lang, tf))}
                      >
                        <IonIcon slot="icon-only" icon={on ? notifications : notificationsOutline} />
                      </IonButton>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
}
