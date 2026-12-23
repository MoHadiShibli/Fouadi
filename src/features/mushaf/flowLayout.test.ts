import { describe, expect, it } from 'vitest';

import { linesOfPage, partUnits } from './flowLayout';

// A surah of five ayat over 12 units, laid out in five lines; ayat 1–2 begin on page 7, 3–5 on 8.
const units = [1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5].map((ordinal) => ({ ordinal }));
const lineStarts = [0, 3, 5, 8, 10];
const pageOf = (ordinal: number) => (ordinal <= 2 ? 7 : 8);

describe('the continuous text across pages', () => {
  it('gives each line to the page its first word begins on, every line once and in order', () => {
    // Line 2 starts with ayah 2's last word, begun on page 7: it stays with page 7.
    expect(linesOfPage(lineStarts, units, pageOf, 7)).toEqual({ first: 0, last: 2 });
    expect(linesOfPage(lineStarts, units, pageOf, 8)).toEqual({ first: 3, last: 4 });
    expect(linesOfPage(lineStarts, units, pageOf, 9)).toBeNull();
  });

  it('sets a part with one line more, cut off, unless it ends the surah', () => {
    expect(partUnits(lineStarts, units.length, 0, 2)).toEqual({
      from: 0,
      to: 8,
      through: 10,
      keep: 3,
    });
    expect(partUnits(lineStarts, units.length, 3, 4)).toEqual({
      from: 8,
      to: 12,
      through: 12,
      keep: undefined,
    });
    // The part before the surah's last line: the extra line is the last.
    expect(partUnits(lineStarts, units.length, 0, 3)).toEqual({
      from: 0,
      to: 10,
      through: 12,
      keep: 4,
    });
  });

  it('covers the surah: the parts of its pages join end to start', () => {
    const seven = linesOfPage(lineStarts, units, pageOf, 7)!;
    const eight = linesOfPage(lineStarts, units, pageOf, 8)!;
    const a = partUnits(lineStarts, units.length, seven.first, seven.last);
    const b = partUnits(lineStarts, units.length, eight.first, eight.last);
    expect(a.from).toBe(0);
    expect(b.from).toBe(a.to);
    expect(b.to).toBe(units.length);
  });
});
