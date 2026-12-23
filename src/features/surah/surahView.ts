// What the Surah details sheet shows, worked out from history: where the surah
// stands now, how strong each logged review measured it, the memory curve
// through them, and the model's projection ahead. Pure, so the sheet only draws.
//
// Only logged reviews are data here; the curve between them is inference (the
// sheet says so), the same exponential decay the model uses.

import { strengthAt } from '@/engine/model';
import type { ScheduleParams } from '@/engine/params';
import type { Replay } from '@/engine/replay';
import { summarize, type Band, type Summary } from '@/engine/summary';
import { DAY_MS } from '@/engine/time';
import { surahSpan, type Span } from '@/quran/ranges';
import { wordsOf } from '@/quran/reference';

/** A logged review touching this surah. */
export interface SurahReview {
  readonly id: string;
  readonly at: number;
  /** Mistakes counted in this surah. */
  readonly mistakes: number;
  /** Strength just before the review, where any of its ayat were already assessed. */
  readonly before: number | null;
  /** Strength just after; null for the legacy practice entries, which assess nothing. */
  readonly after: number | null;
}

export interface CurvePoint {
  readonly at: number;
  readonly strength: number;
}

export type SurahStatus = Band | 'unassessed' | 'empty';

export interface SurahView {
  readonly surahId: number;
  readonly summary: Summary;
  readonly status: SurahStatus;
  /** Newest first. */
  readonly reviews: readonly SurahReview[];
  /** From the first assessed review to now: the logged strengths and the decay between. */
  readonly past: readonly CurvePoint[];
  /** From now onward, as far as the horizon: the model's projection. */
  readonly ahead: readonly CurvePoint[];
}

/** Strength over the memorized, assessed ayat of a span at a time, word-weighted. */
export function strengthOver(replay: Replay, span: Span, at: number): number | null {
  let words = 0;
  let weighted = 0;
  for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
    if (!replay.memorized[ordinal]) continue;
    const state = replay.states[ordinal];
    if (!state) continue;
    const ayahWords = wordsOf(ordinal);
    words += ayahWords;
    weighted += strengthAt(state, at) * ayahWords;
  }
  return words > 0 ? weighted / words : null;
}

/**
 * The curve through the assessed reviews: each shows as a drop to what it measured
 * before, then a jump to what it measured after; between two reviews the strength
 * decays exponentially from one to the other, and after the last one down to now.
 */
export function pastCurve(
  reviews: readonly SurahReview[],
  now: number,
  nowStrength: number | null,
  steps = 8,
): CurvePoint[] {
  const marks = reviews.filter(
    (review): review is SurahReview & { after: number } => review.after !== null,
  );
  const points: CurvePoint[] = [];
  for (const [index, mark] of marks.entries()) {
    if (mark.before !== null) points.push({ at: mark.at, strength: mark.before });
    points.push({ at: mark.at, strength: mark.after });
    const next = marks[index + 1];
    const until = next ? next.at : now;
    const down = next ? next.before : nowStrength;
    if (down === null || until <= mark.at) continue;
    for (let step = 1; step < steps; step += 1) {
      const share = step / steps;
      points.push({
        at: mark.at + (until - mark.at) * share,
        strength:
          mark.after > 0 && down > 0
            ? mark.after * (down / mark.after) ** share
            : mark.after + (down - mark.after) * share,
      });
    }
  }
  if (marks.length > 0 && nowStrength !== null && now > marks[marks.length - 1]!.at) {
    points.push({ at: now, strength: nowStrength });
  }
  return points;
}

/** The model's strength for the surah at evenly spaced times from now to the horizon. */
export function aheadCurve(
  replay: Replay,
  span: Span,
  now: number,
  horizonDays: number,
  steps = 30,
): CurvePoint[] {
  const points: CurvePoint[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const at = now + (horizonDays * DAY_MS * step) / steps;
    const strength = strengthOver(replay, span, at);
    if (strength === null) return [];
    points.push({ at, strength });
  }
  return points;
}

export function buildSurahView(
  replay: Replay,
  surahId: number,
  now: number,
  schedule: ScheduleParams,
  horizonDays = 30,
): SurahView {
  const span = surahSpan(surahId);
  const summary = summarize(replay, span, now, schedule);

  // Recitations from memory only: a reading is not a review and moves nothing.
  const reviews: SurahReview[] = [];
  for (const review of replay.reviews) {
    if (review.mode === 'reading') continue;
    const part = review.parts.find((candidate) => candidate.surahId === surahId);
    if (part) {
      reviews.push({
        id: review.id,
        at: review.recitedAt,
        mistakes: part.mistakes,
        before: part.before,
        after: part.after,
      });
    }
  }

  const status: SurahStatus =
    summary.memorizedAyahs === 0 ? 'empty' : (summary.band ?? 'unassessed');
  return {
    surahId,
    summary,
    status,
    reviews: [...reviews].reverse(),
    past: pastCurve(reviews, now, summary.strength),
    ahead: aheadCurve(replay, span, now, horizonDays),
  };
}
