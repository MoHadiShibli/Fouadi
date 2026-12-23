// «وِرد الأسبوع» on Activity, browsed back with its arrows: seven columns from Saturday, each as
// tall as what was recited that day in the wird's own unit (as «وِرد السنة»'s bars, whatever its
// numbers' unit), in full brass when the day's wird was done, faded when part of it was, a tick at
// each day's own wird. Today is picked at first and shown as rows under the chart (DayReadout), as
// «أيامك» shows a day, each part in its own unit.

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { portionLabel } from '@/features/reviews/labels';
import { appNumberStyle } from '@/i18n';
import { dateRange, localDaysBetween } from '@/i18n/format';
import { usePreferences } from '@/state/preferencesStore';
import { useNow } from '@/state/useNow';
import { Group } from '@/ui/List';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

import { DayReadout, useDayName } from './DayReadout';
import { PeriodNav } from './PeriodNav';
import {
  firstChartUnit,
  portionUnitOf,
  weeksBack,
  wirdWeek,
  type WirdDay,
  type WirdHistory,
} from './wirdCalendar';

const CHART = 110;

export function WeekWird({ history }: { history: WirdHistory }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const now = useNow();
  const { calendar, portion, wird } = usePreferences();
  const [weeksAgo, setWeeksAgo] = useState(0);
  // The day tapped, as a time, so it stays the same day past midnight.
  const [picked, setPicked] = useState<number | null>(null);
  const unit = portionUnitOf(firstChartUnit({ portion, wird }));
  const days = useMemo(
    () => wirdWeek(history, { portion, wird }, now, weeksAgo, unit),
    [history, portion, wird, now, weeksAgo, unit],
  );
  const nameOf = useDayName(now);
  const most = weeksBack(now, history.firstDaysAgo);
  const shown = days.filter((day) => !day.blank);
  const top = Math.max(0, ...shown.map((day) => Math.max(day.amount, day.target))) || 1;
  // Today in this week; in an earlier one its last day with anything to show.
  const fallback = weeksAgo === 0 ? 0 : (shown.at(-1)?.daysAgo ?? null);
  const pickedDaysAgo = picked === null ? null : localDaysBetween(picked, now);
  const pick =
    days.find((day) => day.daysAgo === (pickedDaysAgo ?? fallback) && !day.blank) ?? null;
  const label =
    weeksAgo === 0
      ? t('activity.thisWeek')
      : (dateRange(days[0]!.time, days[6]!.time, { ...appNumberStyle(), calendar }, now) ?? '');
  const names = t('activity.weekDays').split(' ');
  const go = (step: number) => () => {
    setWeeksAgo((current) => current + step);
    setPicked(null);
  };
  const column = (day: WirdDay, index: number) => {
    const height = day.blank ? 0 : (day.amount / top) * CHART;
    const tick = day.blank ? null : (day.target / top) * CHART;
    const chosen = pick?.daysAgo === day.daysAgo;
    return (
      <Tap
        key={day.daysAgo}
        accessibilityRole="button"
        accessibilityLabel={`${nameOf(day.time)}، ${portionLabel(day.amount, unit)}`}
        accessibilityState={{ disabled: day.blank, selected: chosen }}
        disabled={day.blank}
        onPress={() => setPicked(day.time)}
        style={styles.slot}
      >
        <View style={styles.plot}>
          {height > 0 && (
            <View
              style={[
                styles.bar,
                {
                  height: Math.max(3, height),
                  backgroundColor: day.done ? colors.brass : `${colors.brass}66`,
                },
                chosen && { borderColor: colors.ink, borderWidth: 1.5 },
              ]}
            />
          )}
          {tick !== null && (
            <View
              style={[styles.tick, { bottom: Math.max(0, tick - 1), backgroundColor: colors.ink2 }]}
            />
          )}
        </View>
        <Text
          variant="caption"
          tone={chosen ? 'brass' : day.blank ? 'ink3' : 'ink2'}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={styles.name}
        >
          {names[index] ?? ''}
        </Text>
      </Tap>
    );
  };
  return (
    <Group label={t('activity.weekWird')}>
      <View style={styles.pad}>
        <PeriodNav
          label={label}
          earlier={weeksAgo < most ? go(1) : null}
          later={weeksAgo > 0 ? go(-1) : null}
          earlierLabel={t('activity.earlierWeek')}
          laterLabel={t('activity.laterWeek')}
        />
        <View style={styles.columns}>{days.map(column)}</View>
        {pick && (
          <DayReadout
            title={nameOf(pick.time)}
            progress={history.byDay.get(pick.daysAgo) ?? null}
          />
        )}
      </View>
    </Group>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.lg, gap: space.md },
  columns: { flexDirection: 'row', gap: space.xs },
  slot: { flex: 1, alignItems: 'stretch', gap: space.xs },
  plot: { height: CHART, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '62%', borderRadius: 4 },
  tick: { position: 'absolute', start: '12%', end: '12%', height: 2, borderRadius: 1 },
  name: { textAlign: 'center' },
});
