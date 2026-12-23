// What the home-screen widgets show, worked out as the screens work it out: the history from the
// device (loaded once; when the app is open, its own store already holds it), the surahs' rows for
// the heart, and today's wird and reviews. The widget task runs it, even with the app closed, so
// nothing here may use React.

import { pearlsOf } from '@/engine/pearl';
import { memorizedShare, surahRows, type SurahRow } from '@/features/heart/heartData';
import { buildReviewsView, type ReviewsView } from '@/features/reviews/reviewsView';
import { activeDays } from '@/features/streak/streak';
import { setNumerals } from '@/i18n';
import { appStore } from '@/state/deviceStore';
import { preferencesStore } from '@/state/preferencesStore';
import { scheduleParamsOf } from '@/state/usePreferences';
import type { Preferences } from '@/storage/preferences';

export interface WidgetData {
  readonly preferences: Preferences;
  readonly rows: readonly SurahRow[];
  /** Share of the Qur'an's ayat held, 0 to 1: how far the crown has grown. */
  readonly share: number;
  readonly view: ReviewsView;
  /** Days with a recitation, counted back from today, for the streak (as Home). */
  readonly days: ReadonlySet<number>;
}

/** Everything the widgets draw from, as of `now`. */
export async function widgetData(now = Date.now()): Promise<WidgetData> {
  if (appStore.getState().status !== 'ready') await appStore.getState().load();
  const { events, replay, status } = appStore.getState();
  if (status !== 'ready') throw new Error('History did not load for the widgets');
  const { preferences } = preferencesStore.getState();
  setNumerals(preferences.numerals);
  const rows = surahRows(
    replay,
    now,
    scheduleParamsOf(preferences),
    new Set(pearlsOf(events, now).keys()),
  );
  return {
    preferences,
    rows,
    share: memorizedShare(rows),
    view: buildReviewsView(replay, now, preferences, events),
    days: activeDays(replay.reviews, now),
  };
}
