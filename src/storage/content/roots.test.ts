import { describe, expect, it } from 'vitest';

import { rootsOf } from './roots';

describe('rootsOf', () => {
  it('keeps a root and its count', () => {
    expect(rootsOf('قدر', 132)).toEqual([{ root: 'قدر', count: 132 }]);
  });

  it('reads a word of two roots, whose counts the database keeps as text', () => {
    expect(rootsOf('مِن/ما', 'مِن: 3226، ما: 2591')).toEqual([
      { root: 'مِن', count: 3226 },
      { root: 'ما', count: 2591 },
    ]);
    expect(rootsOf('يا/أي', 'يا: 361, أي: 215')).toEqual([
      { root: 'يا', count: 361 },
      { root: 'أي', count: 215 },
    ]);
  });

  it('gives nothing it cannot read, so no count shows as NaN', () => {
    expect(rootsOf(null, null)).toEqual([]);
    expect(rootsOf('قدر', null)).toEqual([]);
    expect(rootsOf('قدر', Number.NaN)).toEqual([]);
    expect(rootsOf('مِن/ما', 'كثير')).toEqual([]);
    expect(rootsOf(null, 12)).toEqual([]);
  });
});
