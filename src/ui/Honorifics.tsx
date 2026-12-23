// Honorific symbols inside a text: ﷺ after the Prophet's name, and those a narration's
// formulas are shown as (content/honorifics: ﵁ for «رضي الله عنه», ﷿ for «عز وجل», …).
// The interface's Thmanyah faces draw none of them and Android's own Arabic face only
// ﷺ and ﷻ, so each is set in one bundled face that draws them all, at the size of the
// words around it; the rest of the text stays in its own face.

import { Text as NativeText, StyleSheet } from 'react-native';

import { HONORIFIC_SYMBOLS } from '@/content/honorifics';

import { fonts } from './tokens';

const SALAWAT = String.fromCharCode(0xfdfa);
const SYMBOLS = new Set([SALAWAT, ...HONORIFIC_SYMBOLS]);
const SPLIT = new RegExp(`([${[...SYMBOLS].join('')}])`);

/** A text's runs, each honorific symbol in the face that draws it: children for a <Text>. */
export function honorificRuns(text: string): React.ReactNode[] {
  return text.split(SPLIT).map((run, index) =>
    index % 2 === 1 ? (
      <NativeText key={index} style={styles.symbol}>
        {run}
      </NativeText>
    ) : (
      run
    ),
  );
}

const styles = StyleSheet.create({ symbol: { fontFamily: fonts.honorifics } });
