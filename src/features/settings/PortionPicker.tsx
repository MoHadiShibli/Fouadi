// An amount of the wird: the unit the learner counts in (ayat, pages, hizb or juz),
// a few usual sizes to jump to, and a stepper for the rest. The daily amount by default
// (the wird plan, onboarding); any other amount with `value` and `onChange` (new
// memorization, review, a weekday's). Changing the unit keeps about the same amount.

import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { portionLabel } from '@/features/reviews/labels';
import { PRESETS, STEPS, convert, stepIndex } from '@/features/reviews/portion';
import { appNumberStyle } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { PORTION_UNITS, type Portion } from '@/storage/preferences';
import { Chip } from '@/ui/Chip';
import { Segmented } from '@/ui/Segmented';
import { Stepper } from '@/ui/Stepper';
import { space } from '@/ui/tokens';

/**
 * In Settings, the unit and the usual sizes over a compact stepper. Large, for the
 * first run: the stepper leads, at full size, and the usual sizes follow as shortcuts.
 */
export function PortionPicker({
  size = 'compact',
  value,
  onChange,
}: {
  size?: 'compact' | 'large';
  value?: Portion;
  onChange?: (next: Portion) => void;
}) {
  const { t } = useTranslation();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const portion = value ?? preferences.portion;
  const set = onChange ?? ((next: Portion) => update({ portion: next }));
  const { unit, amount } = portion;
  const steps = STEPS[unit];

  const units = (
    <Segmented
      options={PORTION_UNITS.map((key) => ({ key, label: t(`settings.portionUnits.${key}`) }))}
      value={unit}
      onChange={(next) => set(convert(portion, next))}
    />
  );
  const chips = (
    <View style={styles.chips}>
      {PRESETS[unit].map((preset) => (
        <Chip
          key={preset}
          fill
          label={formatNumber(preset, appNumberStyle(), 1)}
          selected={amount === preset}
          onPress={() => set({ unit, amount: preset })}
        />
      ))}
    </View>
  );
  const stepper = (
    <Stepper
      size={size}
      min={0}
      max={steps.length - 1}
      value={stepIndex(unit, amount)}
      onChange={(index) => set({ unit, amount: steps[index]! })}
      format={(index) => portionLabel(steps[index]!, unit)}
      stretch
      increaseLabel={t('log.increase')}
      decreaseLabel={t('log.decrease')}
    />
  );

  return (
    <View style={[styles.picker, size === 'large' && styles.large]}>
      {units}
      {size === 'large' ? stepper : chips}
      {size === 'large' ? chips : stepper}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: space.md },
  large: { gap: space.xl },
  // One row of usual sizes, as numbers; the stepper beneath says the unit.
  chips: { flexDirection: 'row', gap: space.sm },
});
