// «وِرد السنة» on Activity: the twelve months of a year in the learner's calendar, each a row with
// its name, a bar that fills to the month's wird (full brass when all of it was done) and what was
// recited. The month in course is marked and counts its days so far; months still to come, or
// before the first log, show «·». A chip by the title names the numbers' unit, ayat or pages, and
// steps it; a bar keeps to the wird in its own unit, whichever unit the numbers are in.

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { portionLabel } from '@/features/reviews/labels';
import { appNumberStyle, formatAppNumber } from '@/i18n';
import { dateFormatter } from '@/i18n/format';
import { usePreferences } from '@/state/preferencesStore';
import { useNow } from '@/state/useNow';
import { Group } from '@/ui/List';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

import { PeriodNav } from './PeriodNav';
import { UnitChip } from './Chips';
import {
  CHART_UNITS,
  portionUnitOf,
  wirdYear,
  yearsBack,
  type ChartUnit,
  type WirdHistory,
} from './wirdCalendar';

export function YearWird({
  history,
  unit,
  onUnit,
}: {
  history: WirdHistory;
  unit: ChartUnit;
  onUnit: (unit: ChartUnit) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const now = useNow();
  const { calendar, portion, wird } = usePreferences();
  const [yearsAgo, setYearsAgo] = useState(0);
  // Never before the first log's year, even after the calendar changes under an earlier one.
  const most = yearsBack(now, history.firstDaysAgo, calendar);
  const back = Math.min(yearsAgo, most);
  const months = useMemo(
    () => wirdYear(history, { portion, wird }, now, back, calendar, portionUnitOf(unit)),
    [history, portion, wird, now, back, calendar, unit],
  );
  const { monthName, year } = useMemo(() => {
    const dated = { ...appNumberStyle(), calendar };
    return { monthName: dateFormatter(dated, 'monthName'), year: dateFormatter(dated, 'year') };
  }, [calendar]);
  const digits = unit === 'ayat' ? 0 : 1;
  return (
    <Group
      label={t('activity.yearWird')}
      end={<UnitChip value={unit} units={CHART_UNITS} onChange={onUnit} />}
    >
      <View style={styles.pad}>
        <PeriodNav
          label={year?.(months[0]!.time) ?? ''}
          earlier={back < most ? () => setYearsAgo(back + 1) : null}
          later={back > 0 ? () => setYearsAgo(back - 1) : null}
          earlierLabel={t('activity.earlierYear')}
          laterLabel={t('activity.laterYear')}
        />
        {months.map((month, index) => {
          const name = monthName?.(month.time) ?? '';
          const share = Math.min(1, month.share);
          return (
            <View
              key={index}
              accessible
              accessibilityLabel={
                month.blank
                  ? name
                  : // What was recited, then the share the bar shows, of the wird in its own unit.
                    `${name}، ${portionLabel(month.amount, portionUnitOf(unit))}، ${t(
                      'activity.wirdShare',
                      {
                        value: formatAppNumber(Math.round(month.share * 100)),
                      },
                    )}`
              }
              style={styles.row}
            >
              <Text
                variant="label"
                tone={month.current ? 'brass' : month.blank ? 'ink3' : 'ink2'}
                numberOfLines={1}
                style={styles.name}
              >
                {name}
              </Text>
              {month.blank ? (
                <Text variant="label" tone="ink3" style={styles.dot}>
                  ·
                </Text>
              ) : (
                <>
                  <View style={[styles.track, { backgroundColor: colors.control }]}>
                    {share > 0 && (
                      <View
                        style={[
                          styles.fill,
                          {
                            width: `${share * 100}%`,
                            backgroundColor: month.done ? colors.brass : `${colors.brass}66`,
                          },
                        ]}
                      />
                    )}
                  </View>
                  <Text variant="label" style={styles.amount}>
                    {formatAppNumber(month.amount, digits)}
                  </Text>
                </>
              )}
            </View>
          );
        })}
      </View>
    </Group>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 26 },
  name: { width: 104 },
  dot: { flex: 1 },
  track: { flex: 1, height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  amount: { width: 48, textAlign: 'right' },
});
