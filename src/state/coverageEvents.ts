// Declaring and withdrawing memorization as events. A claim is not a measurement:
// declared ayat enter history as memorized but unassessed (hatched, no score)
// until the first review of them.

import { validateEvent, type AppEvent, type CoverageChanged } from '@/engine/events';
import type { Timestamp } from '@/engine/time';
import { rangeOf, type Span } from '@/quran/ranges';
import { REFERENCE_BUNDLE_ID } from '@/quran/reference';

/** An event holds at most this many ranges. */
const MAX_RANGES = 2000;

export interface CoverageDraft {
  readonly id: string;
  readonly recordedAt: Timestamp;
  readonly added: readonly Span[];
  readonly removed: readonly Span[];
}

/** The events that declare `added` and withdraw `removed`; none for an empty change. */
export function createCoverageEvents(draft: CoverageDraft): AppEvent[] {
  const events: CoverageChanged[] = [];
  const make = (kind: 'added' | 'removed', suffix: string, spans: readonly Span[]) => {
    for (let start = 0; start < spans.length; start += MAX_RANGES) {
      events.push({
        type: kind === 'added' ? 'coverage.added' : 'coverage.removed',
        id: `${draft.id}-${suffix}${start === 0 ? '' : `-${start / MAX_RANGES + 1}`}`,
        v: 1,
        recordedAt: draft.recordedAt,
        ranges: spans.slice(start, start + MAX_RANGES).map(rangeOf),
        referenceBundleId: REFERENCE_BUNDLE_ID,
      });
    }
  };
  make('added', 'added', draft.added);
  make('removed', 'removed', draft.removed);
  for (const event of events) validateEvent(event);
  return events;
}
