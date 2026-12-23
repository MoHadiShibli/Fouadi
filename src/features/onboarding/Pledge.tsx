// The pledge (تعاهد): the hadith on keeping returning to the Qur'an, and the learner's own
// intention in three lines, said in the first person, arriving one by one, and committed by holding
// a thumbprint (docs/decisions.md#screens). The hadith sits in the look's ornamented frame. Made
// once on the first run, and renewed from Settings whenever the learner wants to. It is there for
// pure intention, in the spirit of الحفظ الميسر.

import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { KEEP_RETURNING } from '@/content/hadith';
import { HadithQuote } from '@/ui/HadithQuote';
import { Hero } from '@/ui/Hero';
import { enter } from '@/ui/motion';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ThumbprintHold } from '@/ui/ThumbprintHold';
import { space } from '@/ui/tokens';

const LINES = ['pledge1', 'pledge2', 'pledge3'] as const;

/** The hadith, then the three lines, spread over the page between them. */
export function PledgeBody() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <>
      <Animated.View entering={enter(1)}>
        <Hero>
          <View style={styles.hadith}>
            <HadithQuote hadith={KEEP_RETURNING} />
          </View>
        </Hero>
      </Animated.View>
      <View style={styles.grow} />
      <View style={styles.lines}>
        {LINES.map((key, index) => (
          <Animated.View key={key} entering={enter(index + 3)} style={styles.line}>
            <View style={[styles.mark, { backgroundColor: colors.brass }]} />
            <Text textBreakStrategy="balanced" variant="sheetTitle" style={styles.flex}>
              {t(`onboarding.${key}`)}
            </Text>
          </Animated.View>
        ))}
      </View>
      <View style={styles.grow} />
    </>
  );
}

/** How to commit, and the button held to do it. */
export function PledgeAction({ onPledged }: { onPledged: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.action}>
      <Text textBreakStrategy="balanced" variant="caption" tone="ink3" style={styles.centered}>
        {t('onboarding.pledgeHint')}
      </Text>
      <ThumbprintHold
        label={t('onboarding.pledgeHold')}
        hint={t('onboarding.pledgeHint')}
        onComplete={onPledged}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1, minHeight: space.lg },
  flex: { flex: 1 },
  centered: { textAlign: 'center' },
  hadith: { padding: space.xl },
  lines: { gap: space.lg },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  // A small brass lozenge before each line said in the learner's own voice.
  mark: { width: 7, height: 7, transform: [{ rotate: '45deg' }] },
  action: { gap: space.md },
});
