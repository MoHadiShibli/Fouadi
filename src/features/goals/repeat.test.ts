// What a goal may ask: all of a range, an amount of it in any unit (minutes too) or any amount, by
// a day or every day, week or month.

import { describe, expect, it } from 'vitest';

import { EventError, validateEvent, type AppEvent } from '@/engine/events';
import { at, coverage, reading, recital, T0 } from '@/engine/fixtures';
import { goalsOf } from '@/engine/goals';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { DAY_MS } from '@/engine/time';
import { dayOfMonth } from '@/i18n/format';
import { pageSpan, rubSpan } from '@/quran/divisions';
import { rangeOf, surahSpan, type AyahRange } from '@/quran/ranges';
import { AYAH_COUNT, ordinalOf, REFERENCE_BUNDLE_ID } from '@/quran/reference';

import {
  endedOf,
  firstDayOf,
  lastDayOf,
  measure,
  onHome,
  periodStartOf,
  progressOf,
  repeatOf,
  unitsFor,
} from './progress';

const MULK = { start: '67:1', end: '67:30' } as const;
const day = (n: number) => T0 + n * DAY_MS;
const HOUR = 3_600_000;

const repeating = (
  kind: 'memorize' | 'review' | 'read',
  amount: number,
  every: 'day' | 'week' | 'month',
  unit: 'page' | 'ayah' = 'ayah',
  ranges: readonly AyahRange[] = [MULK],
) => ({
  type: 'goal.set' as const,
  id: `r-${kind}-${every}`,
  v: 1 as const,
  recordedAt: at(0),
  goalId: 'r',
  kind,
  ranges,
  unit,
  amount,
  every,
  referenceBundleId: REFERENCE_BUNDLE_ID,
});

const dated = (goalId: string, n: number, by: string) => ({
  type: 'goal.set' as const,
  id: `${goalId}-${n}`,
  v: 1 as const,
  recordedAt: at(n),
  goalId,
  kind: 'read' as const,
  ranges: [MULK],
  by,
  referenceBundleId: REFERENCE_BUNDLE_ID,
});

describe('a goal that repeats, as an event', () => {
  it('takes an amount and a period in place of the days, and a name', () => {
    const event = { ...repeating('read', 20, 'week', 'page'), name: 'وِرد القراءة' };
    expect(validateEvent(event)).toEqual(event);
    expect(goalsOf([event])[0]).toMatchObject({
      by: null,
      every: 'week',
      amount: 20,
      any: false,
      name: 'وِرد القراءة',
      unit: 'page',
    });
    expect(goalsOf([dated('d', 0, '2026-03-01')])[0]).toMatchObject({
      every: null,
      amount: null,
      any: false,
      name: null,
    });
  });

  it("reads the first builds' amount every day", () => {
    const { amount: _amount, every: _every, ...rest } = repeating('read', 1, 'day');
    const legacy = { ...rest, daily: 7 };
    expect(validateEvent(legacy)).toEqual(legacy);
    expect(goalsOf([legacy])[0]).toMatchObject({ every: 'day', amount: 7 });
  });

  it('takes all of a range or any amount on a period, and an amount or minutes by a day', () => {
    const event = repeating('read', 20, 'week', 'page');
    const { amount: _amount, ...allOfIt } = event;
    const { every: _every, ...byDay } = { ...event, by: '2026-03-01' };
    const minutes = { ...byDay, unit: 'minute' as const, amount: 600 };
    for (const good of [allOfIt, { ...allOfIt, any: true as const }, byDay, minutes]) {
      expect(validateEvent(good)).toEqual(good);
    }
    expect(goalsOf([allOfIt])[0]).toMatchObject({ every: 'week', amount: null, any: false });
    expect(goalsOf([{ ...allOfIt, any: true as const }])[0]!.any).toBe(true);
    expect(goalsOf([byDay])[0]).toMatchObject({ every: null, amount: 20, by: '2026-03-01' });
  });

  it('refuses any amount by a day, minutes without a number, or a day that is not one', () => {
    const event = repeating('read', 20, 'week', 'page');
    const { every: _every, ...noPeriod } = event;
    const { amount: _a, every: _e, ...neither } = event;
    const { every: _p, ...dated } = { ...event, by: '2026-03-01' };
    for (const bad of [
      { ...event, from: '1 February' },
      { ...event, by: '1 March' },
      { ...event, from: '2026-03-02', by: '2026-03-01' },
      { ...event, every: 'year' },
      { ...event, amount: 0 },
      { ...event, amount: Number.NaN },
      { ...event, daily: 3 },
      { ...event, name: '   ' },
      { ...event, name: 'x'.repeat(41) },
      { ...event, any: true },
      { ...event, amount: undefined, any: false },
      { ...dated, amount: undefined, any: true },
      { ...event, amount: undefined, unit: 'minute' },
      { ...event, unit: 'chapter' },
      noPeriod,
      neither,
    ]) {
      expect(() => validateEvent(bad)).toThrow(EventError);
    }
  });

  it('lists dated goals by their last day, then those that repeat', () => {
    const goals = goalsOf([
      { ...repeating('read', 2, 'day'), goalId: 'daily' },
      dated('late', 0, '2026-03-09'),
      dated('soon', 1, '2026-02-04'),
    ]);
    expect(goals.map((goal) => goal.id)).toEqual(['soon', 'late', 'daily']);
  });
});

describe('a goal that repeats until a day', () => {
  it('takes a last day, and is still listed with those that repeat', () => {
    const event = { ...repeating('review', 60, 'day'), unit: 'minute' as const, by: '2026-02-12' };
    expect(validateEvent(event)).toEqual(event);
    expect(goalsOf([event])[0]).toMatchObject({ every: 'day', by: '2026-02-12', amount: 60 });
    const goals = goalsOf([{ ...event, goalId: 'until' }, dated('later', 1, '2026-03-04')]);
    expect(goals.map((goal) => goal.id)).toEqual(['later', 'until']);
  });

  it('ends its last period on its last day, and reads as it stood once that day has passed', () => {
    // Weeks begin on Saturday, 3 January 2026; the goal stops on Wednesday the 7th.
    const event = { ...repeating('read', 10, 'week'), by: '2026-01-07' };
    const events: AppEvent[] = [event, reading({ day: 4, range: { start: '67:1', end: '67:6' } })];
    const history = replay(events, DEFAULT_MODEL);
    const goal = goalsOf(events)[0]!;
    const during = repeatOf(goal, history, day(4) + HOUR, 'gregorian');
    expect(during.until).toBe(lastDayOf('2026-01-07') + 1);
    expect(during.done).toBe(6);
    expect(endedOf(goal, day(4) + HOUR)).toBe(false);
    const after = repeatOf(goal, history, day(20), 'gregorian');
    expect(endedOf(goal, day(20))).toBe(true);
    expect(after.since).toBe(during.since);
    expect(after.done).toBe(6);
    expect(endedOf(goalsOf([repeating('read', 10, 'week')])[0]!, day(400))).toBe(false);
  });
});

describe('a goal that repeats from a later day, as through Ramadan', () => {
  it('takes a first day alone, or one not after its last day', () => {
    const event = { ...repeating('read', 1, 'day', 'page'), from: '2026-02-18' };
    expect(validateEvent(event)).toEqual(event);
    const through = { ...event, by: '2026-03-19' };
    expect(validateEvent(through)).toEqual(through);
    expect(goalsOf([event])[0]).toMatchObject({ every: 'day', from: '2026-02-18', by: null });
  });

  it('asks nothing before its first day, and counts its first week from that day', () => {
    // Weeks begin on Saturday, 3 January 2026; the goal begins on Wednesday the 7th.
    const event = { ...repeating('read', 10, 'week'), from: '2026-01-07' };
    const events: AppEvent[] = [
      event,
      // Monday the 5th, before it began; Thursday the 8th.
      reading({ day: 4, range: { start: '67:1', end: '67:6' } }),
      reading({ day: 7, range: { start: '67:7', end: '67:9' } }),
    ];
    const history = replay(events, DEFAULT_MODEL);
    const goal = goalsOf(events)[0]!;
    const before = repeatOf(goal, history, day(4) + HOUR, 'gregorian');
    expect(before.upcoming).toBe(true);
    expect(before.done).toBe(0);
    const during = repeatOf(goal, history, day(7) + HOUR, 'gregorian');
    expect(during.upcoming).toBe(false);
    expect(during.since).toBe(firstDayOf('2026-01-07'));
    expect(during.done).toBe(3);
    // Home shows it from its first day.
    expect(onHome(goal, history, day(4) + HOUR, 'gregorian')).toBe(false);
    expect(onHome(goal, history, day(7) + HOUR, 'gregorian')).toBe(true);
  });

  it('runs a longer period on from its first day', () => {
    // Every 2 weeks from the week of the 7th (from Saturday the 3rd): the next from the 17th.
    const event = { ...repeating('read', 10, 'week'), everyCount: 2, from: '2026-01-07' };
    const goal = goalsOf([event])[0]!;
    const history = replay([event], DEFAULT_MODEL);
    expect(repeatOf(goal, history, day(10) + HOUR, 'gregorian').since).toBe(
      firstDayOf('2026-01-07'),
    );
    expect(repeatOf(goal, history, day(17) + HOUR, 'gregorian').since).toBe(
      firstDayOf('2026-01-17'),
    );
  });

  it('leaves a goal without a first day as it was: all of its period counts', () => {
    const goal = goalsOf([repeating('read', 10, 'week')])[0]!;
    const history = replay([repeating('read', 10, 'week')], DEFAULT_MODEL);
    const progress = repeatOf(goal, history, day(4) + HOUR, 'gregorian');
    expect(progress.upcoming).toBe(false);
    expect(progress.since).toBe(firstDayOf('2026-01-03'));
  });
});

describe('when a period begins', () => {
  // Friday 20 November 2026, 10 Jumada al-Akhirah 1448 (Umm al-Qura).
  const friday = new Date(2026, 10, 20, 15, 30).getTime();

  it('begins a day at midnight, and a week on Saturday', () => {
    expect(periodStartOf('day', friday, 'gregorian')).toBe(new Date(2026, 10, 20).getTime());
    expect(periodStartOf('week', friday, 'gregorian')).toBe(new Date(2026, 10, 14).getTime());
    const saturday = new Date(2026, 10, 21, 9).getTime();
    expect(periodStartOf('week', saturday, 'gregorian')).toBe(new Date(2026, 10, 21).getTime());
  });

  it("begins a month on its first day in the reader's calendar", () => {
    expect(periodStartOf('month', friday, 'gregorian')).toBe(new Date(2026, 10, 1).getTime());
    expect(periodStartOf('month', friday, 'hijri')).toBe(new Date(2026, 10, 11).getTime());
  });
});

describe('how far this period has come', () => {
  const now = day(40) + HOUR;
  const run = (
    events: AppEvent[],
    held?: Uint8Array,
    calendar: 'gregorian' | 'hijri' = 'gregorian',
  ) => repeatOf(goalsOf(events)[0]!, replay(events, DEFAULT_MODEL), now, calendar, [], held);

  it('counts what was read of its range in this week only, each ayah once', () => {
    const progress = run([
      repeating('read', 10, 'week'),
      reading({ day: 40, range: { start: '67:1', end: '67:6' } }),
      reading({ day: 40, range: { start: '67:4', end: '67:8' } }),
      // Last week, and outside its range: neither counts.
      reading({ day: 33, range: { start: '67:9', end: '67:30' } }),
      reading({ day: 40, range: { start: '1:1', end: '1:7' } }),
    ]);
    expect(progress).toMatchObject({ every: 'week', target: 10, done: 8, finished: false });
    expect(progress.share).toBeCloseTo(0.8, 9);
    expect(progress.since).toBe(periodStartOf('week', now, 'gregorian'));
  });

  it('counts the whole month, and not the month before', () => {
    const progress = run([
      repeating('review', 30, 'month'),
      recital({ day: 40, range: { start: '67:1', end: '67:10' } }),
      recital({ day: 9, range: { start: '67:11', end: '67:30' } }),
    ]);
    expect(progress.done).toBe(10);
  });

  it('counts reading done before the goal was set, within its period', () => {
    const events: AppEvent[] = [
      reading({ day: 40, range: { start: '67:1', end: '67:5' } }),
      { ...repeating('read', 5, 'day'), recordedAt: at(40) },
    ];
    expect(run(events).share).toBe(1);
  });

  it('meets a page goal read to the page, though pages are measured by words', () => {
    const pages = [rangeOf(pageSpan(2)), rangeOf(pageSpan(3))];
    const progress = run([
      repeating('read', 2, 'day', 'page', pages),
      reading({ day: 40, range: pages }),
    ]);
    expect(progress.done).toBe(2);
    expect(progress.share).toBe(1);
  });

  it('asks no more than its range holds', () => {
    const progress = run([repeating('read', 100, 'day'), reading({ day: 40, range: MULK })]);
    expect(progress.share).toBe(1);
  });

  it('asks a memorization goal no more than was left to memorize, and finishes with the range', () => {
    const held = new Uint8Array(AYAH_COUNT);
    held.fill(1, ordinalOf(67, 1), ordinalOf(67, 25) + 1);
    // Five ayat were left when the week began; reciting them meets a goal of ten.
    const events: AppEvent[] = [
      repeating('memorize', 10, 'week'),
      coverage('added', 1, { start: '67:1', end: '67:25' }),
      recital({ day: 40, range: { start: '67:26', end: '67:30' } }),
    ];
    const progress = run(events, held);
    expect(progress.done).toBe(5);
    expect(progress.share).toBe(1);
    expect(progress.finished).toBe(true);
  });
});

describe('the units a range can count in', () => {
  it('offers only the units the range holds more than one of, and always ayat; never minutes', () => {
    const mulk = unitsFor([surahSpan(67)]);
    expect(mulk).toEqual(expect.arrayContaining(['page', 'ayah']));
    // One surah of al-Mulk is all of it: «كامل» says that.
    expect(mulk).not.toContain('surah');
    expect(mulk).not.toContain('juz');
    expect(mulk).not.toContain('hizb');
    expect(unitsFor([surahSpan(112), surahSpan(113)])).toContain('surah');
    expect(unitsFor([{ from: 0, to: AYAH_COUNT - 1 }])).toEqual([
      'juz',
      'hizb',
      'rub',
      'page',
      'surah',
      'ayah',
    ]);
    expect(unitsFor([{ from: 5, to: 5 }])).toEqual(['ayah']);
  });

  it('measures quarters and surahs as the share of each one covered', () => {
    expect(measure([rubSpan(1)], 'rub')).toBeCloseTo(1, 9);
    expect(measure([rubSpan(1), rubSpan(2)], 'rub')).toBeCloseTo(2, 9);
    expect(measure([surahSpan(2)], 'surah')).toBeCloseTo(1, 9);
    expect(measure([surahSpan(112), surahSpan(113)], 'surah')).toBeCloseTo(2, 9);
    expect(measure([surahSpan(67)], 'page')).toBeGreaterThan(2);
    expect(measure([surahSpan(67)], 'minute')).toBe(0);
  });
});

describe('the portion a goal asks', () => {
  const now = day(40) + HOUR;
  const goalOf = (event: object) => goalsOf([event as AppEvent])[0]!;

  it('lights all of a range done this week in place, against the whole range', () => {
    const { amount: _amount, ...allOfIt } = repeating('read', 1, 'week');
    const events: AppEvent[] = [
      allOfIt,
      reading({ day: 40, range: { start: '67:1', end: '67:15' } }),
    ];
    const progress = repeatOf(goalOf(allOfIt), replay(events, DEFAULT_MODEL), now, 'gregorian');
    expect(progress.inPlace).toBe(true);
    expect(progress.target).toBe(30);
    expect(progress.done).toBe(15);
    expect(progress.share).toBeCloseTo(0.5, 9);
    expect(progress.doneAyat[ordinalOf(67, 15)]).toBe(1);
    expect(progress.doneAyat[ordinalOf(67, 16)]).toBe(0);
  });

  it('meets any amount once anything of the range is read in the period', () => {
    const { amount: _amount, ...anyOf } = { ...repeating('read', 1, 'day'), any: true as const };
    const before = repeatOf(goalOf(anyOf), replay([anyOf], DEFAULT_MODEL), now, 'gregorian');
    expect(before.share).toBe(0);
    const events: AppEvent[] = [anyOf, reading({ day: 40, range: { start: '67:3', end: '67:3' } })];
    expect(repeatOf(goalOf(anyOf), replay(events, DEFAULT_MODEL), now, 'gregorian').share).toBe(1);
  });

  it('counts minutes by the share of each sitting that lies in the range', () => {
    const event = { ...repeating('review', 20, 'day'), unit: 'minute' as const };
    const events: AppEvent[] = [
      event,
      // Half al-Mulk's words in a 10-minute sitting that also held as many words outside it.
      recital({ day: 40, range: [MULK, { start: '1:1', end: '1:7' }] }),
    ];
    const reviews = replay(events, DEFAULT_MODEL).reviews.map((review) => ({
      ...review,
      durationMinutes: 10,
    }));
    const progress = repeatOf(
      goalOf(event),
      { ...replay(events, DEFAULT_MODEL), reviews },
      now,
      'gregorian',
    );
    expect(progress.target).toBe(20);
    expect(progress.done).toBeGreaterThan(0);
    expect(progress.done).toBeLessThan(10);
    expect(progress.inPlace).toBe(false);
  });

  it('counts a memorization goal’s time on ayat not yet held when its period began', () => {
    const event = { ...repeating('memorize', 30, 'day'), unit: 'minute' as const };
    const held = new Uint8Array(AYAH_COUNT);
    held.fill(1, ordinalOf(67, 1), ordinalOf(67, 25) + 1);
    const events: AppEvent[] = [
      event,
      coverage('added', 1, { start: '67:1', end: '67:25' }),
      // Ten minutes reviewing what was held, ten memorizing the rest.
      recital({ day: 40, range: { start: '67:1', end: '67:5' } }),
      recital({ day: 40, range: { start: '67:26', end: '67:30' } }),
    ];
    const history = replay(events, DEFAULT_MODEL);
    const reviews = history.reviews.map((review) => ({ ...review, durationMinutes: 10 }));
    const progress = repeatOf(goalOf(event), { ...history, reviews }, now, 'gregorian', [], held);
    expect(progress.done).toBe(10);
    expect(progress.target).toBe(30);
  });

  it('asks an amount by a day, and what is left of it a day', () => {
    const { every: _every, ...byDay } = {
      ...repeating('read', 20, 'week'),
      by: (() => {
        const last = new Date(day(49));
        return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}-${String(last.getDate()).padStart(2, '0')}`;
      })(),
    };
    const events: AppEvent[] = [
      { ...byDay, recordedAt: at(40) },
      reading({ day: 40, range: { start: '67:1', end: '67:10' } }),
    ];
    const progress = progressOf(
      goalOf({ ...byDay, recordedAt: at(40) }),
      replay(events, DEFAULT_MODEL),
      now,
    );
    expect(progress.total).toBe(20);
    expect(progress.done).toBe(10);
    expect(progress.share).toBeCloseTo(0.5, 9);
    expect(progress.inPlace).toBe(false);
    expect(progress.perDay?.unit).toBe('ayah');
    expect(progress.perDay!.amount).toBeGreaterThanOrEqual(1);
  });
});

describe('a period of several days, weeks or months', () => {
  const dateAt = (year: number, month: number, date: number, hour = 0) =>
    new Date(year, month - 1, date, hour).getTime();
  // Set on Wednesday 18 November 2026, 8 Jumada al-Akhirah 1448.
  const set = dateAt(2026, 11, 18, 20);

  it('runs every 40 days on from the day the goal was set', () => {
    expect(periodStartOf('day', dateAt(2026, 12, 27, 9), 'gregorian', 40, set)).toBe(
      dateAt(2026, 11, 18),
    );
    expect(periodStartOf('day', dateAt(2026, 12, 28, 9), 'gregorian', 40, set)).toBe(
      dateAt(2026, 12, 28),
    );
    expect(periodStartOf('day', dateAt(2027, 2, 6, 9), 'gregorian', 40, set)).toBe(
      dateAt(2027, 2, 6),
    );
  });

  it('runs every 2 weeks on from the Saturday of the week it was set', () => {
    expect(periodStartOf('week', dateAt(2026, 11, 27, 9), 'gregorian', 2, set)).toBe(
      dateAt(2026, 11, 14),
    );
    expect(periodStartOf('week', dateAt(2026, 11, 28, 9), 'gregorian', 2, set)).toBe(
      dateAt(2026, 11, 28),
    );
  });

  it('runs every 2 months on from the month it was set, in either calendar', () => {
    expect(periodStartOf('month', dateAt(2026, 12, 20), 'gregorian', 2, set)).toBe(
      dateAt(2026, 11, 1),
    );
    expect(periodStartOf('month', dateAt(2027, 1, 15), 'gregorian', 2, set)).toBe(
      dateAt(2027, 1, 1),
    );
    // Jumada al-Akhirah 1448 began on 11 November; two Hijri months on is Sha'ban.
    const hijri = periodStartOf('month', dateAt(2027, 1, 25), 'hijri', 2, set);
    expect(dayOfMonth(hijri, 'hijri')).toBe(1);
    expect(hijri).toBeGreaterThan(dateAt(2027, 1, 1));
    expect(periodStartOf('month', dateAt(2026, 12, 20), 'hijri', 2, set)).toBe(
      dateAt(2026, 11, 11),
    );
  });

  it('is kept on the goal, and checked', () => {
    const event = { ...repeating('read', 20, 'day', 'page'), everyCount: 40 };
    expect(validateEvent(event)).toEqual(event);
    expect(goalsOf([event])[0]).toMatchObject({ every: 'day', everyCount: 40 });
    expect(goalsOf([repeating('read', 20, 'day', 'page')])[0]!.everyCount).toBe(1);
    const { every: _every, ...noPeriod } = event;
    for (const bad of [{ ...event, everyCount: 0 }, { ...event, everyCount: 1.5 }, noPeriod])
      expect(() => validateEvent(bad)).toThrow(EventError);
  });

  it('counts this stretch only, and says when the next begins', () => {
    const event = { ...repeating('read', 10, 'day'), everyCount: 3 };
    const events: AppEvent[] = [
      event,
      reading({ day: 1, range: { start: '67:1', end: '67:6' } }),
      reading({ day: 2, range: { start: '67:7', end: '67:9' } }),
      // The next stretch: days 3 to 5.
      reading({ day: 3, range: { start: '67:10', end: '67:12' } }),
    ];
    const history = replay(events, DEFAULT_MODEL);
    const goal = goalsOf(events)[0]!;
    const first = repeatOf(goal, history, day(2) + HOUR, 'gregorian');
    expect(first.done).toBe(9);
    expect(first.count).toBe(3);
    expect(first.until - first.since).toBeGreaterThanOrEqual(3 * DAY_MS - HOUR);
    expect(repeatOf(goal, history, day(3) + HOUR, 'gregorian').done).toBe(3);
  });
});
