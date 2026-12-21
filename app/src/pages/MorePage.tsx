import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { Language } from '../content/types';
import { LANGUAGE_OPTIONS } from '../settings/languages';
import { useSettings, type TextSize, type ThemeMode } from '../settings/context';
import './more.css';

export default function MorePage() {
  const { t } = useTranslation();
  const { settings, update } = useSettings();
  const [version, setVersion] = useState<string>(__APP_VERSION__);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void CapApp.getInfo().then((info) => setVersion(`${info.version} (${info.build})`));
  }, []);

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>{t('more.title')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="more-wrap">
          <IonList inset>
            <IonListHeader>
              <IonLabel><span>{t('more.settings')}</span></IonLabel>
            </IonListHeader>
            <IonItem>
              <IonSelect
                label={t('more.language')}
                value={settings.language ?? 'en'}
                interface="action-sheet"
                cancelText={t('day.close')}
                onIonChange={(e) => update({ language: e.detail.value as Language })}
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <IonSelectOption key={opt.code} value={opt.code}>
                    {opt.label}
                  </IonSelectOption>
                ))}
              </IonSelect>
            </IonItem>
            <IonItem lines="none">
              <IonLabel><span>{t('more.theme')}</span></IonLabel>
            </IonItem>
            <IonItem>
              <IonSegment
                value={settings.theme}
                onIonChange={(e) => update({ theme: e.detail.value as ThemeMode })}
              >
                <IonSegmentButton value="system">
                  <IonLabel><span>{t('more.themeSystem')}</span></IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="light">
                  <IonLabel><span>{t('more.themeLight')}</span></IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="dark">
                  <IonLabel><span>{t('more.themeDark')}</span></IonLabel>
                </IonSegmentButton>
              </IonSegment>
            </IonItem>
            <IonItem lines="none">
              <IonLabel><span>{t('more.textSize')}</span></IonLabel>
            </IonItem>
            <IonItem lines="none">
              <IonSegment
                value={settings.textSize}
                onIonChange={(e) => update({ textSize: e.detail.value as TextSize })}
              >
                <IonSegmentButton value="small">
                  <IonLabel className="ts-small"><span>{t('more.textSmall')}</span></IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="normal">
                  <IonLabel><span>{t('more.textNormal')}</span></IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="large">
                  <IonLabel className="ts-large"><span>{t('more.textLarge')}</span></IonLabel>
                </IonSegmentButton>
              </IonSegment>
            </IonItem>
          </IonList>

          <IonList inset>
            <IonListHeader>
              <IonLabel><span>{t('more.about')}</span></IonLabel>
            </IonListHeader>
            <IonItem>
              <IonLabel><span>{t('more.version')}</span></IonLabel>
              <IonNote slot="end">{version}</IonNote>
            </IonItem>
            <IonItem lines="none">
              <IonLabel className="ion-text-wrap about-text"><span>{t('more.aboutText')}</span></IonLabel>
            </IonItem>
          </IonList>
        </div>
      </IonContent>
    </IonPage>
  );
}
