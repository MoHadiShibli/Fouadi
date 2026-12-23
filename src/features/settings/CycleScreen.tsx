// The review cycle: a setting nobody can judge in the
// abstract, so it shows its own consequence, what it asks of the learner each
// day, right under the choice, changing with it.

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { portionLabel } from '@/features/reviews/labels';
import { about, measure } from '@/features/reviews/portion';
import { spansOfMask } from '@/quran/ranges';
import { useAppStore } from '@/state/deviceStore';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { REVIEW_CYCLE_MAX, REVIEW_CYCLE_MIN } from '@/storage/preferences';
import { Callout, Reveal } from '@/ui/Blocks';
import { Chip } from '@/ui/Chip';
import { Header } from '@/ui/Header';
import { Group } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Stepper } from '@/ui/Stepper';
import { Text } from '@/ui/Text';
import { layout, space } from '@/ui/tokens';

import { cycleEffect } from './cycleView';

/** The usual lengths, three to a row. */
const PRESETS = [
  [14, 21, 30],
  [45, 60, 90],
] as const;

export function CycleScreen() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const memorized = useAppStore((state) => state.replay.memorized);

  const { unit, amount } = preferences.portion;
  const held = useMemo(() => measure(spansOfMask(memorized), unit), [memorized, unit]);
  const days = preferences.reviewCycleDays;
  const effect = cycleEffect(held, days, amount);
  const portion = portionLabel(amount, unit);

  return (
    <Screen
      header={<Header title={t('cycle.title')} backLabel={t('history.back')} />}
      contentStyle={styles.content}
    >
      <Reveal index={0}>
        <Text variant="body" tone="ink2" style={styles.intro}>
          {t('cycle.intro')}
        </Text>
      </Reveal>

      <Reveal index={1}>
        <Group label={t('cycle.choose')}>
          <View style={styles.chooser}>
            {PRESETS.map((row) => (
              <View key={row[0]} style={styles.chips}>
                {row.map((preset) => (
                  <Chip
                    key={preset}
                    fill
                    label={t('settings.cycleValue', { count: preset })}
                    selected={preset === days}
                    onPress={() => update({ reviewCycleDays: preset })}
                  />
                ))}
              </View>
            ))}
            <Stepper
              size="compact"
              stretch
              min={REVIEW_CYCLE_MIN}
              max={REVIEW_CYCLE_MAX}
              value={days}
              onChange={(next) => update({ reviewCycleDays: next })}
              format={(value) => t('settings.cycleValue', { count: value })}
              increaseLabel={t('cycle.increase')}
              decreaseLabel={t('cycle.decrease')}
            />
          </View>
        </Group>
      </Reveal>

      <Reveal index={2}>
        {held === 0 ? (
          <Callout>{t('cycle.nothing')}</Callout>
        ) : (
          <Callout
            title={t('cycle.effect', {
              pages: portionLabel(about(effect.perDay, unit), unit),
              memorized: portionLabel(held, unit),
            })}
          >
            {effect.enough ? t('cycle.enough', { portion }) : t('cycle.short', { portion })}
          </Callout>
        )}
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.sm, gap: layout.section },
  intro: { paddingHorizontal: layout.gutter },
  chooser: { padding: space.lg, gap: space.sm },
  chips: { flexDirection: 'row', gap: space.sm },
});
