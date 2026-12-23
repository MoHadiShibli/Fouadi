import { describe, expect, it } from 'vitest';

import { dayNumber, ofDay } from './daily';

const items = Array.from({ length: 7 }, (_, index) => `entry-${index}`);

describe('the encouragement of the day', () => {
  it('is the same all day, by the local calendar', () => {
    const morning = new Date(2026, 10, 16, 0, 5).getTime();
    const night = new Date(2026, 10, 16, 23, 55).getTime();
    expect(dayNumber(morning)).toBe(dayNumber(night));
    expect(dayNumber(new Date(2026, 10, 17, 0, 1).getTime())).toBe(dayNumber(night) + 1);
    expect(ofDay(items, dayNumber(morning))).toBe(ofDay(items, dayNumber(night)));
  });

  it('shows every entry before any comes back, across the turn of a round', () => {
    for (let start = 0; start < 40; start += 1) {
      const window = Array.from({ length: items.length }, (_, offset) =>
        ofDay(items, start + offset),
      );
      expect(new Set(window).size).toBe(items.length);
    }
  });

  it('does not show the same entry two days running', () => {
    for (let day = 0; day < 200; day += 1) {
      expect(ofDay(items, day + 1)).not.toBe(ofDay(items, day));
    }
  });
});
