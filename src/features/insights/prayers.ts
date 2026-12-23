// «متى وكم تجلس» by the prayers: each sitting falls in the part of its day between two prayers, by
// that day's prayer times for the reader's town, worked out on the phone by Umm al-Qura's method.
// Pure: the town comes from state/place.

import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan';

/** From each prayer to the next; the last runs on through the night to the next Fajr. */
export const PRAYER_PARTS = ['fajr', 'duha', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerPart = (typeof PRAYER_PARTS)[number];

export interface Place {
  readonly latitude: number;
  readonly longitude: number;
}

const METHOD = CalculationMethod.UmmAlQura();

/** The prayer times of the local day an instant falls in. */
function timesOn(time: number, place: Place): PrayerTimes {
  return new PrayerTimes(new Coordinates(place.latitude, place.longitude), new Date(time), METHOD);
}

/** The part of its day an instant falls in: after Fajr until sunrise is «fajr», and so on. */
export function prayerPartOf(time: number, place: Place): PrayerPart {
  const day = timesOn(time, place);
  const at = new Date(time);
  if (at < day.fajr) return 'isha';
  if (at < day.sunrise) return 'fajr';
  if (at < day.dhuhr) return 'duha';
  if (at < day.asr) return 'dhuhr';
  if (at < day.maghrib) return 'asr';
  if (at < day.isha) return 'maghrib';
  return 'isha';
}

/** How many of some instants fall in each part of the day. */
export function prayerCounts(times: readonly number[], place: Place): Record<PrayerPart, number> {
  const counts = Object.fromEntries(PRAYER_PARTS.map((part) => [part, 0])) as Record<
    PrayerPart,
    number
  >;
  for (const time of times) counts[prayerPartOf(time, place)] += 1;
  return counts;
}
