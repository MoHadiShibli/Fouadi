import { describe, expect, it } from 'vitest';

import {
  applyAssessment,
  applyBaselineAssessment,
  dueTime,
  strengthAt,
  type MemoryState,
} from './model';
import { DEFAULT_MODEL as P } from './params';
import { applyBaselineSession, applySession } from './session';
import { DAY_MS, HOUR_MS } from './time';

const T = 1_000_000_000_000;
const MINUTE_MS = HOUR_MS / 60;
const first = (q = 1) => applySession(undefined, q, T, P);

describe('session model', () => {
  it('keeps the existing first-observation and declared-memorization assumptions', () => {
    expect(first(0.5)).toEqual({
      ...applyAssessment(undefined, 0.5, T, P),
      lastSessionAt: T,
    });
    expect(applyBaselineSession(1, T, P)).toEqual({
      ...applyBaselineAssessment(1, T, P),
      lastSessionAt: T,
    });
  });

  it('does not turn a simultaneous correct retry into a second observation', () => {
    const before = first(0.5);
    expect(applySession(before, 1, T, P)).toBe(before);
    expect(applySession(before, 1, T - MINUTE_MS, P)).toBe(before);
  });

  it('lets a quick correct retry influence a poor result without overwriting it', () => {
    const before = first(0.5);
    const retry = applySession(before, 1, T + 5 * MINUTE_MS, P);
    expect(retry.score).toBeGreaterThan(before.score);
    expect(retry.score).toBeLessThan(before.score + 1);
    expect(retry.evidence).toBeLessThan(0.002);
    expect(retry.halfLife).toBeLessThan(before.halfLife * 1.01);
    // A five-minute retry moves the effective due reference by about four
    // seconds, instead of restarting a twelve-hour cooldown at the retry.
    expect(dueTime(retry, 75) - dueTime(before, 75)).toBeLessThan(5_000);
    expect(retry.lastSessionAt).toBe(T + 5 * MINUTE_MS);
    expect(retry.assessments).toBe(2);
  });

  it('does not apply a full half-life penalty to a quick difficult retry', () => {
    const before = first();
    const retry = applySession(before, 0, T + 5 * MINUTE_MS, P);
    expect(retry.score).toBeLessThan(before.score);
    expect(retry.halfLife).toBeLessThan(before.halfLife);
    expect(retry.halfLife).toBeGreaterThan(before.halfLife * 0.99);
  });

  it.each([0, 0.5, 1])(
    'bounds the effect of one hundred rapid entries by elapsed time (q=%s)',
    (q) => {
      const before = first(0.5);
      const duration = 10 * MINUTE_MS;
      const single = applySession(before, q, T + duration, P);
      let split = before;
      for (let index = 1; index <= 100; index += 1) {
        split = applySession(split, q, T + (duration * index) / 100, P);
      }
      expect(Math.abs(split.score - single.score)).toBeLessThan(0.01);
      expect(Math.abs(split.halfLife - single.halfLife)).toBeLessThan(0.001);
      expect(Math.abs(split.evidence - single.evidence)).toBeLessThan(0.00001);
      expect(
        Math.abs(strengthAt(split, T + duration) - strengthAt(single, T + duration)),
      ).toBeLessThan(0.01);
    },
  );

  it('uses the last raw session to weight the next session, not the smoothed reference', () => {
    const retry = applySession(first(0.5), 1, T + HOUR_MS, P);
    const simultaneous = applySession(retry, 0, T + HOUR_MS, P);
    expect(simultaneous).toBe(retry);
    const later = applySession(retry, 0, T + HOUR_MS + MINUTE_MS, P);
    expect(later.score).toBeGreaterThan(retry.score - 1);
  });

  it('accepts an existing legacy state without changing its recorded result', () => {
    const legacy = applyAssessment(undefined, 0.5, T, P);
    const session = applySession(legacy, 1, T + DAY_MS, P);
    expect(legacy.lastSessionAt).toBeUndefined();
    expect(legacy.score).toBe(47.5);
    expect(session.lastSessionAt).toBe(T + DAY_MS);
    expect(session.assessments).toBe(legacy.assessments + 1);
  });

  it('refreshes a perfect daily review without trapping current strength below the due threshold', () => {
    let state = first();
    for (let day = 1; day <= 30; day += 1) {
      const at = T + day * DAY_MS;
      state = applySession(state, 1, at, P);
      expect(strengthAt(state, at)).toBeGreaterThan(95);
      expect(dueTime(state, 75)).toBeGreaterThan(at);
    }
    expect(state.halfLife).toBeGreaterThan(26);
  });

  it('gives cleaner and more widely spaced observations greater influence', () => {
    const before = first(0.5);
    const short = applySession(before, 1, T + MINUTE_MS, P);
    const long = applySession(before, 1, T + DAY_MS, P);
    const difficult = applySession(before, 0, T + DAY_MS, P);
    expect(long.score).toBeGreaterThan(short.score);
    expect(long.halfLife).toBeGreaterThan(short.halfLife);
    expect(long.score).toBeGreaterThan(difficult.score);
    expect(long.halfLife).toBeGreaterThan(difficult.halfLife);
  });

  it('resumes ordinary decay when logging stops and keeps half-life within bounds', () => {
    let state: MemoryState = first();
    for (let day = 1; day <= 60; day += 1) {
      state = applySession(state, 1, T + day * 30 * DAY_MS, P);
    }
    expect(state.halfLife).toBe(P.maxHalfLife);
    for (let day = 1; day <= 30; day += 1) {
      state = applySession(state, 0, T + (1800 + day) * DAY_MS, P);
    }
    expect(state.halfLife).toBe(P.minHalfLife);
    const stoppedAt = state.lastSessionAt!;
    expect(strengthAt(state, stoppedAt + DAY_MS)).toBeLessThanOrEqual(strengthAt(state, stoppedAt));
    // Use a non-zero result to verify an actual decrease, not merely a bound.
    const observed = applySession(state, 1, stoppedAt + 2 * DAY_MS, P);
    expect(strengthAt(observed, stoppedAt + 3 * DAY_MS)).toBeLessThan(
      strengthAt(observed, stoppedAt + 2 * DAY_MS),
    );
  });
});
