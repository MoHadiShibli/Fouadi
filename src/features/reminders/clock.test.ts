import { describe, expect, it } from 'vitest';

import { clockParts, LAST_STEP, STEP_MINUTES, timeOfStep } from './clock';

describe('a time of day on a 12-hour clock', () => {
  it('reads midnight and noon as twelve', () => {
    expect(clockParts(0)).toEqual({ hour: 12, minute: 0, pm: false });
    expect(clockParts(12 * 60)).toEqual({ hour: 12, minute: 0, pm: true });
  });

  it('splits the morning and the evening', () => {
    expect(clockParts(5 * 60 + 30)).toEqual({ hour: 5, minute: 30, pm: false });
    expect(clockParts(13 * 60 + 5)).toEqual({ hour: 1, minute: 5, pm: true });
    expect(clockParts(23 * 60 + 45)).toEqual({ hour: 11, minute: 45, pm: true });
  });

  it('steps a quarter of an hour at a time and stays within the day', () => {
    expect(STEP_MINUTES).toBe(15);
    expect(timeOfStep(0)).toBe(0);
    expect(timeOfStep(1)).toBe(15);
    expect(timeOfStep(LAST_STEP)).toBe(24 * 60 - 15);
    expect(timeOfStep(-3)).toBe(0);
    expect(timeOfStep(500)).toBe(24 * 60 - 15);
  });
});
