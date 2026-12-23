// The streak (something to keep the learner coming back): how many days in a row anything was
// logged, and the last seven days as dots, oldest at the start edge as time runs with the script.
// It sits inside Home's hero, under the wird. No line under it: the dots say how today stands.

import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { formatAppNumber } from '@/i18n';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

import { lastDays, streakOf } from './streak';

const DOT = 11;

export function StreakStrip({ days }: { days: ReadonlySet<number> }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { current } = streakOf(days);
  const week = lastDays(days);
  const title = t('reviews.streak', { count: current });
  const reviewed = week.filter(Boolean).length;

  return (
    <View
      accessible
      accessibilityLabel={[title, t('reviews.streakWeek', { count: reviewed })].join(
        t('log.listSeparator'),
      )}
      style={styles.strip}
    >
      {/* It changes with history: it fills its column (see "Dynamic text"). */}
      <View style={styles.words}>
        <Text variant="label" style={styles.line}>
          {title}
        </Text>
      </View>
      <View style={styles.week}>
        {/* The streak's count beside its days: plain, in the accent. */}
        <Text variant="title" style={[styles.count, { color: colors.brass }]}>
          {formatAppNumber(current)}
        </Text>
        {week.map((done, index) => {
          const isToday = index === week.length - 1;
          return (
            <View
              key={index}
              style={[
                styles.dot,
                done
                  ? { backgroundColor: colors.brass }
                  : { borderWidth: 1.5, borderColor: `${colors.ink3}80` },
                isToday && !done && { borderColor: colors.brass },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  words: { flex: 1, gap: 2 },
  line: { alignSelf: 'stretch', textAlign: 'left' },
  week: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  count: { marginEnd: space.xs },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
});
