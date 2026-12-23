// The sitting being read in the Mushaf, as live state kept on the device (see
// features/mushaf/readingTracker.ts). A finished sitting is offered only as a suggestion
// inside the log sheet (docs/decisions.md#structure): nothing here ever logs a review. Each
// finished sitting is recorded in the event log for the reader's statistics, so backups carry
// it; it is first kept on the device, which also holds the sittings from before the log did,
// and copied into the log once history is loaded.

import { useEffect } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import {
  checked,
  dismissed,
  finishedBy,
  hidden,
  shown,
  stillOffered,
  type Finished,
  type Tracker,
  withSitting,
} from '@/features/mushaf/readingTracker';
import { readingsOf, unrecorded, type Reading } from '@/engine/reading';
import { localTimestamp } from '@/engine/time';
import type { Span } from '@/quran/ranges';
import {
  loadReadSittings,
  loadReadingSitting,
  saveReadSittings,
  saveReadingSitting,
} from '@/storage/device';

import { appStore, useAppStore } from './deviceStore';
import { useNow } from './useNow';

const sitting = createStore<{ tracker: Tracker }>()(() => ({ tracker: loadReadingSitting() }));

function apply(next: Tracker): void {
  const before = sitting.getState().tracker;
  if (next === before) return;
  const done = finishedBy(before, next);
  if (done) saveReadSittings(withSitting(loadReadSittings(), done));
  saveReadingSitting(next);
  sitting.setState({ tracker: next });
  if (done) recordSittings();
}

/**
 * Copies the sittings kept on the device into the event log, those it lacks: safe to run any
 * number of times. Before history has loaded it waits for the next run (at launch, or the next
 * sitting); a failed write keeps them on the device for that run too.
 */
export function recordSittings(): void {
  if (appStore.getState().status !== 'ready') return;
  void appStore
    .getState()
    .append((_, events) => unrecorded(loadReadSittings(), events, localTimestamp()))
    .catch(() => undefined);
}

/** Every sitting read in the Mushaf, from the event log, in time order. */
export function readSittings(): Reading[] {
  return readingsOf(appStore.getState().events);
}

export const readingSitting = {
  /** The Mushaf shows a page, in sight. */
  shown: (page: Span) => apply(shown(sitting.getState().tracker, page, Date.now())),
  /** The Mushaf went out of sight. */
  hidden: () => apply(hidden(sitting.getState().tracker, Date.now())),
  /** Ends a sitting left long enough. */
  check: (now = Date.now()) => apply(checked(sitting.getState().tracker, now)),
  dismiss: () => apply(dismissed(sitting.getState().tracker)),
};

/** The reading the Mushaf offers to log, if any. */
export function usePendingReading(): Finished | null {
  return useStore(sitting, (state) => state.tracker.pending);
}

/**
 * Keeps the sitting's clock for the whole app (mounted once, in the root layout): a sitting
 * ends once the Mushaf has been out of sight long enough, and its suggestion is withdrawn once
 * those pages are logged some other way.
 */
export function useReadingSittingClock(): void {
  const now = useNow(30_000);
  const pending = usePendingReading();
  const reviews = useAppStore((state) => (state.status === 'ready' ? state.replay.reviews : null));
  useEffect(() => readingSitting.check(now), [now]);
  // Mounted once history is loaded: the sittings kept on the device go into the log.
  useEffect(() => recordSittings(), []);
  useEffect(() => {
    if (pending && reviews && !stillOffered(pending, reviews)) readingSitting.dismiss();
  }, [pending, reviews]);
}
