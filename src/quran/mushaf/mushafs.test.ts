import { describe, expect, it } from 'vitest';

import { MUSHAFS, getMushaf, mushafBySlug } from './mushafs';

describe('mushafs', () => {
  it('finds a mushaf by its id and by its slug', () => {
    expect(getMushaf(2).slug).toBe('madinah-1405');
    expect(mushafBySlug('indopak-16')).toMatchObject({ id: 7, pages: 548, lines: 16 });
    for (const mushaf of MUSHAFS) expect(mushafBySlug(mushaf.slug)).toBe(mushaf);
  });

  it('refuses a mushaf it does not know', () => {
    expect(() => getMushaf(3)).toThrow(RangeError);
  });
});
