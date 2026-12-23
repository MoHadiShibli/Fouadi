// A believable history to look at while building screens, written as a backup
// file by scripts/demo-backup.ts (`npm run demo:backup`). It declares juz 30
// memorized, then logs sittings of different ages so that every reason the
// scheduler gives (follow-up, relearning, overdue, due and never assessed) has
// a passage, and a little has been reviewed today. Five weeks of practice round it out for History
// and Activity: new memorization going on in al-Baqarah, reviews of some of juz 30 at every time of
// day with their lengths, passages recited more than once, and al-Kahf read on Fridays by looking.
//
// Event times are fixed within a day (noon, going back), so loading it twice
// on one day adds nothing.

import type { AppEvent } from '@/engine/events';
import { DAY_MS, HOUR_MS, localTimestamp } from '@/engine/time';
import { juzSpan } from '@/quran/divisions';
import { rangeOf, spanOf, surahParts, type AyahRange } from '@/quran/ranges';
import { REFERENCE_BUNDLE_ID } from '@/quran/reference';
import { createReadingReviewEvent, createSessionReviewEvent } from '@/state/reviewEvent';

/**
 * A sitting: how long before noon it ended (after noon when negative), what was recited and its
 * mistakes per surah; how long it took, how often it was recited, and whether it was read.
 */
interface Sitting {
  readonly daysAgo: number;
  readonly hoursAgo?: number;
  readonly passage: AyahRange;
  readonly mistakes: number;
  readonly minutes?: number;
  readonly times?: number;
  readonly reading?: boolean;
}

const SITTINGS: readonly Sitting[] = [
  // Al-Mulk: kept up, then left alone for two weeks.
  { daysAgo: 45, passage: { start: '67:1', end: '67:30' }, mistakes: 0 },
  { daysAgo: 30, passage: { start: '67:1', end: '67:30' }, mistakes: 1 },
  { daysAgo: 14, passage: { start: '67:1', end: '67:30' }, mistakes: 0 },
  // An-Naba: a hard sitting.
  { daysAgo: 10, passage: { start: '78:1', end: '78:40' }, mistakes: 14 },
  // The start of Al-Baqarah, learned a week ago.
  { daysAgo: 8, passage: { start: '2:1', end: '2:20' }, mistakes: 3 },
  // Al-Muzzammil, learned yesterday.
  { daysAgo: 1, passage: { start: '73:1', end: '73:20' }, mistakes: 2 },
  // Al-Fatihah, an hour or two ago.
  { daysAgo: 0, hoursAgo: 2, passage: { start: '1:1', end: '1:7' }, mistakes: 0 },
];

/**
 * Five weeks of practice, for History and Activity. It leaves al-Mulk, an-Naba and al-Muzzammil
 * as SITTINGS has them, and most of juz 30 never assessed, so the scheduler's reasons stay.
 */
const PRACTICE: readonly Sitting[] = [
  // New memorization going on in al-Baqarah, morning and evening.
  { daysAgo: 6, hoursAgo: -7, passage: { start: '2:21', end: '2:29' }, mistakes: 2, minutes: 25 },
  { daysAgo: 5, hoursAgo: 5, passage: { start: '2:30', end: '2:39' }, mistakes: 1, minutes: 30 },
  { daysAgo: 4, hoursAgo: -10, passage: { start: '2:40', end: '2:48' }, mistakes: 3, minutes: 28 },
  { daysAgo: 2, hoursAgo: 5, passage: { start: '2:49', end: '2:57' }, mistakes: 0, minutes: 22 },
  // Some of juz 30 reviewed, at every time of day.
  { daysAgo: 12, hoursAgo: -3, passage: { start: '79:1', end: '79:46' }, mistakes: 4, minutes: 20 },
  { daysAgo: 20, hoursAgo: 4, passage: { start: '80:1', end: '80:42' }, mistakes: 2, minutes: 15 },
  {
    daysAgo: 26,
    hoursAgo: -9,
    passage: { start: '81:1', end: '81:29' },
    mistakes: 0,
    minutes: 12,
    times: 2,
  },
  { daysAgo: 33, hoursAgo: 3, passage: { start: '82:1', end: '82:19' }, mistakes: 1, minutes: 8 },
  { daysAgo: 38, hoursAgo: -6, passage: { start: '83:1', end: '83:36' }, mistakes: 5, minutes: 18 },
  {
    daysAgo: 2,
    hoursAgo: -8,
    passage: { start: '87:1', end: '87:19' },
    mistakes: 0,
    minutes: 10,
    times: 3,
  },
  { daysAgo: 3, hoursAgo: 6, passage: { start: '88:1', end: '88:26' }, mistakes: 1, minutes: 9 },
  {
    daysAgo: 0,
    hoursAgo: 4,
    passage: { start: '112:1', end: '114:6' },
    mistakes: 0,
    minutes: 5,
    times: 3,
  },
  // Al-Kahf read by looking on Fridays, and Ya-Sin some mornings.
  ...[5, 12, 19, 26, 33].map((daysAgo): Sitting => ({
    daysAgo,
    hoursAgo: 1,
    passage: { start: '18:1', end: '18:110' },
    mistakes: 0,
    minutes: 40,
    reading: true,
  })),
  ...[9, 16].map((daysAgo): Sitting => ({
    daysAgo,
    hoursAgo: 5,
    passage: { start: '36:1', end: '36:83' },
    mistakes: 0,
    minutes: 15,
    reading: true,
  })),
];

/** The demo events to add to `existing` history, as of `now`. */
export function demoHistory(now: number, existing: readonly AppEvent[] = []): AppEvent[] {
  const noon = new Date(now);
  noon.setHours(12, 0, 0, 0);
  const day = `${noon.getFullYear()}${noon.getMonth() + 1}${noon.getDate()}`;
  const at = (daysAgo: number, hoursAgo = 0) =>
    localTimestamp(new Date(noon.getTime() - daysAgo * DAY_MS - hoursAgo * HOUR_MS));

  const added: AppEvent[] = [
    {
      type: 'coverage.added',
      id: `demo-${day}-declared`,
      v: 1,
      recordedAt: at(60),
      ranges: [rangeOf(juzSpan(30))],
      referenceBundleId: REFERENCE_BUNDLE_ID,
    },
  ];
  const sittings = [
    ...SITTINGS.map((sitting, index) => ({ sitting, id: `demo-${day}-${index + 1}` })),
    ...PRACTICE.map((sitting, index) => ({ sitting, id: `demo-${day}-p${index + 1}` })),
  ];
  for (const { sitting, id } of sittings) {
    const when = at(sitting.daysAgo, sitting.hoursAgo);
    const passages = [{ ...sitting.passage, recitations: sitting.times ?? 1 }];
    const timing = sitting.minutes === undefined ? {} : { durationMinutes: sitting.minutes };
    added.push(
      sitting.reading
        ? createReadingReviewEvent({ id, recitedAt: when, recordedAt: when, passages, ...timing })
        : createSessionReviewEvent(
            {
              id,
              recitedAt: when,
              recordedAt: when,
              passages,
              mistakes: surahParts([spanOf(sitting.passage)]).map(({ surahId }) => ({
                surah: surahId,
                count: sitting.mistakes,
              })),
              ...timing,
            },
            [...existing, ...added],
          ),
    );
  }
  return added;
}
