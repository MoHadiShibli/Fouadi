import { describe, expect, it } from 'vitest';

import { PAGE_LATTICE, PATTERN_CELLS } from './patternCells';
import { heroLattice, latticeOrigin, linesPath, sheetLattice, tabLattice } from './patternLines';

/** The path's segments, each as [x1, y1, x2, y2]. */
function segments(d: string): number[][] {
  return [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)L(-?[\d.]+) (-?[\d.]+)/g)].map((m) =>
    m.slice(1, 5).map(Number),
  );
}

const PAGE = 384; // a common phone's width, in dp

describe('latticeOrigin', () => {
  it('places the lattice as the corner image does, from the page right edge and top', () => {
    const { right, top } = PAGE_LATTICE.door;
    expect(latticeOrigin('door', PAGE, 0, 0)).toEqual({ x: PAGE - right, y: top });
    expect(latticeOrigin('door', PAGE, 20, 300)).toEqual({ x: PAGE - right - 20, y: top - 300 });
    expect(latticeOrigin('field', PAGE, 16, 120)).toEqual({ x: PAGE - 16, y: -120 });
  });
});

describe('linesPath', () => {
  it('draws nothing in a box not laid out yet', () => {
    expect(linesPath('door', 0, 0, { x: 0, y: 0 })).toBe('');
    expect(linesPath('field', 379, 0, { x: 0, y: 0 })).toBe('');
  });

  for (const name of ['door', 'field'] as const) {
    for (const [width, height, x, y] of [
      [352, 214, 16, 150], // the phone's hero
      [384, 600, 0, 1400], // a sheet
      [900, 320, 24, 140], // a wide hero
    ] as const) {
      it(`${name}: covers a ${width}×${height} box at (${x}, ${y}), every line touching it`, () => {
        const lines = segments(linesPath(name, width, height, latticeOrigin(name, PAGE, x, y)));
        expect(lines.length).toBeGreaterThan(8);
        for (const [x1, y1, x2, y2] of lines) {
          expect(Math.max(x1!, x2!)).toBeGreaterThanOrEqual(0);
          expect(Math.min(x1!, x2!)).toBeLessThanOrEqual(width);
          expect(Math.max(y1!, y2!)).toBeGreaterThanOrEqual(0);
          expect(Math.min(y1!, y2!)).toBeLessThanOrEqual(height);
        }
        for (const [qx, qy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ] as const) {
          // every quarter of the box has a line through it
          const inQuarter = lines.some(([x1, y1, x2, y2]) =>
            [0, 0.25, 0.5, 0.75, 1].some((t) => {
              const px = x1! + (x2! - x1!) * t;
              const py = y1! + (y2! - y1!) * t;
              return (
                px >= (qx * width) / 2 &&
                px <= ((qx + 1) * width) / 2 &&
                py >= (qy * height) / 2 &&
                py <= ((qy + 1) * height) / 2
              );
            }),
          );
          expect(inQuarter).toBe(true);
        }
      });
    }

    it(`${name}: a box's lines continue its neighbour's, as one pattern on the page`, () => {
      // a box, and the lower half of it as a box of its own: the half's lines, moved down by
      // 200 into the whole box's coordinates, are lines of the whole box
      const whole = segments(linesPath(name, 300, 400, latticeOrigin(name, PAGE, 40, 100)));
      const lower = segments(linesPath(name, 300, 200, latticeOrigin(name, PAGE, 40, 300)));
      const near = (a: number[], b: number[]) =>
        a.every((v, i) => Math.abs(v - (i % 2 ? b[i]! + 200 : b[i]!)) < 0.11);
      for (const line of lower) {
        expect(whole.some((w) => near(w, line))).toBe(true);
      }
    });

    it(`${name}: a lattice point sits at the origin, one unit in the page's dp`, () => {
      const { unit } = PAGE_LATTICE[name];
      const [x1, y1, x2, y2] = PATTERN_CELLS[name].segments;
      const at = (v: number) => v.toFixed(1);
      expect(linesPath(name, 400, 300, { x: 200, y: 150 })).toContain(
        `M${at(200 + x1! * unit)} ${at(150 + y1! * unit)}L${at(200 + x2! * unit)} ${at(150 + y2! * unit)}`,
      );
    });
  }
});

describe('each place’s own lattice', () => {
  it('the hero: the door at 56 dp to the unit, a rosette 30% across and 70% down', () => {
    expect(heroLattice('door', 400, 200)).toEqual({ unit: 56, origin: { x: 120, y: 140 } });
  });

  it('the hero: the field from its centre, repeating a whole number of times across, near 82 dp', () => {
    const { unit, origin } = heroLattice('field', 352, 214);
    expect(origin).toEqual({ x: 176, y: 107 });
    expect(unit * Math.hypot(...PATTERN_CELLS.field.a)).toBeCloseTo(352 / 4, 6);
  });

  it('a sheet: its own lattice, 70% across and 37 dp down', () => {
    const door = sheetLattice('door', 384);
    expect(door.unit).toBe(56);
    expect(door.origin.x).toBeCloseTo(268.8, 6);
    expect(door.origin.y).toBe(37.33);
    const field = sheetLattice('field', 384);
    expect(field.unit * Math.hypot(...PATTERN_CELLS.field.a)).toBeCloseTo(82.13, 2);
  });

  it('the tab bar: a lattice point at the top of the chosen tab, 31.7 dp to the unit', () => {
    expect(tabLattice(320)).toEqual({ unit: 31.73, origin: { x: 320, y: 0 } });
  });

  it('draws a lattice at any unit it is given', () => {
    const [x1, y1, x2, y2] = PATTERN_CELLS.door.segments;
    const at = (v: number) => v.toFixed(1);
    expect(linesPath('door', 400, 300, { x: 200, y: 150 }, 56)).toContain(
      `M${at(200 + x1! * 56)} ${at(150 + y1! * 56)}L${at(200 + x2! * 56)} ${at(150 + y2! * 56)}`,
    );
  });
});
