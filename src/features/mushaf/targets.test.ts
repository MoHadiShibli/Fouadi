import { describe, expect, it } from 'vitest';

import type { PlacedUnit } from '@/quran/mushaf/units';

import { ayahBands, ayahBoxes, pageTargets, targetAt, wordBand, type Target } from './targets';

const unit = (ordinal: number, position: number, end = false): PlacedUnit => ({
  text: 'x',
  end,
  ordinal,
  position,
});

// Two lines: ayah 7 runs onto the second line and ends there, then ayah 8 begins.
// Boxes are left to right on the canvas; Arabic reads them from the right.
const lines = [
  {
    top: 0,
    bottom: 40,
    boxes: [
      { x: 200, width: 80 },
      { x: 100, width: 90 },
    ],
    units: [unit(7, 1), unit(7, 2)],
  },
  {
    top: 40,
    bottom: 80,
    boxes: [
      { x: 240, width: 40 },
      { x: 200, width: 30 },
      { x: 120, width: 70 },
    ],
    units: [unit(7, 3), unit(7, 4, true), unit(8, 1)],
  },
];
const headers = [{ surah: 2, rect: { x: 0, y: 80, width: 300, height: 50 } }];

describe('pageTargets', () => {
  it('lists words, ayah ends and surah headers', () => {
    const targets = pageTargets(lines, headers);
    expect(targets.map((target) => target.kind)).toEqual([
      'word',
      'word',
      'word',
      'end',
      'word',
      'header',
    ]);
    expect(targets[3]).toEqual({
      kind: 'end',
      ordinal: 7,
      rect: { x: 200, y: 40, width: 30, height: 40 },
    });
  });
});

describe('targetAt', () => {
  const targets = pageTargets(lines, headers);
  const at = (x: number, y: number, reach = 10): Target | null => targetAt(targets, x, y, reach);

  it('finds the word under a touch', () => {
    expect(at(150, 20)).toMatchObject({ kind: 'word', ordinal: 7, position: 2 });
  });

  it('finds an ayah number', () => {
    expect(at(215, 60)).toMatchObject({ kind: 'end', ordinal: 7 });
  });

  it('finds a header', () => {
    expect(at(10, 100)).toMatchObject({ kind: 'header', surah: 2 });
  });

  it('takes the nearest target on the same line within reach', () => {
    expect(at(195, 20)).toMatchObject({ kind: 'word', position: 1 });
    expect(at(236, 60)).toMatchObject({ kind: 'word', ordinal: 7, position: 3 });
  });

  it('never reaches across lines, nor past the reach', () => {
    expect(at(60, 20)).toBeNull();
    expect(at(150, 200)).toBeNull();
  });
});

describe('ayahBands', () => {
  it('gives one band per line the ayah is on, its number included', () => {
    expect(ayahBands(pageTargets(lines, headers), 7)).toEqual([
      { x: 100, y: 0, width: 180, height: 40 },
      { x: 200, y: 40, width: 80, height: 40 },
    ]);
  });

  it('is empty for an ayah not on the page', () => {
    expect(ayahBands(pageTargets(lines, headers), 9)).toEqual([]);
  });
});

describe('wordBand', () => {
  it('is the word’s own box', () => {
    expect(wordBand(pageTargets(lines, headers), 8, 1)).toEqual({
      x: 120,
      y: 40,
      width: 70,
      height: 40,
    });
    expect(wordBand(pageTargets(lines, headers), 8, 2)).toBeNull();
  });
});

describe('ayahBoxes', () => {
  /** A line of the page: who is on it, as [ayah, left, right]. */
  const page = (...rows: [ordinal: number, left: number, right: number][][]) =>
    pageTargets(
      rows.map((pieces, row) => ({
        top: row * 40,
        bottom: row * 40 + 40,
        boxes: pieces.map(([, left, right]) => ({ x: left, width: right - left })),
        units: pieces.map(([ordinal], index) => unit(ordinal, row * 10 + index)),
      })),
      headers,
    );

  it('takes the lines that are the ayah’s alone, together', () => {
    const targets = page(
      [
        [1, 200, 300],
        [2, 0, 190],
      ],
      [[2, 0, 300]],
      [[2, 10, 300]],
      [
        [2, 250, 300],
        [3, 0, 240],
      ],
    );
    expect(ayahBoxes(targets)).toEqual([
      { ordinal: 1, rect: { x: 200, y: 0, width: 100, height: 40 } },
      { ordinal: 2, rect: { x: 0, y: 40, width: 300, height: 80 } },
      { ordinal: 3, rect: { x: 0, y: 120, width: 240, height: 40 } },
    ]);
  });

  it('takes the widest piece of an ayah that has no line to itself', () => {
    const targets = page(
      [
        [1, 100, 300],
        [2, 0, 90],
      ],
      [
        [2, 120, 300],
        [3, 0, 110],
      ],
    );
    expect(ayahBoxes(targets)[1]).toEqual({
      ordinal: 2,
      rect: { x: 120, y: 40, width: 180, height: 40 },
    });
  });
});
