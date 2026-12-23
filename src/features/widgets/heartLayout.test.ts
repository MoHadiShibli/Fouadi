import { describe, expect, it } from 'vitest';

import { heartPxPerDp, SURAH_BOXES, TAP_MIN, tapsIn, wholeFrame } from './heartLayout';

const vb = { x: 100, y: 374, width: 875, height: 1163 };
/** Widget sizes in dp: a 4×4, a whole page and a short 4×2 on a phone 384 dp wide. */
const SIZES = [
  [321, 455],
  [321, 683],
  [321, 227],
] as const;

describe('the heart widget layout', () => {
  it('gives every surah a tap area', () => {
    expect(SURAH_BOXES).toHaveLength(114);
    expect(new Set(SURAH_BOXES.map((box) => box.surahId)).size).toBe(114);
  });

  it('fits the drawn heart to the widget, centred, filling one side', () => {
    const frame = wholeFrame(vb, 300, 450);
    expect(vb.width * frame.scale).toBeCloseTo(300);
    const top = (vb.y - frame.y) * frame.scale;
    const bottom = 450 - top - vb.height * frame.scale;
    expect(top).toBeCloseTo(bottom);
    // A tighter content box than the heart's own makes it larger.
    const tighter = wholeFrame({ ...vb, x: vb.x + 50, width: vb.width - 100 }, 300, 450);
    expect(tighter.scale).toBeGreaterThan(frame.scale);
  });

  it('fills a whole page across its width, centred between equal room above and below', () => {
    const frame = wholeFrame(vb, 321, 683);
    expect(vb.width * frame.scale).toBeCloseTo(321);
    const top = (vb.y - frame.y) * frame.scale;
    expect(top).toBeGreaterThan(0);
    expect(top).toBeCloseTo(683 - top - vb.height * frame.scale);
  });

  it.each(SIZES)('keeps tap areas inside a %d×%d widget, at least half a finger wide', (w, h) => {
    const taps = tapsIn(wholeFrame(vb, w, h), w, h);
    for (const tap of taps) {
      expect(tap.x).toBeGreaterThanOrEqual(0);
      expect(tap.y).toBeGreaterThanOrEqual(0);
      expect(tap.x + tap.width).toBeLessThanOrEqual(w + 1e-9);
      expect(tap.y + tap.height).toBeLessThanOrEqual(h + 1e-9);
      expect(Math.min(tap.width, tap.height)).toBeGreaterThanOrEqual(TAP_MIN / 2);
    }
  });

  it.each(SIZES)('reaches every surah in the whole heart at %d×%d', (w, h) => {
    const taps = tapsIn(wholeFrame(vb, w, h), w, h);
    expect(new Set(taps.map((tap) => tap.surahId)).size).toBe(114);
  });
});

describe("the heart picture's sharpness", () => {
  it("paints at the phone's own density, a 4×4 or a whole page", () => {
    expect(heartPxPerDp(321, 455, 2.8125)).toBe(2.8125);
    expect(heartPxPerDp(321, 683, 2.8125)).toBe(2.8125);
  });

  it('holds a tablet-sized widget to its longest side', () => {
    expect(heartPxPerDp(1200, 1800, 2)).toBeCloseTo(2600 / 1800);
  });
});
