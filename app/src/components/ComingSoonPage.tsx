import { useTranslation } from 'react-i18next';
import { IonContent, IonHeader, IonIcon, IonPage, IonTitle, IonToolbar } from '@ionic/react';
import './coming-soon.css';

interface Props {
  title: string;
  icon: string;
  description: string;
}

/** Placeholder for tabs whose content arrives in Phase 3. */
export default function ComingSoonPage({ title, icon, description }: Props) {
  const { t } = useTranslation();
  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>{title}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="coming-soon">
          <div className="coming-soon-icon">
            <IonIcon icon={icon} />
          </div>
          <h2>{t('comingSoon.title')}</h2>
          <p>{description}</p>
        </div>
      </IonContent>
    </IonPage>
  );
}
