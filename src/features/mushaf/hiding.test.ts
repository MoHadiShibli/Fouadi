import { describe, expect, it } from 'vitest';

import {
  hiddenFrom,
  hiddenRuns,
  hideOrder,
  isHidden,
  numberHidden,
  revealNext,
  runLines,
  revealThrough,
  shownBefore,
  withHiddenNumbers,
} from './hiding';
import type { Target } from './targets';

const word = (ordinal: number, position: number, x: number, y: number): Target => ({
  kind: 'word',
  ordinal,
  position,
  rect: { x, y, width: 10, height: 20 },
});
const end = (ordinal: number, x: number, y: number): Target => ({
  kind: 'end',
  ordinal,
  rect: { x, y, width: 8, height: 20 },
});

// Two lines, read right to left: ayah 1 ends on line one, ayah 2 runs on to line two.
const targets: Target[] = [
  { kind: 'header', surah: 2, rect: { x: 0, y: 0, width: 200, height: 20 } },
  word(2, 2, 90, 20),
  word(1, 1, 180, 20),
  word(1, 2, 160, 20),
  word(1, 3, 140, 20),
  end(1, 130, 20),
  word(2, 1, 110, 20),
  word(3, 1, 130, 40),
  word(2, 3, 180, 40),
  word(2, 4, 160, 40),
  end(2, 150, 40),
];

describe('hiding the page to recite it', () => {
  const order = hideOrder(targets);

  it('orders the words as they are read, leaving numbers and headers out', () => {
    expect(order.map((w) => `${w.ordinal}:${w.position}`)).toEqual([
      '1:1',
      '1:2',
      '1:3',
      '2:1',
      '2:2',
      '2:3',
      '2:4',
      '3:1',
    ]);
  });

  it('reveals a word at a time', () => {
    expect(revealNext(order, 0, 'word')).toBe(1);
    expect(revealNext(order, 7, 'word')).toBe(8);
    expect(revealNext(order, 8, 'word')).toBe(8);
  });

  it('reveals to the end of the line the next word is on', () => {
    expect(revealNext(order, 0, 'line')).toBe(5);
    expect(revealNext(order, 4, 'line')).toBe(5);
    expect(revealNext(order, 5, 'line')).toBe(8);
  });

  it('reveals to the end of the ayah the next word is in', () => {
    expect(revealNext(order, 0, 'ayah')).toBe(3);
    expect(revealNext(order, 3, 'ayah')).toBe(7);
    expect(revealNext(order, 1, 'ayah')).toBe(3);
  });

  it('reveals the whole page at once', () => {
    expect(revealNext(order, 2, 'page')).toBe(8);
  });

  it('reveals through an ayah whose number is tapped, never hiding what is shown', () => {
    expect(revealThrough(order, 0, 2)).toBe(7);
    expect(revealThrough(order, 7, 1)).toBe(7);
  });

  it('marks the hidden words in one run per line and ayah, sparing the numbers', () => {
    expect(hiddenRuns(order, 8)).toEqual([]);
    expect(hiddenRuns(order, 1)).toEqual([
      { x: 140, y: 20, width: 30, height: 20 },
      { x: 90, y: 20, width: 30, height: 20 },
      { x: 160, y: 40, width: 30, height: 20 },
      { x: 130, y: 40, width: 10, height: 20 },
    ]);
  });

  it('lifts the line under a run clear of a surah header that starts at its foot', () => {
    const run = { x: 10, y: 20, width: 50, height: 20 };
    // Nothing near: along the run's foot.
    expect(runLines([run], [{ x: 0, y: 100, width: 200, height: 30 }])).toEqual([
      { x: 10, y: 38.5, width: 50 },
    ]);
    // A header begins where the run ends: the line sits just above it.
    expect(runLines([run], [{ x: 0, y: 38, width: 200, height: 30 }])).toEqual([
      { x: 10, y: 33.5, width: 50 },
    ]);
  });

  it('runs on across the end of an ayah when the numbers are hidden too', () => {
    expect(hiddenRuns(order, 1, true)).toEqual([
      { x: 90, y: 20, width: 80, height: 20 },
      { x: 130, y: 40, width: 60, height: 20 },
    ]);
  });

  it('reaches over a hidden number at the end of a line too', () => {
    // Ayah 3's number ends line two, left of its word.
    const ended: Target[] = [...targets, end(3, 116, 40)];
    const words = hideOrder(ended);
    const runs = hiddenRuns(withHiddenNumbers(words, 5, ended), 0, true);
    expect(runs).toEqual([{ x: 116, y: 40, width: 74, height: 20 }]);
    // Ayah 1 shown whole: its number is no part of what is hidden.
    expect(withHiddenNumbers(words, 3, ended).some((w) => w.ordinal === 1)).toBe(false);
  });

  it('hides the number of an ayah until its last word is revealed', () => {
    // Ayah 1's number follows its third word; ayah 3's its first.
    const one = { ordinal: 1, position: 4 };
    const three = { ordinal: 3, position: 2 };
    expect(numberHidden(one, null)).toBe(true);
    expect(numberHidden(one, { ordinal: 1, position: 3 })).toBe(true);
    expect(numberHidden(one, { ordinal: 2, position: 1 })).toBe(false);
    // The whole page shown: just past its last word, so the last number shows too.
    expect(numberHidden(three, hiddenFrom(order, 8))).toBe(false);
  });

  it('hides every word from the place hiding begins, and none before it', () => {
    const from = { ordinal: 2, position: 3 };
    expect(isHidden({ ordinal: 2, position: 2 }, from)).toBe(false);
    expect(isHidden({ ordinal: 2, position: 3 }, from)).toBe(true);
    expect(isHidden({ ordinal: 5, position: 1 }, from)).toBe(true);
    expect(isHidden({ ordinal: 1, position: 9 }, from)).toBe(false);
    expect(isHidden({ ordinal: 1, position: 1 }, null)).toBe(true);
    // The order's words hidden are exactly those after the count shown.
    for (let shown = 0; shown <= 8; shown++) {
      const at = hiddenFrom(order, shown);
      expect(order.filter((word) => isHidden(word, at)).length).toBe(8 - shown);
    }
  });

  it('keeps one place where hiding begins, the same on every page', () => {
    expect(shownBefore(order, null)).toBe(0);
    expect(shownBefore(order, { ordinal: 2, position: 1 })).toBe(3);
    expect(shownBefore(order, { ordinal: 0, position: 1 })).toBe(0);
    expect(shownBefore(order, { ordinal: 9, position: 1 })).toBe(8);
    expect(hiddenFrom(order, 3)).toEqual({ ordinal: 2, position: 1 });
    // All shown: just past the last word, so the next page's first word stays hidden.
    expect(hiddenFrom(order, 8)).toEqual({ ordinal: 3, position: 1.5 });
    expect(shownBefore(order, { ordinal: 4, position: 1 })).toBe(8);
    for (let shown = 0; shown <= 8; shown++) {
      expect(shownBefore(order, hiddenFrom(order, shown))).toBe(shown);
    }
    expect(hiddenFrom([], 0)).toBeNull();
  });
});
