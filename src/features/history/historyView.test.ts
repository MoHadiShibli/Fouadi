import { describe, expect, it } from 'vitest';

import type { AppEvent } from '@/engine/events';
import { review as legacyReview } from '@/engine/fixtures';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { DAY_MS, HOUR_MS, localTimestamp } from '@/engine/time';
import { createReadingReviewEvent, createSessionReviewEvent } from '@/state/reviewEvent';

import { historyDays } from './historyView';

const NOON = new Date(2026, 9, 19, 12).getTime();

let counter = 0;
function sitting(events: AppEvent[], msBefore: number, mistakes = 0, extra = {}) {
  const at = localTimestamp(new Date(NOON - msBefore));
  events.push(
    createSessionReviewEvent(
      {
        id: `history-${(counter += 1)}`,
        recitedAt: at,
        recordedAt: at,
        passages: [
          { start: '1:1', end: '1:7', recitations: 2 },
          { start: '2:1', end: '2:5', recitations: 1 },
        ],
        mistakes: [
          { surah: 1, count: mistakes },
          { surah: 2, count: 1 },
        ],
        ...extra,
      },
      events,
    ),
  );
}

const daysOf = (events: AppEvent[]) => historyDays(replay(events, DEFAULT_MODEL).reviews, NOON);

describe('history', () => {
  it('is empty before anything is logged', () => {
    expect(daysOf([])).toEqual([]);
  });

  it('groups sittings by local day, newest first in both', () => {
    const events: AppEvent[] = [];
    sitting(events, 5 * DAY_MS);
    sitting(events, 2 * HOUR_MS);
    sitting(events, 1 * HOUR_MS);
    sitting(events, 1 * DAY_MS);
    const days = daysOf(events);
    expect(days.map((day) => day.daysAgo)).toEqual([0, 1, 5]);
    expect(days[0]!.items).toHaveLength(2);
    expect(days[0]!.items[0]!.at).toBeGreaterThan(days[0]!.items[1]!.at);
  });

  it('counts a day from local midnight, not twenty-four hours back', () => {
    const events: AppEvent[] = [];
    sitting(events, 13 * HOUR_MS); // 23:00 the night before
    sitting(events, 11 * HOUR_MS); // 01:00 today
    expect(daysOf(events).map((day) => day.daysAgo)).toEqual([0, 1]);
  });

  it('totals the mistakes across surahs and keeps each passage’s recitations', () => {
    const events: AppEvent[] = [];
    sitting(events, HOUR_MS, 4, { durationMinutes: 15, timePrecision: 'hour' });
    const [item] = daysOf(events)[0]!.items;
    expect(item).toMatchObject({
      mistakes: 5,
      recitations: [2, 1],
      durationMinutes: 15,
      toTheHour: true,
      editable: true,
    });
    expect(item!.passages).toHaveLength(2);
  });

  it('lists old first-attempt logs but leaves them uneditable', () => {
    const [day] = daysOf([legacyReview({ day: 0, range: { start: '1:1', end: '1:7' } })]);
    expect(day!.items[0]!.editable).toBe(false);
  });
});

describe('readings in history', () => {
  it('are listed as readings, editable, with no mistakes', () => {
    const at = localTimestamp(new Date(NOON - HOUR_MS));
    const events: AppEvent[] = [
      createReadingReviewEvent({
        id: 'read',
        recitedAt: at,
        recordedAt: at,
        passages: [{ start: '67:1', end: '67:30', recitations: 2 }],
      }),
    ];
    const [item] = daysOf(events)[0]!.items;
    expect(item).toMatchObject({ reading: true, editable: true, mistakes: 0, recitations: [2] });
  });
});

describe('reading the Mushaf noticed', () => {
  const mulk = { from: 5241, to: 5270 };
  const noticed = (msBefore: number) => ({
    startedAt: NOON - msBefore,
    endedAt: NOON - msBefore + 600_000,
    spans: [mulk],
    minutes: 10,
  });

  it('shows among the logs, newest first, read-only', () => {
    const events: AppEvent[] = [];
    sitting(events, 3 * HOUR_MS);
    const days = historyDays(replay(events, DEFAULT_MODEL).reviews, NOON, [noticed(HOUR_MS)]);
    const [first, second] = days[0]!.items;
    expect(first).toMatchObject({ detected: true, editable: false, reading: true, mistakes: 0 });
    expect(first!.durationMinutes).toBe(10);
    expect(second!.detected).toBe(false);
  });

  it('gives way to a reading of the same pages logged after it began', () => {
    const at = localTimestamp(new Date(NOON - HOUR_MS / 2));
    const events: AppEvent[] = [
      createReadingReviewEvent({
        id: 'read-it',
        recitedAt: at,
        recordedAt: at,
        passages: [{ start: '67:1', end: '67:30', recitations: 1 }],
      }),
    ];
    const days = historyDays(replay(events, DEFAULT_MODEL).reviews, NOON, [noticed(HOUR_MS)]);
    expect(days[0]!.items.map((item) => item.detected)).toEqual([false]);
  });
});
