// الأهداف: every goal standing, the nearest last day first, each opening its sheet to
// change or remove it; and a new one. Goals never change the daily portion.

import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useNow } from '@/state/useNow';
import { useGoals } from '@/state/goals';
import { EmptyState, Reveal } from '@/ui/Blocks';
import { Button } from '@/ui/Button';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { Group } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

import { GoalRow } from './GoalRow';

export function GoalsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const goals = useGoals();
  const now = useNow();
  return (
    <Screen
      header={<Header title={t('goals.title')} backLabel={t('history.back')} />}
      fill={goals.length === 0}
    >
      {goals.length === 0 ? (
        <Reveal index={0} style={styles.fill}>
          <EmptyState
            art={<Icon name="portion" color={colors.ink3} size={40} />}
            title={t('goals.emptyTitle')}
            body={t('goals.empty')}
            actions={<Button label={`+ ${t('goals.new')}`} onPress={() => router.push('/goal')} />}
          />
        </Reveal>
      ) : (
        <>
          <Reveal index={0}>
            <Group>
              {goals.map((goal) => (
                <GoalRow
                  key={goal.id}
                  goal={goal}
                  now={now}
                  onPress={() => router.push({ pathname: '/goal', params: { id: goal.id } })}
                />
              ))}
            </Group>
          </Reveal>
          <Reveal index={1} style={styles.gutter}>
            <View>
              <Button label={`+ ${t('goals.new')}`} onPress={() => router.push('/goal')} />
            </View>
          </Reveal>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Room between the goals and the button under them: flush, the button touched the card.
  gutter: { paddingHorizontal: layout.gutter, paddingTop: space.lg, gap: space.md },
  fill: { flexGrow: 1 },
});
