// The learner's settings travel in the event log as snapshots: the wird plan and portion, the
// review cycle, the pledge, numerals, the calendar, the reminders and the heart's crown. The latest
// snapshot wins; everything else stays on the device.

import { describe, expect, it } from 'vitest';

import { EventError, isFutureEvent, validateEvent, type AppEvent } from '@/engine/events';
import { at } from '@/engine/fixtures';
import { DEFAULT_PREFERENCES, type Preferences } from '@/storage/preferences';

import { reconcileSettings, sameSettings, snapshotEvent, withSnapshot } from './settingsSnapshot';

const onboarded: Preferences = { ...DEFAULT_PREFERENCES, onboarded: true };
const mine: Preferences = {
  ...onboarded,
  reviewCycleDays: 45,
  numerals: 'latn',
  calendar: 'gregorian',
  reminderTime: 20 * 60,
  streakGuard: true,
  heartStyle: 'rose',
  theme: 'stone',
  textSize: 32,
};

describe('settings snapshots', () => {
  it('validates a snapshot, and refuses one without settings', () => {
    const event = snapshotEvent(mine, 's1', at(0));
    expect(validateEvent(event)).toEqual(event);
    expect(isFutureEvent(event)).toBe(false);
    for (const settings of [null, [], 'wird', { huge: 'x'.repeat(20_000) }]) {
      expect(() => validateEvent({ ...event, settings })).toThrow(EventError);
    }
  });

  it('carries only the settings that follow the learner', () => {
    const { settings } = snapshotEvent(mine, 's1', at(0));
    expect(Object.keys(settings).sort()).toEqual(
      [
        'calendar',
        'encouragementPerDay',
        'heartStyle',
        'numerals',
        'pledgedAt',
        'portion',
        'reminderTime',
        'reviewCycleDays',
        'streakGuard',
        'wird',
      ].sort(),
    );
  });

  it('counts a change only to the settings that follow the learner', () => {
    expect(sameSettings(mine, { ...mine, theme: 'wood', textSize: 18, lite: true })).toBe(true);
    expect(sameSettings(mine, { ...mine, reviewCycleDays: 46 })).toBe(false);
  });

  it('applies those settings and leaves the look, sizes and the Mushaf as they are', () => {
    const phone: Preferences = { ...onboarded, theme: 'wood', textSize: 20 };
    const applied = withSnapshot(phone, snapshotEvent(mine, 's1', at(0)));
    expect(applied).toEqual({
      ...phone,
      reviewCycleDays: 45,
      numerals: 'latn',
      calendar: 'gregorian',
      reminderTime: 20 * 60,
      streakGuard: true,
      heartStyle: 'rose',
    });
  });
});

describe('reconcileSettings', () => {
  const run = (
    events: readonly AppEvent[],
    preferences: Preferences,
    appliedId: string | null,
    changed = false,
  ) => reconcileSettings({ events, preferences, appliedId, changed });

  it('does nothing on a new phone before the learner changes anything', () => {
    expect(run([], onboarded, null)).toBeNull();
  });

  it('applies a snapshot the phone has not seen: a backup restored on a new phone', () => {
    const restored = snapshotEvent(mine, 'old-phone', at(0));
    expect(run([restored], onboarded, null)).toEqual({ apply: restored });
  });

  it('lets the latest snapshot win', () => {
    const older = snapshotEvent(mine, 'a', at(1));
    const newer = snapshotEvent({ ...mine, reviewCycleDays: 60 }, 'b', at(2));
    expect(run([older, newer], mine, 'a')).toEqual({ apply: newer });
    expect(run([newer, older], { ...mine, reviewCycleDays: 60 }, 'b')).toBeNull();
  });

  it('writes a snapshot when the learner first changes a setting after onboarding', () => {
    expect(run([], mine, null, true)).toEqual({ write: true });
    expect(run([], { ...mine, onboarded: false }, null, true)).toBeNull();
  });

  it('writes a snapshot for a change the last one missed (the app closed before it was saved)', () => {
    const last = snapshotEvent(mine, 'a', at(1));
    expect(run([last], { ...mine, reviewCycleDays: 90 }, 'a')).toEqual({ write: true });
    expect(run([last], mine, 'a')).toBeNull();
  });

  it('ignores a change to a setting that stays on the device', () => {
    const last = snapshotEvent(mine, 'a', at(1));
    expect(run([last], { ...mine, theme: 'wood' }, 'a', true)).toBeNull();
  });
});
