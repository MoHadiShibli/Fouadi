// Bookmarks as live state: folded from the event log, and set or removed by saving
// an event, so they travel in backups like the rest of history.

import { uuid } from 'expo';
import { useMemo } from 'react';

import { bookmarksOf, type Bookmark } from '@/engine/bookmarks';
import { validateEvent } from '@/engine/events';
import { localTimestamp } from '@/engine/time';

import { appStore, useAppStore } from './deviceStore';

export function useBookmarks(): Bookmark[] {
  const events = useAppStore((state) => state.events);
  return useMemo(() => bookmarksOf(events), [events]);
}

/** Bookmarks an ayah, or removes its bookmark. */
export async function setBookmark(ordinal: number, on: boolean): Promise<void> {
  const event = validateEvent({
    type: on ? 'bookmark.set' : 'bookmark.removed',
    id: uuid.v4(),
    v: 1,
    recordedAt: localTimestamp(),
    ordinal,
  });
  await appStore.getState().append([event]);
}
