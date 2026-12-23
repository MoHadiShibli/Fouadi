// The daily reminder: one repeating local notification at the time the learner
// chose, with fixed words (a count of what is due would be stale by the time it
// came). Nothing leaves the device. Permission is asked for when the learner
// turns it on, or restores a backup that has it on, never before. The library is
// loaded when it is first needed, so the app does not start it for someone who
// never sets a reminder.

import i18n from '@/i18n';
import { preferencesStore } from '@/state/preferencesStore';

const CHANNEL_ID = 'daily-reminder';
const REMINDER_ID = 'daily-reminder';

export type ReminderResult = 'scheduled' | 'denied';

// Required when first needed, not at the top of the file, so the module only starts when a
// reminder is set. Not a dynamic `import()`: in development that is a separate bundle built on
// first use, which left the switch unanswered for minutes on the emulator.
export const notifications = (): typeof import('expo-notifications') =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('expo-notifications');

/** Changes to any of the app's notifications run one after another, so none cross over. */
let queue: Promise<unknown> = Promise.resolve();
export function inOrder<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
}

/** Whether notifications may be shown; asks if it never has and `ask` is set. */
export async function allowed(ask: boolean): Promise<boolean> {
  const { getPermissionsAsync, requestPermissionsAsync } = notifications();
  const current = await getPermissionsAsync();
  if (current.granted) return true;
  if (!ask || !current.canAskAgain) return false;
  return (await requestPermissionsAsync()).granted;
}

/** Sets the reminder for `minutes` after midnight each day, replacing any earlier one. */
export function scheduleReminder(minutes: number, ask: boolean): Promise<ReminderResult> {
  return inOrder(() => schedule(minutes, ask));
}

async function schedule(minutes: number, ask: boolean): Promise<ReminderResult> {
  if (!(await allowed(ask))) return 'denied';
  const {
    AndroidImportance,
    SchedulableTriggerInputTypes,
    cancelScheduledNotificationAsync,
    scheduleNotificationAsync,
    setNotificationChannelAsync,
  } = notifications();
  await setNotificationChannelAsync(CHANNEL_ID, {
    name: i18n.t('reminder.channel'),
    importance: AndroidImportance.DEFAULT,
  });
  await cancelScheduledNotificationAsync(REMINDER_ID);
  await scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: i18n.t('app.name'), body: i18n.t('reminder.body') },
    trigger: {
      type: SchedulableTriggerInputTypes.DAILY,
      hour: Math.floor(minutes / 60),
      minute: minutes % 60,
      channelId: CHANNEL_ID,
    },
  });
  return 'scheduled';
}

export function cancelReminder(): Promise<void> {
  return inOrder(async () => {
    const { cancelScheduledNotificationAsync } = notifications();
    await cancelScheduledNotificationAsync(REMINDER_ID);
  });
}

/**
 * At launch: sets the reminder again, so its words follow the interface language,
 * and notes if the learner has since taken the permission away (then it is off,
 * as far as they can tell, so the setting says so).
 */
export async function syncReminder(): Promise<void> {
  const { reminderTime } = preferencesStore.getState().preferences;
  if (reminderTime === null) return;
  try {
    if ((await scheduleReminder(reminderTime, false)) === 'denied') {
      preferencesStore.getState().update({ reminderTime: null });
    }
  } catch {
    // The reminder is a convenience: a failure here must never stop the app.
  }
}
