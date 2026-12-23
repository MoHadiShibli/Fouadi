// The pearl: passing a surah's understanding test earns it, valid until the next Ramadan begins;
// one earned during Ramadan lasts until the following one. Ramadan's first day follows the Umm
// al-Qura calendar.

import { describe, expect, it } from 'vitest';

import { EventError, isFutureEvent, validateEvent } from './events';
import { at, T0 } from './fixtures';
import { DEFAULT_MODEL } from './params';
import { nextRamadanStart, pearlsOf, RAMADAN_STARTS } from './pearl';
import { replay } from './replay';

/** Local noon of a calendar date. */
const noon = (date: string) => new Date(`${date}T12:00:00`).getTime();

const attempt = (id: string, day: number, surah: number, passed = true) => ({
  type: 'understanding.attempted' as const,
  id,
  v: 1 as const,
  recordedAt: at(day),
  surah,
  quizVersion: 1,
  contentVersion: 'c1',
  seed: 12345,
  score: passed ? 6 : 3,
  total: 6,
  passed,
});

describe('the start of Ramadan', () => {
  it('matches the published Umm al-Qura dates', () => {
    expect(RAMADAN_STARTS[1445]).toBe('2024-03-11');
    expect(RAMADAN_STARTS[1446]).toBe('2025-03-01');
    expect(RAMADAN_STARTS[1447]).toBe('2026-02-18');
  });

  it('is the next one after the day of the pass, so a pass in Ramadan lasts a year', () => {
    expect(nextRamadanStart(noon('2026-01-10'))).toBe(new Date('2026-02-18T00:00:00').getTime());
    // On 1 Ramadan itself, and later in Ramadan: the following year's.
    expect(nextRamadanStart(noon('2026-02-18'))).toBe(new Date('2027-02-08T00:00:00').getTime());
    expect(nextRamadanStart(noon('2026-03-10'))).toBe(new Date('2027-02-08T00:00:00').getTime());
    // Late on the evening before still counts as before.
    expect(nextRamadanStart(new Date('2026-02-17T23:30:00').getTime())).toBe(
      new Date('2026-02-18T00:00:00').getTime(),
    );
  });

  it('keeps going a lunar year at a time past the end of the table', () => {
    const last = noon('2076-08-02');
    const next = nextRamadanStart(last);
    const days = (next - new Date('2076-08-01T00:00:00').getTime()) / 86_400_000;
    expect(days).toBeGreaterThanOrEqual(354);
    expect(days).toBeLessThanOrEqual(355);
  });
});

describe('understanding attempts', () => {
  it('validates an attempt and refuses an unsound one', () => {
    expect(validateEvent(attempt('u1', 0, 112))).toEqual(attempt('u1', 0, 112));
    expect(isFutureEvent(attempt('u1', 0, 112))).toBe(false);
    for (const change of [
      { surah: 0 },
      { surah: 115 },
      { score: 7 },
      { total: 0 },
      { passed: 'yes' },
      { seed: -1 },
      { quizVersion: 0 },
      { contentVersion: '' },
    ]) {
      expect(() => validateEvent({ ...attempt('u2', 0, 112), ...change })).toThrow(EventError);
    }
  });

  it('changes nothing in memory, coverage or scheduling', () => {
    const params = DEFAULT_MODEL;
    const without = replay([], params);
    const withAttempt = replay([validateEvent(attempt('u1', 0, 112))], params);
    expect(withAttempt).toEqual(without);
  });
});

describe('pearlsOf', () => {
  it('holds the latest pass of each surah until the next Ramadan', () => {
    const events = [
      validateEvent(attempt('a', 0, 112)),
      validateEvent(attempt('b', 2, 113, false)),
      validateEvent(attempt('c', 3, 114)),
    ];
    const now = T0 + 5 * 86_400_000;
    const pearls = pearlsOf(events, now);
    expect([...pearls.keys()].sort()).toEqual([112, 114]);
    expect(pearls.get(112)?.validUntil).toBe(new Date('2026-02-18T00:00:00').getTime());
  });

  it('lets a pearl lapse when Ramadan begins, until the test is passed again', () => {
    const events = [validateEvent(attempt('a', 0, 112))];
    expect(pearlsOf(events, noon('2026-02-17')).has(112)).toBe(true);
    expect(pearlsOf(events, noon('2026-02-18')).has(112)).toBe(false);
  });

  it('is not taken away by a later failed attempt', () => {
    const events = [
      validateEvent(attempt('a', 0, 112)),
      validateEvent(attempt('b', 1, 112, false)),
    ];
    expect(pearlsOf(events, T0 + 2 * 86_400_000).has(112)).toBe(true);
  });
});
