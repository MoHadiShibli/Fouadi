import { describe, expect, it } from 'vitest';

import { cycleEffect } from './cycleView';

describe('what a cycle asks', () => {
  it('spreads the memorized pages over the cycle', () => {
    expect(cycleEffect(600, 30, 20).perDay).toBeCloseTo(20);
    expect(cycleEffect(600, 60, 20).perDay).toBeCloseTo(10);
  });

  it('says whether the daily portion keeps up', () => {
    expect(cycleEffect(60, 30, 2).enough).toBe(true);
    expect(cycleEffect(60, 30, 1.9).enough).toBe(true); // within a tenth
    expect(cycleEffect(60, 30, 1.5).enough).toBe(false);
    expect(cycleEffect(0, 30, 0.5)).toEqual({ perDay: 0, enough: true });
  });
});
