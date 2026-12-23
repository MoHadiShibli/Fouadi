import type { TFunction } from 'i18next';

import { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import type { Span } from '@/quran/ranges';
import { ayahOfOrdinal, surahOfOrdinal } from '@/quran/reference';

/**
 * The ayat of a division: «البقرة، الآيات ١٤٢–٢٥٢» within a surah, «من الفاتحة، آية ١ إلى البقرة،
 * آية ١٤١» across two. A place is never a bare number (docs/decisions.md#wording).
 */
export function rangeText(span: Span, t: TFunction): string {
  const language = appLanguage();
  const [first, last] = [surahOfOrdinal(span.from), surahOfOrdinal(span.to)];
  const [a, b] = [ayahOfOrdinal(span.from), ayahOfOrdinal(span.to)];
  if (first === last) {
    return t('log.part', {
      surah: surahName(first, language),
      ranges: a === b ? formatAppNumber(a) : `${formatAppNumber(a)}–${formatAppNumber(b)}`,
      count: b - a + 1,
    });
  }
  const point = (surah: number, ayah: number) =>
    t('log.point', { surah: surahName(surah, language), ayah });
  return t('heart.range', { from: point(first, a), to: point(last, b) });
}
