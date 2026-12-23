import { describe, expect, it } from 'vitest';

import type { AppEvent } from '@/engine/events';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { localTimestamp } from '@/engine/time';
import { createReadingReviewEvent, createSessionReviewEvent } from '@/state/reviewEvent';

import { editChanges, mistakesOf, passagesOf, type EditedSitting } from './editChanges';

const NOON = new Date(2026, 9, 19, 12).getTime();
const at = localTimestamp(new Date(NOON));

const logged: AppEvent = createSessionReviewEvent(
  {
    id: 'sitting',
    recitedAt: at,
    recordedAt: at,
    passages: [
      { start: '1:1', end: '1:7', recitations: 2 },
      { start: '2:1', end: '2:5', recitations: 1 },
    ],
    mistakes: [
      { surah: 1, count: 3 },
      { surah: 2, count: 0 },
    ],
    durationMinutes: 20,
  },
  [],
);
const original = replay([logged], DEFAULT_MODEL).reviews[0]!;

/** The sitting exactly as logged, for edits to start from. */
const unchanged = (): EditedSitting => ({
  passages: passagesOf(original),
  mistakes: mistakesOf(original),
  time: null,
  toTheHour: true,
  durationMinutes: 20,
});

describe('reading a sitting back into the sheet', () => {
  it('gives its passages their recitation counts and each surah its mistakes', () => {
    expect(passagesOf(original).map((passage) => passage.recitations)).toEqual([2, 1]);
    expect(mistakesOf(original)).toEqual({ 1: 3, 2: 0 });
  });
});

describe('what an edit changes', () => {
  it('is nothing when the sitting is as it was', () => {
    expect(editChanges(original, unchanged())).toBeNull();
  });

  it('brings passages and mistakes together when either changes', () => {
    const changes = editChanges(original, { ...unchanged(), mistakes: { 1: 1, 2: 0 } })!;
    expect(Object.keys(changes).sort()).toEqual(['mistakes', 'passages']);
    expect(changes.mistakes).toEqual([
      { surah: 1, count: 1 },
      { surah: 2, count: 0 },
    ]);
    const counted = passagesOf(original).map((passage) => ({ ...passage, recitations: 5 }));
    expect(editChanges(original, { ...unchanged(), passages: counted })!.passages).toEqual([
      { start: '1:1', end: '1:7', recitations: 5 },
      { start: '2:1', end: '2:5', recitations: 5 },
    ]);
  });

  it('sets a picked time to the hour, or back to exact when it is "now"', () => {
    const picked = editChanges(original, { ...unchanged(), time: NOON - 86_400_000 })!;
    expect(picked).toEqual({
      recitedAt: localTimestamp(new Date(NOON - 86_400_000)),
      timePrecision: 'hour',
    });
    expect(editChanges(original, { ...unchanged(), time: NOON, toTheHour: false })).toEqual({
      recitedAt: at,
      timePrecision: null,
    });
  });

  it('sets or clears the length', () => {
    expect(editChanges(original, { ...unchanged(), durationMinutes: 45 })).toEqual({
      durationMinutes: 45,
    });
    expect(editChanges(original, { ...unchanged(), durationMinutes: null })).toEqual({
      durationMinutes: null,
    });
  });

  it('is valid for replay to apply, whatever combination changed', () => {
    const changes = editChanges(original, {
      passages: passagesOf(original).slice(0, 1),
      mistakes: { 1: 0 },
      time: NOON - 3_600_000,
      toTheHour: true,
      durationMinutes: null,
    })!;
    const edit: AppEvent = {
      type: 'review.edited',
      id: 'fix',
      v: 1,
      recordedAt: localTimestamp(new Date(NOON + 60_000)),
      targetId: 'sitting',
      changes,
    };
    const [fixed] = replay([logged, edit], DEFAULT_MODEL).reviews;
    expect(fixed).toMatchObject({ timePrecision: 'hour', durationMinutes: null, edited: true });
    expect(fixed!.passages).toHaveLength(1);
    expect(fixed!.recitedAt).toBe(NOON - 3_600_000);
  });
});

describe('editing a reading', () => {
  const read = replay(
    [
      createReadingReviewEvent({
        id: 'read',
        recitedAt: at,
        recordedAt: at,
        passages: [{ start: '67:1', end: '67:30', recitations: 1 }],
      }),
    ],
    DEFAULT_MODEL,
  ).reviews[0]!;

  it('changes the passages read, with no mistakes to go with them', () => {
    const changes = editChanges(read, {
      passages: [{ ...passagesOf(read)[0]!, recitations: 3 }],
      mistakes: {},
      time: null,
      toTheHour: true,
      durationMinutes: null,
    });
    expect(changes).toEqual({ passages: [{ start: '67:1', end: '67:30', recitations: 3 }] });
  });

  it('writes nothing when nothing changed', () => {
    expect(
      editChanges(read, {
        passages: passagesOf(read),
        mistakes: {},
        time: null,
        toTheHour: true,
        durationMinutes: null,
      }),
    ).toBeNull();
  });
});
