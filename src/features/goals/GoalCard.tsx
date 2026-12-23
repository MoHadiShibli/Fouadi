// Home's goals, at the foot of the page, laid out as Home's sections are: the heading «أهدافك» (a
// tap opens the goals page) with a new goal opposite, then every goal that has begun. With none
// yet, ready goals to start from: a khatma a month, a juz a week, two pages a day. A dated goal
// that is done stays until its last day passes; one past its day unfinished stays, saying so. A
// goal that repeats stays while it asks something, until its last day if it has one.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAppStore } from '@/state/deviceStore';
import { useGoals } from '@/state/goals';
import { usePreferences } from '@/state/preferencesStore';
import { readSittings } from '@/state/readingSitting';
import { Section } from '@/ui/Blocks';
import { Chevron } from '@/ui/Chevron';
import { Group } from '@/ui/List';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

import { GoalRow } from './GoalRow';
import { onHome } from './progress';
import { QUICK_GOALS } from './quick';

/** The goals Home shows: begun, and still asking something or within their days. */
export function useHomeGoals(now: number) {
  const goals = useGoals();
  const replay = useAppStore((state) => state.replay);
  const { calendar } = usePreferences();
  const sittings = useMemo(
    () => readSittings().filter((sitting) => sitting.startedAt <= now),
    [now],
  );
  return goals.filter((goal) => onHome(goal, replay, now, calendar, sittings));
}

export function GoalCard({ now }: { now: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const all = useGoals();
  const goals = useHomeGoals(now);
  return (
    <Section
      title={t('goals.title')}
      end={
        <View style={styles.end}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('goals.title')}
            hitSlop={space.md}
            onPress={() => router.push('/goals')}
          >
            <Chevron color={colors.ink3} />
          </Pressable>
          <View style={styles.flex} />
          <Pressable
            accessibilityRole="button"
            hitSlop={space.sm}
            onPress={() => router.push('/goal')}
          >
            <Text variant="caption" tone="brass">
              {`+ ${t('goals.new')}`}
            </Text>
          </Pressable>
        </View>
      }
    >
      {goals.length > 0 ? (
        <Group>
          {goals.map((goal) => (
            <GoalRow
              key={goal.id}
              goal={goal}
              now={now}
              home
              onPress={() => router.push({ pathname: '/goal', params: { id: goal.id } })}
            />
          ))}
        </Group>
      ) : (
        <Group>
          <View style={styles.empty}>
            <Text variant="label" tone="ink2" style={styles.center}>
              {t(all.length > 0 ? 'goals.noneStarted' : 'goals.emptyHome')}
            </Text>
            <View style={styles.quick}>
              {QUICK_GOALS.map((key) => (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  hitSlop={2}
                  onPress={() => router.push({ pathname: '/goal', params: { preset: key } })}
                  style={({ pressed }) => [
                    styles.quickGoal,
                    { borderColor: colors.hairline, backgroundColor: colors.control },
                    pressed && styles.pressed,
                  ]}
                >
                  {/* The label takes the button's width, centred: Android measured «ختمة كل شهر»
                    shorter than it draws, so a label sized to itself broke onto two lines. */}
                  <Text variant="label" style={styles.center}>
                    {t(`goals.quick.${key}`)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Group>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  end: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  empty: { padding: space.lg, gap: space.md, alignItems: 'center' },
  center: { textAlign: 'center' },
  quick: { alignSelf: 'stretch', gap: space.sm },
  quickGoal: {
    minHeight: 44,
    borderRadius: radius.chip,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: space.md,
  },
  pressed: { opacity: 0.6 },
});
