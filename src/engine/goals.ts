// The learner's goals, folded from their events: a range to memorize, review or read, all of it, an
// amount of it or any of it, by a day or every day, week or month. The latest event for a goal
// decides, by recording time: a later goal.set changes it, a goal.removed ends it. Pure.

import { spanOf, type Span } from '@/quran/ranges';

import type { AppEvent, GoalKind, GoalPeriod, GoalUnit } from './events';
import { parseTimestamp } from './time';

export interface Goal {
  readonly id: string;
  readonly kind: GoalKind;
  readonly spans: readonly Span[];
  /** The last day, YYYY-MM-DD; for a goal that repeats, the day it stops, or null when it never does. */
  readonly by: string | null;
  /** The first day, YYYY-MM-DD, for a goal that starts later than it was set; else null. */
  readonly from: string | null;
  /** When it was first set, in ms: what counts towards it starts here (or at `from`). */
  readonly since: number;
  /** What it counts in: ayat for goals set before units existed. */
  readonly unit: GoalUnit;
  /** A goal that repeats: how often; null for one with a last day. */
  readonly every: GoalPeriod | null;
  /** How many of `every` make one of its periods: every 40 days, every 2 weeks; 1 by default. */
  readonly everyCount: number;
  /** How many of its unit it asks, by its last day or in each period; null: all of its range. */
  readonly amount: number | null;
  /** Any amount of its range counts (a goal that repeats). */
  readonly any: boolean;
  /** The name the reader gave it; else null. */
  readonly name: string | null;
}

/** The goals standing now, the nearest last day first, then those that repeat. */
export function goalsOf(events: readonly AppEvent[]): Goal[] {
  const latest = new Map<string, { at: number; id: string; goal: Goal | null; first: number }>();
  for (const event of events) {
    if (event.type !== 'goal.set' && event.type !== 'goal.removed') continue;
    const at = parseTimestamp(event.recordedAt);
    const known = latest.get(event.goalId);
    const first = Math.min(known?.first ?? at, at);
    if (known && (known.at > at || (known.at === at && known.id > event.id))) {
      latest.set(event.goalId, { ...known, first });
      continue;
    }
    latest.set(event.goalId, {
      at,
      id: event.id,
      first,
      goal:
        event.type === 'goal.set'
          ? {
              id: event.goalId,
              kind: event.kind,
              spans: event.ranges.map(spanOf),
              by: event.by ?? null,
              from: event.from ?? null,
              since: first,
              unit: event.unit ?? 'ayah',
              every: event.every ?? (event.daily === undefined ? null : 'day'),
              everyCount: event.everyCount ?? 1,
              amount: event.amount ?? event.daily ?? null,
              any: event.any === true,
              name: event.name ?? null,
            }
          : null,
    });
  }
  return [...latest.values()]
    .flatMap(({ goal, first }) => (goal ? [{ ...goal, since: first }] : []))
    .sort(
      (a, b) =>
        Number(a.every !== null) - Number(b.every !== null) ||
        (a.every === null && b.every === null ? a.by!.localeCompare(b.by!) : 0) ||
        a.since - b.since,
    );
}
