// What the Reviews home shows, worked out from history: the scheduler's
// suggestion, the rest of what is waiting, and today's wird (features/reviews/wird).
// Pure, so the screen only draws it and this can be tested.

import type { AppEvent } from '@/engine/events';
import { DEFAULT_SCHEDULE } from '@/engine/params';
import type { Replay } from '@/engine/replay';
import { buildSchedule, type Candidate, type Schedule } from '@/engine/scheduler';
import { mergeSpans, type Span } from '@/quran/ranges';
import type { Preferences } from '@/storage/preferences';

import { budgetOf } from './portion';
import { wirdFor, wirdProgress, type WirdProgress } from './wird';

export interface ReviewsView {
  readonly schedule: Schedule;
  /** The suggested session as the learner reads it: neighbouring pieces joined. */
  readonly suggested: readonly Candidate[];
  /** Everything else that is due, in priority order. */
  readonly alsoDue: readonly Candidate[];
  /** Memorized passages never assessed in the app, beyond the suggested session. */
  readonly unassessed: readonly Candidate[];
  /** Today's wird: the one amount, or new memorization and review apart, and how much is done. */
  readonly wird: WirdProgress;
  /** False until anything is memorized or logged: the screen then welcomes instead. */
  readonly started: boolean;
  /**
   * What the log sheet opens with: the suggested session, or else the latest
   * sitting again; empty for a new learner.
   */
  readonly logPassages: readonly Span[];
}

/**
 * The scheduler splits work at page boundaries so it can budget by the page;
 * a learner reads "Al-Muzzammil 1–20", not two pieces. This joins neighbouring
 * pieces of one surah with the same reason, keeping the best-ranked piece's
 * place in the list.
 */
export function joinCandidates(candidates: readonly Candidate[]): Candidate[] {
  const ranked = candidates
    .map((candidate, rank) => ({ candidate, rank }))
    .sort((a, b) => a.candidate.span.from - b.candidate.span.from);
  const joined: { candidate: Candidate; rank: number }[] = [];
  for (const item of ranked) {
    const last = joined.at(-1);
    const next = item.candidate;
    if (
      last &&
      last.candidate.surahId === next.surahId &&
      last.candidate.reason === next.reason &&
      last.candidate.span.to + 1 === next.span.from
    ) {
      const first = last.candidate;
      const words = first.words + next.words;
      joined[joined.length - 1] = {
        rank: Math.min(last.rank, item.rank),
        candidate: {
          ...first,
          span: { from: first.span.from, to: next.span.to },
          words,
          pages: first.pages + next.pages,
          ayahs: first.ayahs + next.ayahs,
          strength:
            first.strength === null || next.strength === null
              ? null
              : (first.strength * first.words + next.strength * next.words) / words,
          dueAt:
            first.dueAt === null || next.dueAt === null ? null : Math.min(first.dueAt, next.dueAt),
          priority: Math.max(first.priority, next.priority),
        },
      };
    } else {
      joined.push(item);
    }
  }
  return joined.sort((a, b) => a.rank - b.rank).map((item) => item.candidate);
}

export function buildReviewsView(
  replay: Replay,
  now: number,
  preferences: Pick<Preferences, 'portion' | 'wird' | 'reviewCycleDays'>,
  events: readonly AppEvent[],
): ReviewsView {
  const day = wirdFor(preferences, now);
  // The scheduler fills the review part when memorization has its own amount, else the whole wird.
  const schedule = buildSchedule(replay, now, budgetOf('total' in day ? day.total : day.review), {
    ...DEFAULT_SCHEDULE,
    maxIntervalDays: preferences.reviewCycleDays,
  });
  const suggested = new Set<Candidate>(schedule.suggested);

  const latest = replay.reviews.at(-1);

  return {
    schedule,
    suggested: joinCandidates(schedule.suggested),
    alsoDue: joinCandidates(schedule.due.filter((candidate) => !suggested.has(candidate))),
    unassessed: joinCandidates(schedule.baseline.filter((candidate) => !suggested.has(candidate))),
    wird: wirdProgress(events, replay, now, day),
    started: replay.reviews.length > 0 || replay.memorized.some((flag) => flag !== 0),
    logPassages: mergeSpans(
      schedule.suggested.length > 0
        ? schedule.suggested.map((candidate) => candidate.span)
        : (latest?.passages ?? []),
    ),
  };
}
