import { Text as NativeText, StyleSheet, type TextProps as NativeTextProps } from 'react-native';

import { appLanguage } from '@/i18n';

import { useTheme } from './theme';
import { fonts, type Palette } from './tokens';

export type TextVariant =
  | 'display'
  | 'title'
  | 'sheetTitle'
  | 'surah'
  | 'numeral'
  | 'body'
  | 'row'
  | 'label'
  | 'action'
  | 'caption'
  | 'ayah'
  | 'ayahBody';
export type TextTone = keyof Pick<Palette, 'ink' | 'ink2' | 'ink3' | 'brass'>;

export interface TextProps extends NativeTextProps {
  variant?: TextVariant;
  tone?: TextTone;
}

/**
 * Text follows the system font size, up to this much: past it, fixed-width
 * controls (counters, chart labels, pills) start to clip, and the largest
 * settings are meant for reading, not for chrome.
 */
export const MAX_FONT_SCALE = 1.5;

export function Text({ variant = 'body', tone = 'ink', style, ...props }: TextProps) {
  const { colors } = useTheme();
  return (
    <NativeText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...props}
      style={[inked, styles[variant], { color: colors[tone] }, style]}
    />
  );
}

/**
 * React Native clips text to its own box by default (`overflow: 'hidden'`), and Android honours it.
 * Arabic letters reach past their box: the tail of a final ر, ز or و curls out beyond the word's
 * end, and descenders fall below a tight line. In a box that fits its word, a chip's or a
 * segment's, they were cut off. Visible overflow draws them whole; a style passed in can still
 * clip.
 */
export const inked = { overflow: 'visible' } as const;

/** Qur'an text keeps its KFGQPC fonts and sizes in both interface languages. */
const quran = {
  /** Ayat at title scale: KFGQPC Uthman Taha Naskh (29 / 1.9). */
  ayah: { fontFamily: fonts.ayah, fontWeight: '400', fontSize: 29, lineHeight: 56 },
  /** Ayah body text: KFGQPC Hafs (22 / 2.1). */
  ayahBody: { fontFamily: fonts.quran, fontWeight: '400', fontSize: 22, lineHeight: 46 },
} as const;

// The type scale (docs/decisions.md#looks: one hero numeral per screen, large titles). Arabic needs
// generous line height: diacritics sit well above and below the x-height and clip at tight leading.
const arabic = StyleSheet.create({
  /** Hero / specimen titles. */
  display: { fontFamily: fonts.display, fontWeight: '500', fontSize: 42, lineHeight: 62 },
  /** Screen titles (27 / 1.2 in the design, 30 since the redesign). */
  title: { fontFamily: fonts.display, fontWeight: '500', fontSize: 30, lineHeight: 44 },
  /** Sheet titles (21–25). */
  sheetTitle: { fontFamily: fonts.display, fontWeight: '500', fontSize: 23, lineHeight: 34 },
  /** Surah names in rows and details (17–19). */
  surah: { fontFamily: fonts.display, fontWeight: '500', fontSize: 18, lineHeight: 28 },
  /** Big numerals: scores, counters (34–46). */
  numeral: { fontFamily: fonts.display, fontWeight: '400', fontSize: 44, lineHeight: 56 },
  /** Body copy (16 / 1.8). */
  body: { fontFamily: fonts.text, fontWeight: '400', fontSize: 16, lineHeight: 29 },
  /** List and settings rows (14–15.5). */
  row: { fontFamily: fonts.text, fontWeight: '400', fontSize: 15, lineHeight: 26 },
  /** Section labels and buttons. */
  label: { fontFamily: fonts.text, fontWeight: '500', fontSize: 14, lineHeight: 22 },
  /** Primary button labels. */
  action: { fontFamily: fonts.text, fontWeight: '500', fontSize: 16.5, lineHeight: 26 },
  /** Meta and captions (11.5–13). */
  caption: { fontFamily: fonts.text, fontWeight: '400', fontSize: 12.5, lineHeight: 20 },
  ...quran,
});

// English uses Thmanyah's own Latin letters. They are large for their size
// (x-height 0.52 em) and Latin needs none of the room Arabic marks do, so each
// role runs about 6% smaller with ordinary leading.
const english = StyleSheet.create({
  display: { fontFamily: fonts.display, fontWeight: '500', fontSize: 40, lineHeight: 50 },
  title: { fontFamily: fonts.display, fontWeight: '500', fontSize: 28, lineHeight: 35 },
  sheetTitle: { fontFamily: fonts.display, fontWeight: '500', fontSize: 21.5, lineHeight: 28 },
  surah: { fontFamily: fonts.display, fontWeight: '500', fontSize: 17, lineHeight: 23 },
  numeral: { fontFamily: fonts.display, fontWeight: '400', fontSize: 42, lineHeight: 48 },
  body: { fontFamily: fonts.text, fontWeight: '400', fontSize: 15, lineHeight: 23 },
  row: { fontFamily: fonts.text, fontWeight: '400', fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.text, fontWeight: '500', fontSize: 13, lineHeight: 18 },
  action: { fontFamily: fonts.text, fontWeight: '500', fontSize: 15.5, lineHeight: 21 },
  caption: { fontFamily: fonts.text, fontWeight: '400', fontSize: 12, lineHeight: 17 },
  ...quran,
});

// Changing the language reloads the app (src/i18n/language.ts), so the scale
// is chosen once per launch.
const styles = appLanguage() === 'en' ? english : arabic;
