// The ayat bookmarked in the Mushaf, folded from their events: the latest set or
// removal of each ayah decides, by recording time. Pure.

import type { AppEvent } from './events';
import { parseTimestamp } from './time';

export interface Bookmark {
  readonly ordinal: number;
  /** When it was set, in ms. */
  readonly at: number;
}

/** The bookmarks standing now, the most recently set first. */
export function bookmarksOf(events: readonly AppEvent[]): Bookmark[] {
  const latest = new Map<number, { at: number; id: string; set: boolean }>();
  for (const event of events) {
    if (event.type !== 'bookmark.set' && event.type !== 'bookmark.removed') continue;
    const at = parseTimestamp(event.recordedAt);
    const known = latest.get(event.ordinal);
    if (known && (known.at > at || (known.at === at && known.id > event.id))) continue;
    latest.set(event.ordinal, { at, id: event.id, set: event.type === 'bookmark.set' });
  }
  return [...latest]
    .filter(([, state]) => state.set)
    .map(([ordinal, state]) => ({ ordinal, at: state.at }))
    .sort((a, b) => b.at - a.at || a.ordinal - b.ordinal);
}
