import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useIonToast } from '@ionic/react';
import { cancelReminder, cancelReminders, setReminder, setReminders, useReminders, type Reminder } from './reminders';

/** Turning reminders on and off from a button, with a short message after. */
export function useReminderToggle() {
  const { t } = useTranslation();
  const [toast] = useIonToast();
  const reminders = useReminders();

  const say = useCallback(
    (key: string) => void toast({ message: t(key), duration: 2200, position: 'bottom', positionAnchor: 'tab-bar' }),
    [t, toast],
  );

  const toggle = useCallback(
    async (reminder: Reminder) => {
      if (reminders[reminder.key]) {
        await cancelReminder(reminder.key);
        say('reminders.removed');
        return;
      }
      const result = await setReminder(reminder);
      say(result === 'set' ? 'reminders.set' : result === 'denied' ? 'reminders.denied' : 'reminders.past');
    },
    [reminders, say],
  );

  /** All on, or all off if every one is already on. */
  const toggleAll = useCallback(
    async (list: Reminder[]) => {
      const future = list.filter((r) => Date.parse(r.at) > Date.now());
      if (future.length > 0 && future.every((r) => reminders[r.key])) {
        await cancelReminders(future.map((r) => r.key));
        say('reminders.removedAll');
        return;
      }
      const result = await setReminders(list);
      say(result === 'set' ? 'reminders.setAll' : result === 'denied' ? 'reminders.denied' : 'reminders.past');
    },
    [reminders, say],
  );

  return { reminders, toggle, toggleAll };
}
