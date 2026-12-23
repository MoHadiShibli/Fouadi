// Folds the event log into the learner's current picture: active reviews,
// memorized coverage and per-ayah memory state. Deterministic: the same events
// in any order give the same result.

import { spanOf, spanWords, surahParts, type Span } from '@/quran/ranges';
import { AYAH_COUNT, wordsOf } from '@/quran/reference';

import type {
  AppEvent,
  CoverageChanged,
  Prediction,
  ReviewEdited,
  ReviewLogged,
  ReviewMode,
} from './events';
import {
  INPUT_VERSION,
  READING_INPUT_VERSION,
  SESSION_INPUT_VERSION,
  TIMING_KEYS,
  validateEvent,
} from './events';
import {
  applyAssessment,
  applyBaselineAssessment,
  quality,
  strengthAt,
  type MemoryState,
} from './model';
import { applySession, applyBaselineSession } from './session';
import type { ModelParams } from './params';
import { parseTimestamp } from './time';

/**
 * The part of one surah a review covered: the unit that mistakes, words and
 * quality belong to. Its quality applies to its ayat only.
 */
export interface ReviewPart {
  readonly surahId: number;
  /** Covered ayat of this surah, merged and in order. */
  readonly spans: readonly Span[];
  readonly words: number;
  /** Words actually attempted, including every passage recitation. */
  readonly attemptedWords: number;
  readonly mistakes: number;
  /** Observation quality q for assessments; null for practice and reading. */
  readonly quality: number | null;
  /**
   * Strength of this part's ayat just before the review, word-weighted over
   * those already assessed; null when none were, and for a reading. Drives the memory curve.
   */
  readonly before: number | null;
  /** The same just after the review; null for practice and reading, which assess nothing. */
  readonly after: number | null;
}

export interface ActiveReview {
  readonly id: string;
  readonly recordedAt: number;
  readonly recitedAt: number;
  /** The passages as the learner entered them. */
  readonly passages: readonly Span[];
  /** What was recited, per surah, in mushaf order. */
  readonly parts: readonly ReviewPart[];
  readonly mode: ReviewMode | 'session' | 'reading';
  /** Total recitations (or readings) in each passage; legacy entries imply one. */
  readonly recitations: readonly number[];
  /** 'hour' when the time was picked afterwards; 'exact' when logged live. */
  readonly timePrecision: 'exact' | 'hour';
  /** Minutes the sitting took; null when not given. */
  readonly durationMinutes: number | null;
  readonly prediction: Prediction | null;
  readonly edited: boolean;
}

export interface Replay {
  /** Active (not deleted) reviews with edits applied, oldest recitation first. */
  readonly reviews: readonly ActiveReview[];
  /** 1 where the learner has the ayah memorized, by ordinal. */
  readonly memorized: Uint8Array;
  /** Memory state by ordinal; undefined until the ayah is first assessed. */
  readonly states: readonly (MemoryState | undefined)[];
  /** Last recitation from memory, of any mode, by ordinal (ms); 0 when never recited. */
  readonly lastRecitedAt: Float64Array;
}

interface Timed {
  readonly time: number;
  readonly id: string;
}

const chronological = (a: Timed, b: Timed) =>
  a.time - b.time || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function resolveReviews(events: readonly AppEvent[], params: ModelParams): ActiveReview[] {
  const logged = new Map<string, ReviewLogged>();
  const edits: (ReviewEdited & Timed)[] = [];
  const deleted = new Set<string>();
  for (const event of events) {
    if (event.type === 'review.logged') logged.set(event.id, event);
    else if (event.type === 'review.edited')
      edits.push({ ...event, time: parseTimestamp(event.recordedAt) });
    else if (event.type === 'review.deleted') deleted.add(event.targetId);
  }

  // Each edit applies over the result of the ones before it.
  const current = new Map<string, ReviewLogged>(logged);
  const edited = new Set<string>();
  for (const edit of edits.sort(chronological)) {
    const target = current.get(edit.targetId);
    if (!target) continue; // may arrive before its target during sync
    // Reading edits apply to readings only, and every other edit to the rest.
    if (
      (edit.inputVersion === READING_INPUT_VERSION) !==
      (target.inputVersion === READING_INPUT_VERSION)
    ) {
      throw new Error('Edit does not fit its target');
    }
    // An edit cannot turn a legacy first-attempt log into a session, or drop
    // the recitation counts required by an existing session.
    const validationTime =
      parseTimestamp(edit.recordedAt) > parseTimestamp(target.recordedAt)
        ? edit.recordedAt
        : target.recordedAt;
    const merged: Record<string, unknown> = { ...target, ...edit.changes };
    for (const key of TIMING_KEYS) {
      if (key in edit.changes && target.inputVersion === INPUT_VERSION) {
        throw new Error('Legacy reviews have no session timing');
      }
      // Null clears a timing field back to unknown.
      if (merged[key] === null) delete merged[key];
    }
    const updated = validateEvent({ ...merged, recordedAt: validationTime });
    if (updated.type !== 'review.logged') throw new Error('Invalid review edit');
    current.set(edit.targetId, { ...updated, recordedAt: target.recordedAt });
    edited.add(edit.targetId);
  }

  const reviews: ActiveReview[] = [];
  for (const [id, review] of current) {
    if (deleted.has(id)) continue;
    const passages = review.passages.map(spanOf);
    const counts = new Map((review.mistakes ?? []).map((entry) => [entry.surah, entry.count]));
    const attempted = new Map<number, number>();
    const reading = review.inputVersion === READING_INPUT_VERSION ? review : null;
    const session = review.inputVersion === SESSION_INPUT_VERSION ? review : null;
    const counted = session ?? reading;
    if (counted) {
      for (const passage of counted.passages) {
        for (const part of surahParts([spanOf(passage)])) {
          const words = part.spans.reduce((sum, span) => sum + spanWords(span), 0);
          attempted.set(
            part.surahId,
            (attempted.get(part.surahId) ?? 0) + words * passage.recitations,
          );
        }
      }
    }
    const parts = surahParts(passages).map(({ surahId, spans }) => {
      const words = spans.reduce((sum, span) => sum + spanWords(span), 0);
      // Validation guarantees a count for every touched surah.
      const mistakes = counts.get(surahId) ?? 0;
      const attemptedWords = attempted.get(surahId) ?? words;
      return {
        surahId,
        spans,
        words,
        attemptedWords,
        mistakes,
        quality:
          review.mode === 'practice' || reading ? null : quality(mistakes, attemptedWords, params),
        // Measured when the history is replayed, once earlier reviews are applied.
        before: null,
        after: null,
      };
    });
    reviews.push({
      id,
      recordedAt: parseTimestamp(review.recordedAt),
      recitedAt: parseTimestamp(review.recitedAt),
      passages,
      parts,
      mode: reading ? 'reading' : (review.mode ?? 'session'),
      recitations: counted
        ? counted.passages.map((passage) => passage.recitations)
        : review.passages.map(() => 1),
      timePrecision: counted?.timePrecision ?? 'exact',
      durationMinutes: counted?.durationMinutes ?? null,
      prediction: review.prediction,
      edited: edited.has(id),
    });
  }
  return reviews.sort(
    (a, b) =>
      a.recitedAt - b.recitedAt ||
      a.recordedAt - b.recordedAt ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

interface Coverage {
  readonly memorized: Uint8Array;
  /** Earliest declaration (coverage.added) per ordinal, by recording time; Infinity if never. */
  readonly declaredAt: Float64Array;
}

const sequenced = (id: string, index: number) => `${id}#${String(index).padStart(4, '0')}`;

/** One step of coverage: a passage recited (add) or declared memorized or not. */
export interface CoverageAction {
  /** When it was recorded, in ms: coverage follows recording order. */
  readonly time: number;
  readonly id: string;
  readonly span: Span;
  readonly add: boolean;
  /** An explicit declaration (coverage.added), not a recitation. */
  readonly declared: boolean;
}

/**
 * Coverage's steps, in the order they apply: for each ayah, the latest by recording
 * time wins. Reciting a passage marks it memorized; explicit declarations add or
 * remove it. Reading from the mushaf marks nothing: reading a passage is not holding
 * it. Insights replays the same steps to show memorization growing.
 */
export function coverageActions(
  events: readonly AppEvent[],
  reviews: readonly ActiveReview[],
): CoverageAction[] {
  const actions: CoverageAction[] = [];
  for (const review of reviews) {
    if (review.mode === 'reading') continue;
    const spans = review.parts.flatMap((part) => part.spans);
    for (const [index, span] of spans.entries()) {
      actions.push({
        time: review.recordedAt,
        id: sequenced(review.id, index),
        span,
        add: true,
        declared: false,
      });
    }
  }
  for (const event of events) {
    if (event.type !== 'coverage.added' && event.type !== 'coverage.removed') continue;
    const change = event as CoverageChanged;
    const time = parseTimestamp(change.recordedAt);
    const add = change.type === 'coverage.added';
    for (const [index, range] of change.ranges.entries()) {
      actions.push({
        time,
        id: sequenced(change.id, index),
        span: spanOf(range),
        add,
        declared: add,
      });
    }
  }
  return actions.sort(chronological);
}

function resolveCoverage(events: readonly AppEvent[], reviews: readonly ActiveReview[]): Coverage {
  const memorized = new Uint8Array(AYAH_COUNT);
  const declaredAt = new Float64Array(AYAH_COUNT).fill(Infinity);
  for (const action of coverageActions(events, reviews)) {
    memorized.fill(action.add ? 1 : 0, action.span.from, action.span.to + 1);
    if (action.declared) {
      for (let ordinal = action.span.from; ordinal <= action.span.to; ordinal += 1) {
        declaredAt[ordinal] = Math.min(declaredAt[ordinal]!, action.time);
      }
    }
  }
  return { memorized, declaredAt };
}

/**
 * With `before`, only reviews recited earlier count: the learner's picture just
 * before that time, so a backdated session's prediction never sees later ones.
 */
export function replay(
  events: readonly AppEvent[],
  params: ModelParams,
  before = Infinity,
): Replay {
  const reviews = resolveReviews(events, params).filter((review) => review.recitedAt < before);
  const { memorized, declaredAt } = resolveCoverage(events, reviews);
  const states: (MemoryState | undefined)[] = new Array(AYAH_COUNT).fill(undefined);
  const lastRecitedAt = new Float64Array(AYAH_COUNT);

  const measured = reviews.map((review): ActiveReview => {
    // A reading from the mushaf never reaches memory (v5). It stays a review for the history and
    // totals.
    if (review.mode === 'reading') return review;
    const at = review.recitedAt;
    const parts = review.parts.map((part): ReviewPart => {
      let beforeWords = 0;
      let beforeSum = 0;
      let afterWords = 0;
      let afterSum = 0;
      for (const span of part.spans) {
        for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
          const previous = states[ordinal];
          const words = wordsOf(ordinal);
          if (previous) {
            beforeWords += words;
            beforeSum += strengthAt(previous, at) * words;
          }
          if (part.quality !== null) {
            // Memorization declared before its first assessment predates the app.
            const baseline = previous === undefined && declaredAt[ordinal]! <= review.recordedAt;
            const next =
              review.mode === 'session'
                ? baseline
                  ? applyBaselineSession(part.quality, at, params)
                  : applySession(previous, part.quality, at, params)
                : baseline
                  ? applyBaselineAssessment(part.quality, at, params)
                  : applyAssessment(previous, part.quality, at, params);
            states[ordinal] = next;
            afterWords += words;
            afterSum += strengthAt(next, at) * words;
          }
          lastRecitedAt[ordinal] = Math.max(lastRecitedAt[ordinal]!, at);
        }
      }
      return {
        ...part,
        before: beforeWords > 0 ? beforeSum / beforeWords : null,
        after: afterWords > 0 ? afterSum / afterWords : null,
      };
    });
    return { ...review, parts };
  });
  return { reviews: measured, memorized, states, lastRecitedAt };
}
