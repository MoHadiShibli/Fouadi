// How a goal is worded. A range reads as Arabic names it («سورة الملك», not «الملك»): «القرآن»,
// «سورة الملك», «سورة الملك (١–١٠)», «سور الإخلاص والفلق والناس», «الجزء ٣٠», «الأجزاء ٢٩–٣٠», a
// longer stretch «من سورة النبأ إلى سورة الناس», or scattered surahs «سور الكهف ويس وغيرها». An
// amount reads as the sentence's object («جزءًا», «صفحتين»), or alone in a row («جزء واحد»,
// «صفحتان»). The interface language is fixed per launch, so this reads the app's i18n instance.

import type { GoalUnit } from '@/engine/events';
import { ayahRanges, isWholeSurah } from '@/features/logging/passages';
import { portionLabel } from '@/features/reviews/labels';
import i18n, { appLanguage, appNumberStyle, formatAppNumber } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { juzOfOrdinal, juzSpan } from '@/quran/divisions';
import { surahName } from '@/quran/names';
import { mergeSpans, surahParts, type Span } from '@/quran/ranges';
import { AYAH_COUNT } from '@/quran/reference';

/** An amount to a tenth, the plural following what is said. */
const tenthOf = (amount: number) => Math.round(amount * 10) / 10;

/**
 * Minutes in whole hours, when they are an hour or more of them: such an amount reads in hours,
 * «ساعة», «ساعتين»; else null.
 */
export function hoursOf(minutes: number): number | null {
  const whole = Math.round(minutes);
  return whole >= 60 && whole % 60 === 0 ? whole / 60 : null;
}

/** An amount in a goal's unit as it stands alone, e.g. «٢٠ صفحة», «ربعان», «١٥ دقيقة», «ساعتان». */
export function amountLabel(amount: number, unit: GoalUnit): string {
  if (unit === 'minute') {
    const hours = hoursOf(amount);
    return hours === null
      ? i18n.t('units.minutes', { count: Math.round(amount) })
      : i18n.t('units.hours', { count: hours });
  }
  if (unit === 'rub' || unit === 'surah') {
    const count = tenthOf(amount);
    return i18n.t(unit === 'rub' ? 'units.rubs' : 'units.surahs', {
      count,
      value: formatNumber(count, appNumberStyle(), 1),
    });
  }
  return portionLabel(amount, unit);
}

/** An amount as the sentence's object: «جزءًا», «صفحتين», «٣ أرباع», «١٥ دقيقة», «ساعة». */
export function amountObject(amount: number, unit: GoalUnit): string {
  const hours = unit === 'minute' ? hoursOf(amount) : null;
  if (hours !== null)
    return i18n.t('goals.amount.hour', {
      count: hours,
      value: formatNumber(hours, appNumberStyle()),
    });
  const count = unit === 'ayah' || unit === 'minute' ? Math.round(amount) : tenthOf(amount);
  return i18n.t(`goals.amount.${unit}`, {
    count,
    value: formatNumber(count, appNumberStyle(), 1),
  });
}

/** The whole Qur'an, as one span. */
export const WHOLE_QURAN: Span = { from: 0, to: AYAH_COUNT - 1 };

export function isWholeQuran(spans: readonly Span[]): boolean {
  const merged = mergeSpans(spans);
  return merged.length === 1 && merged[0]!.from === 0 && merged[0]!.to === AYAH_COUNT - 1;
}

/** A range as a phrase of the sentence. */
export interface RangePhrase {
  /** Where it stands alone: «سورة الملك», «من سورة النبأ إلى سورة الناس». */
  readonly text: string;
  /** After «من» / "of": «سورة النبأ إلى سورة الناس». */
  readonly afterOf: string;
  /** Its gender, for «كاملًا» or «كاملةً». */
  readonly gender: 'm' | 'f';
  /**
   * Whole surahs, juz or the whole Qur'an: «كاملًا» fits it. Part of a surah is not whole, and
   * takes «كلَّه» instead.
   */
  readonly whole: boolean;
}

/** «الإخلاص والفلق والناس», "al-Ikhlas, al-Falaq and an-Nas". */
function joined(names: readonly string[]): string {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(i18n.t('goals.listSeparator'))}${i18n.t('goals.listLast')}${names[names.length - 1]}`;
}

export function rangePhrase(spans: readonly Span[]): RangePhrase {
  const same = (text: string, gender: 'm' | 'f', whole = true): RangePhrase => ({
    text,
    afterOf: text,
    gender,
    whole,
  });
  if (isWholeQuran(spans)) return same(i18n.t('goals.quran'), 'm');
  const merged = mergeSpans(spans);
  const only = merged.length === 1 ? merged[0]! : null;
  if (only) {
    const first = juzOfOrdinal(only.from);
    const last = juzOfOrdinal(only.to);
    if (juzSpan(first).from === only.from && juzSpan(last).to === only.to)
      return first === last
        ? same(i18n.t('goals.juz', { juz: formatAppNumber(first) }), 'm')
        : same(
            i18n.t('goals.juzRun', { first: formatAppNumber(first), last: formatAppNumber(last) }),
            'f',
          );
  }
  const language = appLanguage();
  const parts = surahParts(spans);
  const whole = parts.map(isWholeSurah);
  const names = parts.map((part) => surahName(part.surahId, language));
  /** One surah, or the ayat of it the range takes: «سورة الملك»، «سورة الملك (١–١٠)». */
  const labelOf = (index: number) => {
    const part = parts[index]!;
    if (whole[index]) return i18n.t('goals.surah', { name: names[index] });
    const ranges = ayahRanges(part).map(([from, to]) =>
      from === to ? formatAppNumber(from) : `${formatAppNumber(from)}–${formatAppNumber(to)}`,
    );
    return i18n.t('goals.surahPart', {
      name: names[index],
      ranges: ranges.join(i18n.t('log.listSeparator')),
    });
  };
  const allWhole = whole.every(Boolean);
  if (parts.length === 1) return same(labelOf(0), 'f', allWhole);
  if (parts.length <= 3)
    return same(
      allWhole
        ? i18n.t('goals.surahs', { names: joined(names) })
        : joined(parts.map((_, index) => labelOf(index))),
      'f',
      allWhole,
    );
  if (only) {
    const ends = { first: labelOf(0), last: labelOf(parts.length - 1) };
    return {
      text: i18n.t('goals.stretch', ends),
      afterOf: i18n.t('goals.stretchOf', ends),
      gender: 'm',
      whole: allWhole,
    };
  }
  return same(i18n.t('goals.andMore', { names: joined(names.slice(0, 2)) }), 'f', allWhole);
}

/** A range as a goal's row names it: the whole Qur'an «القرآن كله», else as the sentence does. */
export function rangeLabel(spans: readonly Span[]): string {
  return isWholeQuran(spans) ? i18n.t('goals.wholeQuran') : rangePhrase(spans).text;
}
