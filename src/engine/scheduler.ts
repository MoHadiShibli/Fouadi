// Turns memory state into review work. Two pools keep both needs visible:
// consolidation (newly learned or recently difficult passages) and maintenance
// (established passages whose strength has fallen to the due threshold, or that
// reached the maximum interval: memorization is always reviewed). The
// suggested session interleaves both within the learner's daily budget; the
// full due list stays available. Policies are prototypes to evaluate, not
// validated optima.

import { pageOfOrdinal, spanPages } from '@/quran/divisions';
import { spansOfMask, type Span } from '@/quran/ranges';
import { AYAH_COUNT, surahOfOrdinal, wordsOf } from '@/quran/reference';

import { dueTime, strengthAt, type MemoryState } from './model';
import type { ScheduleParams } from './params';
import type { Replay } from './replay';
import { DAY_MS, HOUR_MS } from './time';

export type Pool = 'consolidation' | 'maintenance' | 'baseline';

/** Why a passage is listed; shown to the learner as an Arabic explanation. */
export type Reason =
  | 'new-followup' // recently learned, needs a follow-up assessment
  | 'relearning' // the last assessment had substantial difficulty
  | 'overdue' // established passage, well past its review point
  | 'due' // established passage, at its review point
  | 'routine' // strong passage, at its regular maximum-interval review
  | 'baseline'; // memorized but never assessed in the app

export interface Candidate {
  readonly span: Span;
  readonly surahId: number;
  readonly page: number;
  readonly words: number;
  /** Size in pages: each ayah counts as its share of its page's words. */
  readonly pages: number;
  readonly ayahs: number;
  readonly pool: Pool;
  readonly reason: Reason;
  /** Current word-weighted strength; null for baseline passages. */
  readonly strength: number | null;
  readonly dueAt: number | null;
  readonly priority: number;
}

/** How much the suggested session may hold: pages, or ayat for a portion counted in ayat. */
export type Budget = { readonly pages: number } | { readonly ayahs: number };

export interface Schedule {
  /** A manageable session within the daily budget, mixing both pools. */
  readonly suggested: readonly Candidate[];
  /** Everything due now, highest priority first. */
  readonly due: readonly Candidate[];
  /** Memorized passages awaiting a first assessment, in mushaf order. */
  readonly baseline: readonly Candidate[];
  readonly duePages: number;
}

/**
 * When an assessed ayah is next due: when its strength reaches the threshold or
 * when the maximum interval has passed, whichever comes first. Reading from the
 * mushaf moves neither (v5).
 */
export function reviewDueAt(state: MemoryState, params: ScheduleParams): number {
  return Math.min(
    dueTime(state, params.dueThreshold),
    state.assessedAt + params.maxIntervalDays * DAY_MS,
  );
}

/** Splits per-surah runs further at page boundaries: one candidate per page segment. */
function chunks(mask: Uint8Array): Span[] {
  return spansOfMask(mask).flatMap((span) => {
    const parts: Span[] = [];
    let from = span.from;
    for (let ordinal = span.from + 1; ordinal <= span.to + 1; ordinal += 1) {
      if (ordinal > span.to || pageOfOrdinal(ordinal) !== pageOfOrdinal(from)) {
        parts.push({ from, to: ordinal - 1 });
        from = ordinal;
      }
    }
    return parts;
  });
}

function dueCandidate(replay: Replay, span: Span, now: number, params: ScheduleParams): Candidate {
  let words = 0;
  let strength = 0;
  let lateness = 0;
  let dueAt = Infinity;
  let minHalfLife = Infinity;
  let minScore = Infinity;
  let weakened = false;
  for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
    const state = replay.states[ordinal]!;
    const ayahWords = wordsOf(ordinal);
    const due = reviewDueAt(state, params);
    weakened ||= dueTime(state, params.dueThreshold) <= now;
    words += ayahWords;
    strength += strengthAt(state, now) * ayahWords;
    lateness += ((now - due) / (state.halfLife * DAY_MS)) * ayahWords;
    dueAt = Math.min(dueAt, due);
    minHalfLife = Math.min(minHalfLife, state.halfLife);
    minScore = Math.min(minScore, state.score);
  }
  strength /= words;
  lateness /= words;

  // Relearning: the last assessment itself scored at or below the due threshold.
  const relearning = minScore <= params.dueThreshold;
  const consolidating = relearning || minHalfLife < params.consolidationHalfLife;
  const reason: Reason = consolidating
    ? relearning
      ? 'relearning'
      : 'new-followup'
    : !weakened
      ? 'routine'
      : lateness >= 0.5
        ? 'overdue'
        : 'due';
  const weakness = Math.max(0, (params.dueThreshold - strength) / params.dueThreshold);

  return {
    span,
    surahId: surahOfOrdinal(span.from),
    page: pageOfOrdinal(span.from),
    words,
    pages: spanPages(span),
    ayahs: span.to - span.from + 1,
    pool: consolidating ? 'consolidation' : 'maintenance',
    reason,
    strength,
    dueAt,
    priority: lateness + weakness,
  };
}

function baselineCandidate(span: Span): Candidate {
  let words = 0;
  for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) words += wordsOf(ordinal);
  return {
    span,
    surahId: surahOfOrdinal(span.from),
    page: pageOfOrdinal(span.from),
    words,
    pages: spanPages(span),
    ayahs: span.to - span.from + 1,
    pool: 'baseline',
    reason: 'baseline',
    strength: null,
    dueAt: null,
    priority: 0,
  };
}

/**
 * Takes from the pools in turn; a pool stops once its next item would not fit.
 * An empty session always gets one item, even if it alone exceeds the budget.
 */
function pickSession(
  pools: Candidate[][],
  budget: number,
  size: (candidate: Candidate) => number,
  alreadyPicked: number,
): Candidate[] {
  const picked: Candidate[] = [];
  const next = pools.map(() => 0);
  const open = pools.map((pool) => pool.length > 0);
  let used = 0;
  while (open.some(Boolean)) {
    for (const [index, pool] of pools.entries()) {
      if (!open[index]) continue;
      const candidate = pool[next[index]!];
      const sessionEmpty = picked.length + alreadyPicked === 0;
      if (!candidate || (used + size(candidate) > budget && !sessionEmpty)) {
        open[index] = false;
        continue;
      }
      picked.push(candidate);
      used += size(candidate);
      next[index] = next[index]! + 1;
    }
  }
  return picked;
}

export function buildSchedule(
  replay: Replay,
  now: number,
  budget: Budget,
  params: ScheduleParams,
): Schedule {
  const dueMask = new Uint8Array(AYAH_COUNT);
  const baselineMask = new Uint8Array(AYAH_COUNT);
  const minGap = params.minGapHours * HOUR_MS;

  for (let ordinal = 0; ordinal < AYAH_COUNT; ordinal += 1) {
    if (!replay.memorized[ordinal]) continue;
    const state = replay.states[ordinal];
    if (!state) baselineMask[ordinal] = 1;
    else if (now - state.assessedAt >= minGap && reviewDueAt(state, params) <= now) {
      dueMask[ordinal] = 1;
    }
  }

  const byPriority = (a: Candidate, b: Candidate) =>
    b.priority - a.priority || a.span.from - b.span.from;
  const due = chunks(dueMask)
    .map((span) => dueCandidate(replay, span, now, params))
    .sort(byPriority);
  const baseline = chunks(baselineMask).map(baselineCandidate);

  const [limit, size] =
    'ayahs' in budget
      ? [budget.ayahs, (c: Candidate) => c.ayahs]
      : [budget.pages, (c: Candidate) => c.pages];
  const allowed = Math.max(0, limit);
  const suggested = pickSession(
    [due.filter((c) => c.pool === 'consolidation'), due.filter((c) => c.pool === 'maintenance')],
    allowed,
    size,
    0,
  );
  const used = suggested.reduce((sum, candidate) => sum + size(candidate), 0);
  suggested.push(...pickSession([baseline], allowed - used, size, suggested.length));

  return {
    suggested,
    due,
    baseline,
    duePages: due.reduce((sum, candidate) => sum + candidate.pages, 0),
  };
}
