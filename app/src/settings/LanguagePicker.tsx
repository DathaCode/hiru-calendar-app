import { IonButton, IonContent, IonPage } from '@ionic/react';
import { LANGUAGE_OPTIONS } from './languages';
import { useSettings } from './context';
import './language-picker.css';

/** Shown on first launch, before the rest of the app. */
export default function LanguagePicker() {
  const { update } = useSettings();
  return (
    <IonPage>
      <IonContent fullscreen className="lang-picker">
        <div className="lang-wrap">
          <div className="lang-logos">
            <img src="assets/logo.png" alt="Hiru TV" />
            <img src="assets/hiru_fm_logo.png" alt="Hiru FM" />
          </div>
          <h1>Hiru Calendar</h1>
          <p className="lang-sub">භාෂාව තෝරන්න · மொழியைத் தேர்ந்தெடுக்கவும் · Choose your language</p>
          <div className="lang-options">
            {LANGUAGE_OPTIONS.map((opt) => (
              <IonButton
                key={opt.code}
                expand="block"
                size="large"
                className="lang-option"
                onClick={() => update({ language: opt.code })}
              >
                <span lang={opt.code}>{opt.label}</span>
              </IonButton>
            ))}
          </div>
          <p className="lang-note">You can change this later in More → Language.</p>
        </div>
      </IonContent>
    </IonPage>
  );
}
