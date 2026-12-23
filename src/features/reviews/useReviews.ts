import { useMemo } from 'react';

import { useAppStore } from '@/state/deviceStore';
import { usePreferences } from '@/state/usePreferences';
import { useNow } from '@/state/useNow';

import { buildReviewsView } from './reviewsView';

/** The Reviews home's data, recomputed when history changes or the minute turns. */
export function useReviews() {
  const replay = useAppStore((state) => state.replay);
  const events = useAppStore((state) => state.events);
  const preferences = usePreferences();
  const now = useNow();
  const view = useMemo(
    () => buildReviewsView(replay, now, preferences, events),
    [replay, now, preferences, events],
  );
  return { view, now, preferences };
}
