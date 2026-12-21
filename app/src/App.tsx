import { IonApp, setupIonicReact } from '@ionic/react';
import CalendarPage from './calendar/CalendarPage';

setupIonicReact();

/** Phase 0: a single calendar screen. Phase 1 adds the tab bar and routing. */
export default function App() {
  return (
    <IonApp>
      <CalendarPage />
    </IonApp>
  );
}
