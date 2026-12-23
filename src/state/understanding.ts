// The understanding test's writes and reads: an attempt is saved as an event, so it
// travels in backups like the rest of history; the pearls are folded from them.

import { uuid } from 'expo';
import { useMemo } from 'react';

import { validateEvent } from '@/engine/events';
import { pearlsOf, type Pearl } from '@/engine/pearl';
import { localTimestamp } from '@/engine/time';
import { passes, QUIZ_VERSION } from '@/quran/quiz/quiz';

import { appStore, useAppStore } from './deviceStore';

export interface Attempt {
  readonly surah: number;
  readonly contentVersion: string;
  readonly seed: number;
  readonly score: number;
  readonly total: number;
}

/** Saves a finished test; returns whether it passed. */
export async function recordAttempt(attempt: Attempt): Promise<boolean> {
  const passed = passes(attempt.score, attempt.total);
  const event = validateEvent({
    type: 'understanding.attempted',
    id: uuid.v4(),
    v: 1,
    recordedAt: localTimestamp(),
    quizVersion: QUIZ_VERSION,
    ...attempt,
    passed,
  });
  await appStore.getState().append([event]);
  return passed;
}

/** The surah's valid pearl at `now`, if it has one. */
export function usePearl(surah: number, now: number): Pearl | null {
  const events = useAppStore((state) => state.events);
  return useMemo(() => pearlsOf(events, now).get(surah) ?? null, [events, now, surah]);
}
