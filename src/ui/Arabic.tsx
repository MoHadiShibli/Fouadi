// Quoted Arabic prose (tafsir, word meanings, asbab al-nuzul, reflections, notes on
// similar ayat) is right to left and in the Arabic type scale in both interface
// languages: in the English interface it must not start at the left, nor shrink to
// the Latin sizes. An exception to "never set direction" in AGENTS.md.
//
// React Native swaps 'left' and 'right' in an RTL layout, and Android ignores
// writingDirection, so the alignment is chosen from the layout's direction, and the
// text is wrapped in a right-to-left isolate so its neutral characters (brackets,
// numbers, punctuation at the ends) take the Arabic order.

import type { ReactNode } from 'react';
import {
  I18nManager,
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Text, type TextTone } from './Text';
import { fonts } from './tokens';

const RLI = String.fromCharCode(0x2067); // RIGHT-TO-LEFT ISOLATE
const PDI = String.fromCharCode(0x2069); // POP DIRECTIONAL ISOLATE

/** A line of prose, in points at the ordinary font size. */
export const ARABIC_LINE = 30;

/** The physical right, whichever way the interface runs. */
export const arabicAlign = (): TextStyle => ({ textAlign: I18nManager.isRTL ? 'left' : 'right' });

/** A row laid out from the right, whichever way the interface runs. */
export const arabicRow = (): ViewStyle => ({
  flexDirection: I18nManager.isRTL ? 'row' : 'row-reverse',
});

export interface ArabicProps {
  readonly children: ReactNode;
  /** 'body' for prose; 'note' for footnotes and sources' small print. */
  readonly size?: 'body' | 'note';
  readonly tone?: TextTone;
  readonly style?: StyleProp<TextStyle>;
  /** Folds the text to this many lines. */
  readonly numberOfLines?: number;
}

export function Arabic({
  children,
  size = 'body',
  tone = 'ink',
  style,
  numberOfLines,
}: ArabicProps) {
  return (
    <Text tone={tone} style={[styles[size], arabicAlign(), style]} numberOfLines={numberOfLines}>
      {RLI}
      {children}
      {PDI}
    </Text>
  );
}

const styles = StyleSheet.create({
  body: { fontFamily: fonts.text, fontWeight: '400', fontSize: 16, lineHeight: ARABIC_LINE },
  note: { fontFamily: fonts.text, fontWeight: '400', fontSize: 13.5, lineHeight: 24 },
});
