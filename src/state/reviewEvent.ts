// IDs and times come from the caller; failed writes retry the same frozen event.
import {
  INPUT_VERSION,
  READING_INPUT_VERSION,
  SESSION_INPUT_VERSION,
  validateEvent,
  validateReadPassages,
  validateReviewContent,
  validateSessionReviewContent,
  type AppEvent,
  type LegacyReviewLogged,
  type Prediction,
  type ReadingReviewLogged,
  type RecitedPassage,
  type ReviewChanges,
  type ReviewContent,
  type ReviewDeleted,
  type ReviewEdited,
  type ReviewMode,
  type SessionReviewContent,
  type SessionReviewLogged,
  type SessionTiming,
} from '@/engine/events';
import { strengthAt } from '@/engine/model';
import { DEFAULT_MODEL, MODEL_VERSION } from '@/engine/params';
import { replay, type Replay } from '@/engine/replay';
import { parseTimestamp, type Timestamp } from '@/engine/time';
import { spanOf, surahParts, type AyahRange } from '@/quran/ranges';
import { REFERENCE_BUNDLE_ID, wordsOf } from '@/quran/reference';

function predictionBefore(
  passages: readonly AyahRange[],
  history: Replay,
  recitedAt: number,
): Prediction {
  return {
    modelVersion: MODEL_VERSION,
    bySurah: surahParts(passages.map(spanOf)).map(({ surahId, spans }) => {
      let assessedWords = 0;
      let weightedStrength = 0;
      for (const span of spans) {
        for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
          const state = history.states[ordinal];
          if (!state) continue;
          const words = wordsOf(ordinal);
          assessedWords += words;
          weightedStrength += strengthAt(state, recitedAt) * words;
        }
      }
      return {
        surah: surahId,
        strength: assessedWords > 0 ? weightedStrength / assessedWords : null,
      };
    }),
  };
}

/** Legacy first-attempt builder, retained for existing integrations and history. */
export interface ReviewDraft extends ReviewContent {
  readonly id: string;
  readonly recitedAt: Timestamp;
  readonly recordedAt: Timestamp;
  readonly mode: ReviewMode;
}

export function createReviewEvent(draft: ReviewDraft, history: Replay): LegacyReviewLogged {
  validateReviewContent(draft);
  const recitedAt = parseTimestamp(draft.recitedAt);
  const event: LegacyReviewLogged = {
    type: 'review.logged',
    id: draft.id,
    v: 1,
    recordedAt: draft.recordedAt,
    recitedAt: draft.recitedAt,
    passages: draft.passages.map((passage) => ({ ...passage })),
    mistakes: draft.mistakes.map((mistakes) => ({ ...mistakes })),
    mode: draft.mode,
    referenceBundleId: REFERENCE_BUNDLE_ID,
    inputVersion: INPUT_VERSION,
    prediction:
      draft.mode === 'practice' ? null : predictionBefore(draft.passages, history, recitedAt),
  };
  validateEvent(event);
  return event;
}

export interface ReviewEditDraft {
  readonly id: string;
  readonly recordedAt: Timestamp;
  readonly targetId: string;
  readonly changes: ReviewChanges;
  /** The target is a reading: the edit says so, and carries no mistakes. */
  readonly reading?: boolean;
}

/** A correction to an earlier review. Replay checks it against its target before it is kept. */
export function createReviewEditEvent(draft: ReviewEditDraft): ReviewEdited {
  const event: ReviewEdited = {
    type: 'review.edited',
    id: draft.id,
    v: 1,
    recordedAt: draft.recordedAt,
    targetId: draft.targetId,
    ...(draft.reading ? { inputVersion: READING_INPUT_VERSION } : {}),
    // Detached from the caller's draft, like every saved event.
    changes: JSON.parse(JSON.stringify(draft.changes)) as ReviewChanges,
  };
  validateEvent(event);
  return event;
}

export interface ReviewDeleteDraft {
  readonly id: string;
  readonly recordedAt: Timestamp;
  readonly targetId: string;
}

/** Removes a review from active history; the log itself keeps the record. */
export function createReviewDeleteEvent(draft: ReviewDeleteDraft): ReviewDeleted {
  const event: ReviewDeleted = {
    type: 'review.deleted',
    id: draft.id,
    v: 1,
    recordedAt: draft.recordedAt,
    targetId: draft.targetId,
  };
  validateEvent(event);
  return event;
}

export interface SessionReviewDraft extends SessionReviewContent, SessionTiming {
  readonly id: string;
  readonly recitedAt: Timestamp;
  readonly recordedAt: Timestamp;
}

/**
 * One observation per session, with a prediction captured before the save.
 * The prediction replays only the sessions recited before this one, so a
 * backdated entry is predicted without knowledge of what came after it.
 */
export function createSessionReviewEvent(
  draft: SessionReviewDraft,
  events: readonly AppEvent[],
): SessionReviewLogged {
  validateSessionReviewContent(draft);
  const recitedAt = parseTimestamp(draft.recitedAt);
  const history = replay(events, DEFAULT_MODEL, recitedAt);
  const event: SessionReviewLogged = {
    type: 'review.logged',
    id: draft.id,
    v: 1,
    recordedAt: draft.recordedAt,
    recitedAt: draft.recitedAt,
    ...(draft.timePrecision === undefined ? {} : { timePrecision: draft.timePrecision }),
    ...(draft.durationMinutes === undefined ? {} : { durationMinutes: draft.durationMinutes }),
    passages: draft.passages.map((passage) => ({ ...passage })),
    mistakes: draft.mistakes.map((mistakes) => ({ ...mistakes })),
    referenceBundleId: REFERENCE_BUNDLE_ID,
    inputVersion: SESSION_INPUT_VERSION,
    prediction: predictionBefore(draft.passages, history, recitedAt),
  };
  validateEvent(event);
  return event;
}

export interface ReadingReviewDraft extends SessionTiming {
  readonly id: string;
  readonly recitedAt: Timestamp;
  readonly recordedAt: Timestamp;
  /** What was read from the mushaf; `recitations` is how often each was read. */
  readonly passages: readonly RecitedPassage[];
}

/** A sitting read from the mushaf (v3): it measures nothing, so nothing is predicted. */
export function createReadingReviewEvent(draft: ReadingReviewDraft): ReadingReviewLogged {
  validateReadPassages(draft.passages);
  const event: ReadingReviewLogged = {
    type: 'review.logged',
    id: draft.id,
    v: 1,
    recordedAt: draft.recordedAt,
    recitedAt: draft.recitedAt,
    ...(draft.timePrecision === undefined ? {} : { timePrecision: draft.timePrecision }),
    ...(draft.durationMinutes === undefined ? {} : { durationMinutes: draft.durationMinutes }),
    passages: draft.passages.map((passage) => ({ ...passage })),
    referenceBundleId: REFERENCE_BUNDLE_ID,
    inputVersion: READING_INPUT_VERSION,
    prediction: null,
  };
  validateEvent(event);
  return event;
}
