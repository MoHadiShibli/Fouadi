// How the Reviews home words its numbers. The interface language is fixed per
// launch, so these read the app's i18n instance directly.

import i18n, { appNumberStyle, formatAppNumber } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { ayahOfOrdinal } from '@/quran/reference';
import type { Span } from '@/quran/ranges';
import type { PortionUnit } from '@/storage/preferences';

/** A page count is worded to a tenth, so the plural follows what is said, not a stray 1.0000001. */
const tenth = (pages: number) => Math.round(pages * 10) / 10;

/** Pages to one decimal, e.g. "١٫٥ صفحة"; plural forms follow the count. */
export function pagesLabel(pages: number): string {
  const count = tenth(pages);
  return i18n.t('units.pages', { count, value: formatNumber(count, appNumberStyle(), 1) });
}

const UNIT_KEYS = {
  ayah: 'units.ayat',
  page: 'units.pages',
  hizb: 'units.hizb',
  juz: 'units.juz',
} as const;
const LEFT_KEYS = {
  ayah: 'reviews.ayatLeft',
  page: 'reviews.pagesLeft',
  hizb: 'reviews.hizbLeft',
  juz: 'reviews.juzLeft',
} as const;

/** An amount in the portion's unit, e.g. "١٫٥ حزب" or "٢٠ آية". */
export function portionLabel(amount: number, unit: PortionUnit): string {
  const count = tenth(amount);
  return i18n.t(UNIT_KEYS[unit], { count, value: formatNumber(count, appNumberStyle(), 1) });
}

/** What is still to review today, e.g. "بقيت صفحة واحدة"; done once none is left. */
export function portionLeftLabel(left: number, unit: PortionUnit): string {
  if (left < (unit === 'ayah' ? 0.5 : 0.05)) return i18n.t('reviews.portionDone');
  const count = tenth(left);
  return i18n.t(LEFT_KEYS[unit], { count, value: formatNumber(count, appNumberStyle(), 1) });
}

/** A span's ayah numbers within its surah: "٢٢٤–٢٨٦", or one number. */
export function ayahRangeLabel(span: Span): string {
  const first = ayahOfOrdinal(span.from);
  const last = ayahOfOrdinal(span.to);
  return first === last
    ? formatAppNumber(first)
    : `${formatAppNumber(first)}–${formatAppNumber(last)}`;
}
