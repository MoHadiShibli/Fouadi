// A day on three wheels, day · month · year, in the reader's calendar (− and + buttons suit a date
// badly). The day is kept as days from today. A turn of the month or year wheel keeps the day of
// the month (or the month's last), and the day stays within `min` and `max`. In Arabic the day
// wheel is on the right, so the wheels read as a date does: «١٠ رجب ١٤٤٨». They are the app's
// shared wheel, driven by a pan gesture: a ScrollView here lost every downward drag to the sheet's
// swipe-to-dismiss.

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { appNumberStyle, formatAppNumber } from '@/i18n';
import { dateFormatter, localDaysBetween } from '@/i18n/format';
import type { CalendarPreference } from '@/storage/preferences';
import { space } from '@/ui/tokens';
import { Wheel } from '@/ui/Wheel';

import { addDays, calendarDayOf, dayInMonth, middleOfMonth } from './days';

/** Local midnight `days` from today. */
const fromToday = (days: number) => addDays(Date.now(), days);

export function DayWheels({
  value,
  min,
  max,
  onChange,
  calendar,
}: {
  /** The day, as days from today. */
  value: number;
  min: number;
  max: number;
  onChange: (days: number) => void;
  calendar: CalendarPreference;
}) {
  const { t } = useTranslation();
  const wheels = useMemo(() => {
    const style = { ...appNumberStyle(), calendar };
    const monthName = dateFormatter(style, 'monthName');
    const yearName = dateFormatter(style, 'year');
    const chosen = calendarDayOf(fromToday(value), calendar);
    const first = calendarDayOf(fromToday(min), calendar);
    const last = calendarDayOf(fromToday(max), calendar);
    const years = Array.from({ length: last.year - first.year + 1 }, (_, at) => first.year + at);
    return {
      chosen,
      firstYear: first.year,
      days: Array.from({ length: chosen.monthLength }, (_, at) => formatAppNumber(at + 1)),
      // Named from about each month's middle, so a few days' miss cannot name the next one.
      months: Array.from(
        { length: 12 },
        (_, month) =>
          monthName?.(middleOfMonth(chosen.year * 12 + month, chosen, calendar)) ??
          formatAppNumber(month + 1),
      ),
      years: years.map(
        (year) =>
          yearName?.(middleOfMonth(year * 12 + 6, chosen, calendar)) ?? formatAppNumber(year),
      ),
    };
  }, [value, min, max, calendar]);
  const { chosen } = wheels;
  const pick = (time: number) =>
    onChange(Math.min(max, Math.max(min, localDaysBetween(Date.now(), time))));
  return (
    <View style={styles.wheels}>
      <View style={styles.day}>
        <Wheel
          variant="names"
          labels={wheels.days}
          value={chosen.day}
          onChange={(row) => pick(addDays(chosen.monthStart, row - 1))}
          accessibilityLabel={t('goals.wheel.day')}
        />
      </View>
      <View style={styles.month}>
        <Wheel
          variant="names"
          labels={wheels.months}
          value={chosen.month + 1}
          onChange={(row) =>
            pick(dayInMonth(chosen.year * 12 + row - 1, chosen.day, chosen, calendar))
          }
          accessibilityLabel={t('goals.wheel.month')}
        />
      </View>
      <View style={styles.year}>
        <Wheel
          variant="names"
          labels={wheels.years}
          value={chosen.year - wheels.firstYear + 1}
          onChange={(row) =>
            pick(
              dayInMonth(
                (wheels.firstYear + row - 1) * 12 + chosen.month,
                chosen.day,
                chosen,
                calendar,
              ),
            )
          }
          accessibilityLabel={t('goals.wheel.year')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wheels: { flexDirection: 'row', gap: space.sm },
  day: { flex: 1 },
  month: { flex: 2 },
  year: { flex: 1.4 },
});
