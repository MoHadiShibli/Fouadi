// The fouadi-strength-v1 memory model (docs/engine.md). Pure functions: every time is an explicit
// millisecond instant.
//
//   d = 100·M/W                       mistakes per 100 reference words
//   q = 2^(−d/d_half)                 observation quality, 1 when flawless
//   C = 100 − gap·e^(−E)              ceiling, rising toward 100 with evidence E
//   B = C·q                           score right after an assessment
//   S(t) = B·2^(−t/H)                 strength t days later, half-life H
//
// A later assessment after a gap Δ updates, using the *previous* H:
//   g  = 1 − e^(−Δ/H)                 how much the gap tested memory
//   E' = E + g·q
//   H' = clamp(H·e^(a·g·q − b·(1−q)), Hmin, Hmax)
//
// Strength is a product index from logged reviews, not a calibrated probability.

import type { ModelParams } from './params';
import { DAY_MS } from './time';

export interface MemoryState {
  /** B: score right after the last assessment (0–100). */
  readonly score: number;
  /** H: half-life in days. */
  readonly halfLife: number;
  /** E: accumulated spaced evidence. */
  readonly evidence: number;
  /** Decay/due reference (ms): actual assessment time in v1, effective reference in v2. */
  readonly assessedAt: number;
  /** Actual last session time; session-model assessedAt is an effective decay reference. */
  readonly lastSessionAt?: number;
  /** q of the last assessment. */
  readonly lastQuality: number;
  readonly assessments: number;
}

export function mistakeDensity(mistakes: number, words: number): number {
  if (!Number.isInteger(mistakes) || mistakes < 0) throw new RangeError('Invalid mistake count');
  if (!(words > 0)) throw new RangeError('Range must contain reference words');
  return (100 * mistakes) / words;
}

export function quality(mistakes: number, words: number, params: ModelParams): number {
  return 2 ** (-mistakeDensity(mistakes, words) / params.densityHalf);
}

export function ceiling(evidence: number, params: ModelParams): number {
  return 100 - params.ceilingGap * Math.exp(-evidence);
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Applies one assessment (quality q, recited at `at`) to an ayah's state. */
export function applyAssessment(
  previous: MemoryState | undefined,
  q: number,
  at: number,
  params: ModelParams,
): MemoryState {
  if (!previous) {
    return {
      score: ceiling(0, params) * q,
      halfLife: params.initialHalfLife,
      evidence: 0,
      assessedAt: at,
      lastQuality: q,
      assessments: 1,
    };
  }
  const gapDays = Math.max(0, (at - previous.assessedAt) / DAY_MS);
  const tested = 1 - Math.exp(-gapDays / previous.halfLife);
  const evidence = previous.evidence + tested * q;
  const halfLife = clamp(
    previous.halfLife * Math.exp(params.growth * tested * q - params.penalty * (1 - q)),
    params.minHalfLife,
    params.maxHalfLife,
  );
  return {
    score: ceiling(evidence, params) * q,
    halfLife,
    evidence,
    assessedAt: Math.max(at, previous.assessedAt),
    lastQuality: q,
    assessments: previous.assessments + 1,
  };
}

/**
 * First assessment of memorization that predates the app (declared, never
 * assessed). It counts as a review after a long gap from a fresh state: the
 * passage survived an unknown but long time, so g = 1. A flawless baseline
 * starts with H0·e^a (≈ 6.7 days) instead of H0; a poor one gains nothing.
 */
export function applyBaselineAssessment(q: number, at: number, params: ModelParams): MemoryState {
  const fresh: MemoryState = {
    score: ceiling(0, params),
    halfLife: params.initialHalfLife,
    evidence: 0,
    assessedAt: Number.NEGATIVE_INFINITY,
    lastQuality: 1,
    assessments: 0,
  };
  return applyAssessment(fresh, q, at, params);
}

/** S(t): strength at `now`. Never exceeds the post-assessment score. */
export function strengthAt(state: MemoryState, now: number): number {
  const days = Math.max(0, (now - state.assessedAt) / DAY_MS);
  return state.score * 2 ** (-days / state.halfLife);
}

/** When strength reaches `threshold`: immediately if the score is already at or below it. */
export function dueTime(state: MemoryState, threshold: number): number {
  if (state.score <= threshold) return state.assessedAt;
  return state.assessedAt + state.halfLife * Math.log2(state.score / threshold) * DAY_MS;
}
