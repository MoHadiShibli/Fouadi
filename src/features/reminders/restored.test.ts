// Settings restored from a backup bring their reminders with them, onto a phone that may be new: its
// permission is asked for then, and refused, they show as off.

import { createRequire } from 'node:module';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Preferences } from '@/storage/preferences';

vi.mock('react-native', () => ({ Appearance: { setColorScheme: () => undefined } }));
vi.mock('expo-sqlite/kv-store', () => ({
  default: { getItemSync: () => null, setItemSync: () => undefined },
}));
vi.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => null }));
vi.mock('@/state/contentStore', () => ({
  openContent: async () => {
    throw new Error('no database here');
  },
}));
vi.mock('@/i18n', () => ({
  default: { t: (key: string) => key },
  appLanguage: () => 'ar',
  formatAppNumber: String,
  setNumerals: () => undefined,
}));

/** The phone: whether it allows notifications, whether it was asked, what it has scheduled. */
const phone = { granted: false, answer: true, asked: 0, scheduled: new Map<string, unknown>() };

// The library is required when first needed (./reminders), so it is replaced where Node keeps it.
const nodeRequire = createRequire(import.meta.url);
const library = nodeRequire.resolve('expo-notifications');
nodeRequire.cache[library] = {
  id: library,
  filename: library,
  loaded: true,
  exports: {
    AndroidImportance: {},
    SchedulableTriggerInputTypes: {},
    getPermissionsAsync: async () => ({ granted: phone.granted, canAskAgain: true }),
    requestPermissionsAsync: async () => {
      phone.asked += 1;
      phone.granted = phone.answer;
      return { granted: phone.granted };
    },
    setNotificationChannelAsync: async () => null,
    getAllScheduledNotificationsAsync: async () =>
      [...phone.scheduled].map(([identifier, content]) => ({ identifier, content })),
    scheduleNotificationAsync: async (request: { identifier: string; content: unknown }) => {
      phone.scheduled.set(request.identifier, request.content);
    },
    cancelScheduledNotificationAsync: async (id: string) => {
      phone.scheduled.delete(id);
    },
  },
} as unknown as NodeModule;

const { preferencesStore } = await import('@/state/preferencesStore');
const { DEFAULT_PREFERENCES } = await import('@/storage/preferences');
const { syncAtLaunch, syncRestored } = await import('./sync');

const off = { ...DEFAULT_PREFERENCES, onboarded: true };
const on = { ...off, reminderTime: 20 * 60, encouragementPerDay: 2, streakGuard: true };
const now = () => preferencesStore.getState().preferences;

/** What an import does: the settings are applied, and the app's launch check runs beside them. */
async function restore(settings: Preferences, before: Preferences = off) {
  preferencesStore.getState().update(settings);
  await Promise.all([syncRestored(before), syncAtLaunch()]);
}

describe('reminders restored from a backup', () => {
  beforeEach(() => {
    Object.assign(phone, { granted: false, answer: true, asked: 0, scheduled: new Map() });
    preferencesStore.getState().update(off);
  });

  it('asks a new phone once, and stays on', async () => {
    await restore(on);
    expect(phone.asked).toBe(1);
    expect(now()).toMatchObject({
      reminderTime: 20 * 60,
      encouragementPerDay: 2,
      streakGuard: true,
    });
    expect(phone.scheduled.has('daily-reminder')).toBe(true);
  });

  it('shows as off when refused', async () => {
    phone.answer = false;
    await restore(on);
    expect(phone.asked).toBe(1);
    expect(now()).toMatchObject({ reminderTime: null, encouragementPerDay: 0, streakGuard: false });
    expect(phone.scheduled.size).toBe(0);
  });

  it('asks nothing when the backup has no reminder on', async () => {
    await restore(off);
    expect(phone.asked).toBe(0);
  });

  it('stops the reminders a backup turns off', async () => {
    await restore(on);
    await restore(off, on);
    expect([...phone.scheduled.keys()]).toEqual([]);
  });
});
