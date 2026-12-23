import { describe, expect, it } from 'vitest';

import { ayahWithNumber, balancedWidth, paginate, type Block } from './shareCardLayout';

describe('ayahWithNumber', () => {
  it('closes the ayah with its number in Arabic-Indic digits, never alone on a line', () => {
    expect(ayahWithNumber('فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا', 5)).toBe(
      'فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا ٥',
    );
    expect(ayahWithNumber('x', 282).endsWith(' ٢٨٢')).toBe(true);
  });
});

describe('paginate', () => {
  const lines = (cards: ReturnType<typeof paginate>) =>
    cards.flat().reduce((sum, slice) => sum + slice.to - slice.from, 0);

  it('keeps what fits on one card', () => {
    expect(paginate([{ lines: [100, 100], gapBefore: 0 }], 500)).toEqual([
      [{ block: 0, from: 0, to: 2 }],
    ]);
  });

  it('continues on the next card between lines', () => {
    expect(paginate([{ lines: [100, 100, 100], gapBefore: 0 }], 250)).toEqual([
      [{ block: 0, from: 0, to: 2 }],
      [{ block: 0, from: 2, to: 3 }],
    ]);
  });

  it('counts the gap before a block inside a card, and drops it at the top of one', () => {
    const blocks: Block[] = [
      { lines: [100], gapBefore: 0 },
      { lines: [100], gapBefore: 60 },
    ];
    expect(paginate(blocks, 260)).toEqual([
      [
        { block: 0, from: 0, to: 1 },
        { block: 1, from: 0, to: 1 },
      ],
    ]);
    expect(paginate(blocks, 200)).toEqual([
      [{ block: 0, from: 0, to: 1 }],
      [{ block: 1, from: 0, to: 1 }],
    ]);
  });

  it('gives a line taller than a card its own card, and loses no line', () => {
    const blocks: Block[] = [{ lines: [50, 400, 50], gapBefore: 0 }];
    const cards = paginate(blocks, 300);
    expect(cards).toHaveLength(3);
    expect(lines(cards)).toBe(3);
  });
});

describe('balancedWidth', () => {
  it('narrows the text where that leaves no line loose', () => {
    const width = balancedWidth(1000, (w) => (w > 950 ? [990, 500, 300] : [930, 900, 300]), 3);
    expect(width).toBeLessThanOrEqual(950);
  });

  it('keeps the full width when no narrower one keeps the line count', () => {
    expect(balancedWidth(1000, () => [1, 2], 3)).toBe(1000);
  });
});
