import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { compassOutline, colorPaletteOutline, notifications, notificationsOutline, sunnyOutline } from 'ionicons/icons';
import i18n from '../i18n';
import { useNekathYears } from '../content/hooks';
import { contentStore } from '../content/store';
import { localize, type NekathItem } from '../content/types';
import { useDateNames } from '../i18n/dates';
import { nekathKey, nekathReminder } from '../reminders/builders';
import { useReminderToggle } from '../reminders/useReminderToggle';
import { useLanguage } from '../settings/context';
import { formatTime, sriLankaInstant, useNow } from '../time';
import './avurudu.css';

const instantOf = (item: NekathItem) => {
  const [date, time] = item.at.split('T');
  return sriLankaInstant(date, time);
};

function splitDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
}

export default function AvuruduPage() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const names = useDateNames();
  const now = useNow(1000);
  const years = useNekathYears();
  const { reminders, toggle, toggleAll } = useReminderToggle();

  // The year whose last Nekath hasn't passed yet; otherwise the latest one. Checked once a minute.
  const minute = Math.floor(now.getTime() / 60_000);
  const nekath = useMemo(() => {
    const ms = minute * 60_000;
    return (
      years.find((y) => y.items.some((i) => instantOf(i).getTime() > ms)) ?? years[years.length - 1] ?? null
    );
  }, [years, minute]);

  const items = useMemo(
    () => [...(nekath?.items ?? [])].sort((a, b) => a.order - b.order || a.at.localeCompare(b.at)),
    [nekath],
  );
  const upcoming = items.filter((i) => instantOf(i).getTime() > now.getTime());
  const target = upcoming.find((i) => i.highlight) ?? upcoming[0];
  const left = target ? splitDuration(instantOf(target).getTime() - now.getTime()) : null;

  const tf = i18n.getFixedT(lang);
  const all = nekath ? upcoming.map((i) => nekathReminder(nekath.year, i, lang, tf)) : [];
  const allOn = all.length > 0 && all.every((r) => reminders[r.key]);

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>{t('avurudu.title')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={(e) => void contentStore.refresh().then(() => e.detail.complete())}>
          <IonRefresherContent />
        </IonRefresher>
        <div className="page-wrap">
          <section className="avurudu-hero">
            <IonIcon icon={sunnyOutline} className="avurudu-sun" />
            {target && left ? (
              <>
                <p className="avurudu-target">{localize(target.title, lang)}</p>
                <div className="countdown" role="timer">
                  {(['days', 'hours', 'minutes', 'seconds'] as const).map((unit) => (
                    <div key={unit}>
                      <strong>{String(left[unit]).padStart(unit === 'days' ? 1 : 2, '0')}</strong>
                      <span>{t(`avurudu.${unit}`)}</span>
                    </div>
                  ))}
                </div>
                <p className="avurudu-when">
                  {names.fullDate(new Date(`${target.at.slice(0, 10)}T00:00:00`))} · {formatTime(target.at.slice(11))}
                </p>
              </>
            ) : (
              <p className="avurudu-target">{nekath ? t('avurudu.happyNewYear') : t('avurudu.comingSoon')}</p>
            )}
          </section>

          {all.length > 0 && (
            <IonButton expand="block" fill={allOn ? 'solid' : 'outline'} onClick={() => void toggleAll(all)}>
              <IonIcon slot="start" icon={allOn ? notifications : notificationsOutline} />
              {allOn ? t('avurudu.remindersAllOn') : t('avurudu.remindAll')}
            </IonButton>
          )}

          {nekath && (
            <>
              <h2 className="nekath-heading">{t('avurudu.listTitle', { year: nekath.year })}</h2>
              <ol className="nekath-list">
                {items.map((item) => {
                  const past = instantOf(item).getTime() <= now.getTime();
                  const on = !!reminders[nekathKey(nekath.year, item.id)];
                  return (
                    <li key={item.id} className={`nekath card${past ? ' past' : ''}${item.highlight ? ' highlight' : ''}`}>
                      <div className="nekath-time">
                        <strong>{formatTime(item.at.slice(11))}</strong>
                        <span>{names.fullDate(new Date(`${item.at.slice(0, 10)}T00:00:00`))}</span>
                      </div>
                      <div className="nekath-text">
                        <h3>{localize(item.title, lang)}</h3>
                        {item.description && <p>{localize(item.description, lang)}</p>}
                        <div className="nekath-tags">
                          {item.direction && (
                            <span>
                              <IonIcon icon={compassOutline} /> {localize(item.direction, lang)}
                            </span>
                          )}
                          {item.colour && (
                            <span>
                              <IonIcon icon={colorPaletteOutline} /> {localize(item.colour, lang)}
                            </span>
                          )}
                        </div>
                      </div>
                      {!past && (
                        <IonButton
                          fill="clear"
                          className="slot-bell"
                          aria-label={on ? t('reminders.on') : t('reminders.remindMe')}
                          onClick={() => void toggle(nekathReminder(nekath.year, item, lang, tf))}
                        >
                          <IonIcon slot="icon-only" icon={on ? notifications : notificationsOutline} />
                        </IonButton>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
}
