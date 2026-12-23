// How the surah list is ordered: a button inside the search field at the bottom of the list, which
// opens the four orders above it (within the thumb's reach, as a bar across the top is not). The
// mushaf's order comes first and is where the list starts.

import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { SURAH_SORTS, type SurahSort } from '@/storage/preferences';
import { Icon } from '@/ui/icons';
import { appear, disappear } from '@/ui/motion';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space, target } from '@/ui/tokens';

/** The button that opens the orders: inside the search field, at its end. */
export function SortButton({
  value,
  open,
  onPress,
}: {
  value: SurahSort;
  open: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={[t('heart.sortLabel'), t(`heart.sort.${value}`)].join(
        t('log.listSeparator'),
      )}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      tick
      style={styles.button}
    >
      <Icon name="sort" color={colors.brass} size={22} />
    </Tap>
  );
}

/** The four orders, the one in use marked; shown above the search field. */
export function SortChoices({
  value,
  onChange,
}: {
  value: SurahSort;
  onChange: (sort: SurahSort) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Animated.View
      entering={appear}
      exiting={disappear}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('heart.sortLabel')}
      style={[styles.choices, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
    >
      {SURAH_SORTS.map((option, index) => {
        const chosen = option === value;
        return (
          <Tap
            key={option}
            feedback="wash"
            tick
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen }}
            onPress={() => onChange(option)}
            style={[
              styles.choice,
              index > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderColor: colors.hairline,
              },
            ]}
          >
            <Text variant="row" style={styles.flex}>
              {t(`heart.sort.${option}`)}
            </Text>
            <View style={[styles.ring, { borderColor: chosen ? colors.brass : colors.ink3 }]}>
              {chosen && <View style={[styles.dot, { backgroundColor: colors.brass }]} />}
            </View>
          </Tap>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  button: {
    width: target.min,
    height: target.min,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: -space.sm,
  },
  choices: {
    alignSelf: 'flex-end',
    minWidth: 220,
    borderRadius: radius.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.min,
    paddingHorizontal: space.lg,
  },
  ring: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
