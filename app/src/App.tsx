import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, Route } from 'react-router-dom';
import {
  IonApp,
  IonIcon,
  IonLabel,
  IonRouterOutlet,
  IonTabBar,
  IonTabButton,
  IonTabs,
  setupIonicReact,
} from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import {
  calendarClearOutline,
  ellipsisHorizontalCircleOutline,
  moonOutline,
  sparklesOutline,
  sunnyOutline,
  tvOutline,
} from 'ionicons/icons';
import CalendarPage from './calendar/CalendarPage';
import AvuruduPage from './avurudu/AvuruduPage';
import EventDetailPage from './events/EventDetailPage';
import EventsPage from './events/EventsPage';
import LagnaPage from './lagna/LagnaPage';
import ProgramsPage from './programs/ProgramsPage';
import PushSync from './push/PushSync';
import ReminderSync from './reminders/ReminderSync';
import WidgetSync from './widgets/WidgetSync';
import TabSwipe from './TabSwipe';
import MorePage from './pages/MorePage';
import LanguagePicker from './settings/LanguagePicker';
import { SettingsProvider } from './settings/settings';
import { useSettings } from './settings/context';
import { isAvuruduSeason } from './season';

setupIonicReact();

function Tabs() {
  const { t } = useTranslation();
  const [showAvurudu] = useState(() => isAvuruduSeason(new Date()));
  // (Avurudu is also reachable from More all year.)
  const tabOrder = ['/calendar', '/programs', '/events', '/lagna', ...(showAvurudu ? ['/avurudu'] : []), '/more'];

  return (
    <IonReactRouter>
      <ReminderSync />
      <PushSync />
      <WidgetSync />
      <TabSwipe tabs={tabOrder} />
      <IonTabs>
        <IonRouterOutlet>
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/programs" element={<ProgramsPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/lagna" element={<LagnaPage />} />
          <Route path="/avurudu" element={<AvuruduPage />} />
          <Route path="/more" element={<MorePage />} />
          <Route path="*" element={<Navigate to="/calendar" replace />} />
        </IonRouterOutlet>

        <IonTabBar slot="bottom">
          <IonTabButton tab="calendar" href="/calendar">
            <IonIcon icon={calendarClearOutline} />
            <IonLabel><span>{t('tabs.calendar')}</span></IonLabel>
          </IonTabButton>
          <IonTabButton tab="programs" href="/programs">
            <IonIcon icon={tvOutline} />
            <IonLabel><span>{t('tabs.programs')}</span></IonLabel>
          </IonTabButton>
          <IonTabButton tab="events" href="/events">
            <IonIcon icon={sparklesOutline} />
            <IonLabel><span>{t('tabs.events')}</span></IonLabel>
          </IonTabButton>
          <IonTabButton tab="lagna" href="/lagna">
            <IonIcon icon={moonOutline} />
            <IonLabel><span>{t('tabs.lagna')}</span></IonLabel>
          </IonTabButton>
          {showAvurudu && (
            <IonTabButton tab="avurudu" href="/avurudu">
              <IonIcon icon={sunnyOutline} />
              <IonLabel><span>{t('tabs.avurudu')}</span></IonLabel>
            </IonTabButton>
          )}
          <IonTabButton tab="more" href="/more">
            <IonIcon icon={ellipsisHorizontalCircleOutline} />
            <IonLabel><span>{t('tabs.more')}</span></IonLabel>
          </IonTabButton>
        </IonTabBar>
      </IonTabs>
    </IonReactRouter>
  );
}

function Shell() {
  const { settings, loaded } = useSettings();
  if (!loaded) return null; // a few milliseconds; the splash screen covers it
  return settings.language ? <Tabs /> : <LanguagePicker />;
}

export default function App() {
  return (
    <IonApp>
      <SettingsProvider>
        <Shell />
      </SettingsProvider>
    </IonApp>
  );
}
