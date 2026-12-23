// A saying of the Prophet ﷺ, or a Companion's report of him, as the interface shows it: who is
// quoted, the words in «» in the interface's serif (never dressed as an ayah), their meaning in the
// English interface, and the collection they are from. The lead's honorific formulas are shown as
// their symbols (content/honorifics); the words inside «» keep theirs spelled out.

import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { HadithQuote as Hadith } from '@/content/hadith';
import { withHonorifics } from '@/content/honorifics';
import { appLanguage } from '@/i18n';

import { honorificRuns } from './Honorifics';
import { Text } from './Text';
import { useTheme } from './theme';
import { fonts, space } from './tokens';

/**
 * The hadith is set right to left even in the English interface, so its «» close
 * on the same ends as in Arabic (Android ignores writingDirection): a right-to-left
 * isolate around it.
 */
const RTL_START = String.fromCharCode(0x2067); // RIGHT-TO-LEFT ISOLATE
const RTL_END = String.fromCharCode(0x2069); // POP DIRECTIONAL ISOLATE

export function HadithQuote({ hadith }: { hadith: Hadith }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const lead = hadith.narrator ? t(`hadith.narrator.${hadith.narrator}`) : t('hadith.prophetSaid');
  return (
    <View style={styles.block}>
      <Text variant="label" tone="ink2" style={styles.centered}>
        {honorificRuns(withHonorifics(lead))}
      </Text>
      <Text textBreakStrategy="balanced" style={[styles.words, { color: colors.ink }]}>
        {RTL_START}«{honorificRuns(hadith.text)}»{RTL_END}
      </Text>
      {appLanguage() === 'en' && (
        <Text textBreakStrategy="balanced" variant="body" tone="ink2" style={styles.centered}>
          {honorificRuns(hadith.meaning)}
        </Text>
      )}
      <Text variant="caption" tone="ink3" style={styles.centered}>
        {t(`hadith.${hadith.collection}`, { n: hadith.number })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.sm },
  centered: { textAlign: 'center' },
  words: {
    fontFamily: fonts.display,
    fontWeight: '500',
    fontSize: 23,
    lineHeight: 44,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
});
