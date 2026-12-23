import { describe, expect, it } from 'vitest';

import {
  applyAssessment,
  applyBaselineAssessment,
  ceiling,
  dueTime,
  quality,
  strengthAt,
  type MemoryState,
} from './model';
import { DEFAULT_MODEL as P } from './params';
import { DAY_MS } from './time';

const T = 1_000_000_000_000;
/** The research report's original prototype values. */
const REPORT = { ...P, densityHalf: 5, penalty: 1.2 };
const first = (q = 1) => applyAssessment(undefined, q, T, P);

describe('observation quality', () => {
  it('is 1 for a flawless recitation and never improves with more mistakes', () => {
    expect(quality(0, 50, P)).toBe(1);
    let previous = 1;
    for (let mistakes = 1; mistakes <= 20; mistakes += 1) {
      const q = quality(mistakes, 50, P);
      expect(q).toBeLessThan(previous);
      previous = q;
    }
  });

  it('normalizes mistakes by passage length', () => {
    // Two episodes in 50 words (d = 4) weigh more than two in 200 words (d = 1).
    expect(quality(2, 50, P)).toBeLessThan(quality(2, 200, P));
    // Quality halves at d = d_half.
    expect(quality(P.densityHalf, 100, P)).toBeCloseTo(0.5);
  });

  it('rejects impossible inputs', () => {
    expect(() => quality(-1, 10, P)).toThrow();
    expect(() => quality(1.5, 10, P)).toThrow();
    expect(() => quality(0, 0, P)).toThrow();
  });
});

describe('memory state', () => {
  it('starts a flawless first assessment at 95 with the initial half-life', () => {
    const state = first();
    expect(state.score).toBeCloseTo(95);
    expect(state.halfLife).toBe(P.initialHalfLife);
    expect(state.evidence).toBe(0);
  });

  it('matches the report’s worked example (d = 4 → 54.6, d = 1 → 82.7)', () => {
    expect(first(quality(2, 50, REPORT)).score).toBeCloseTo(54.6, 1);
    expect(first(quality(2, 200, REPORT)).score).toBeCloseTo(82.7, 1);
  });

  it('decays monotonically without new reviews, halving every half-life', () => {
    const state = first();
    let previous = Infinity;
    for (let day = 0; day <= 30; day += 1) {
      const strength = strengthAt(state, T + day * DAY_MS);
      expect(strength).toBeLessThan(previous);
      previous = strength;
    }
    expect(strengthAt(state, T + state.halfLife * DAY_MS)).toBeCloseTo(state.score / 2);
    expect(strengthAt(state, T - DAY_MS)).toBe(state.score);
  });

  it('slows decay after a successful spaced review', () => {
    const before = first();
    const after = applyAssessment(before, 1, T + 2 * DAY_MS, P);
    expect(after.halfLife).toBeGreaterThan(before.halfLife);
    expect(after.evidence).toBeGreaterThan(before.evidence);
  });

  it('gives an immediate retest no new evidence', () => {
    const before = first();
    const retest = applyAssessment(before, 1, T, P);
    expect(retest.evidence).toBe(before.evidence);
    expect(retest.halfLife).toBe(before.halfLife);
  });

  it('rewards longer successful gaps more than short ones (spacing)', () => {
    const before = first();
    const short = applyAssessment(before, 1, T + 0.5 * DAY_MS, P);
    const long = applyAssessment(before, 1, T + 4 * DAY_MS, P);
    expect(long.halfLife).toBeGreaterThan(short.halfLife);
  });

  it('shortens the half-life after a difficult assessment', () => {
    const before = first();
    const difficult = applyAssessment(before, quality(6, 50, P), T + 2 * DAY_MS, P);
    expect(difficult.halfLife).toBeLessThan(before.halfLife);
  });

  it('keeps the half-life within bounds and the ceiling below 100', () => {
    let state: MemoryState = first();
    for (let i = 1; i <= 60; i += 1) state = applyAssessment(state, 1, T + i * 30 * DAY_MS, P);
    expect(state.halfLife).toBe(P.maxHalfLife);
    expect(state.score).toBeLessThan(100);
    expect(state.score).toBeGreaterThan(99.5);
    for (let i = 1; i <= 30; i += 1)
      state = applyAssessment(state, quality(30, 20, P), T + (1800 + i) * DAY_MS, P);
    expect(state.halfLife).toBe(P.minHalfLife);
    expect(ceiling(0, P)).toBe(95);
  });
});

describe('baseline assessment of declared memorization', () => {
  it('counts a flawless baseline as a review after a long gap', () => {
    const state = applyBaselineAssessment(1, T, P);
    expect(state.halfLife).toBeCloseTo(P.initialHalfLife * Math.exp(P.growth));
    expect(state.evidence).toBe(1);
    expect(state.score).toBeGreaterThan(first().score);
    expect(state.assessments).toBe(1);
    expect(state.assessedAt).toBe(T);
  });

  it('gives a poor baseline no head start', () => {
    const poor = applyBaselineAssessment(quality(30, 50, P), T, P);
    expect(poor.halfLife).toBeLessThan(P.initialHalfLife);
  });
});

describe('due time', () => {
  it('makes a flawless new passage due about a day later at T = 75', () => {
    const days = (dueTime(first(), 75) - T) / DAY_MS;
    expect(days).toBeGreaterThan(0.9);
    expect(days).toBeLessThan(1.2);
  });

  it('is immediate when the score is already at or below the threshold', () => {
    expect(dueTime(first(quality(5, 50, P)), 75)).toBe(T);
  });

  it('is exactly when strength reaches the threshold', () => {
    const state = applyAssessment(first(), 1, T + 3 * DAY_MS, P);
    expect(strengthAt(state, dueTime(state, 75))).toBeCloseTo(75);
  });
});
