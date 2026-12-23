// Every logged sitting, newest first, a card for each day under its date. The date stays in view
// while its day's sittings scroll, until the next day's date reaches it, drawn as the date above a
// card is (no month bar); a day of another year says which. A sitting of new memorization, or one
// read by looking, says so; the days say nothing more. Tapping one opens the log sheet on it to
// correct or delete it; nothing here rewrites the log itself, which only ever grows (an edit or a
// deletion is a new event). Reading the Mushaf noticed and the reader did not log shows among them,
// «في المصحف», and opens nothing.

import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View, type ListViewToken } from 'react-native';
import Animated, { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { appNumberStyle } from '@/i18n';
import { dateFormatter, formatTime } from '@/i18n/format';
import { dayLabels, hourLabel, lengthLabel } from '@/features/logging/timeLabels';
import { freshSittings } from '@/features/reviews/wird';
import { useAppStore } from '@/state/deviceStore';
import { usePreferences } from '@/state/preferencesStore';
import { useNow } from '@/state/useNow';
import { readSittings } from '@/state/readingSitting';
import { EmptyState } from '@/ui/Blocks';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { enter } from '@/ui/motion';
import { PageBackdrop, PageFade } from '@/ui/Ornament';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

import { historyDays, type HistoryDay, type HistoryItem } from './historyView';
import { passagesLabel } from './labels';

type Row =
  | { readonly kind: 'date'; readonly daysAgo: number; readonly label: string }
  | { readonly kind: 'day'; readonly day: HistoryDay };

/** A row counts as in sight as soon as a sliver of it shows. */
const VIEWABILITY = { itemVisiblePercentThreshold: 1 };

/** Noon, `daysAgo` local days before `now`: a time inside that day. */
function noonOf(daysAgo: number, now: number): number {
  const day = new Date(now);
  day.setDate(day.getDate() - daysAgo);
  day.setHours(12, 0, 0, 0);
  return day.getTime();
}

/** Progress's History view (docs/decisions.md#screens): each day's sittings, newest first. */
export function HistoryList() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const replay = useAppStore((state) => state.replay);
  const events = useAppStore((state) => state.events);
  const { calendar } = usePreferences();
  const now = useNow();
  const reviews = replay.reviews;
  // Read again as time passes, so a sitting just finished in the Mushaf shows.
  const sittings = useMemo(
    () => readSittings().filter((sitting) => sitting.startedAt <= now),
    [now],
  );
  const days = useMemo(() => historyDays(reviews, now, sittings), [reviews, now, sittings]);
  const fresh = useMemo(() => freshSittings(events, reviews), [events, reviews]);
  // Each day's date, then its card. A day of another year (in the calendar the learner reads
  // dates in) adds the year.
  const rows = useMemo(() => {
    const year = dateFormatter({ ...appNumberStyle(), calendar }, 'year');
    const thisYear = year?.(now) ?? null;
    const labels = dayLabels(
      days.map((day) => day.daysAgo),
      now,
    );
    return days.flatMap((day, index): Row[] => {
      const dayYear = year?.(noonOf(day.daysAgo, now)) ?? null;
      const label = labels[index] ?? '';
      return [
        {
          kind: 'date',
          daysAgo: day.daysAgo,
          label: dayYear !== null && dayYear !== thisYear ? `${label} ${dayYear}` : label,
        },
        { kind: 'day', day },
      ];
    });
  }, [days, now, calendar]);
  // The date pinned at the top, once the list has moved: the day of the first row in sight, in one
  // view over the list that stays put and changes only its words, so nothing flashes as the day
  // changes. It is backed by the page itself, so the sittings scrolling under it are hidden and no
  // band runs across the page's pattern.
  const [topDay, setTopDay] = useState<number | null>(null);
  // What scrolls on under the pinned date fades into the page as it passes under it.
  const scrolled = useSharedValue(0);
  const [pinnedHeight, setPinnedHeight] = useState<number | null>(null);
  const [moved, setMoved] = useState(false);
  const [listTop, setListTop] = useState(0);
  const list = useRef<FlatList<Row>>(null);
  // Stable: the list does not take a new callback once it has one.
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems[0]?.item as Row | undefined;
    if (first) setTopDay(first.kind === 'date' ? first.daysAgo : first.day.daysAgo);
  }, []);

  // Before the list has moved it lies exactly over the first date, so it is always drawn: a
  // backdrop drawn while hidden was never painted when shown.
  const pinned =
    rows.find((row) => row.kind === 'date' && row.daysAgo === topDay) ??
    rows.find((row) => row.kind === 'date');

  return (
    <View style={styles.flex}>
      <FlatList
        ref={list}
        data={rows}
        keyExtractor={(row) =>
          row.kind === 'date' ? `date-${row.daysAgo}` : `day-${row.day.daysAgo}`
        }
        onLayout={() =>
          list.current?.getNativeScrollRef()?.measureInWindow?.((_x, y) => setListTop(y))
        }
        onScroll={(event) => {
          const y = event.nativeEvent.contentOffset.y;
          scrolled.set(y);
          const next = y > 0;
          if (next !== moved) setMoved(next);
        }}
        scrollEventThrottle={32}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={VIEWABILITY}
        renderItem={({ item: row, index }) =>
          row.kind === 'date' ? (
            <View style={styles.date}>
              <Text variant="label" tone="ink3" accessibilityRole="header">
                {row.label}
              </Text>
            </View>
          ) : (
            // Only the first screenful arrives in order; the rest are simply there.
            <Animated.View
              entering={index < 16 ? enter(Math.floor(index / 2)) : undefined}
              style={styles.day}
            >
              <Group>
                {row.day.items.map((item) => (
                  <HistoryRow key={item.id} item={item} fresh={fresh.has(item.id)} />
                ))}
              </Group>
            </Animated.View>
          )
        }
        ListEmptyComponent={
          <EmptyState
            art={<Icon name="history" color={colors.ink3} size={40} />}
            title={t('history.empty')}
            actions={<Button label={t('log.open')} onPress={() => router.push('/log')} />}
          />
        }
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + space.xxl },
          days.length === 0 && styles.fill,
        ]}
      />
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        onLayout={(event) => setPinnedHeight(event.nativeEvent.layout.height)}
        style={[styles.pinned, { opacity: pinned ? 1 : 0 }]}
      >
        <PageBackdrop top={listTop} />
        <View style={styles.date}>
          <Text variant="label" tone="ink3">
            {pinned?.kind === 'date' ? pinned.label : ''}
          </Text>
        </View>
      </View>
      {pinnedHeight !== null && (
        <PageFade top={pinnedHeight} offset={listTop} scrolled={scrolled} />
      )}
    </View>
  );
}

function HistoryRow({ item, fresh }: { item: HistoryItem; fresh: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const when = item.toTheHour
    ? hourLabel(new Date(item.at).getHours())
    : (formatTime(item.at, appNumberStyle()) ?? '');
  // One passage recited several times says so; with several passages the counts differ.
  const times = item.passages.length === 1 ? (item.recitations[0] ?? 1) : 1;
  const detail = [
    when,
    item.durationMinutes === null ? null : lengthLabel(item.durationMinutes),
    times > 1 ? t('units.recitations', { count: times }) : null,
  ]
    .filter((part) => part !== null)
    .join(t('log.listSeparator'));
  // A reading has no mistakes to count: it says how it was done instead.
  const mistakes = item.detected
    ? t('history.inMushaf')
    : item.reading
      ? t('log.method.reading')
      : item.mistakes === 0
        ? t('surah.noMistakes')
        : t('surah.mistakes', { count: item.mistakes });
  const passages = passagesLabel(item.passages);

  return (
    <ListRow
      title={passages}
      subtitle={detail}
      below={
        fresh ? (
          <Text variant="caption" style={{ color: colors.brass }}>
            {t('log.newMemorization')}
          </Text>
        ) : undefined
      }
      end={
        // A fixed width: the count changes when the sitting is corrected (see "Dynamic text").
        <Text variant="label" tone="ink2" style={styles.mistakes}>
          {mistakes}
        </Text>
      }
      chevron={item.editable}
      onPress={
        item.editable
          ? () => router.push({ pathname: '/log', params: { edit: item.id } })
          : undefined
      }
      accessibilityLabel={t('history.rowLabel', { when: detail, passages, mistakes })}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingTop: space.xs },
  // Over the list's top, where its first date lies before it moves.
  pinned: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: space.xs },
  fill: { flexGrow: 1 },
  // Where a Group's label sits: the gutter, its own inset, and the gap above its card.
  date: { paddingHorizontal: layout.gutter + space.xs, paddingBottom: space.sm },
  day: { paddingBottom: layout.section },
  mistakes: { width: 92, textAlign: 'right' },
});
