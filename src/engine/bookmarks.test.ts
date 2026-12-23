// Bookmarks are events: set and removed by ayah, so they travel in backups and an older build keeps
// them untouched.

import { describe, expect, it } from 'vitest';

import { bookmarksOf } from './bookmarks';
import { EventError, isFutureEvent, validateEvent } from './events';
import { at } from './fixtures';

const mark = (id: string, day: number, ordinal: number, removed = false) => ({
  type: removed ? ('bookmark.removed' as const) : ('bookmark.set' as const),
  id,
  v: 1 as const,
  recordedAt: at(day),
  ordinal,
});

describe('bookmark events', () => {
  it('validates a set and a removal of an ayah, and refuses anything else', () => {
    expect(validateEvent(mark('b1', 0, 254))).toEqual(mark('b1', 0, 254));
    expect(validateEvent(mark('b2', 1, 254, true))).toEqual(mark('b2', 1, 254, true));
    expect(isFutureEvent(mark('b1', 0, 254))).toBe(false);
    for (const ordinal of [-1, 6236, 1.5, '254']) {
      expect(() => validateEvent({ ...mark('b3', 0, 0), ordinal })).toThrow(EventError);
    }
  });
});

describe('bookmarksOf', () => {
  it('keeps each ayah marked until it is removed, latest first', () => {
    const events = [mark('a', 0, 10), mark('b', 1, 300), mark('c', 2, 10, true), mark('d', 3, 7)];
    expect(bookmarksOf(events).map((b) => b.ordinal)).toEqual([7, 300]);
  });

  it('marks an ayah again after a removal, and is the same in any order', () => {
    const events = [mark('a', 0, 10), mark('b', 1, 10, true), mark('c', 2, 10)];
    expect(bookmarksOf([...events].reverse())).toEqual(bookmarksOf(events));
    expect(bookmarksOf(events)).toEqual([{ ordinal: 10, at: Date.parse(at(2)) }]);
  });
});
