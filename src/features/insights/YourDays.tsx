// «أيامك» on Progress → Overview: the last seventeen weeks, a column a week with Saturday at the
// top and this week at the end edge (the left in Arabic), each day a square coloured by how far its
// wird got, the months named over their weeks. It leads with how many of the last 30 days have any
// wird and the longest streak («الانتظام» said the same thing, so the two are one); the day picked,
// today at first, shows as rows (DayReadout).

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { reached, wirdByDay, type WirdProgress } from '@/features/reviews/wird';
import { appNumberStyle, formatAppNumber } from '@/i18n';
import { dateFormatter, localDaysBetween, WEEK_START } from '@/i18n/format';
import { useAppStore } from '@/state/deviceStore';
import { usePreferences } from '@/state/preferencesStore';
import { useNow } from '@/state/useNow';
import { Group } from '@/ui/List';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

import { DayReadout, useDayName } from './DayReadout';
import { RECENT_DAYS } from './insights';

/** About four months of weeks. */
const WEEKS = 17;
/** Room for the weekday initials at the grid's start edge, and between squares. */
const INITIALS = 14;
const GAP = 4;
/** The months' names' size, and about how wide a letter of it is, to tell whether a name has room. */
const MONTH_SIZE = 11;
const LETTER = 5.6;

/** `recent`: the days of the last RECENT_DAYS with a sitting from memory; `longest`: the streak. */
export function YourDays({ recent, longest }: { recent: number; longest: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const now = useNow();
  const { calendar, portion, wird } = usePreferences();
  const replay = useAppStore((state) => state.replay);
  const events = useAppStore((state) => state.events);
  const wirds = useMemo(
    () => wirdByDay(events, replay, now, { portion, wird }, WEEKS * 7),
    [events, replay, now, portion, wird],
  );
  // The formatters made once, not for each square (making them for every square took seconds).
  const monthName = useMemo(
    () => dateFormatter({ ...appNumberStyle(), calendar }, 'monthName'),
    [calendar],
  );
  const nameOf = useDayName(now);
  // The day tapped, as a time, so it stays the same day past midnight; today until one is.
  const [picked, setPicked] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const timeOf = (daysAgo: number) => {
    const day = new Date(now);
    day.setDate(day.getDate() - daysAgo);
    return day.getTime();
  };
  const pickedDaysAgo = picked === null ? 0 : localDaysBetween(picked, now);
  // Today's place in its week, Saturday first; days after it are left blank.
  const today = (new Date(now).getDay() - WEEK_START + 7) % 7;
  // Each column's days (days ago), from the oldest week to this one.
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const before = WEEKS - 1 - i;
    return Array.from({ length: 7 }, (_, d) => before * 7 + today - d);
  });
  const square = width > 0 ? Math.floor((width - INITIALS - WEEKS * GAP) / WEEKS) : 0;
  // Each month's name over the week its first day falls in, always whole: a name the next one
  // would run into is left out rather than cut short.
  const column = square + GAP;
  const months: { name: string; at: number; wide: number }[] = [];
  weeks.forEach((week, index) => {
    for (const daysAgo of week) {
      if (daysAgo < 0) continue;
      const name = monthName?.(timeOf(daysAgo)) ?? '';
      if (months[months.length - 1]?.name !== name)
        months.push({ name, at: INITIALS + GAP + index * column, wide: name.length * LETTER });
    }
  });
  // The last name may run on into the panel's margin, never past it.
  const named: typeof months = [];
  for (let index = months.length - 1; index >= 0; index -= 1) {
    const month = months[index]!;
    const after = named[0];
    const room = after ? after.at - space.sm : width + space.lg;
    if (month.at + month.wide <= room) named.unshift(month);
  }
  const initials = Array.from(t('activity.weekInitials'));
  const shade = (progress: WirdProgress | undefined) =>
    !progress ? colors.control : reached(progress) ? colors.brass : `${colors.brass}66`;
  return (
    <Group label={t('activity.days')}>
      <View style={styles.pad}>
        <View style={styles.figures}>
          <View style={styles.figure}>
            <Text variant="title">{formatAppNumber(recent)}</Text>
            <Text variant="caption" tone="ink3">
              {t('activity.recentDays', { count: recent, total: RECENT_DAYS })}
            </Text>
          </View>
          <View style={styles.figure}>
            <Text variant="title">{formatAppNumber(longest)}</Text>
            <Text variant="caption" tone="ink3">
              {t('activity.longest')}
            </Text>
          </View>
        </View>
        <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.weeks}>
          {square > 0 && (
            <>
              <View style={styles.monthRow}>
                {named.map((month) => (
                  <Text
                    key={`${month.name}-${month.at}`}
                    variant="caption"
                    tone="ink3"
                    numberOfLines={1}
                    style={[styles.monthLabel, { start: month.at }]}
                  >
                    {month.name}
                  </Text>
                ))}
              </View>
              <View style={styles.weekRow}>
                <View style={[styles.weekColumn, { width: INITIALS }]}>
                  {initials.map((initial, d) => (
                    <Text
                      key={d}
                      variant="caption"
                      tone="ink3"
                      style={[styles.initial, { height: square, lineHeight: square }]}
                    >
                      {d % 2 === 0 ? initial : ''}
                    </Text>
                  ))}
                </View>
                {weeks.map((week, w) => (
                  <View key={w} style={styles.weekColumn}>
                    {week.map((daysAgo) =>
                      daysAgo < 0 ? (
                        <View key={daysAgo} style={{ width: square, height: square }} />
                      ) : (
                        <Pressable
                          key={daysAgo}
                          accessibilityRole="button"
                          accessibilityLabel={nameOf(timeOf(daysAgo))}
                          onPress={() => setPicked(timeOf(daysAgo))}
                          style={[
                            styles.square,
                            {
                              width: square,
                              height: square,
                              backgroundColor: shade(wirds.get(daysAgo)),
                            },
                            daysAgo === 0 && { borderColor: colors.ink, borderWidth: 1.5 },
                            pickedDaysAgo === daysAgo && {
                              borderColor: colors.brass,
                              borderWidth: 2,
                            },
                          ]}
                        />
                      ),
                    )}
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
        <DayReadout
          title={nameOf(timeOf(pickedDaysAgo))}
          progress={wirds.get(pickedDaysAgo) ?? null}
        />
        <View style={styles.legend}>
          {(
            [
              ['none', colors.control],
              ['part', `${colors.brass}66`],
              ['whole', colors.brass],
            ] as const
          ).map(([key, color]) => (
            <View key={key} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: color }]} />
              <Text variant="caption" tone="ink2">
                {t(`activity.${key}`)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </Group>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.lg, gap: space.md },
  figures: { flexDirection: 'row', gap: space.xl },
  figure: { flex: 1 },
  weeks: { gap: GAP },
  weekRow: { flexDirection: 'row', gap: GAP },
  weekColumn: { gap: GAP },
  monthRow: { height: 18 },
  monthLabel: { position: 'absolute', top: 0, fontSize: MONTH_SIZE },
  initial: { fontSize: 10, textAlign: 'center' },
  square: { borderRadius: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  swatch: { width: 10, height: 10, borderRadius: 3 },
});
