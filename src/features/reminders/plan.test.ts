import { describe, expect, it } from 'vitest';

import { DAYS_AHEAD, MAX_SCHEDULED, planEncouragement, planStreakGuard } from './plan';

const items = Array.from({ length: 20 }, (_, index) => `item-${index}`);
/** 16 Nov 2026, 07:00 local. */
const NOW = new Date(2026, 10, 16, 7, 0).getTime();
const base = { now: NOW, perDay: 2, from: 8 * 60, to: 21 * 60, items, reserved: 1 };

const minutesOf = (time: number) => {
  const date = new Date(time);
  return date.getHours() * 60 + date.getMinutes();
};

describe('planning encouragement', () => {
  it('plans nothing when it is off or there is nothing to send', () => {
    expect(planEncouragement({ ...base, perDay: 0 })).toEqual([]);
    expect(planEncouragement({ ...base, items: [] })).toEqual([]);
  });

  it('plans each day’s notifications within the window, two weeks ahead', () => {
    const planned = planEncouragement(base);
    expect(planned).toHaveLength(DAYS_AHEAD * 2);
    for (const slot of planned) {
      expect(minutesOf(slot.at)).toBeGreaterThanOrEqual(8 * 60);
      expect(minutesOf(slot.at)).toBeLessThan(21 * 60);
      expect(slot.at).toBeGreaterThan(NOW);
    }
  });

  it('spreads a day’s notifications apart, the same way each time it is planned', () => {
    const planned = planEncouragement(base);
    expect(planEncouragement(base)).toEqual(planned);
    const [first, second] = planned;
    expect(second!.at - first!.at).toBeGreaterThan(60 * 60_000);
    expect(new Set(planned.map((slot) => slot.id)).size).toBe(planned.length);
  });

  it('leaves out a time already past today, and keeps tomorrow’s', () => {
    const evening = new Date(2026, 10, 16, 20, 59).getTime();
    const planned = planEncouragement({ ...base, now: evening });
    expect(planned.every((slot) => slot.at > evening)).toBe(true);
    expect(planned.length).toBeGreaterThanOrEqual((DAYS_AHEAD - 1) * 2);
  });

  it('sends nothing twice until every item has been sent', () => {
    const planned = planEncouragement(base);
    for (let start = 0; start + items.length <= planned.length; start += 1) {
      const run = planned.slice(start, start + items.length).map((slot) => slot.item);
      expect(new Set(run).size).toBe(items.length);
    }
  });

  it('keeps every notification within the limit, counting those already set', () => {
    const many = planEncouragement({ ...base, perDay: 5, reserved: 2 });
    expect(many.length).toBeLessThanOrEqual(MAX_SCHEDULED - 2);
    expect(many.length).toBeGreaterThan(0);
  });
});

describe('guarding a streak', () => {
  const at = 21 * 60;
  const today = (hour: number) => new Date(2026, 10, 16, hour, 0).getTime();

  it('guards today when yesterday kept the streak and today has nothing yet', () => {
    const time = planStreakGuard({ now: today(10), days: new Set([1, 2]), at });
    expect(time).toBe(today(21));
  });

  it('guards tomorrow once today is reviewed', () => {
    const time = planStreakGuard({ now: today(10), days: new Set([0, 1]), at });
    expect(time).toBe(new Date(2026, 10, 17, 21, 0).getTime());
  });

  it('does not guard a streak already broken, nor a time already past', () => {
    expect(planStreakGuard({ now: today(10), days: new Set([3]), at })).toBeNull();
    expect(planStreakGuard({ now: today(22), days: new Set([1]), at })).toBeNull();
  });
});
