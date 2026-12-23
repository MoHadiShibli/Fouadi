// How History words a passage: a whole surah by its name, part of one as
// «البقرة، الآيات ١–٢٠», and a passage crossing surahs from point to point
// («من الفاتحة، آية ١ إلى البقرة، آية ٥»): a place is never a bare number. The
// interface language is fixed per launch, so these read the app's i18n instance.

import i18n, { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import type { Span } from '@/quran/ranges';
import { ayahOfOrdinal, getSurah, surahOfOrdinal } from '@/quran/reference';

export function passageLabel(span: Span): string {
  const language = appLanguage();
  const first = surahOfOrdinal(span.from);
  const last = surahOfOrdinal(span.to);
  const point = (ordinal: number) =>
    i18n.t('log.point', {
      surah: surahName(surahOfOrdinal(ordinal), language),
      ayah: ayahOfOrdinal(ordinal),
    });
  if (first !== last) return i18n.t('heart.range', { from: point(span.from), to: point(span.to) });
  const surah = getSurah(first);
  if (span.from === surah.firstOrdinal && span.to === surah.lastOrdinal) {
    return surahName(first, language);
  }
  const [a, b] = [ayahOfOrdinal(span.from), ayahOfOrdinal(span.to)];
  return i18n.t('log.part', {
    surah: surahName(first, language),
    ranges: a === b ? formatAppNumber(a) : `${formatAppNumber(a)}–${formatAppNumber(b)}`,
    count: b - a + 1,
  });
}

/** One line for a sitting: its first passage, and how many more followed. */
export function passagesLabel(passages: readonly Span[]): string {
  const [first, ...rest] = passages;
  if (!first) return '';
  const head = passageLabel(first);
  return rest.length === 0
    ? head
    : `${head}${i18n.t('log.listSeparator')}${i18n.t('reviews.andMore', { count: rest.length })}`;
}
