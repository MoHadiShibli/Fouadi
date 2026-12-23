import { describe, expect, it } from 'vitest';

import type { ActiveReview, ReviewPart } from '@/engine/replay';
import { DAY_MS } from '@/engine/time';
import { spanPages } from '@/quran/divisions';
import {
  spanOf,
  spanWords,
  surahParts,
  surahSpan,
  type AyahRange,
  type Span,
} from '@/quran/ranges';

import { buildInsights, RECENT_DAYS, TROUBLE_LIMIT, WEEKS } from './insights';

const NOW = new Date(2026, 9, 19, 12).getTime();

interface Options {
  readonly passage?: AyahRange;
  readonly mistakes?: number;
  readonly minutes?: number | null;
  readonly hour?: number;
  readonly mode?: ActiveReview['mode'];
}

const AL_IKHLAS: AyahRange = { start: '112:1', end: '112:4' };

let counter = 0;
/** A logged sitting `daysAgo` days before NOW, at `hour` local time. */
function review(daysAgo: number, options: Options = {}): ActiveReview {
  const { passage = AL_IKHLAS, mistakes = 0, minutes = null, hour = 8, mode = 'session' } = options;
  const span = spanOf(passage);
  const parts: ReviewPart[] = surahParts([span]).map((part) => {
    const words = part.spans.reduce((sum, s) => sum + spanWords(s), 0);
    return {
      surahId: part.surahId,
      spans: part.spans,
      words,
      attemptedWords: words,
      mistakes,
      quality: null,
      before: null,
      after: null,
    };
  });
  const at = new Date(2026, 9, 19 - daysAgo, hour).getTime();
  return {
    id: `r-${(counter += 1)}`,
    recordedAt: at,
    recitedAt: at,
    passages: [span],
    parts,
    mode,
    recitations: [1],
    timePrecision: 'exact',
    durationMinutes: minutes,
    prediction: null,
    edited: false,
  };
}

const insights = (reviews: ActiveReview[], pages = 2) =>
  buildInsights(reviews, NOW, 'page', pages * 7);

describe('with nothing logged', () => {
  it('says nothing', () => {
    const result = insights([]);
    expect(result.currentStreak).toBe(0);
    expect(result.longestStreak).toBe(0);
    expect(result.reviewedDays).toBe(0);
    expect(result.weeks).toHaveLength(WEEKS);
    expect(result.weeks.every((week) => week.amount === 0)).toBe(true);
    expect(result.time).toBeNull();
    expect(result.hoursTotal).toBe(0);
    expect(result.trouble).toEqual([]);
  });
});

describe('streaks', () => {
  it('counts the days in a row up to today', () => {
    const result = insights([0, 1, 2, 4].map((d) => review(d)));
    expect(result.currentStreak).toBe(3);
    expect(result.longestStreak).toBe(3);
  });

  it('keeps a streak alive through today, which is not over, from yesterday', () => {
    expect(insights([1, 2].map((d) => review(d))).currentStreak).toBe(2);
    expect(insights([2, 3].map((d) => review(d))).currentStreak).toBe(0);
  });

  it('remembers the longest run even when it is over', () => {
    const result = insights([0, 5, 6, 7, 8, 12].map((d) => review(d)));
    expect(result.currentStreak).toBe(1);
    expect(result.longestStreak).toBe(4);
  });

  it('counts a day once however many sittings it held', () => {
    const result = insights([review(0), review(0), review(0, { hour: 20 })]);
    expect(result.currentStreak).toBe(1);
    expect(result.reviewedDays).toBe(1);
  });

  it('counts the days reviewed among the last thirty only', () => {
    const result = insights([0, 10, 29, 30, 45].map((d) => review(d)));
    expect(result.reviewedDays).toBe(3);
    expect(RECENT_DAYS).toBe(30);
  });
});

describe('days and weeks', () => {
  const page = spanPages(surahSpan(112));

  it('counts a page recited twice in a day once', () => {
    const once = insights([review(0)]).weeks.at(-1)!.amount;
    const twice = insights([review(0), review(0, { hour: 18 })]).weeks.at(-1)!.amount;
    expect(twice).toBeCloseTo(once);
    expect(once).toBeCloseTo(page);
  });

  it('adds a week up from its seven days, rolling back from today', () => {
    const result = insights([review(0), review(6), review(7), review(13), review(14)]);
    const pages = Object.fromEntries(result.weeks.map((week) => [week.weeksAgo, week.amount]));
    expect(pages[0]).toBeCloseTo(2 * page);
    expect(pages[1]).toBeCloseTo(2 * page);
    expect(pages[2]).toBeCloseTo(page);
    expect(result.weeks[0]!.weeksAgo).toBe(WEEKS - 1);
    expect(result.weeks.at(-1)!.weeksAgo).toBe(0);
  });

  it('takes the week’s target it is given', () => {
    expect(insights([], 3).weeklyTarget).toBe(21);
    expect(buildInsights([], NOW, 'page', 19).weeklyTarget).toBe(19);
  });

  it('counts in the unit it is given: ayat, for a wird in ayat', () => {
    const big: AyahRange = { start: '2:1', end: '2:60' };
    const result = buildInsights([review(0, { passage: big })], NOW, 'ayah', 350);
    expect(result.weeks.at(-1)!.amount).toBe(60);
    expect(result.weeklyTarget).toBe(350);
  });

  it('counts a sitting dated a little ahead as today', () => {
    const ahead = { ...review(0), recitedAt: NOW + DAY_MS / 2 };
    expect(insights([ahead]).weeks.at(-1)!.amount).toBeGreaterThan(0);
    expect(insights([ahead]).currentStreak).toBe(1);
  });
});

describe('time spent', () => {
  it('is nothing until a length is given', () => {
    expect(insights([review(0), review(1)]).time).toBeNull();
  });

  it('averages the lengths given, and works out pages an hour', () => {
    const page = spanPages(surahSpan(112));
    const result = insights([
      review(0, { minutes: 20 }),
      review(1, { minutes: 40 }),
      review(2),
      review(40, { minutes: 90 }),
    ]);
    expect(result.time).toMatchObject({ sessions: 2, totalMinutes: 60, averageMinutes: 30 });
    expect(result.time!.pagesPerHour).toBeCloseTo(2 * page);
  });
});

describe('when in the day', () => {
  it('sorts the sittings into morning, afternoon, evening and night', () => {
    const result = insights([
      review(0, { hour: 6 }),
      review(1, { hour: 11 }),
      review(2, { hour: 12 }),
      review(3, { hour: 16 }),
      review(4, { hour: 17 }),
      review(5, { hour: 20 }),
      review(6, { hour: 21 }),
      review(7, { hour: 3 }),
      review(60, { hour: 8 }),
    ]);
    expect(result.hours).toEqual({ morning: 2, afternoon: 2, evening: 2, night: 2 });
    expect(result.hoursTotal).toBe(8);
  });
});

describe('where you stumble', () => {
  const baqarah: AyahRange = { start: '2:1', end: '2:5' };

  it('lists surahs with mistakes, the heaviest for their length first', () => {
    const result = insights([
      review(0, { mistakes: 2 }), // Al-Ikhlas: short, so dense
      review(1, { mistakes: 2, passage: baqarah }), // Al-Baqarah 1–5: more words
      review(2, { mistakes: 0, passage: { start: '1:1', end: '1:7' } }),
    ]);
    expect(result.trouble.map((spot) => spot.surahId)).toEqual([112, 2]);
    expect(result.trouble[0]).toMatchObject({ mistakes: 2, reviews: 1 });
    expect(result.trouble[0]!.per100).toBeGreaterThan(result.trouble[1]!.per100);
  });

  it('adds a surah up over its reviews', () => {
    const result = insights([review(0, { mistakes: 1 }), review(3, { mistakes: 3 })]);
    expect(result.trouble).toHaveLength(1);
    expect(result.trouble[0]).toMatchObject({ surahId: 112, mistakes: 4, reviews: 2 });
  });

  it('looks back thirty days only, and lists no more than five', () => {
    expect(insights([review(31, { mistakes: 9 })]).trouble).toEqual([]);
    const many = Array.from({ length: 8 }, (_, index) =>
      review(index, {
        mistakes: 1,
        passage: {
          start: `${index + 100}:1` as AyahRange['start'],
          end: `${index + 100}:3` as AyahRange['end'],
        },
      }),
    );
    expect(insights(many).trouble).toHaveLength(TROUBLE_LIMIT);
  });

  it('ranks equal densities by mistakes, then by surah number', () => {
    const a = review(0, { mistakes: 1, passage: { start: '109:1', end: '109:6' } });
    const b = review(0, { mistakes: 1, passage: { start: '109:1', end: '109:6' } });
    const result = insights([a, b]);
    expect(result.trouble).toHaveLength(1);
    expect(result.trouble[0]).toMatchObject({ surahId: 109, mistakes: 2, reviews: 2 });
  });

  it('keeps the same spans as the review part', () => {
    const span: Span = spanOf(baqarah);
    expect(review(0, { passage: baqarah }).parts[0]!.spans).toEqual([span]);
  });
});

describe('readings from the mushaf', () => {
  it('keep no streak and fill neither the week nor the pace', () => {
    const big: AyahRange = { start: '2:1', end: '2:60' };
    const result = insights([review(1), review(0, { passage: big, mode: 'reading', minutes: 30 })]);
    const without = insights([review(1)]);
    expect(result.currentStreak).toBe(without.currentStreak);
    expect(result.weeks.at(-1)!.amount).toBe(without.weeks.at(-1)!.amount);
    expect(result.time).toBeNull();
  });
});
