import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
} from '@ionic/react';
import { closeOutline, moonOutline, shareSocialOutline, starOutline, star } from 'ionicons/icons';
import { useLagnaDates, useLagnaDay } from '../content/hooks';
import { contentStore } from '../content/store';
import { LAGNAS, localizeAny, type Lagna, type LagnaReading } from '../content/types';
import { useDateNames } from '../i18n/dates';
import { shareText } from '../lib/external';
import { useLanguage, useSettings } from '../settings/context';
import { addDays, sriLankaNow } from '../time';
import { lagnaArtUrl } from '../../../shared/lagnaArt';
import { elementOf, LAGNA_SIGN } from './signs';
import './lagna.css';

/** Yesterday, today and tomorrow, if published. */
const OFFSETS = [-1, 0, 1] as const;

export default function LagnaPage() {
  const { t } = useTranslation();
  const lang = useLanguage();
  const names = useDateNames();
  const { settings, update } = useSettings();
  const today = sriLankaNow().date;
  const published = useLagnaDates();
  const [offset, setOffset] = useState<(typeof OFFSETS)[number]>(0);
  const [open, setOpen] = useState<Lagna | null>(null);
  const [picking, setPicking] = useState(false);

  const date = addDays(today, offset);
  const day = useLagnaDay(published.includes(date) ? date : undefined);
  const byLagna = useMemo(() => new Map(day?.readings.map((r) => [r.lagna, r]) ?? []), [day]);
  const mine = settings.myLagna;

  const nameOf = (l: Lagna) => t(`lagna.names.${l}`);
  const fullName = (l: Lagna) => t('lagna.fullName', { name: nameOf(l) });
  const dayLabel = (o: number) => (o === 0 ? t('lagna.today') : o < 0 ? t('lagna.yesterday') : t('lagna.tomorrow'));

  const share = (r: LagnaReading) => {
    const lines = [
      `${LAGNA_SIGN[r.lagna]} ${fullName(r.lagna)} · ${names.fullDate(new Date(`${date}T00:00:00`))}`,
      localizeAny(r.text, lang),
      '',
      t('appName'),
    ];
    void shareText(t('lagna.title'), lines.join('\n'));
  };

  const chooseMine = (l: Lagna) => {
    update({ myLagna: l });
    setPicking(false);
  };

  const openReading = open ? byLagna.get(open) : undefined;

  return (
    <IonPage>
      <IonContent fullscreen className="lagna-content">
        <IonRefresher slot="fixed" onIonRefresh={(e) => void contentStore.refresh().then(() => e.detail.complete())}>
          <IonRefresherContent />
        </IonRefresher>

        <header className="lagna-hero">
          <div className="lagna-stars" aria-hidden="true" />
          <div className="lagna-hero-inner">
            <p className="lagna-kicker">
              <IonIcon icon={moonOutline} /> {names.fullDate(new Date(`${date}T00:00:00`))}
            </p>
            <h1>{t('lagna.title')}</h1>
            <div className="lagna-days" role="tablist">
              {OFFSETS.filter((o) => o === 0 || published.includes(addDays(today, o))).map((o) => (
                <button
                  key={o}
                  role="tab"
                  aria-selected={o === offset}
                  className={o === offset ? 'active' : ''}
                  onClick={() => setOffset(o)}
                >
                  {dayLabel(o)}
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="lagna-wrap">
          {/* My lagna: the reason most people open this tab. */}
          {mine ? (
            <section className={`lagna-mine el-${elementOf(mine)}`}>
              <div className="lagna-mine-top">
                <img className="lagna-art big" src={lagnaArtUrl(mine)} alt="" />
                <div className="grow">
                  <small>{t('lagna.myLagna')}</small>
                  <h2>{fullName(mine)}</h2>
                  {byLagna.get(mine) && <ToneChip tone={byLagna.get(mine)!.tone} />}
                </div>
                <button className="lagna-change" onClick={() => setPicking(true)}>
                  {t('lagna.change')}
                </button>
              </div>
              {byLagna.get(mine) ? (
                <>
                  <p className="lagna-text">{localizeAny(byLagna.get(mine)!.text, lang)}</p>
                  <Lucky reading={byLagna.get(mine)!} />
                  <IonButton fill="clear" size="small" className="lagna-share" onClick={() => share(byLagna.get(mine)!)}>
                    <IonIcon slot="start" icon={shareSocialOutline} />
                    {t('lagna.share')}
                  </IonButton>
                </>
              ) : (
                <p className="lagna-text muted">{day ? t('lagna.notWritten') : t('lagna.empty')}</p>
              )}
            </section>
          ) : (
            <button className="lagna-pick-cta" onClick={() => setPicking(true)}>
              <IonIcon icon={starOutline} />
              <span>{t('lagna.pick')}</span>
            </button>
          )}

          <h3 className="lagna-section">{t('lagna.all')}</h3>
          {!day && <p className="empty-state">{t('lagna.empty')}</p>}
          <div className="lagna-grid">
            {LAGNAS.map((l) => {
              const r = byLagna.get(l);
              return (
                <button
                  key={l}
                  className={`lagna-tile el-${elementOf(l)}${r ? '' : ' empty'}${l === mine ? ' mine' : ''}`}
                  onClick={() => r && setOpen(l)}
                  disabled={!r}
                >
                  {l === mine && <IonIcon className="lagna-mine-star" icon={star} />}
                  <img className="lagna-art" src={lagnaArtUrl(l)} alt="" />
                  <span className="lagna-tile-name">{nameOf(l)}</span>
                  {r && <span className={`tone-dot tone-${r.tone}`} aria-label={t(`lagna.tone.${r.tone}`)} />}
                </button>
              );
            })}
          </div>
          <p className="lagna-disclaimer">{t('lagna.disclaimer')}</p>
        </div>

        {/* One lagna's full reading */}
        <IonModal
          isOpen={!!openReading}
          onDidDismiss={() => setOpen(null)}
          initialBreakpoint={0.75}
          breakpoints={[0, 0.75, 1]}
          className="lagna-sheet"
        >
          {open && openReading && (
            <div className={`lagna-sheet-body el-${elementOf(open)}`}>
              <div className="lagna-mine-top">
                <img className="lagna-art big" src={lagnaArtUrl(open)} alt="" />
                <div className="grow">
                  <small>{dayLabel(offset)}</small>
                  <h2>{fullName(open)}</h2>
                  <ToneChip tone={openReading.tone} />
                </div>
                <IonButton fill="clear" onClick={() => setOpen(null)} aria-label="Close">
                  <IonIcon slot="icon-only" icon={closeOutline} />
                </IonButton>
              </div>
              <p className="lagna-text">{localizeAny(openReading.text, lang)}</p>
              <Lucky reading={openReading} />
              <div className="lagna-sheet-actions">
                <IonButton fill="outline" onClick={() => share(openReading)}>
                  <IonIcon slot="start" icon={shareSocialOutline} />
                  {t('lagna.share')}
                </IonButton>
                {open !== mine && (
                  <IonButton fill="clear" onClick={() => { update({ myLagna: open }); setOpen(null); }}>
                    <IonIcon slot="start" icon={starOutline} />
                    {t('lagna.setMine')}
                  </IonButton>
                )}
              </div>
            </div>
          )}
        </IonModal>

        {/* Choose my lagna */}
        <IonModal isOpen={picking} onDidDismiss={() => setPicking(false)} initialBreakpoint={0.85} breakpoints={[0, 0.85]}>
          <div className="lagna-sheet-body">
            <h2>{t('lagna.myLagna')}</h2>
            <p className="muted">{t('lagna.pick')}</p>
            <div className="lagna-grid">
              {LAGNAS.map((l) => (
                <button key={l} className={`lagna-tile el-${elementOf(l)}${l === mine ? ' mine' : ''}`} onClick={() => chooseMine(l)}>
                  <img className="lagna-art" src={lagnaArtUrl(l)} alt="" />
                  <span className="lagna-tile-name">{nameOf(l)}</span>
                </button>
              ))}
            </div>
          </div>
        </IonModal>
      </IonContent>
    </IonPage>
  );
}

function ToneChip({ tone }: { tone: LagnaReading['tone'] }) {
  const { t } = useTranslation();
  return <span className={`tone-chip tone-${tone}`}>{t(`lagna.tone.${tone}`)}</span>;
}

function Lucky({ reading }: { reading: LagnaReading }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const colour = localizeAny(reading.luckyColour, lang);
  if (!colour && !reading.luckyNumber) return null;
  return (
    <div className="lagna-lucky">
      {colour && (
        <span>
          <small>{t('lagna.luckyColour')}</small>
          {colour}
        </span>
      )}
      {reading.luckyNumber && (
        <span>
          <small>{t('lagna.luckyNumber')}</small>
          {reading.luckyNumber}
        </span>
      )}
    </div>
  );
}
