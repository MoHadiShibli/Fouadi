// Which encouragement Home shows today: one a day, by the local calendar, every entry shown before
// any comes back. The entries keep one shuffled order, taken a day at a time; a new order each
// round would let an entry from the end of one round return within days at the start of the next.
// Pure.

import { mulberry32, shuffled } from '@/quran/quiz/random';

/** The fixed seed of the order. */
const SEED = 0x46554144;

/** The local calendar day of an instant, as a running number of days. */
export function dayNumber(time: number): number {
  const date = new Date(time);
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

/** The item for a day: a fixed shuffled order, a day at a time. */
export function ofDay<T>(items: readonly T[], day: number): T {
  const order = shuffled(
    items.map((_, index) => index),
    mulberry32(SEED),
  );
  const at = ((day % items.length) + items.length) % items.length;
  return items[order[at]!]!;
}
