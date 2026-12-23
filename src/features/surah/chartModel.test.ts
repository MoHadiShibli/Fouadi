import { describe, expect, it } from 'vitest';

import { BAND_FLOORS } from '@/engine/summary';
import { DAY_MS } from '@/engine/time';

import { chartFrame, chartStops, hasRanges, nearestIndex, timeScale, ZONES } from './chartModel';
import type { SurahReview } from './surahView';

const NOW = Date.parse('2026-03-01T12:00:00Z');
const daysAgo = (days: number) => NOW - days * DAY_MS;

const review = (days: number, after: number | null, before: number | null = 60): SurahReview => ({
  id: `r${days}`,
  at: daysAgo(days),
  mistakes: 1,
  before,
  after,
});

describe('the memory chart’s window', () => {
  it('looks back a month, three months, or all the way to the first review', () => {
    expect(chartFrame('month', NOW, daysAgo(200), null).pastDays).toBe(30);
    expect(chartFrame('quarter', NOW, daysAgo(200), null).pastDays).toBe(90);
    expect(chartFrame('all', NOW, daysAgo(200), null).pastDays).toBe(200);
  });

  it('never squeezes a short history into a sliver', () => {
    expect(chartFrame('all', NOW, daysAgo(3), null).pastDays).toBe(14);
  });

  it('runs ahead as far as the projection, or a month without one', () => {
    const frame = chartFrame('all', NOW, daysAgo(20), NOW + 45 * DAY_MS);
    expect(frame.futureDays).toBe(45);
    expect(frame.from).toBe(daysAgo(20));
    expect(frame.to).toBe(NOW + 45 * DAY_MS);
    expect(chartFrame('all', NOW, daysAgo(20), null).futureDays).toBe(30);
  });

  it('offers the ranges only once history is longer than a month', () => {
    expect(hasRanges(NOW, daysAgo(10))).toBe(false);
    expect(hasRanges(NOW, daysAgo(31))).toBe(true);
  });
});

describe('where the cursor stops', () => {
  it('stops at each assessed review in view, oldest first, then at today', () => {
    const stops = chartStops(
      [review(40, 80), review(3, 92), review(9, null), review(10, 70)],
      daysAgo(30),
      NOW,
      88,
    );
    expect(stops.map((stop) => stop.review?.id ?? 'now')).toEqual(['r10', 'r3', 'now']);
    expect(stops.map((stop) => stop.strength)).toEqual([70, 92, 88]);
    expect(stops.at(-1)!.at).toBe(NOW);
  });

  it('has no stop for today until something was assessed', () => {
    expect(chartStops([], daysAgo(30), NOW, null)).toEqual([]);
  });

  it('finds the nearest stop, the later one on a tie', () => {
    expect(nearestIndex([10, 50, 90], 12)).toBe(0);
    expect(nearestIndex([10, 50, 90], 71)).toBe(2);
    expect(nearestIndex([10, 50, 90], 30)).toBe(1);
    expect(nearestIndex([], 30)).toBe(-1);
  });
});

describe('drawing', () => {
  it('runs time with the script: the past at the right in Arabic', () => {
    const frame = chartFrame('month', NOW, daysAgo(100), NOW + 30 * DAY_MS);
    const ltr = timeScale(frame, 300, 10, false);
    const rtl = timeScale(frame, 300, 10, true);
    expect(ltr(frame.from)).toBe(10);
    expect(ltr(frame.to)).toBe(290);
    expect(rtl(frame.from)).toBe(290);
    expect(rtl(frame.to)).toBe(10);
  });

  it('shades the bands from the same floors the index uses', () => {
    expect(ZONES).toEqual([
      { band: 'review', from: BAND_FLOORS.review, to: BAND_FLOORS.stable },
      { band: 'stable', from: BAND_FLOORS.stable, to: BAND_FLOORS.strong },
      { band: 'strong', from: BAND_FLOORS.strong, to: 100 },
    ]);
  });
});
