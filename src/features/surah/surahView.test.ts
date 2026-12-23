import { describe, expect, it } from 'vitest';

import type { AppEvent } from '@/engine/events';
import { coverage } from '@/engine/fixtures';
import { DEFAULT_MODEL, DEFAULT_SCHEDULE } from '@/engine/params';
import { replay } from '@/engine/replay';
import { DAY_MS, localTimestamp } from '@/engine/time';
import { rangeOf, surahParts, surahSpan, spanOf, type AyahRange } from '@/quran/ranges';
import { createReadingReviewEvent, createSessionReviewEvent } from '@/state/reviewEvent';

import { aheadCurve, buildSurahView, pastCurve, type SurahReview } from './surahView';

const MULK = { start: '67:1', end: '67:30' } as const;
const NOW = new Date(2026, 9, 19, 12).getTime();

let counter = 0;
/** One sitting of `passage`, ending `daysAgo` before NOW, with `mistakes` in each surah. */
function sitting(events: AppEvent[], daysAgo: number, passage: AyahRange, mistakes = 0) {
  const at = localTimestamp(new Date(NOW - daysAgo * DAY_MS));
  events.push(
    createSessionReviewEvent(
      {
        id: `surah-${(counter += 1)}`,
        recitedAt: at,
        recordedAt: at,
        passages: [{ ...passage, recitations: 1 }],
        mistakes: surahParts([spanOf(passage)]).map(({ surahId }) => ({
          surah: surahId,
          count: mistakes,
        })),
      },
      events,
    ),
  );
}

const viewOf = (events: AppEvent[], surahId = 67) =>
  buildSurahView(replay(events, DEFAULT_MODEL), surahId, NOW, DEFAULT_SCHEDULE);

describe('where a surah stands', () => {
  it('is empty until memorized, unassessed until reviewed', () => {
    expect(viewOf([]).status).toBe('empty');
    expect(viewOf([coverage('added', 0, rangeOf(surahSpan(67)))]).status).toBe('unassessed');
    const events: AppEvent[] = [];
    sitting(events, 0, MULK);
    expect(viewOf(events).status).toBe('strong');
  });

  it('lists its reviews newest first, with the mistakes counted in this surah', () => {
    const events: AppEvent[] = [];
    sitting(events, 20, MULK, 1);
    sitting(events, 10, MULK, 3);
    // A passage crossing into another surah counts its own mistakes in each.
    sitting(events, 2, { start: '66:12', end: '67:3' }, 2);
    const view = viewOf(events);
    expect(view.reviews.map((review) => review.mistakes)).toEqual([2, 3, 1]);
    expect(view.reviews[0]!.at).toBeGreaterThan(view.reviews[1]!.at);
    expect(viewOf(events, 68).reviews).toEqual([]);
  });

  it('measures each review before and after, the first from nothing', () => {
    const events: AppEvent[] = [];
    sitting(events, 6, MULK);
    sitting(events, 0, MULK);
    const [latest, first] = viewOf(events).reviews;
    expect(first!.before).toBeNull();
    expect(first!.after).toBeCloseTo(95);
    // Six days is two initial half-lives: 95 → 23.75 before the second sitting.
    expect(latest!.before).toBeCloseTo(23.75);
    expect(latest!.after!).toBeGreaterThan(latest!.before!);
  });
});

describe('the memory curve', () => {
  const review = (daysAgo: number, before: number | null, after: number | null): SurahReview => ({
    id: String(daysAgo),
    at: NOW - daysAgo * DAY_MS,
    mistakes: 0,
    before,
    after,
  });

  it('drops to what a review measured before, then jumps to what it measured after', () => {
    const points = pastCurve([review(10, null, 95), review(4, 40, 90)], NOW, 70, 4);
    const at = (daysAgo: number) =>
      points.filter((point) => point.at === NOW - daysAgo * DAY_MS).map((point) => point.strength);
    expect(at(10)).toEqual([95]);
    expect(at(4)).toEqual([40, 90]);
    expect(points.at(-1)).toEqual({ at: NOW, strength: 70 });
  });

  it('decays steadily between two points', () => {
    const points = pastCurve([review(10, null, 80), review(0, 20, 90)], NOW, 90, 8);
    const between = points.filter((point) => point.at > NOW - 10 * DAY_MS && point.at < NOW);
    expect(between).toHaveLength(7);
    for (const [index, point] of between.entries()) {
      expect(point.strength).toBeLessThan(index === 0 ? 80 : between[index - 1]!.strength);
      expect(point.strength).toBeGreaterThan(20);
    }
  });

  it('leaves out reviews that assessed nothing, and has no curve before any review', () => {
    expect(pastCurve([review(5, null, null)], NOW, null)).toEqual([]);
    expect(pastCurve([], NOW, 50)).toEqual([]);
  });

  it('projects the model forward from today, falling', () => {
    const events: AppEvent[] = [];
    sitting(events, 1, MULK);
    const view = viewOf(events);
    expect(view.ahead).toHaveLength(31);
    expect(view.ahead[0]!.at).toBe(NOW);
    expect(view.ahead[0]!.strength).toBeCloseTo(view.summary.strength!);
    expect(view.ahead.at(-1)!.at).toBe(NOW + 30 * DAY_MS);
    for (const [index, point] of view.ahead.entries()) {
      if (index > 0) expect(point.strength).toBeLessThan(view.ahead[index - 1]!.strength);
    }
  });

  it('has nothing to project before anything is assessed', () => {
    const declared = replay([coverage('added', 0, rangeOf(surahSpan(67)))], DEFAULT_MODEL);
    expect(aheadCurve(declared, surahSpan(67), NOW, 30)).toEqual([]);
  });
});

describe('readings in a surah’s view', () => {
  it('are left out: only recitations from memory are reviews', () => {
    const events: AppEvent[] = [];
    sitting(events, 10, MULK);
    const at = localTimestamp(new Date(NOW - 2 * DAY_MS));
    events.push(
      createReadingReviewEvent({
        id: 'read',
        recitedAt: at,
        recordedAt: at,
        passages: [{ ...MULK, recitations: 1 }],
      }),
    );
    const without = viewOf(events.slice(0, -1));
    expect(viewOf(events).reviews).toEqual(without.reviews);
  });
});
