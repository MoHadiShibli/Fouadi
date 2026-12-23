import { describe, expect, it } from 'vitest';

import { declutter, nameWidth, type NamePlace } from './names';

const place = (id: number, x: number, y: number, size = 10, name = 'Al-Baqarah'): NamePlace => ({
  id,
  name,
  size,
  x,
  y,
});

describe('name placement', () => {
  it('measures a name by its letters and size', () => {
    expect(nameWidth('abcd', 10)).toBeCloseTo(22);
    expect(nameWidth('abcd', 20)).toBeCloseTo(44);
  });

  it('keeps names that are clear of one another', () => {
    const places = [place(1, 0, 0), place(2, 200, 0), place(3, 0, 40)];
    expect(declutter(places).map((p) => p.id)).toEqual([1, 2, 3]);
  });

  it('drops the smaller of two names that would sit on one another', () => {
    const big = place(1, 100, 100, 14);
    const small = place(2, 110, 102, 8);
    expect(declutter([small, big]).map((p) => p.id)).toEqual([1]);
  });

  it('keeps names side by side on a line when there is room between them', () => {
    const left = place(1, 0, 0, 10, 'Sad');
    const right = place(2, 60, 0, 10, 'Qaf');
    expect(declutter([left, right])).toHaveLength(2);
  });

  it('decides ties by surah number, whatever the order given', () => {
    const a = place(5, 0, 0);
    const b = place(6, 5, 0);
    expect(declutter([a, b]).map((p) => p.id)).toEqual([5]);
    expect(declutter([b, a]).map((p) => p.id)).toEqual([5]);
  });

  it('does not change the list it is given', () => {
    const places = [place(2, 0, 0, 8), place(1, 3, 0, 14)];
    declutter(places);
    expect(places.map((p) => p.id)).toEqual([2, 1]);
  });
});
