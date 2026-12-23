import { describe, expect, it } from 'vitest';

import { GROW, wirdFit } from './wirdFit';

// A phone 384 dp wide: a 4×2 widget is 321 × 227 dp, the text size 1.15.
describe('wirdFit', () => {
  it('fills a 4×2 widget: everything shows and the text grows into the room', () => {
    const fit = wirdFit(321, 227, 2, 1.15);
    expect(fit.bottom).toBe(true);
    expect(fit.rule).toBe(true);
    expect(fit.scale).toBeGreaterThan(1.15);
    expect(fit.scale).toBeLessThanOrEqual(1.15 * GROW);
  });

  it('never grows past GROW in a much bigger widget', () => {
    expect(wirdFit(321, 455, 2, 1.15).scale).toBeCloseTo(1.15 * GROW);
  });

  it('drops the line, then the bottom row, as the widget shrinks', () => {
    const noRule = wirdFit(321, 200, 2, 1.15);
    expect(noRule).toMatchObject({ bottom: true, rule: false, scale: 1.15 });
    const parts = wirdFit(321, 160, 2, 1.15);
    expect(parts).toMatchObject({ bottom: false, rule: false });
  });

  it('keeps the ring between its smallest and largest', () => {
    for (const [w, h, n] of [
      [321, 227, 2],
      [321, 455, 2],
      [250, 140, 1],
      [600, 400, 1],
    ] as const) {
      const { ring } = wirdFit(w, h, n, 1);
      expect(ring).toBeGreaterThanOrEqual(72);
      expect(ring).toBeLessThanOrEqual(140);
    }
  });
});
