// Inside the storage gate, once history is loaded: plans the encouragement and the
// streak guard at launch, plans the guard again after each save while it is on, and
// follows a tapped notification to the route it carries, if it is one the app sends
// (./notices). With no reminder on, the notifications library is never loaded.

import { router } from 'expo-router';
import { useEffect } from 'react';

import { appStore } from '@/state/deviceStore';
import { usePreferences } from '@/state/preferencesStore';

import { routeOf } from './notices';
import { notifications } from './reminders';
import { syncAtLaunch, syncStreakGuard } from './sync';

export function RemindersSync() {
  const { streakGuard, encouragementPerDay, reminderTime } = usePreferences();
  const on = reminderTime !== null || encouragementPerDay > 0 || streakGuard;

  useEffect(() => {
    if (!on) return;
    void syncAtLaunch();
    const N = notifications();
    const follow = (response: { notification: { request: { content: { data?: unknown } } } }) => {
      const route = routeOf(response.notification.request.content.data);
      // Cleared, so a restart (a change of language) does not open it again.
      N.clearLastNotificationResponse();
      if (route) router.push(route as never);
    };
    const last = N.getLastNotificationResponse();
    if (last) follow(last);
    const subscription = N.addNotificationResponseReceivedListener(follow);
    return () => subscription.remove();
  }, [on]);

  useEffect(() => {
    if (!streakGuard) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = appStore.subscribe((state, previous) => {
      if (state.replay === previous.replay) return;
      clearTimeout(timer);
      timer = setTimeout(() => void syncStreakGuard().catch(() => undefined), 1000);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [streakGuard]);

  return null;
}
