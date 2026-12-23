import { describe, expect, it } from 'vitest';

import { DAY_MS } from '@/engine/time';

import { activeDays, lastDays, streakOf } from './streak';

/** Local noon, so whole days are whole days wherever the tests run. */
const NOON = new Date(2026, 2, 10, 12).getTime();
const sitting = (daysAgo: number, hour = 12) => ({
  recitedAt: new Date(2026, 2, 10 - daysAgo, hour).getTime(),
});

describe('days with a review', () => {
  it('counts whole local days back from today, a clock a little ahead as today', () => {
    const days = activeDays(
      [sitting(0), sitting(0, 20), sitting(2), { recitedAt: NOON + DAY_MS / 3 }],
      NOON,
    );
    expect([...days].sort()).toEqual([0, 2]);
  });

  it('leaves out days with only reading «نظرًا»', () => {
    const read = { ...sitting(1), mode: 'reading' };
    expect([...activeDays([sitting(0), read], NOON)]).toEqual([0]);
  });
});

describe('streaks', () => {
  it('counts consecutive days back from today', () => {
    expect(streakOf(new Set([0, 1, 2, 5])).current).toBe(3);
  });

  it('stays alive through today when yesterday was reviewed, since today is not over', () => {
    expect(streakOf(new Set([1, 2, 3])).current).toBe(3);
  });

  it('is broken by a missed day', () => {
    expect(streakOf(new Set([2, 3, 4])).current).toBe(0);
    expect(streakOf(new Set()).current).toBe(0);
  });

  it('remembers the longest run, whenever it was', () => {
    expect(streakOf(new Set([0, 4, 5, 6, 7, 9])).longest).toBe(4);
    expect(streakOf(new Set()).longest).toBe(0);
  });
});

describe('the last week', () => {
  it('lists the last seven days oldest first, today last', () => {
    expect(lastDays(new Set([0, 2, 6, 9]))).toEqual([true, false, false, false, true, false, true]);
  });
});
