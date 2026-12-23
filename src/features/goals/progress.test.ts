// Goals: a range to memorize, review or read, by a day.

import { describe, expect, it } from 'vitest';

import { EventError, isFutureEvent, validateEvent, type AppEvent } from '@/engine/events';
import { goalsOf } from '@/engine/goals';
import { at, coverage, reading, recital, T0 } from '@/engine/fixtures';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { DAY_MS } from '@/engine/time';
import { hizbSpan, juzSpan, pageSpan } from '@/quran/divisions';
import { ordinalOf, REFERENCE_BUNDLE_ID } from '@/quran/reference';

import { lastDayOf, nextAyahOf, nextReviewOf, progressOf, todayOf, unitOfRange } from './progress';

const MULK = { start: '67:1', end: '67:30' } as const;
const day = (n: number) => T0 + n * DAY_MS;
const dateOf = (n: number) => {
  const d = new Date(day(n));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const goal = (
  goalId: string,
  n: number,
  kind: 'memorize' | 'review' | 'read',
  by: number,
  id = `${goalId}-${n}`,
) => ({
  type: 'goal.set' as const,
  id,
  v: 1 as const,
  recordedAt: at(n),
  goalId,
  kind,
  ranges: [MULK],
  by: dateOf(by),
  referenceBundleId: REFERENCE_BUNDLE_ID,
});
const removed = (goalId: string, n: number) => ({
  type: 'goal.removed' as const,
  id: `${goalId}-x${n}`,
  v: 1 as const,
  recordedAt: at(n),
  goalId,
});

describe('goal events', () => {
  it('validates a goal and its removal, and refuses a bad one', () => {
    expect(validateEvent(goal('g', 0, 'read', 10))).toEqual(goal('g', 0, 'read', 10));
    expect(validateEvent(removed('g', 1))).toEqual(removed('g', 1));
    expect(isFutureEvent(goal('g', 0, 'read', 10))).toBe(false);
    expect(() => validateEvent({ ...goal('g', 0, 'read', 10), kind: 'test' })).toThrow(EventError);
    expect(() => validateEvent({ ...goal('g', 0, 'read', 10), by: '10/12/2026' })).toThrow(
      EventError,
    );
    expect(() => validateEvent({ ...goal('g', 0, 'read', 10), ranges: [] })).toThrow(EventError);
  });

  it('takes a start day, which must be a day no later than the last', () => {
    const later = { ...goal('g', 0, 'read', 10), from: dateOf(3) };
    expect(validateEvent(later)).toEqual(later);
    expect(goalsOf([later])[0]!.from).toBe(dateOf(3));
    expect(goalsOf([goal('g', 0, 'read', 10)])[0]!.from).toBeNull();
    expect(() => validateEvent({ ...later, from: '3/5/2026' })).toThrow(EventError);
    expect(() => validateEvent({ ...later, from: dateOf(11) })).toThrow(EventError);
  });
});

describe('goalsOf', () => {
  it('keeps the latest of each goal, from when it was first set, until removed', () => {
    const events = [
      goal('a', 0, 'read', 20),
      goal('a', 2, 'review', 30),
      goal('b', 1, 'memorize', 10),
    ];
    const goals = goalsOf(events);
    expect(goals.map((g) => g.id)).toEqual(['b', 'a']);
    expect(goals[1]!.kind).toBe('review');
    expect(goals[1]!.since).toBe(day(0));
    expect(goalsOf([...events, removed('a', 3)]).map((g) => g.id)).toEqual(['b']);
  });
});

describe('progress and pace', () => {
  const progress = (events: AppEvent[], kind: 'memorize' | 'review' | 'read', now: number) =>
    progressOf(
      goalsOf([...events, goal('g', 0, kind, 9)]).find((g) => g.id === 'g')!,
      replay([...events, goal('g', 0, kind, 9)], DEFAULT_MODEL),
      now,
    );

  it('counts a reading goal by what was read since it was set', () => {
    const p = progress(
      [
        reading({ day: -1, range: MULK }),
        reading({ day: 2, range: { start: '67:1', end: '67:15' } }),
      ],
      'read',
      day(4),
    );
    expect(p.total).toBe(30);
    expect(p.done).toBe(15);
    expect(p.share).toBe(0.5);
    expect(p.daysLeft).toBe(6);
    expect(p.perDay).toEqual({ amount: 3, unit: 'ayah' });
    expect(p.pace).toBe('ahead');
  });

  it('counts a review goal only by recitations from memory', () => {
    const p = progress(
      [reading({ day: 1, range: MULK }), recital({ day: 1, range: MULK })],
      'review',
      day(1),
    );
    expect(p.done).toBe(30);
    expect(p.pace).toBe('done');
    expect(p.perDay).toBeNull();
  });

  it('counts a memorization goal by what is memorized, and says when it is behind or overdue', () => {
    const half = [coverage('added', 0, { start: '67:1', end: '67:10' })];
    expect(progress(half, 'memorize', day(8)).pace).toBe('behind');
    expect(progress(half, 'memorize', day(8)).done).toBe(10);
    expect(progress(half, 'memorize', day(12)).pace).toBe('overdue');
    expect(progress(half, 'memorize', day(12)).daysLeft).toBe(0);
  });

  it('ends the last day at its end', () => {
    expect(new Date(lastDayOf('2026-03-05')).getHours()).toBe(23);
  });

  it('asks nothing before a later start, then counts the pace and the work from it', () => {
    const later = (events: AppEvent[], now: number) => {
      const all = [...events, { ...goal('g', 0, 'read', 9), from: dateOf(5) }];
      return progressOf(goalsOf(all)[0]!, replay(all, DEFAULT_MODEL), now);
    };
    const early = [reading({ day: 2, range: MULK })];
    expect(later(early, day(3)).pace).toBe('upcoming');
    expect(later(early, day(3)).perDay).toBeNull();
    // A reading before the start does not count towards it.
    expect(later(early, day(6)).done).toBe(0);
    const started = [reading({ day: 6, range: { start: '67:1', end: '67:15' } })];
    const p = later(started, day(7));
    expect(p.done).toBe(15);
    // Five days, from the 5th to the 9th; two of them gone by the 7th.
    expect(p.expected).toBeCloseTo(2 / 5);
    expect(p.daysLeft).toBe(3);
    expect(p.perDay).toEqual({ amount: 5, unit: 'ayah' });
  });
});

describe('what moves a reading goal', () => {
  const readGoal = goal('g', 0, 'read', 9);
  const mulk = { from: ordinalOf(67, 1), to: ordinalOf(67, 30) };

  it('counts recitation from memory and the Mushaf’s own sittings, each ayah once', () => {
    const events: AppEvent[] = [recital({ day: 1, range: { start: '67:1', end: '67:10' } })];
    const all = [...events, readGoal];
    const sittings = [{ startedAt: day(2), endedAt: day(2) + 600_000, spans: [mulk], minutes: 10 }];
    const p = progressOf(goalsOf(all)[0]!, replay(all, DEFAULT_MODEL), day(3), sittings);
    expect(p.done).toBe(30);
    expect(p.pace).toBe('done');
  });

  it('leaves a review goal to recitation from memory', () => {
    const all = [reading({ day: 1, range: MULK }), goal('g', 0, 'review', 9)];
    const p = progressOf(goalsOf(all)[0]!, replay(all, DEFAULT_MODEL), day(2));
    expect(p.done).toBe(0);
  });
});

describe('a goal’s unit', () => {
  it('is taken from the event, ayat for goals set before units, and checked', () => {
    expect(goalsOf([goal('g', 0, 'read', 9)])[0]!.unit).toBe('ayah');
    const paged = { ...goal('g', 0, 'read', 9), unit: 'page' as const };
    expect(validateEvent(paged)).toEqual(paged);
    expect(goalsOf([paged])[0]!.unit).toBe('page');
    expect(validateEvent({ ...paged, unit: 'rub' })).toEqual({ ...paged, unit: 'rub' });
    expect(() => validateEvent({ ...paged, unit: 'chapter' })).toThrow(EventError);
    // Minutes are only ever a number of them: all of a range is not counted in minutes.
    expect(() => validateEvent({ ...paged, unit: 'minute' })).toThrow(EventError);
  });

  it('is suggested by the range: whole juz, hizb or pages, else ayat', () => {
    expect(unitOfRange([juzSpan(30)])).toBe('juz');
    expect(unitOfRange([juzSpan(29), juzSpan(30)])).toBe('juz');
    expect(unitOfRange([hizbSpan(59)])).toBe('hizb');
    expect(unitOfRange([pageSpan(562), pageSpan(563)])).toBe('page');
    expect(unitOfRange([{ from: ordinalOf(67, 1), to: ordinalOf(67, 10) }])).toBe('ayah');
  });

  it('measures in its unit, and steps a small amount a day down a unit', () => {
    const juz = {
      ...goal('g', 0, 'read', 9),
      ranges: [{ start: '78:1', end: '114:6' } as const],
      unit: 'juz' as const,
    };
    const all = [juz];
    const p = progressOf(goalsOf(all)[0]!, replay(all, DEFAULT_MODEL), day(1));
    expect(p.unit).toBe('juz');
    // A whole juz is one juz, whatever its pages.
    expect(p.total).toBeCloseTo(1, 6);
    // One juz over nine days: under a juz a day, so in pages.
    expect(p.perDay!.unit).toBe('page');
  });
});

describe('Home’s goal row', () => {
  it('says what was read today, and where to go on reading', () => {
    const all = [
      goal('g', 0, 'read', 9),
      reading({ day: 0.5, range: { start: '67:1', end: '67:5' } }),
      reading({ day: 3, range: { start: '67:6', end: '67:12' } }),
    ];
    const g = goalsOf(all)[0]!;
    const history = replay(all, DEFAULT_MODEL);
    expect(todayOf(g, history, day(3) + 3_600_000)).toEqual({ amount: 7, unit: 'ayah' });
    expect(nextAyahOf(g, history)).toBe(ordinalOf(67, 13));
  });

  it('offers the next passage not reviewed, within its surah and page', () => {
    const all = [
      goal('g', 0, 'review', 9),
      recital({ day: 1, range: { start: '67:1', end: '67:3' } }),
    ];
    const next = nextReviewOf(goalsOf(all)[0]!, replay(all, DEFAULT_MODEL));
    expect(next!.from).toBe(ordinalOf(67, 4));
    expect(next!.to).toBeGreaterThanOrEqual(next!.from);
    expect(next!.to).toBeLessThanOrEqual(ordinalOf(67, 30));
  });
});
