import { describe, expect, it } from 'vitest';

import { footnoteParts } from './footnotes';

describe('footnoteParts', () => {
  it('splits a text at its footnote marks, in order', () => {
    expect(footnoteParts('قال ⟦1⟧ ثم ⟦2⟧.')).toEqual([
      { text: 'قال ' },
      { note: 1 },
      { text: ' ثم ' },
      { note: 2 },
      { text: '.' },
    ]);
  });

  it('keeps a text without notes whole, and drops empty pieces', () => {
    expect(footnoteParts('بلا حواش')).toEqual([{ text: 'بلا حواش' }]);
    expect(footnoteParts('⟦1⟧')).toEqual([{ note: 1 }]);
    expect(footnoteParts('')).toEqual([]);
  });
});
