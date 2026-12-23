import { describe, expect, it } from 'vitest';

import type { AppEvent } from '@/engine/events';
import { coverage } from '@/engine/fixtures';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { HOUR_MS, localTimestamp } from '@/engine/time';
import { spanPages } from '@/quran/divisions';
import { rangeOf, spanOf, surahParts, type AyahRange } from '@/quran/ranges';
import { createReadingReviewEvent, createSessionReviewEvent } from '@/state/reviewEvent';
import { DEFAULT_PREFERENCES, type Preferences } from '@/storage/preferences';

import { freshSittings, reached, wirdByDay, wirdProgress, type DayWird } from './wird';

const MULK = { start: '67:1', end: '67:30' } as const;
const NABA = { start: '78:1', end: '78:40' } as const;

/** Local noon on 10 Jan 2026: the same calendar day wherever the tests run. */
const NOON = new Date(2026, 0, 10, 12).getTime();
const at = (hours: number) => localTimestamp(new Date(NOON - hours * HOUR_MS));

let counter = 0;
function sitting(events: AppEvent[], hours: number, ...passages: AyahRange[]) {
  events.push(
    createSessionReviewEvent(
      {
        id: `wird-${(counter += 1)}`,
        recitedAt: at(hours),
        recordedAt: at(hours),
        passages: passages.map((passage) => ({ ...passage, recitations: 1 })),
        mistakes: surahParts(passages.map(spanOf)).map(({ surahId }) => ({
          surah: surahId,
          count: 0,
        })),
      },
      events,
    ),
  );
}

function looking(events: AppEvent[], hours: number, passage: AyahRange) {
  events.push(
    createReadingReviewEvent({
      id: `wird-${(counter += 1)}`,
      recitedAt: at(hours),
      recordedAt: at(hours),
      passages: [{ ...passage, recitations: 1 }],
    }),
  );
}

const progress = (events: AppEvent[], day: DayWird) =>
  wirdProgress(events, replay(events, DEFAULT_MODEL), NOON, day);

describe('each past day’s wird', () => {
  const apart: Preferences = {
    ...DEFAULT_PREFERENCES,
    wird: { ...DEFAULT_PREFERENCES.wird, apart: true },
  };

  it('measures each day with recitation against the wird as it is set now; reading is left out', () => {
    const events: AppEvent[] = [];
    sitting(events, 50, MULK); // two days ago
    looking(events, 3, NABA); // today, by looking: not part of the wird
    const days = wirdByDay(events, replay(events, DEFAULT_MODEL), NOON, DEFAULT_PREFERENCES, 7);
    expect([...days.keys()].sort()).toEqual([2]);
    expect(days.get(2)).toEqual({
      total: { done: expect.closeTo(spanPages(spanOf(MULK)), 6), budget: 2, unit: 'page' },
    });
  });

  it('splits a day by what was held when it began, and leaves out older days', () => {
    const events: AppEvent[] = [];
    sitting(events, 200, NABA); // eight days ago: outside a week
    sitting(events, 50, MULK); // al-Mulk is new on its day
    sitting(events, 3, MULK); // and held today
    const days = wirdByDay(events, replay(events, DEFAULT_MODEL), NOON, apart, 7);
    expect([...days.keys()].sort()).toEqual([0, 2]);
    expect(days.get(2)).toEqual({
      memorize: { done: 30, budget: 5, unit: 'ayah' },
      review: { done: 0, budget: 2, unit: 'page' },
    });
    expect(days.get(0)).toEqual({
      memorize: { done: 0, budget: 5, unit: 'ayah' },
      review: { done: expect.closeTo(spanPages(spanOf(MULK)), 6), budget: 2, unit: 'page' },
    });
    expect(reached(days.get(2)!)).toBe(false);
    expect(reached(days.get(0)!)).toBe(false);
    expect(reached({ total: { done: 2, budget: 2, unit: 'page' } })).toBe(true);
    expect(reached({ memorize: null, review: { done: 3, budget: 2, unit: 'page' } })).toBe(true);
  });

  it('tags a sitting from memory that recited ayat not yet held as new memorization', () => {
    const events: AppEvent[] = [];
    sitting(events, 50, MULK);
    sitting(events, 3, MULK);
    looking(events, 2, NABA);
    const { reviews } = replay(events, DEFAULT_MODEL);
    const fresh = freshSittings(events, reviews);
    expect(reviews.filter((review) => fresh.has(review.id)).map((r) => r.recitedAt)).toEqual([
      reviews[0]!.recitedAt,
    ]);
  });
});

const PAGES = { unit: 'page', amount: 2 } as const;
const AYAT = { unit: 'ayah', amount: 5 } as const;

describe('what fills the wird', () => {
  it('counts what was recited from memory today, each ayah once, and never reading', () => {
    const events: AppEvent[] = [];
    sitting(events, 30, NABA); // yesterday: not today's
    sitting(events, 3, MULK);
    sitting(events, 2, MULK); // recited twice, counted once
    looking(events, 1, NABA); // read today: not part of the wird
    expect(progress(events, { total: PAGES })).toEqual({
      total: { done: expect.closeTo(spanPages(spanOf(MULK)), 6), budget: 2, unit: 'page' },
    });
  });

  it('apart: what was held before today fills review, the rest new memorization', () => {
    const events: AppEvent[] = [];
    sitting(events, 30, MULK); // held since yesterday
    sitting(events, 3, MULK, NABA); // today: Al-Mulk again, An-Naba new
    const result = progress(events, { memorize: AYAT, review: PAGES });
    expect(result).toEqual({
      memorize: { done: 40, budget: 5, unit: 'ayah' },
      review: { done: expect.closeTo(spanPages(spanOf(MULK)), 6), budget: 2, unit: 'page' },
    });
  });

  it('apart: reading a passage not held, by looking, fills neither part', () => {
    const events: AppEvent[] = [];
    looking(events, 2, NABA);
    expect(progress(events, { memorize: AYAT, review: PAGES })).toMatchObject({
      memorize: { done: 0 },
      review: { done: 0 },
    });
  });

  it('apart: memorization ticked as held before the app counts as held', () => {
    const events: AppEvent[] = [coverage('added', 0, rangeOf(spanOf(MULK)))];
    sitting(events, 3, MULK);
    expect(progress(events, { memorize: AYAT, review: PAGES })).toMatchObject({
      memorize: { done: 0 },
      review: { done: expect.closeTo(spanPages(spanOf(MULK)), 6) },
    });
  });

  it('apart, on a day with no new memorization: only review is counted', () => {
    const events: AppEvent[] = [];
    sitting(events, 30, MULK);
    sitting(events, 3, MULK, NABA);
    expect(progress(events, { memorize: null, review: PAGES })).toEqual({
      memorize: null,
      review: { done: expect.closeTo(spanPages(spanOf(MULK)), 6), budget: 2, unit: 'page' },
    });
  });
});
