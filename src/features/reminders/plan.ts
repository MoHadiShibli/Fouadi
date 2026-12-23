// What the encouragement notifications and the streak guard should be. Pure: the sync
// (./encouragementSync) compares this with what is scheduled and changes only the difference.
//
// Encouragement comes `perDay` times a day within the learner's window, each at a
// time of its own within its share of the window, the same each time it is planned
// (so planning again moves nothing), up to two weeks ahead. Items follow one fixed
// shuffled order a slot at a time, so none returns before every item has been sent.
// Android keeps at most a few dozen alarms per app: all of the app's notifications,
// the daily reminder and the streak guard included, stay within MAX_SCHEDULED.

import { dayNumber } from '@/features/encouragement/daily';
import { streakOf } from '@/features/streak/streak';
import { mulberry32, shuffled } from '@/quran/quiz/random';

export const MAX_SCHEDULED = 50;
export const DAYS_AHEAD = 14;
/** The fixed seed of the order. */
const SEED = 0x52454d49;

export interface PlannedEncouragement {
  /** Stable for a day and a slot, so a sync can tell what is already scheduled. */
  readonly id: string;
  readonly at: number;
  readonly item: string;
}

export interface EncouragementPlan {
  readonly now: number;
  /** Notifications a day; 0 when off. */
  readonly perDay: number;
  /** The window, in minutes after midnight. */
  readonly from: number;
  readonly to: number;
  /** What may be sent, in a fixed order. */
  readonly items: readonly string[];
  /** Notifications the app already keeps (the daily reminder, the streak guard). */
  readonly reserved: number;
}

export function planEncouragement(plan: EncouragementPlan): PlannedEncouragement[] {
  const { now, perDay, from, to, items, reserved } = plan;
  if (perDay <= 0 || items.length === 0 || to <= from) return [];
  const order = shuffled(
    items.map((_, index) => index),
    mulberry32(SEED),
  );
  const days = Math.min(DAYS_AHEAD, Math.floor((MAX_SCHEDULED - reserved) / perDay));
  const today = new Date(now);
  const share = (to - from) / perDay;
  const planned: PlannedEncouragement[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const day = dayNumber(date.getTime());
    for (let slot = 0; slot < perDay; slot += 1) {
      const jitter = mulberry32((day * 7919 + slot * 104_729) >>> 0)();
      const minutes = Math.floor(from + slot * share + share * (0.1 + 0.8 * jitter));
      const at = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        0,
        minutes,
      ).getTime();
      if (at <= now) continue;
      const index = (((day * perDay + slot) % items.length) + items.length) % items.length;
      planned.push({ id: `encouragement-${day}-${slot}`, at, item: items[order[index]!]! });
    }
  }
  return planned;
}

/**
 * When to remind the learner that today keeps the streak: at `at` (minutes after
 * midnight) on the first day not yet reviewed, while a streak is alive; null when
 * there is none to keep or the time has passed.
 */
export function planStreakGuard(guard: {
  readonly now: number;
  /** Days before today with a review (0 = today), as streak.activeDays gives them. */
  readonly days: ReadonlySet<number>;
  readonly at: number;
}): number | null {
  if (streakOf(guard.days).current === 0) return null;
  const date = new Date(guard.now);
  const dayAt = (offset: number) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 0, guard.at).getTime();
  if (guard.days.has(0)) return dayAt(1);
  return guard.now < dayAt(0) ? dayAt(0) : null;
}
