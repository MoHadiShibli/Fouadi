// Where a surah stands with its understanding test: the test opens once the whole surah is held; a
// pass earns the pearl until Ramadan, and the pearl shows while the surah is held whole at an index
// of 90 or more. Pure.

import type { Pearl } from '@/engine/pearl';
import { BAND_FLOORS } from '@/engine/summary';

export type UnderstandingState =
  /** Not yet: the whole surah must be held. */
  | 'locked'
  /** The test can be taken. */
  | 'open'
  /** Earned and valid, waiting for the surah held whole at 90 or more. */
  | 'waiting'
  /** The pearl shows. */
  | 'shown';

export function understandingState(surah: {
  readonly held: boolean;
  readonly strength: number | null;
  readonly pearl: Pearl | null;
}): UnderstandingState {
  if (surah.pearl) {
    const strong = surah.strength !== null && surah.strength >= BAND_FLOORS.strong;
    return surah.held && strong ? 'shown' : 'waiting';
  }
  return surah.held ? 'open' : 'locked';
}

/** How long before a pearl lapses the surah sheet invites its renewal. */
const RENEWAL_DAYS = 30;

/** Whether a pearl lapses within the month: Ramadan is near, and the test can renew it. */
export function renewalSoon(pearl: Pearl | null, now: number): boolean {
  return pearl !== null && pearl.validUntil - now <= RENEWAL_DAYS * 86_400_000;
}
