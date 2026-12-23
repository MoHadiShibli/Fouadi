// A day's wird as rows (one joined line was hard to read): the day, then each part's name and how
// much of it was done, a tick on a part done in full. «أيامك» and «وِرد الأسبوع» both show it.

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { portionLabel } from '@/features/reviews/labels';
import type { WirdPart, WirdProgress } from '@/features/reviews/wird';
import { appLanguage, appNumberStyle, formatAppNumber } from '@/i18n';
import { dateFormatter, weekdayFormatter } from '@/i18n/format';
import { usePreferences } from '@/state/preferencesStore';
import { Icon } from '@/ui/icons';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

/** A day's name for its readout: its weekday and date, without its year when it is this one. */
export function useDayName(now: number): (time: number) => string {
  const { calendar } = usePreferences();
  return useMemo(() => {
    const dated = { ...appNumberStyle(), calendar };
    const year = dateFormatter(dated, 'year');
    const dayMonth = dateFormatter(dated, 'dayMonth');
    const full = dateFormatter(dated, 'full');
    const weekday = weekdayFormatter(appLanguage());
    const thisYear = year?.(now) ?? null;
    return (time: number) =>
      [weekday?.(time), year?.(time) === thisYear ? dayMonth?.(time) : full?.(time)]
        .filter(Boolean)
        .join(' ');
  }, [calendar, now]);
}

export function DayReadout({ title, progress }: { title: string; progress: WirdProgress | null }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const parts: { name: string; part: WirdPart }[] = !progress
    ? []
    : 'total' in progress
      ? [{ name: t('activity.wirdLine'), part: progress.total }]
      : [
          ...(progress.memorize
            ? [{ name: t('reviews.memorizePart'), part: progress.memorize }]
            : []),
          { name: t('reviews.reviewPart'), part: progress.review },
        ];
  const amount = (part: WirdPart) =>
    t('history.wirdOf', {
      done: formatAppNumber(part.done, 1),
      budget: portionLabel(part.budget, part.unit),
    });
  return (
    <View
      accessible
      accessibilityLabel={[
        title,
        ...(parts.length === 0
          ? [t('insights.dayMapNothing')]
          : parts.map(({ name, part }) => `${name} ${amount(part)}`)),
      ].join(t('log.listSeparator'))}
      style={styles.readout}
    >
      <Text variant="label">{title}</Text>
      {parts.length === 0 ? (
        <Text variant="label" tone="ink3">
          {t('insights.dayMapNothing')}
        </Text>
      ) : (
        parts.map(({ name, part }) => (
          <View key={name} style={styles.row}>
            <Text variant="label" tone="ink2" style={styles.name}>
              {name}
            </Text>
            {part.done >= part.budget && <Icon name="check" color={colors.brass} size={16} />}
            <Text variant="label">{amount(part)}</Text>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flex: 1 },
});
