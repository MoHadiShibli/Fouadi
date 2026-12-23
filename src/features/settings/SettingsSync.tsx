// Inside the storage gate, once history is loaded: keeps the learner's settings in the event log
// (state/settingsSnapshot), so backups and later sync carry them. At launch, and whenever the log
// changes (a restored backup), a newer snapshot is applied; a change to one of those settings is
// saved as a snapshot a moment later.

import { uuid } from 'expo';
import { useEffect } from 'react';

import { validateEvent } from '@/engine/events';
import { localTimestamp } from '@/engine/time';
import { syncRestored } from '@/features/reminders/sync';
import { appStore } from '@/state/deviceStore';
import { preferencesStore } from '@/state/preferencesStore';
import {
  reconcileSettings,
  sameSettings,
  snapshotEvent,
  withSnapshot,
} from '@/state/settingsSnapshot';
import { loadSettingsSnapshotId, saveSettingsSnapshotId } from '@/storage/device';

/** How long after a change its snapshot is written: turning a wheel through values writes one. */
const SETTLE_MS = 1500;

function settle(changed: boolean): void {
  const { preferences, update } = preferencesStore.getState();
  const action = reconcileSettings({
    events: appStore.getState().events,
    preferences,
    appliedId: loadSettingsSnapshotId(),
    changed,
  });
  if (!action) return;
  if ('apply' in action) {
    saveSettingsSnapshotId(action.apply.id);
    update(withSnapshot(preferences, action.apply));
    return;
  }
  const event = validateEvent(snapshotEvent(preferences, uuid.v4(), localTimestamp()));
  void appStore
    .getState()
    .append([event])
    .then(() => saveSettingsSnapshotId(event.id))
    .catch(() => undefined);
}

export function SettingsSync() {
  useEffect(() => {
    settle(false);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const offPreferences = preferencesStore.subscribe((state, previous) => {
      if (sameSettings(state.preferences, previous.preferences)) return;
      clearTimeout(timer);
      timer = setTimeout(() => settle(true), SETTLE_MS);
    });
    const offEvents = appStore.subscribe((state, previous) => {
      if (state.events === previous.events) return;
      const before = preferencesStore.getState().preferences;
      settle(false);
      // A backup brought settings: the reminders they turn on begin now.
      if (preferencesStore.getState().preferences !== before) void syncRestored(before);
    });
    return () => {
      clearTimeout(timer);
      offPreferences();
      offEvents();
    };
  }, []);
  return null;
}
