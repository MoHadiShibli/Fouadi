// The only way Qur'an text is shown in the app (QuranText for ayat, QuranOpening for
// the words that name a place in the فهرس, QuranRuns for similar ayat in their
// source's colours). It keeps ayat unmistakably
// distinct from interface text, in both languages:
//   - the Arabic is always in a KFGQPC Qur'an font (Uthman Taha at title
//     scale, Hafs for passages), even in the English interface,
//   - framed by ornate brackets ﴿ ﴾ added here, never typed into content,
//   - each ayah closed by its numbered end-of-ayah ornament (drawn by the font),
//   - in English, the meaning follows in a reserved font no interface text uses,
//   - the reference (surah, ayah) beneath, in the interface font,
//   - never truncated, restyled as an action, or digit-converted.

import { useTranslation } from 'react-i18next';
import { Text as NativeText, StyleSheet, View } from 'react-native';

import { formatAppNumber } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import type { Language } from '@/i18n/language';
import { surahName } from '@/quran/names';
import type { AyahQuote } from '@/quran/quotes';

import { arabicAlign } from './Arabic';
import { Text, inked } from './Text';
import { useTheme } from './theme';
import { fonts, space } from './tokens';

export interface QuranTextProps {
  readonly ayat: readonly AyahQuote[];
  /** 'title': Uthman Taha, a short ayah featured on its own. 'body': Hafs, passages. */
  readonly size?: 'title' | 'body';
  /** A quoted fragment shows no end-of-ayah mark: the ayah continues. */
  readonly fragment?: boolean;
  readonly showReference?: boolean;
}

const OPEN = '﴿'; // ﴿
const CLOSE = '﴾'; // ﴾

/**
 * The ayah number, in Eastern Arabic digits. The KFGQPC fonts draw the
 * end-of-ayah ornament around the digits themselves; adding U+06DD (۝) as well
 * produces a second, empty ornament.
 */
const ayahMark = (ayah: number) => formatNumber(ayah, { language: 'ar', numerals: 'arab' });

export function QuranText({
  ayat,
  size = 'body',
  fragment = false,
  showReference = true,
}: QuranTextProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const first = ayat[0];
  const last = ayat[ayat.length - 1];
  if (!first || !last) return null;

  const language = (i18n.language === 'en' ? 'en' : 'ar') as Language;
  const body = ayat
    .map(({ text, ayah }) => (fragment ? text : `${text} ${ayahMark(ayah)}`))
    .join(' ');
  const meanings =
    language === 'en' ? ayat.map((quote) => quote.meaning).filter((m) => m !== undefined) : [];

  // The reference names the ayah, as Arabic does: «الفرقان، آية ٣٢», never a bare number.
  const surah = surahName(first.surah, language);
  const reference =
    first.ayah === last.ayah
      ? t('quran.reference', { surah, ayah: first.ayah })
      : t('quran.part', {
          surah,
          ayat: t('quran.ayatRef', {
            count: last.ayah - first.ayah + 1,
            ranges: `${formatAppNumber(first.ayah)}–${formatAppNumber(last.ayah)}`,
          }),
        });

  return (
    <View
      accessible
      accessibilityLabel={[body, ...meanings.map((m) => m.en), reference].join(' — ')}
      style={styles.container}
    >
      {size === 'title' ? (
        <Text variant="ayah" style={styles.centered}>
          {`${OPEN}${body}${CLOSE}`}
        </Text>
      ) : (
        <Text variant="ayahBody" style={styles.centered}>
          {/* Hafs has no ornate-bracket glyphs: Uthman Taha draws only the
              brackets. Plain spans that set only the family, so the verse's
              own size and line height are inherited untouched. */}
          <NativeText style={styles.bracket}>{OPEN}</NativeText>
          {body}
          <NativeText style={styles.bracket}>{CLOSE}</NativeText>
        </Text>
      )}
      {meanings.length > 0 && (
        // Even line lengths, rather than a centred quote ending on a lone word.
        <Text textBreakStrategy="balanced" style={[styles.meaning, { color: colors.ink2 }]}>
          {meanings.map((m) => m.en).join(' ')}
        </Text>
      )}
      {showReference && (
        <Text variant="caption" tone="ink3" style={styles.centered}>
          {meanings[0] ? `${reference} · ${meanings[0].source}` : reference}
        </Text>
      )}
    </View>
  );
}

/**
 * The words an ayah opens with, as a mushaf's index quotes them to name a place:
 * in the Hafs face, without brackets or the ayah's number (the quote continues).
 * Short by design, so it is never truncated.
 */
export function QuranOpening({ text, highlight }: { text: string; highlight?: boolean }) {
  const { colors } = useTheme();
  return (
    <NativeText style={[styles.opening, { color: highlight ? colors.brass : colors.ink }]}>
      {text}
    </NativeText>
  );
}

/**
 * A quoted ayah in coloured runs, as a source marks what is alike or differs
 * between similar ayat (الحفظ الميسر). The runs are the source's own text, in order.
 */
export function QuranRuns({
  runs,
}: {
  runs: readonly { readonly text: string; readonly color: string }[];
}) {
  return (
    <NativeText style={[styles.runs, arabicAlign()]}>
      {runs.map((run, index) => (
        <NativeText key={index} style={{ color: run.color }}>
          {run.text}
        </NativeText>
      ))}
    </NativeText>
  );
}

const styles = StyleSheet.create({
  // Lines stretch to the full width and centre their text, rather than
  // shrink-wrapping (see "Dynamic text" in AGENTS.md).
  container: { gap: space.xs },
  centered: { textAlign: 'center' },
  bracket: { fontFamily: fonts.ayah },
  // Aligned to the right in both languages (arabicAlign).
  runs: {
    ...inked,
    fontFamily: fonts.quran,
    fontSize: 21,
    lineHeight: 40,
    writingDirection: 'rtl',
  },
  opening: {
    ...inked,
    fontFamily: fonts.quran,
    fontSize: 19,
    lineHeight: 34,
    textAlign: 'left',
    writingDirection: 'rtl',
  },
  /**
   * Cormorant's small x-height (0.40 em) needs a larger size: at 20.5 its
   * lowercase stands about as tall as the body text's.
   */
  meaning: {
    fontFamily: fonts.meaning,
    fontWeight: '500',
    fontStyle: 'italic',
    fontSize: 20.5,
    lineHeight: 31,
    textAlign: 'center',
  },
});
