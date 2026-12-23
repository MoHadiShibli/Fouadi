import { describe, expect, it } from 'vitest';

import { juzSpan, pageOfOrdinal } from '@/quran/divisions';
import { rangeOf } from '@/quran/ranges';
import { surahOfOrdinal } from '@/quran/reference';

import type { ReviewLogged } from './events';
import { coverage, review, T0 } from './fixtures';
import { DEFAULT_MODEL, DEFAULT_SCHEDULE } from './params';
import { replay } from './replay';
import { buildSchedule } from './scheduler';
import { DAY_MS, HOUR_MS } from './time';

const schedule = (events: Parameters<typeof replay>[0], now: number, pages = 5) =>
  buildSchedule(replay(events, DEFAULT_MODEL), now, { pages }, DEFAULT_SCHEDULE);

const MULK = { start: '67:1', end: '67:30' } as const;

describe('scheduler', () => {
  it('does not resurface a passage on the day it was assessed', () => {
    const events = [review({ day: 0, range: MULK, mistakes: 6 })];
    expect(schedule(events, T0 + 2 * HOUR_MS).due).toHaveLength(0);
    expect(schedule(events, T0 + 13 * HOUR_MS).due.length).toBeGreaterThan(0);
  });

  it('makes flawless new memorization due for a next-day follow-up', () => {
    const events = [review({ day: 0, range: MULK })];
    expect(schedule(events, T0 + 20 * HOUR_MS).due).toHaveLength(0);
    const nextDay = schedule(events, T0 + 1.2 * DAY_MS);
    expect(nextDay.due.length).toBeGreaterThan(0);
    expect(
      nextDay.due.every((c) => c.pool === 'consolidation' && c.reason === 'new-followup'),
    ).toBe(true);
  });

  it('marks difficult passages as relearning', () => {
    const events = [review({ day: 0, range: MULK, mistakes: 15 })];
    const result = schedule(events, T0 + DAY_MS);
    expect(result.due.every((c) => c.reason === 'relearning')).toBe(true);
  });

  it('lists declared, never-assessed memorization as baseline work, not due', () => {
    const result = schedule([coverage('added', 0, rangeOf(juzSpan(30)))], T0);
    expect(result.due).toHaveLength(0);
    expect(result.baseline.length).toBeGreaterThan(0);
    expect(result.baseline.every((c) => c.reason === 'baseline' && c.strength === null)).toBe(true);
    expect(result.suggested.length).toBeGreaterThan(0);
  });

  it('splits work at surah and page boundaries', () => {
    const result = schedule([coverage('added', 0, rangeOf(juzSpan(30)))], T0);
    for (const candidate of result.baseline) {
      expect(surahOfOrdinal(candidate.span.from)).toBe(surahOfOrdinal(candidate.span.to));
      expect(pageOfOrdinal(candidate.span.from)).toBe(pageOfOrdinal(candidate.span.to));
    }
  });

  it('keeps both new consolidation and overdue maintenance in the suggested session', () => {
    // An established surah, reviewed successfully many times, then left alone.
    const events: ReviewLogged[] = [];
    for (let day = 0; day <= 400; day += 20)
      events.push(review({ day, range: { start: '36:1', end: '36:83' } }));
    // Lots of fresh memorization, learned two days ago.
    events.push(review({ day: 598, range: { start: '2:1', end: '2:141' } }));
    const result = schedule(events, T0 + 600 * DAY_MS, 3);
    const pools = new Set(result.suggested.map((c) => c.pool));
    expect(pools).toEqual(new Set(['consolidation', 'maintenance']));
    const maintenance = result.due.filter((c) => c.pool === 'maintenance');
    expect(maintenance.length).toBeGreaterThan(0);
    expect(maintenance.every((c) => c.reason === 'overdue' || c.reason === 'due')).toBe(true);
  });

  it('brings strong memorization back within the learner’s review cycle', () => {
    const events: ReviewLogged[] = [];
    for (let day = 0; day <= 600; day += 25) events.push(review({ day, range: MULK }));
    const last = T0 + 600 * DAY_MS;
    const withCycle = (days: number, at: number) =>
      buildSchedule(
        replay(events, DEFAULT_MODEL),
        at,
        { pages: 5 },
        {
          ...DEFAULT_SCHEDULE,
          maxIntervalDays: days,
        },
      );

    expect(withCycle(30, last + 29 * DAY_MS).due).toHaveLength(0);
    const monthly = withCycle(30, last + 30 * DAY_MS);
    expect(monthly.due.length).toBeGreaterThan(0);
    expect(monthly.due.every((c) => c.reason === 'routine' && c.strength! > 75)).toBe(true);

    // A learner with a longer cycle is not asked yet.
    expect(withCycle(45, last + 30 * DAY_MS).due).toHaveLength(0);
    expect(withCycle(45, last + 45 * DAY_MS).due.length).toBeGreaterThan(0);
  });

  it('respects the daily budget but keeps the full due list', () => {
    const events = [review({ day: 0, range: { start: '2:1', end: '2:141' } })];
    const result = schedule(events, T0 + 2 * DAY_MS, 2);
    const used = result.suggested.reduce((sum, c) => sum + c.pages, 0);
    expect(used).toBeLessThanOrEqual(2);
    expect(result.due.length).toBeGreaterThan(result.suggested.length);
    expect(result.duePages).toBeGreaterThan(2);
  });

  it('budgets by ayat when the portion is counted in ayat', () => {
    const events = [review({ day: 0, range: { start: '2:1', end: '2:141' } })];
    const now = T0 + 2 * DAY_MS;
    const result = buildSchedule(
      replay(events, DEFAULT_MODEL),
      now,
      { ayahs: 30 },
      DEFAULT_SCHEDULE,
    );
    const ayahs = result.suggested.reduce((sum, c) => sum + c.ayahs, 0);
    expect(ayahs).toBeLessThanOrEqual(30);
    expect(ayahs).toBeGreaterThan(15);
    for (const c of result.due) expect(c.ayahs).toBe(c.span.to - c.span.from + 1);
  });

  it('always suggests something when work exists, even over budget', () => {
    const events = [review({ day: 0, range: { start: '2:1', end: '2:141' } })];
    expect(schedule(events, T0 + 2 * DAY_MS, 0.01).suggested).toHaveLength(1);
  });
});
