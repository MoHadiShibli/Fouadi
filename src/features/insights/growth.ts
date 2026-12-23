// How much was memorized over time, and how it stands by strength. Pure.
//
// Growth replays coverage's own steps (engine/replay coverageActions): a recitation
// adds its passage, a declaration adds or removes one, a reading adds nothing. One
// point a day that changed, the day's last count, and one at now, so the line runs to
// today. The spread counts the surahs and memorized ayat in each heart band.

import type { AppEvent } from '@/engine/events';
import { coverageActions, type ActiveReview } from '@/engine/replay';
import type { SurahRow } from '@/features/heart/heartData';
import type { RegionVisual } from '@/features/heart/materials';
import { AYAH_COUNT } from '@/quran/reference';

export interface GrowthPoint {
  /** The day's start (local), or now for the last point. */
  readonly at: number;
  /** Ayat memorized then. */
  readonly ayat: number;
}

const dayStart = (time: number) => {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

export function growthOf(
  events: readonly AppEvent[],
  reviews: readonly ActiveReview[],
  now: number,
): GrowthPoint[] {
  const mask = new Uint8Array(AYAH_COUNT);
  let count = 0;
  const points: GrowthPoint[] = [];
  for (const action of coverageActions(events, reviews)) {
    const value = action.add ? 1 : 0;
    for (let ordinal = action.span.from; ordinal <= action.span.to; ordinal += 1) {
      if (mask[ordinal] === value) continue;
      mask[ordinal] = value;
      count += value === 1 ? 1 : -1;
    }
    const at = dayStart(action.time);
    const last = points.at(-1);
    if (last && last.at === at) points[points.length - 1] = { at, ayat: count };
    else points.push({ at, ayat: count });
  }
  if (points.length > 0 && points.at(-1)!.at < now) points.push({ at: now, ayat: count });
  return points;
}

/** The order the bands are listed and stacked in, strongest first. */
export const SPREAD_ORDER: readonly RegionVisual[] = [
  'pearl',
  'strong',
  'stable',
  'review',
  'weak',
  'unassessed',
];

export interface BandShare {
  readonly visual: RegionVisual;
  readonly surahs: number;
  /** Memorized ayat of those surahs. */
  readonly ayat: number;
}

/** Surahs and memorized ayat in each band that has any, strongest first. */
export function bandSpread(rows: readonly SurahRow[]): BandShare[] {
  return SPREAD_ORDER.map((visual) => {
    const inBand = rows.filter((row) => row.visual === visual);
    return {
      visual,
      surahs: inBand.length,
      ayat: inBand.reduce((sum, row) => sum + row.summary.memorizedAyahs, 0),
    };
  }).filter((share) => share.surahs > 0);
}
