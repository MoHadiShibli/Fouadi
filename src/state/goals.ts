// Goals as live state: folded from the event log, and set, changed or removed by
// saving an event, so they travel in backups like the rest of history.

import { uuid } from 'expo';
import { useMemo } from 'react';

import { validateEvent, type GoalKind, type GoalPeriod, type GoalUnit } from '@/engine/events';
import { goalsOf, type Goal } from '@/engine/goals';
import { localTimestamp } from '@/engine/time';
import { rangeOf, type Span } from '@/quran/ranges';
import { REFERENCE_BUNDLE_ID } from '@/quran/reference';

import { appStore, useAppStore } from './deviceStore';

export function useGoals(): Goal[] {
  const events = useAppStore((state) => state.events);
  return useMemo(() => goalsOf(events), [events]);
}

/** Sets a goal, or changes it when `goalId` names one already set. */
export async function saveGoal(goal: {
  readonly goalId: string | null;
  readonly kind: GoalKind;
  readonly spans: readonly Span[];
  /** The last day; left out for a goal that repeats. */
  readonly by?: string;
  /** The first day, for a goal that starts later; left out, it starts now. */
  readonly from?: string;
  readonly unit: GoalUnit;
  /** How many of its unit; left out for all of the range, or any amount. */
  readonly amount?: number;
  readonly any?: true;
  /** For a goal that repeats: how often, `everyCount` days, weeks or months at a time. */
  readonly every?: GoalPeriod;
  readonly everyCount?: number;
  readonly name?: string;
}): Promise<void> {
  const event = validateEvent({
    type: 'goal.set',
    id: uuid.v4(),
    v: 1,
    recordedAt: localTimestamp(),
    goalId: goal.goalId ?? uuid.v4(),
    kind: goal.kind,
    ranges: goal.spans.map(rangeOf),
    ...(goal.by === undefined ? {} : { by: goal.by }),
    ...(goal.from === undefined ? {} : { from: goal.from }),
    unit: goal.unit,
    ...(goal.amount === undefined ? {} : { amount: goal.amount }),
    ...(goal.any === undefined ? {} : { any: goal.any }),
    ...(goal.every === undefined ? {} : { every: goal.every }),
    ...(goal.everyCount === undefined || goal.everyCount === 1
      ? {}
      : { everyCount: goal.everyCount }),
    ...(goal.name === undefined ? {} : { name: goal.name }),
    referenceBundleId: REFERENCE_BUNDLE_ID,
  });
  await appStore.getState().append([event]);
}

export async function removeGoal(goalId: string): Promise<void> {
  const event = validateEvent({
    type: 'goal.removed',
    id: uuid.v4(),
    v: 1,
    recordedAt: localTimestamp(),
    goalId,
  });
  await appStore.getState().append([event]);
}
