import { describe, expect, it } from 'vitest';

import { DEFAULT_PREFERENCES, type Preferences } from '@/storage/preferences';

import { weekOfWird, wirdFor } from './wird';

const TUESDAY = new Date(2026, 10, 17, 9).getTime();
const FRIDAY = new Date(2026, 10, 20, 9).getTime();

const plan = (wird: Partial<Preferences['wird']>): Preferences => ({
  ...DEFAULT_PREFERENCES,
  wird: { ...DEFAULT_PREFERENCES.wird, ...wird },
});

describe('wirdFor', () => {
  it('is the one daily amount while memorization and review go together', () => {
    expect(wirdFor(DEFAULT_PREFERENCES, TUESDAY)).toEqual({ total: DEFAULT_PREFERENCES.portion });
  });

  it('is two amounts when they are apart', () => {
    const prefs = plan({ apart: true });
    expect(wirdFor(prefs, TUESDAY)).toEqual({
      memorize: prefs.wird.memorize,
      review: prefs.wird.review,
    });
  });

  it("is the weekday's own amounts when some days differ", () => {
    const friday = { memorize: null, review: { unit: 'page', amount: 1 } } as const;
    const week = DEFAULT_PREFERENCES.wird.week.map((day, k) => (k === 5 ? friday : day));
    expect(wirdFor(plan({ apart: true, days: true, week }), FRIDAY)).toEqual(friday);
    expect(wirdFor(plan({ apart: true, days: true, week }), TUESDAY)).toEqual(week[2]);
  });

  it('leaves the days aside while memorization and review go together', () => {
    const week = DEFAULT_PREFERENCES.wird.week.map(() => ({
      memorize: null,
      review: { unit: 'juz', amount: 1 } as const,
    }));
    expect(wirdFor(plan({ days: true, week }), FRIDAY)).toEqual({
      total: DEFAULT_PREFERENCES.portion,
    });
  });
});

describe('weekOfWird', () => {
  it('is seven days of the one daily amount', () => {
    expect(weekOfWird(DEFAULT_PREFERENCES, 'page', TUESDAY)).toBe(14);
  });

  it('adds both parts of every weekday, in one unit', () => {
    const friday = { memorize: null, review: { unit: 'page', amount: 1 } } as const;
    const week = DEFAULT_PREFERENCES.wird.week.map((day, k) =>
      k === 5 ? friday : { memorize: { unit: 'page', amount: 1 } as const, review: day.review },
    );
    // Six days of a page of new memorization and two of review, and a Friday of one page.
    expect(weekOfWird(plan({ apart: true, days: true, week }), 'page', TUESDAY)).toBe(19);
    expect(weekOfWird(plan({ apart: true, days: true, week }), 'hizb', TUESDAY)).toBeCloseTo(1.9);
  });
});
