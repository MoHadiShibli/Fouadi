// Session model: the learner logs one observation per entry, with no
// manual assessment/practice distinction. Repetition count belongs in the word
// denominator used to compute q, never in the evidence increment here.

import { applyAssessment, applyBaselineAssessment, ceiling, type MemoryState } from './model';
import type { ModelParams } from './params';
import { DAY_MS, HOUR_MS } from './time';

/**
 * Product-policy assumption, not a researched memory constant. A new session's
 * influence rises smoothly with the gap: 63% after 6 h, 98% after a day.
 * Version this policy with the session model before changing it after release.
 */
export const SESSION_INFLUENCE_TIME_MS = 6 * HOUR_MS;

/**
 * Applies one session to one ayah's own history. The gap is since the last raw
 * session, not the effective decay reference, so splitting a short period into
 * many entries cannot create arbitrary evidence or repeatedly apply full
 * mistake penalties. A session at the same instant contributes nothing new.
 *
 * For this model assessedAt is an effective decay/due reference: short retries
 * move it only a little rather than restarting the scheduling cooldown. During
 * sustained activity it can still advance; strength resumes decaying from that
 * reference once logging stops. Legacy applyAssessment remains unchanged.
 */
export function applySession(
  previous: MemoryState | undefined,
  q: number,
  at: number,
  params: ModelParams,
): MemoryState {
  if (!previous) {
    return { ...applyAssessment(undefined, q, at, params), lastSessionAt: at };
  }

  const lastRecall = previous.lastSessionAt ?? previous.assessedAt;
  const gapMs = Math.max(0, at - lastRecall);
  if (gapMs === 0) return previous;

  const influence = -Math.expm1(-gapMs / SESSION_INFLUENCE_TIME_MS);
  const tested = -Math.expm1(-gapMs / (previous.halfLife * DAY_MS));
  const evidence = previous.evidence + tested * q;
  const halfLife = Math.min(
    params.maxHalfLife,
    Math.max(
      params.minHalfLife,
      previous.halfLife *
        Math.exp(params.growth * tested * q - params.penalty * influence * (1 - q)),
    ),
  );

  return {
    score: previous.score + influence * (ceiling(evidence, params) * q - previous.score),
    halfLife,
    evidence,
    assessedAt: previous.assessedAt + influence * (at - previous.assessedAt),
    lastSessionAt: at,
    lastQuality: previous.lastQuality + influence * (q - previous.lastQuality),
    assessments: previous.assessments + 1,
  };
}

/** Preserves the long-gap starting assumption for previously declared memorization. */
export function applyBaselineSession(q: number, at: number, params: ModelParams): MemoryState {
  return { ...applyBaselineAssessment(q, at, params), lastSessionAt: at };
}
