import { describe, expect, it } from 'vitest';

import { boxAt, placeLine } from './lineLayout';

describe('placing a mushaf line’s units, right to left', () => {
  it('packs page-font glyphs edge to edge and centres the run', () => {
    // Glyphs carry their own spacing; a full line fills the width by design.
    expect(placeLine([30, 20, 50], 100, { mode: 'packed' })).toEqual({
      scale: 1,
      boxes: [
        { x: 70, width: 30 },
        { x: 50, width: 20 },
        { x: 0, width: 50 },
      ],
    });
    // A short line (the opening pages, a surah's last line) sits in the middle.
    expect(placeLine([20, 20], 100, { mode: 'packed' }).boxes).toEqual([
      { x: 50, width: 20 },
      { x: 30, width: 20 },
    ]);
  });

  it('spreads words with equal gaps to fill the line', () => {
    const line = placeLine([30, 20, 20], 100, { mode: 'spread', gap: 5, maxGap: 30 });
    expect(line.scale).toBe(1);
    expect(line.boxes).toEqual([
      { x: 70, width: 30 },
      { x: 35, width: 20 },
      { x: 0, width: 20 },
    ]);
  });

  it('centres a line too short to spread, at its natural gaps', () => {
    // Filling the width would take gaps of 60: wider than a reader would accept.
    const line = placeLine([20, 20], 100, { mode: 'spread', gap: 5, maxGap: 30 });
    expect(line.boxes).toEqual([
      { x: 52.5, width: 20 },
      { x: 27.5, width: 20 },
    ]);
    expect(placeLine([40], 100, { mode: 'spread', gap: 5, maxGap: 30 }).boxes).toEqual([
      { x: 30, width: 40 },
    ]);
  });

  it('squeezes a line that is wider than the page', () => {
    // 60 + 60 + a gap of 5 = 125 into 100.
    const line = placeLine([60, 60], 100, { mode: 'spread', gap: 5, maxGap: 30 });
    expect(line.scale).toBeCloseTo(0.8);
    expect(line.boxes[0]!.x).toBeCloseTo(52);
    expect(line.boxes[0]!.width).toBeCloseTo(48);
    expect(line.boxes[1]!.x).toBeCloseTo(0);
    expect(placeLine([80, 80], 100, { mode: 'packed' }).scale).toBeCloseTo(0.625);
  });

  it('has nothing to place on an empty line', () => {
    expect(placeLine([], 100, { mode: 'packed' })).toEqual({ scale: 1, boxes: [] });
  });
});

describe('finding the unit under a touch', () => {
  const boxes = [
    { x: 70, width: 30 },
    { x: 35, width: 20 },
    { x: 0, width: 20 },
  ];

  it('returns the unit whose box holds the point', () => {
    expect(boxAt(boxes, 80)).toBe(0);
    expect(boxAt(boxes, 40)).toBe(1);
    expect(boxAt(boxes, 0)).toBe(2);
  });

  it('gives a touch in a gap to the nearer unit, and none beyond the reach', () => {
    expect(boxAt(boxes, 66)).toBe(0);
    expect(boxAt(boxes, 57)).toBe(1);
    expect(boxAt(boxes, 28, 4)).toBeNull();
    expect(boxAt([], 10)).toBeNull();
  });
});
