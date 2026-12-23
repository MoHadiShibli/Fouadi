// The sittings read in the Mushaf, folded from their events (ReadingRecorded). Pure.

import type { Span } from '@/quran/ranges';

import { validateEvent, type AppEvent, type ReadingRecorded } from './events';
import type { Timestamp } from './time';

/** A finished sitting: when it started and ended (ms), the pages read, and its minutes. */
export interface Reading {
  readonly startedAt: number;
  readonly endedAt: number;
  readonly spans: readonly Span[];
  readonly minutes: number;
}

/** A sitting's event, named by when it started, so recording the same sitting twice keeps one. */
export function readingEvent(reading: Reading, recordedAt: Timestamp): ReadingRecorded {
  return {
    type: 'reading.recorded',
    id: `reading:${Math.trunc(reading.startedAt)}`,
    v: 1,
    recordedAt,
    startedAt: reading.startedAt,
    endedAt: reading.endedAt,
    spans: reading.spans.map(({ from, to }) => ({ from, to })),
    minutes: reading.minutes,
  };
}

/** Whether an event would be accepted into the log. */
function sound(event: ReadingRecorded): boolean {
  try {
    validateEvent(event);
    return true;
  } catch {
    return false;
  }
}

/**
 * Events for the sittings `events` does not hold yet: copying the same sittings again adds none.
 * A sitting the log would refuse (one that ends before it starts, after a clock change) is left
 * out, so it cannot hold back the others.
 */
export function unrecorded(
  sittings: readonly Reading[],
  events: readonly AppEvent[],
  recordedAt: Timestamp,
): ReadingRecorded[] {
  const known = new Set(events.map((event) => event.id));
  return sittings
    .map((sitting) => readingEvent(sitting, recordedAt))
    .filter((event) => !known.has(event.id) && sound(event));
}

/** Every sitting read in the Mushaf, in time order. */
export function readingsOf(events: readonly AppEvent[]): Reading[] {
  return events
    .filter((event): event is ReadingRecorded => event.type === 'reading.recorded')
    .map(({ startedAt, endedAt, spans, minutes }) => ({ startedAt, endedAt, spans, minutes }))
    .sort((a, b) => a.startedAt - b.startedAt);
}
