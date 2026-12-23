import { describe, expect, it } from 'vitest';

import { coverage, reading, recital, T0 } from '@/engine/fixtures';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { DAY_MS } from '@/engine/time';
import { spanPages } from '@/quran/divisions';
import { ordinalOf } from '@/quran/reference';

import { periodDays, splitOf } from './activity';

const day = (n: number) => T0 + n * DAY_MS;
const span = (start: string, end: string) => {
  const [s1, a1] = start.split(':').map(Number) as [number, number];
  const [s2, a2] = end.split(':').map(Number) as [number, number];
  return { from: ordinalOf(s1, a1), to: ordinalOf(s2, a2) };
};

describe('periodDays', () => {
  it('counts a rolling window, and everything from the first log', () => {
    const history = replay(
      [recital({ day: 0, range: { start: '67:1', end: '67:5' } })],
      DEFAULT_MODEL,
    );
    expect(periodDays('week', history.reviews, day(40))).toBe(7);
    expect(periodDays('month', history.reviews, day(40))).toBe(30);
    expect(periodDays('year', history.reviews, day(40))).toBe(365);
    expect(periodDays('all', history.reviews, day(40))).toBe(41);
  });
});

describe('splitOf', () => {
  it('splits what was recited into new memorization and review, leaving reading out', () => {
    const events = [
      coverage('added', 0, { start: '67:1', end: '67:10' }),
      // Ayat 1–10 were held: review. 11–15 were not: new memorization.
      recital({ day: 2, range: { start: '67:1', end: '67:15' } }),
      reading({ day: 3, range: { start: '67:16', end: '67:30' } }),
      // Outside a week ending on day 9.
      recital({ day: 1, range: { start: '67:1', end: '67:2' } }),
    ];
    const history = replay(events, DEFAULT_MODEL);
    const split = splitOf(events, history.reviews, 'week', day(8));
    expect(split.fresh.ayat).toBe(5);
    expect(split.review.ayat).toBe(10);
    expect(split.fresh.pages).toBeCloseTo(spanPages(span('67:11', '67:15')), 9);
    expect(split.review.pages).toBeCloseTo(spanPages(span('67:1', '67:10')), 9);
  });

  it("shares a sitting's minutes between its parts by their pages", () => {
    const events = [
      coverage('added', 0, { start: '67:1', end: '67:10' }),
      recital({ day: 2, range: { start: '67:1', end: '67:15' } }),
    ];
    const reviews = replay(events, DEFAULT_MODEL).reviews.map((review) => ({
      ...review,
      durationMinutes: 10,
    }));
    const { fresh, review } = splitOf(events, reviews, 'week', day(8));
    expect(fresh.minutes + review.minutes).toBeCloseTo(10, 9);
    expect(fresh.minutes).toBeCloseTo((10 * fresh.pages) / (fresh.pages + review.pages), 9);
  });
});
