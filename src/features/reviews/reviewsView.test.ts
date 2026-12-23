import { describe, expect, it } from 'vitest';

import type { AppEvent } from '@/engine/events';
import { coverage } from '@/engine/fixtures';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import type { Candidate } from '@/engine/scheduler';
import { HOUR_MS, localTimestamp } from '@/engine/time';
import { juzSpan, spanPages } from '@/quran/divisions';
import { mergeSpans, rangeOf, spanOf, surahParts, type AyahRange } from '@/quran/ranges';
import { surahOfOrdinal } from '@/quran/reference';
import { createReadingReviewEvent, createSessionReviewEvent } from '@/state/reviewEvent';
import { DEFAULT_PREFERENCES } from '@/storage/preferences';

import { buildReviewsView, joinCandidates, type ReviewsView } from './reviewsView';

const PREFERENCES = {
  portion: { unit: 'page', amount: 2 },
  wird: DEFAULT_PREFERENCES.wird,
  reviewCycleDays: 30,
} as const;
const MULK = { start: '67:1', end: '67:30' } as const;
const NABA = { start: '78:1', end: '78:40' } as const;

/** Local noon on 10 Jan 2026: the same calendar day wherever the tests run. */
const NOON = new Date(2026, 0, 10, 12).getTime();
const hoursBefore = (hours: number) => localTimestamp(new Date(NOON - hours * HOUR_MS));

let counter = 0;
/** One sitting, logged as it ended, `hours` before noon. */
function sitting(events: AppEvent[], hours: number, ...passages: AyahRange[]): AppEvent {
  const at = hoursBefore(hours);
  const event = createSessionReviewEvent(
    {
      id: `view-${(counter += 1)}`,
      recitedAt: at,
      recordedAt: at,
      passages: passages.map((passage) => ({ ...passage, recitations: 1 })),
      mistakes: surahParts(passages.map(spanOf)).map(({ surahId }) => ({
        surah: surahId,
        count: 0,
      })),
    },
    events,
  );
  events.push(event);
  return event;
}

/** Today's wird while memorization and review go together. */
function total(view: ReviewsView) {
  if (!('total' in view.wird)) throw new Error('expected one daily amount');
  return view.wird.total;
}

const viewOf = (events: AppEvent[], now = NOON) =>
  buildReviewsView(replay(events, DEFAULT_MODEL), now, PREFERENCES, events);

describe('the Reviews home', () => {
  it('has nothing to show a new learner', () => {
    const view = viewOf([]);
    expect(view.started).toBe(false);
    expect(view.schedule.suggested).toEqual([]);
    expect(view.logPassages).toEqual([]);
    expect(view.wird).toEqual({ total: { done: 0, budget: 2, unit: 'page' } });
  });

  it('suggests declared, never-assessed memorization and keeps the rest apart', () => {
    const view = viewOf([coverage('added', 0, rangeOf(juzSpan(30)))]);
    expect(view.started).toBe(true);
    expect(view.suggested.length).toBeGreaterThan(0);
    expect(view.alsoDue).toEqual([]);
    // Everything unassessed is either suggested or listed, never both.
    const ayat = (candidates: readonly Candidate[]) =>
      candidates.reduce((sum, { span }) => sum + span.to - span.from + 1, 0);
    expect(ayat(view.suggested) + ayat(view.unassessed)).toBe(ayat(view.schedule.baseline));
    const taken = new Set(view.suggested.flatMap(({ span }) => [span.from, span.to]));
    expect(view.unassessed.some(({ span }) => taken.has(span.from))).toBe(false);
  });

  it('opens the log with the suggested session, merged into whole passages', () => {
    const view = viewOf([coverage('added', 0, rangeOf(juzSpan(30)))]);
    const spans = view.schedule.suggested.map((candidate) => candidate.span);
    expect(view.logPassages).toEqual(mergeSpans(spans));
    expect(view.logPassages.length).toBeLessThanOrEqual(spans.length);
  });

  it('counts pages reviewed today once, however often they were recited', () => {
    const events: AppEvent[] = [];
    sitting(events, 30, MULK); // yesterday: not today's
    sitting(events, 5, MULK);
    sitting(events, 3, MULK, NABA);
    const view = viewOf(events);
    const expected = spanPages(spanOf(MULK)) + spanPages(spanOf(NABA));
    expect(total(view).done).toBeCloseTo(expected);
  });

  it('counts a day from local midnight', () => {
    const events: AppEvent[] = [];
    sitting(events, 13, MULK); // 23:00 the night before
    expect(total(viewOf(events)).done).toBe(0);
    sitting(events, 11, NABA); // 01:00 today
    expect(total(viewOf(events)).done).toBeCloseTo(spanPages(spanOf(NABA)));
  });

  describe('joining the scheduler’s page-sized pieces', () => {
    const piece = (
      from: number,
      to: number,
      reason: Candidate['reason'] = 'due',
      priority = 0,
      strength: number | null = 60,
    ): Candidate => ({
      span: { from, to },
      surahId: surahOfOrdinal(from),
      page: 1,
      words: to - from + 1,
      pages: (to - from + 1) / 10,
      ayahs: to - from + 1,
      pool: 'maintenance',
      reason,
      strength,
      dueAt: strength === null ? null : 1000 - from,
      priority,
    });

    it('makes one passage of a surah’s neighbouring pieces', () => {
      // Ordinals 7 onward are Al-Baqarah.
      const [joined, ...rest] = joinCandidates([piece(7, 9), piece(10, 13), piece(14, 15)]);
      expect(rest).toEqual([]);
      expect(joined).toMatchObject({ span: { from: 7, to: 15 }, words: 9, ayahs: 9 });
      expect(joined!.pages).toBeCloseTo(0.9);
    });

    it('keeps pieces apart when there is a gap, another reason or another surah', () => {
      expect(joinCandidates([piece(0, 2), piece(4, 6)])).toHaveLength(2);
      expect(joinCandidates([piece(0, 2), piece(3, 6, 'overdue')])).toHaveLength(2);
      // Ordinal 6 is Al-Fatihah's last ayah, 7 the first of Al-Baqarah.
      expect(joinCandidates([piece(0, 6), piece(7, 9)])).toHaveLength(2);
    });

    it('weights strength by words, takes the earliest due time and the best priority', () => {
      const [joined] = joinCandidates([piece(0, 1, 'due', 1, 40), piece(2, 5, 'due', 3, 70)]);
      expect(joined!.strength).toBeCloseTo((40 * 2 + 70 * 4) / 6);
      expect(joined!.dueAt).toBe(1000 - 2);
      expect(joined!.priority).toBe(3);
      // Never-assessed pieces stay unknown, not zero.
      expect(
        joinCandidates([piece(0, 1, 'baseline', 0, null), piece(2, 3, 'baseline', 0, null)])[0]!
          .strength,
      ).toBeNull();
    });

    it('keeps the ranking of the best-ranked piece', () => {
      const ranked = [piece(20, 22, 'overdue'), piece(0, 2), piece(3, 4)];
      const joined = joinCandidates(ranked);
      expect(joined.map(({ span }) => span.from)).toEqual([20, 0]);
    });
  });

  it('opens the log with the latest sitting when nothing is suggested', () => {
    const events: AppEvent[] = [];
    sitting(events, 2, MULK);
    const view = viewOf(events);
    expect(view.started).toBe(true);
    expect(view.schedule.suggested).toEqual([]);
    expect(view.logPassages).toEqual([spanOf(MULK)]);
  });
});

describe('reading by looking on the home screen', () => {
  it('never fills today’s wird: it is for memorization', () => {
    const events: AppEvent[] = [];
    sitting(events, 3, MULK);
    const at = hoursBefore(1);
    events.push(
      createReadingReviewEvent({
        id: 'read-today',
        recitedAt: at,
        recordedAt: at,
        passages: [{ ...NABA, recitations: 1 }],
      }),
    );
    const view = viewOf(events);
    expect(total(view).done).toBeCloseTo(spanPages(spanOf(MULK)));
  });
});
