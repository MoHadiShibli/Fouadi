// Every crown shows as it was designed: at each stage what was placed by then, less what has left,
// arriving in the order it was placed, in the design's layers; every piece it names in its atlas,
// and the atlas within its budget.

import { describe, expect, it } from 'vitest';

import { arrival, crown, crownCounts, CROWN_ROOM, growthOf } from './crown';
import { FLOWER_DATA as FLOWERS } from './flowerData';

/** As scripts/build-flower-atlas.py's ATLAS_WIDTH and MAX_HEIGHT. */
const ATLAS = { width: 3072, height: 2048 };

describe.each(Object.entries(FLOWERS))('the %s crown', (name, flower) => {
  const planted = flower.planted;
  const stays = (p: (typeof planted)[number], k: number) => p.until === null || p.until > k;
  /** The share held at which stage `k` is reached: progress k/4, as crown.ts's `progress`. */
  const heldAt = (k: number) => Math.pow(k / 4, 2.5);

  it('names only pieces its atlas has, a flipped one by its own copy', () => {
    const ids = new Set(flower.pieces.map((piece) => piece.id));
    for (const p of planted) expect(ids.has(p.piece), `${name} ${p.piece}`).toBe(true);
  });

  it('keeps its atlas within the budget', () => {
    for (const { rect } of flower.pieces) {
      const [x = 0, y = 0, w = 0, h = 0] = rect;
      expect(x + w).toBeLessThanOrEqual(ATLAS.width);
      expect(y + h).toBeLessThanOrEqual(ATLAS.height);
    }
  });

  it('shows at each stage what was placed by then, less what has left', () => {
    for (let k = 0; k <= 4; k++) {
      const expected = planted.filter((p) => p.from <= k && stays(p, k)).length;
      expect(crown(flower, heldAt(k)).length, `${name} stage ${k}`).toBe(expected);
    }
  });

  it('never shows more at once than the heart has room for', () => {
    for (let held = 0; held <= 1; held += 0.01)
      expect(crown(flower, held).length).toBeLessThanOrEqual(CROWN_ROOM);
  });

  it('brings in each stage’s pieces in the order they were placed', () => {
    for (let k = 1; k <= 4; k++) {
      const stage = planted.filter((p) => p.from === k).sort((a, b) => a.seq - b.seq);
      const times = stage.map((p) => arrival(p, planted));
      expect(times).toEqual([...times].sort((a, b) => a - b));
      if (times.length) expect(times.at(-1)).toBeCloseTo(k / 4, 9);
    }
  });

  it('plays its whole growth in the design’s layers, each piece leaving after it arrives', () => {
    const growth = growthOf(flower);
    // The crown cards in Settings draw all of it at once, those that leave too.
    expect(growth).toHaveLength(planted.length);
    expect(growth.length).toBeLessThanOrEqual(CROWN_ROOM);
    const layers = growth.map(({ placement }) => placement.z);
    expect(layers).toEqual([...layers].sort((a, b) => a - b));
    for (const { arrive, leave } of growth)
      if (leave !== null) expect(leave).toBeGreaterThan(arrive);
    // What stays to the end is the crown in full bloom.
    expect(growth.filter(({ leave }) => leave === null)).toHaveLength(crown(flower, 1).length);
  });

  it('draws in the design’s layer order, and counts all of it arrived at the whole Qur’an', () => {
    const layers = crown(flower, 1).map((p) => p.z);
    expect(layers).toEqual([...layers].sort((a, b) => a - b));
    expect(crownCounts(flower, 1).grown).toBe(planted.length);
  });
});
