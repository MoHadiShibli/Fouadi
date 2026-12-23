import { DEFAULT_SCHEDULE, type ScheduleParams } from '@/engine/params';
import type { Preferences } from '@/storage/preferences';

export { usePreferences } from './preferencesStore';

/** The scheduler's settings with the learner's own review cycle. */
export function scheduleParamsOf(
  preferences: Pick<Preferences, 'reviewCycleDays'>,
): ScheduleParams {
  return { ...DEFAULT_SCHEDULE, maxIntervalDays: preferences.reviewCycleDays };
}
