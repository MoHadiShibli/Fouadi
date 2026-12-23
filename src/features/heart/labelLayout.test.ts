import { describe, expect, it } from 'vitest';

import labels from '../../../assets/heart/labels.json';
import { HEART_REGIONS } from './geometry';
import {
  fitFor,
  fitName,
  layoutNames,
  LINE_EM,
  sharedSize,
  stepDown,
  type NameMetrics,
  type RegionFits,
} from './labelLayout';

const regions = labels.regions as RegionFits[];

/** Roughly how wide a name is, in em, before real measurement: about half an em a letter. */
const estimate = (name: string): NameMetrics => {
  const words = name.split(' ');
  return {
    oneLine: name.length * 0.5,
    twoLines: words.length > 1 ? Math.max(...words.map((word) => word.length * 0.5)) : null,
  };
};

describe('the label table', () => {
  it('has an entry for every region, from tall boxes to wide ones', () => {
    expect(regions).toHaveLength(114);
    expect(regions.map((region) => region.surahId)).toEqual(HEART_REGIONS.map((r) => r.surahId));
    for (const region of regions) {
      expect(region.flat.length).toBeGreaterThan(5);
      expect(region.flat.every((fit) => fit.h > 0)).toBe(true);
      // Wide boxes are shorter than tall ones (allowing for the raster's grain).
      expect(region.flat.at(-1)!.h).toBeLessThan(region.flat[0]!.h);
    }
  });

  it('centres every box inside its own region', () => {
    for (const region of regions) {
      const bounds = HEART_REGIONS[region.surahId - 1]!.bounds;
      for (const fit of region.flat) {
        expect(fit.x).toBeGreaterThan(bounds.x0);
        expect(fit.x).toBeLessThan(bounds.x1);
        expect(fit.y).toBeGreaterThan(bounds.y0);
        expect(fit.y).toBeLessThan(bounds.y1);
      }
    }
  });
});

describe('fitting a name', () => {
  const table = [
    { a: 1, h: 40, x: 0, y: 0 },
    { a: 2, h: 30, x: 1, y: 1 },
    { a: 4, h: 12, x: 2, y: 2 },
  ];

  it('never claims a taller box than was proven to fit', () => {
    expect(fitFor(table, 1.5)!.h).toBe(30);
    expect(fitFor(table, 2)!.h).toBe(30);
    expect(fitFor(table, 0.5)!.h).toBe(40);
    // Wider than any tabulated shape: width-limited, so shorter in proportion.
    expect(fitFor(table, 8)!.h).toBeCloseTo(6);
  });

  it('breaks a two-word name when that makes it clearly larger', () => {
    const region: RegionFits = { surahId: 3, flat: table };
    const name = fitName({ oneLine: 5, twoLines: 2.5 }, region);
    expect(name.lines).toBe(2);
    // Two lines of width 2.5 make a box of aspect 1, the tallest shape.
    expect(name.size).toBeCloseTo(40 / (2 * LINE_EM));
    const level = fitName({ oneLine: 2.5, twoLines: 1.5 }, region);
    expect(level.lines).toBe(1);
  });

  it('turns a name along a long region only when that is much larger', () => {
    const region: RegionFits = {
      surahId: 7,
      flat: [{ a: 4, h: 5, x: 0, y: 0 }],
      turned: { angle: 0.8, fits: [{ a: 4, h: 20, x: 3, y: 4 }] },
    };
    const name = fitName({ oneLine: 4, twoLines: null }, region);
    expect(name.angle).toBe(0.8);
    expect(name).toMatchObject({ x: 3, y: 4 });
  });
});

describe('the whole heart', () => {
  it('places all 114 names, each no larger than its own fit, most at one shared size', () => {
    const metrics = new Map(
      HEART_REGIONS.map((r) => [r.surahId, estimate(`سورة رقم ${r.surahId}`)]),
    );
    const placed = layoutNames(regions, metrics);
    expect(placed).toHaveLength(114);
    for (const name of placed) {
      const own = fitName(metrics.get(name.surahId)!, regions[name.surahId - 1]!);
      expect(name.size).toBeLessThanOrEqual(own.size + 1e-9);
      expect(name.size).toBeGreaterThan(0);
    }
    const sizes = placed.map((name) => name.size);
    const largest = Math.max(...sizes);
    expect(sizes.filter((size) => size === largest).length).toBeGreaterThan(50);
  });

  it('holds big regions to the shared size, and steps small ones down evenly', () => {
    expect(sharedSize([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])).toBe(5);
    expect(stepDown(40, 10)).toBe(10);
    expect(stepDown(9, 10)).toBeCloseTo(8.5);
    expect(stepDown(7.3, 10)).toBeCloseTo(7.2);
    expect(stepDown(3, 10)).toBe(3);
  });

  it('keeps a name on one level line when that already reaches the shared size', () => {
    const region: RegionFits = {
      surahId: 9,
      flat: [
        { a: 1, h: 40, x: 0, y: 0 },
        { a: 4, h: 30, x: 1, y: 1 },
      ],
    };
    const name = fitName({ oneLine: 4, twoLines: 2 }, region, 10);
    expect(name.lines).toBe(1);
  });
});
