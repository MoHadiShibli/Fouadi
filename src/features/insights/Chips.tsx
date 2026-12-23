// The chips at the end of a panel's title on Activity (no switch for the whole page: each panel has
// its own period and unit): a small chip names what the panel is set to and steps to the next at a
// tap. A panel's period steps through the last week, month, year and everything; its unit through
// ayat, pages and minutes. What a panel is set to is kept on the device.

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { loadActivityChoice, saveActivityChoice } from '@/storage/device';
import { haptic } from '@/ui/haptics';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

import { PERIODS, type Period } from './totals';

/** A choice kept on the device under `key`; `fallback` until one is made. */
export function useRemembered<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => loadActivityChoice(key, allowed) ?? fallback);
  const set = (next: T) => {
    setValue(next);
    saveActivityChoice(key, next);
  };
  return [value, set];
}

/** A chip naming `value`; a tap moves to the next of `values`. */
function CycleChip<T extends string>({
  value,
  values,
  words,
  hint,
  onChange,
}: {
  value: T;
  values: readonly T[];
  words: string;
  hint: string;
  onChange: (next: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <Tap
      feedback="sink"
      accessibilityRole="button"
      accessibilityLabel={words}
      accessibilityHint={hint}
      hitSlop={{ top: space.md, bottom: space.md, left: space.sm, right: space.sm }}
      onPress={() => {
        haptic.tick();
        onChange(values[(values.indexOf(value) + 1) % values.length]!);
      }}
      style={[styles.chip, { backgroundColor: colors.control, borderColor: colors.hairline }]}
    >
      <Text variant="caption" tone="ink2" numberOfLines={1}>
        {words}
      </Text>
    </Tap>
  );
}

/** The days each period's words name. */
const NAMED_DAYS: Readonly<Record<Period, number>> = { week: 7, month: 30, year: 365, all: 0 };

export function PeriodChip({
  value,
  onChange,
}: {
  value: Period;
  onChange: (next: Period) => void;
}) {
  const { t } = useTranslation();
  return (
    <CycleChip
      value={value}
      values={PERIODS}
      words={t(`activity.periods.${value}`, { n: NAMED_DAYS[value] })}
      hint={t('activity.switchPeriod')}
      onChange={onChange}
    />
  );
}

/** The units an amount on Activity can be shown in. */
export type AmountUnit = 'ayat' | 'pages' | 'minutes';

export function UnitChip<U extends AmountUnit>({
  value,
  units,
  onChange,
}: {
  value: U;
  units: readonly U[];
  onChange: (next: U) => void;
}) {
  const { t } = useTranslation();
  return (
    <CycleChip
      value={value}
      values={units}
      words={t(`activity.unitNames.${value}`)}
      hint={t('activity.switchUnit')}
      onChange={onChange}
    />
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
