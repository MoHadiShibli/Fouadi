// The daily portion in the unit the learner counts in: ayat, pages, hizb or juz. Hizb and juz are
// measured in pages (10 and 20, the Madinah mushaf's convention), so only ayat need a budget of
// their own. Pure.

import type { Budget } from '@/engine/scheduler';
import { PAGE_COUNT, spanPages } from '@/quran/divisions';
import { mergeSpans, type Span } from '@/quran/ranges';
import { AYAH_COUNT } from '@/quran/reference';
import { PORTION_LIMITS, type Portion, type PortionUnit } from '@/storage/preferences';

export const PAGES_PER = { page: 1, hizb: 10, juz: 20 } as const;

/** Ayat on an average mushaf page: only used to keep a portion's size when its unit changes. */
export const AYAT_PER_PAGE = AYAH_COUNT / PAGE_COUNT;

/** How much of the unit some passages hold; an ayah recited twice counts once. */
export function measure(spans: readonly Span[], unit: PortionUnit): number {
  const merged = mergeSpans(spans);
  if (unit === 'ayah') return merged.reduce((sum, span) => sum + span.to - span.from + 1, 0);
  const pages = merged.reduce((sum, span) => sum + spanPages(span), 0);
  return pages / PAGES_PER[unit];
}

export function budgetOf(portion: Portion): Budget {
  return portion.unit === 'ayah'
    ? { ayahs: portion.amount }
    : { pages: portion.amount * PAGES_PER[portion.unit] };
}

function range(from: number, to: number, step: number): number[] {
  const values: number[] = [];
  for (let value = from; value <= to + 1e-9; value += step)
    values.push(Math.round(value * 10) / 10);
  return values;
}

/** What the stepper moves through: fine where portions are usual, coarser beyond. */
export const STEPS: Readonly<Record<PortionUnit, readonly number[]>> = {
  ayah: [...range(1, 20, 1), ...range(25, 100, 5), ...range(110, 300, 10)],
  page: [...range(0.5, 40, 0.5), ...range(45, 200, 5)],
  hizb: range(0.5, 20, 0.5),
  juz: range(0.5, 10, 0.5),
};

/** The usual sizes, offered as shortcuts. */
export const PRESETS: Readonly<Record<PortionUnit, readonly number[]>> = {
  ayah: [5, 10, 20, 50],
  page: [1, 2, 5, 10, 20],
  hizb: [0.5, 1, 2, 4],
  juz: [1, 2, 3, 5],
};

/** The index of the step closest to an amount (the larger one on a tie). */
export function stepIndex(unit: PortionUnit, amount: number): number {
  const steps = STEPS[unit];
  let best = 0;
  for (let i = 1; i < steps.length; i += 1) {
    if (Math.abs(steps[i]! - amount) <= Math.abs(steps[best]! - amount)) best = i;
  }
  return best;
}

/** A figure as it is worded ("about 1½ pages"): its unit's nearest step, never under the smallest. */
export function about(value: number, unit: PortionUnit): number {
  return STEPS[unit][stepIndex(unit, value)]!;
}

/** The same daily amount in another unit, at its nearest step. */
export function convert(portion: Portion, unit: PortionUnit): Portion {
  const pages =
    portion.unit === 'ayah'
      ? portion.amount / AYAT_PER_PAGE
      : portion.amount * PAGES_PER[portion.unit];
  const amount = unit === 'ayah' ? pages * AYAT_PER_PAGE : pages / PAGES_PER[unit];
  const { min, max } = PORTION_LIMITS[unit];
  return { unit, amount: STEPS[unit][stepIndex(unit, Math.min(max, Math.max(min, amount)))]! };
}
