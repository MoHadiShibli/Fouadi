import { describe, expect, it } from 'vitest';

import { similarBands } from './similarBands';
import type { Target } from './targets';

const word = (ordinal: number, position: number, x: number, y: number): Target => ({
  kind: 'word',
  ordinal,
  position,
  rect: { x, y, width: 10, height: 20 },
});

// Ayah 5 runs over two lines (positions 1–3, then 4); ayah 6 follows on line two.
const targets: Target[] = [
  word(5, 1, 180, 0),
  word(5, 2, 160, 0),
  word(5, 3, 140, 0),
  word(5, 4, 180, 20),
  { kind: 'end', ordinal: 5, rect: { x: 168, y: 20, width: 8, height: 20 } },
  word(6, 1, 150, 20),
  { kind: 'end', ordinal: 6, rect: { x: 138, y: 20, width: 8, height: 20 } },
];

describe('similar ayat on the page', () => {
  it('underlines the marked words, one band per line', () => {
    expect(similarBands(targets, new Map([[5, [[2, 4]]]]))).toEqual([
      { ordinal: 5, rect: { x: 140, y: 0, width: 30, height: 20 } },
      { ordinal: 5, rect: { x: 180, y: 20, width: 10, height: 20 } },
    ]);
  });

  it('keeps separate marked runs of one ayah apart', () => {
    expect(
      similarBands(
        targets,
        new Map([
          [
            5,
            [
              [1, 1],
              [3, 3],
            ],
          ],
        ]),
      ),
    ).toEqual([
      { ordinal: 5, rect: { x: 180, y: 0, width: 10, height: 20 } },
      { ordinal: 5, rect: { x: 140, y: 0, width: 10, height: 20 } },
    ]);
  });

  it('marks the number of an ayah whose words could not be placed', () => {
    expect(similarBands(targets, new Map([[6, null]]))).toEqual([
      { ordinal: 6, rect: { x: 138, y: 20, width: 8, height: 20 } },
    ]);
  });

  it('marks nothing for ayat without similar ayat', () => {
    expect(similarBands(targets, new Map())).toEqual([]);
  });
});
