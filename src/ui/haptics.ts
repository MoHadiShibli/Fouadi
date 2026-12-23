// Touch feedback: a small vibration for a step, a choice, a save, a warning.
// Off when the learner has turned it off in Settings, and silent when the
// device cannot vibrate: feedback is never worth an error.

import * as Haptics from 'expo-haptics';

import { preferencesStore } from '@/state/preferencesStore';

function run(feedback: () => Promise<void>): void {
  if (!preferencesStore.getState().preferences.haptics) return;
  void feedback().catch(() => undefined);
}

export const haptic = {
  /** A value stepped or a choice changed: the lightest tick. */
  tick: () => run(() => Haptics.selectionAsync()),
  /** Something was picked or put down. */
  light: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Something deliberate: a press and hold took hold. */
  medium: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** A save went through. */
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** About to do something that cannot be undone. */
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
} as const;
