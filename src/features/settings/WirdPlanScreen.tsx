// خطة الوِرد (docs/decisions.md#wird): the daily amount; optionally new memorization and review
// apart, each with its own amount; then, optionally, a weekday's own two amounts (memorization
// may be none that day, review never). A setting: it never changes history.

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import type { WirdPlan } from '@/storage/preferences';
import { Reveal } from '@/ui/Blocks';
import { Chip } from '@/ui/Chip';
import { Header } from '@/ui/Header';
import { Group, ListRow } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Switch } from '@/ui/Switch';
import { layout, space } from '@/ui/tokens';

import { PortionPicker } from './PortionPicker';

/** The week, Saturday first; indices are Date.getDay(). */
const WEEK = [6, 0, 1, 2, 3, 4, 5] as const;
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

export function WirdPlanScreen() {
  const { t } = useTranslation();
  const { wird } = usePreferences();
  const update = useUpdatePreferences();
  const set = (changes: Partial<WirdPlan>) => update({ wird: { ...wird, ...changes } });
  const [chosen, setChosen] = useState<number>(WEEK[0]);
  const day = wird.week[chosen]!;
  const setDay = (changes: Partial<WirdPlan['week'][number]>) =>
    set({
      week: wird.week.map((other, index) => (index === chosen ? { ...other, ...changes } : other)),
    });

  return (
    <Screen header={<Header title={t('settings.wirdPlan')} backLabel={t('history.back')} />}>
      <Reveal index={0}>
        <Group>
          {!wird.apart && <ListRow title={t('settings.portion')} below={<PortionPicker />} />}
          <ListRow
            title={t('settings.wirdApart')}
            end={
              <Switch
                value={wird.apart}
                onChange={(apart) => set({ apart })}
                label={t('settings.wirdApart')}
              />
            }
          />
          {wird.apart && (
            <>
              <ListRow
                title={t('reviews.memorizePart')}
                below={
                  <PortionPicker value={wird.memorize} onChange={(memorize) => set({ memorize })} />
                }
              />
              <ListRow
                title={t('reviews.reviewPart')}
                below={<PortionPicker value={wird.review} onChange={(review) => set({ review })} />}
              />
              <ListRow
                title={t('settings.wirdDays')}
                end={
                  <Switch
                    value={wird.days}
                    onChange={(days) => set({ days })}
                    label={t('settings.wirdDays')}
                  />
                }
              />
            </>
          )}
        </Group>
      </Reveal>
      {wird.apart && wird.days && (
        <Reveal index={1}>
          <View style={styles.days}>
            {WEEK.map((index) => (
              <Chip
                key={index}
                label={t(`settings.weekdays.${DAY_KEYS[index]}`)}
                selected={chosen === index}
                onPress={() => setChosen(index)}
              />
            ))}
          </View>
          <Group style={styles.gap}>
            <ListRow
              title={t('settings.wirdDayMemorize')}
              end={
                <Switch
                  value={day.memorize !== null}
                  onChange={(on) => setDay({ memorize: on ? wird.memorize : null })}
                  label={t('settings.wirdDayMemorize')}
                />
              }
              below={
                day.memorize === null ? undefined : (
                  <PortionPicker
                    value={day.memorize}
                    onChange={(memorize) => setDay({ memorize })}
                  />
                )
              }
            />
            <ListRow
              title={t('reviews.reviewPart')}
              below={<PortionPicker value={day.review} onChange={(review) => setDay({ review })} />}
            />
          </Group>
        </Reveal>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    paddingHorizontal: layout.gutter,
    paddingTop: layout.section,
  },
  gap: { marginTop: space.md },
});
