// Device-backed storage: the SQLite event log and key-value preferences.

import { openDatabaseAsync } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';

import {
  EMPTY,
  restored,
  sanitizeSittings,
  sanitizeTracker,
  type Finished,
  type Tracker,
} from '@/features/mushaf/readingTracker';
import { isOrdinal } from '@/quran/reference';

import { openEventStore, type EventStore } from './eventStore';
import { sanitizePreferences, type Preferences } from './preferences';

const DATABASE_NAME = 'fouadi.db';
const PREFERENCES_KEY = 'fouadi.preferences.v1';
/** Where the Mushaf was left open: an ayah's ordinal (see features/mushaf/place.ts). */
const MUSHAF_PLACE_KEY = 'fouadi.mushaf-place.v1';
/** Places the reader jumped away from, latest first: ayah ordinals. */
const MUSHAF_RECENT_KEY = 'fouadi.mushaf-recent.v1';
/** The sitting being read in the Mushaf, and the reading log it offers. */
const READING_SITTING_KEY = 'fouadi.reading-sitting.v1';
const READ_SITTINGS_KEY = 'fouadi.read-sittings.v1';
/** How much of each flower crown the learner last saw: pieces grown, and in flower, by style. */
const CROWN_SEEN_KEY = 'fouadi.crown-seen.v2';
/** The settings snapshot the settings last matched, written or applied (state/settingsSnapshot). */
const SETTINGS_SNAPSHOT_KEY = 'fouadi.settings-snapshot.v1';
/** What each Activity panel was last set to (its period, its unit), by the panel's own key. */
const ACTIVITY_VIEW_KEY = 'fouadi.activity-view.v1';

export async function openDeviceEventStore(): Promise<EventStore> {
  const database = await openDatabaseAsync(DATABASE_NAME);
  await database.execAsync('PRAGMA journal_mode = WAL;');
  return openEventStore(database);
}

export function loadPreferences(): Preferences {
  const stored = Storage.getItemSync(PREFERENCES_KEY);
  if (!stored) return sanitizePreferences(null);
  try {
    return sanitizePreferences(JSON.parse(stored));
  } catch {
    return sanitizePreferences(null);
  }
}

export function savePreferences(preferences: Preferences): void {
  Storage.setItemSync(PREFERENCES_KEY, JSON.stringify(preferences));
}

export function loadSettingsSnapshotId(): string | null {
  return Storage.getItemSync(SETTINGS_SNAPSHOT_KEY);
}

export function saveSettingsSnapshotId(id: string): void {
  Storage.setItemSync(SETTINGS_SNAPSHOT_KEY, id);
}

export interface CrownSeen {
  readonly grown: number;
  readonly open: number;
}

function crownsSeen(): Record<string, unknown> {
  try {
    const stored = JSON.parse(Storage.getItemSync(CROWN_SEEN_KEY) ?? '{}') as unknown;
    return stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** How much of a style's crown was last seen; null before it ever was. */
export function loadCrownSeen(style: string): CrownSeen | null {
  const seen = crownsSeen()[style];
  if (seen && typeof seen === 'object') {
    const { grown, open } = seen as Record<string, unknown>;
    if (Number.isInteger(grown) && Number.isInteger(open))
      return { grown: grown as number, open: open as number };
  }
  return null;
}

export function saveCrownSeen(style: string, seen: CrownSeen): void {
  Storage.setItemSync(CROWN_SEEN_KEY, JSON.stringify({ ...crownsSeen(), [style]: seen }));
}

function activityView(): Record<string, unknown> {
  try {
    const stored = JSON.parse(Storage.getItemSync(ACTIVITY_VIEW_KEY) ?? '{}') as unknown;
    return stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** What an Activity panel's `key` was last set to, if it is one of `allowed`. */
export function loadActivityChoice<T extends string>(key: string, allowed: readonly T[]): T | null {
  const stored = activityView()[key];
  return allowed.includes(stored as T) ? (stored as T) : null;
}

export function saveActivityChoice(key: string, value: string): void {
  Storage.setItemSync(ACTIVITY_VIEW_KEY, JSON.stringify({ ...activityView(), [key]: value }));
}

/** The ayah the Mushaf was left open at; al-Fatihah's first before it was ever opened. */
export function loadMushafPlace(): number {
  const stored = Number(Storage.getItemSync(MUSHAF_PLACE_KEY));
  return Number.isInteger(stored) && isOrdinal(stored) ? stored : 0;
}

export function saveMushafPlace(ordinal: number): void {
  Storage.setItemSync(MUSHAF_PLACE_KEY, String(ordinal));
}

/** The places the reader left by jumping elsewhere, latest first. */
export function loadMushafRecent(): number[] {
  try {
    const stored: unknown = JSON.parse(Storage.getItemSync(MUSHAF_RECENT_KEY) ?? '[]');
    return Array.isArray(stored)
      ? stored.filter((value): value is number => typeof value === 'number' && isOrdinal(value))
      : [];
  } catch {
    return [];
  }
}

export function saveMushafRecent(ordinals: readonly number[]): void {
  Storage.setItemSync(MUSHAF_RECENT_KEY, JSON.stringify(ordinals));
}

/** What was being read in the Mushaf, kept so a closed app still offers its log. */
export function loadReadingSitting(): Tracker {
  try {
    return restored(
      sanitizeTracker(JSON.parse(Storage.getItemSync(READING_SITTING_KEY) ?? 'null')),
    );
  } catch {
    return EMPTY;
  }
}

export function saveReadingSitting(tracker: Tracker): void {
  Storage.setItemSync(READING_SITTING_KEY, JSON.stringify(tracker));
}

/**
 * Every sitting read in the Mushaf, logged or not, as kept on the device before it is copied into
 * the event log (state/readingSitting); the log is what the app reads. Kept until the copy is
 * verified on the phone.
 */
export function loadReadSittings(): Finished[] {
  try {
    return sanitizeSittings(JSON.parse(Storage.getItemSync(READ_SITTINGS_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

export function saveReadSittings(sittings: readonly Finished[]): void {
  Storage.setItemSync(READ_SITTINGS_KEY, JSON.stringify(sittings));
}
