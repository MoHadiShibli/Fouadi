import { describe, expect, it } from 'vitest';

import { packUnits, placeUnits, unpackUnits } from './units';

describe('a mushaf line’s units', () => {
  const units = [
    { text: 'ﱁ', end: false },
    { text: 'ﱂ ﱃ', end: false },
    { text: 'ﱄ', end: true },
    { text: 'ﱅ', end: false },
  ];

  it('pack into one string and come back the same', () => {
    const packed = packUnits(units);
    expect(packed).toBe('ﱁ\tﱂ ﱃ\tﱄ\nﱅ');
    expect(unpackUnits(packed)).toEqual(units);
  });

  it('keep an end marker that closes the line', () => {
    const closing = [
      { text: 'قُلۡ', end: false },
      { text: '١', end: true },
    ];
    expect(packUnits(closing)).toBe('قُلۡ\t١\n');
    expect(unpackUnits('قُلۡ\t١\n')).toEqual(closing);
    expect(unpackUnits('')).toEqual([]);
  });

  it('refuse a unit that contains a separator', () => {
    expect(() => packUnits([{ text: 'a\tb', end: false }])).toThrow();
    expect(() => packUnits([{ text: '', end: false }])).toThrow();
  });

  it('know which ayah and position each unit is, from the first one', () => {
    // The line opens at ayah 10's third unit; its end marker moves on to ayah 11.
    expect(placeUnits('ﱁ\tﱂ ﱃ\tﱄ\nﱅ', 10, 3)).toEqual([
      { text: 'ﱁ', end: false, ordinal: 10, position: 3 },
      { text: 'ﱂ ﱃ', end: false, ordinal: 10, position: 4 },
      { text: 'ﱄ', end: true, ordinal: 10, position: 5 },
      { text: 'ﱅ', end: false, ordinal: 11, position: 1 },
    ]);
  });
});
