// The learner's settings in the event log (docs/decisions.md#release), so backups and later sync
// carry them: a snapshot is written when one of them changes, and the latest snapshot wins. Pure;
// SettingsSync runs it.

import type { AppEvent, SettingsSnapshot } from '@/engine/events';
import { parseTimestamp, type Timestamp } from '@/engine/time';
import { sanitizePreferences, type Preferences } from '@/storage/preferences';

/** The settings that follow the learner; the rest (the look, sizes, the Mushaf) stay on the device. */
const SYNCED = [
  'wird',
  'portion',
  'reviewCycleDays',
  'pledgedAt',
  'numerals',
  'calendar',
  'reminderTime',
  'encouragementPerDay',
  'streakGuard',
  'heartStyle',
] as const satisfies readonly (keyof Preferences)[];

type Synced = Pick<Preferences, (typeof SYNCED)[number]>;

const syncedOf = (preferences: Preferences): Synced =>
  Object.fromEntries(SYNCED.map((key) => [key, preferences[key]])) as Synced;

/** A snapshot of the settings that follow the learner. */
export function snapshotEvent(
  preferences: Preferences,
  id: string,
  recordedAt: Timestamp,
): SettingsSnapshot {
  return { type: 'settings.snapshot', id, v: 1, recordedAt, settings: syncedOf(preferences) };
}

/** `preferences` with a snapshot's settings applied, each checked; the rest as they were. */
export function withSnapshot(preferences: Preferences, snapshot: SettingsSnapshot): Preferences {
  const known = Object.fromEntries(
    SYNCED.filter((key) => key in snapshot.settings).map((key) => [key, snapshot.settings[key]]),
  );
  return sanitizePreferences({ ...preferences, ...known });
}

const time = (event: SettingsSnapshot) => parseTimestamp(event.recordedAt);
const newer = (a: SettingsSnapshot, b: SettingsSnapshot) =>
  time(a) > time(b) || (time(a) === time(b) && a.id > b.id);

/** Whether two sets of preferences agree on every setting that follows the learner. */
export const sameSettings = (a: Preferences, b: Preferences) =>
  JSON.stringify(syncedOf(a)) === JSON.stringify(syncedOf(b));

/**
 * What to do about the settings, given the log, the settings on the phone, the snapshot they last
 * matched (`appliedId`: written here or applied from elsewhere) and whether the learner just
 * changed one: apply a newer snapshot from elsewhere (a restored backup, later sync), write a new
 * one, or nothing. A phone writes none until the learner changes a setting after onboarding, so a
 * backup restored on a new phone brings its settings with it.
 */
export function reconcileSettings(input: {
  readonly events: readonly AppEvent[];
  readonly preferences: Preferences;
  readonly appliedId: string | null;
  readonly changed: boolean;
}): { readonly apply: SettingsSnapshot } | { readonly write: true } | null {
  const { events, preferences, appliedId, changed } = input;
  let latest: SettingsSnapshot | null = null;
  let applied: SettingsSnapshot | null = null;
  for (const event of events) {
    if (event.type !== 'settings.snapshot') continue;
    if (!latest || newer(event, latest)) latest = event;
    if (event.id === appliedId) applied = event;
  }
  if (latest && latest !== applied && (!applied || newer(latest, applied)))
    return { apply: latest };
  if (!preferences.onboarded || (!applied && !changed)) return null;
  if (applied && sameSettings(preferences, withSnapshot(preferences, applied))) return null;
  return { write: true };
}
