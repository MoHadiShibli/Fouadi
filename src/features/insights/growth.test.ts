import { describe, expect, it } from 'vitest';

import { coverage, reading, recital, T0 } from '@/engine/fixtures';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { DAY_MS } from '@/engine/time';
import type { SurahRow } from '@/features/heart/heartData';

import { bandSpread, growthOf } from './growth';

const day = (n: number) => T0 + n * DAY_MS;

describe('memorization over time', () => {
  const events = [
    coverage('added', 0, { start: '112:1', end: '114:6' }),
    recital({ day: 3, range: { start: '67:1', end: '67:30' } }),
    reading({ day: 4, range: { start: '2:1', end: '2:5' } }),
    coverage('removed', 6, { start: '113:1', end: '113:5' }),
  ];
  const { reviews, memorized } = replay(events, DEFAULT_MODEL);
  const growth = growthOf(events, reviews, day(10));

  it('grows with recitations and declarations, not readings, a point a day and one now', () => {
    expect(growth.map((point) => point.ayat)).toEqual([15, 45, 40, 40]);
    expect(growth.at(-1)!.at).toBe(day(10));
  });

  it('ends where the replay stands', () => {
    expect(growth.at(-1)!.ayat).toBe(memorized.reduce((sum, value) => sum + value, 0));
  });

  it('is empty before anything is memorized', () => {
    expect(growthOf([], [], day(1))).toEqual([]);
  });
});

describe('the spread by band', () => {
  const row = (surahId: number, visual: SurahRow['visual'], memorizedAyahs: number) =>
    ({ surahId, visual, summary: { memorizedAyahs } }) as unknown as SurahRow;

  it('counts surahs and memorized ayat in each band that has any, strongest first', () => {
    const spread = bandSpread([
      row(1, 'weak', 7),
      row(112, 'strong', 4),
      row(113, 'strong', 5),
      row(2, 'empty', 0),
      row(67, 'pearl', 30),
    ]);
    expect(spread).toEqual([
      { visual: 'pearl', surahs: 1, ayat: 30 },
      { visual: 'strong', surahs: 2, ayat: 9 },
      { visual: 'weak', surahs: 1, ayat: 7 },
    ]);
  });
});
