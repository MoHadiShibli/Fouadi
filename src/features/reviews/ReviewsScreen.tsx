// The Memorization tab («حفظك»; docs/decisions.md#screens): the wird and the streak in one hero;
// today's review right under it, with a link to everything else due; the little heart; the
// encouragement; every goal begun, at the foot. «سجّل وِردك» is pinned above the tab bar and opens
// with the suggested passages ready. Before anything is memorized or logged, the page is a composed
// welcome with the two ways to begin, not a lone card on a blank page.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { Candidate } from '@/engine/scheduler';
import { HeartCanvas } from '@/features/heart/HeartCanvas';
import { surahRows } from '@/features/heart/heartData';
import { openLog } from '@/features/logging/openLog';
import { activeDays } from '@/features/streak/streak';
import { StreakStrip } from '@/features/streak/StreakStrip';
import { appNumberStyle } from '@/i18n';
import { formatDate } from '@/i18n/format';
import { useAppStore } from '@/state/deviceStore';
import { usePearlSurahs } from '@/state/pearls';
import {
  ENCOURAGEMENT_REVIEWED,
  EncouragementCard,
} from '@/features/encouragement/EncouragementCard';
import { GoalCard } from '@/features/goals/GoalCard';
import { SettingsButton } from '@/features/settings/SettingsButton';
import { scheduleParamsOf } from '@/state/usePreferences';
import type { CalendarPreference } from '@/storage/preferences';
import { ActionBar, EmptyState, Reveal, Section } from '@/ui/Blocks';
import { Button } from '@/ui/Button';
import { Header } from '@/ui/Header';
import { Hero } from '@/ui/Hero';
import { Group } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';
import { useWindowClass } from '@/ui/windowClass';

import { HeartGlance } from './HeartGlance';
import { PortionRing, SplitRing } from './PortionRing';
import { ReviewRow } from './ReviewRow';
import { useReviews } from './useReviews';

/** Passages listed on the home screen; the rest are a tap away. */
const LIMIT = 6;

export function ReviewsScreen() {
  const { t } = useTranslation();
  const { ornament } = useTheme();
  const { view, now, preferences } = useReviews();
  const expanded = useWindowClass() === 'expanded';
  const replay = useAppStore((state) => state.replay);
  const pearls = usePearlSurahs(now);
  const rows = useMemo(
    () => surahRows(replay, now, scheduleParamsOf(preferences), pearls),
    [replay, now, preferences, pearls],
  );
  const days = useMemo(() => activeDays(replay.reviews, now), [replay.reviews, now]);
  const suggested = view.suggested;

  const header = (
    <Header
      variant="root"
      title={t('reviews.title')}
      subtitle={<Dates now={now} calendar={preferences.calendar} />}
      end={<SettingsButton />}
    />
  );

  if (!view.started) {
    return (
      <Screen header={header} inTabs fill>
        <EmptyState
          art={<HeartCanvas width={150} states={[]} outline />}
          title={t('reviews.welcomeTitle')}
          body={t('reviews.welcomeBody')}
          actions={
            <>
              <Button label={t('settings.declare')} onPress={() => router.push('/declare')} />
              <Button variant="secondary" label={t('log.open')} onPress={() => openLog([])} />
            </>
          }
        />
      </Screen>
    );
  }

  // On a tablet on its side, the wird and today's passages, and beside them the heart, the
  // encouragement and the goals (docs/decisions.md#tablets); one column otherwise.
  const main = (
    <>
      <Reveal index={0} style={styles.gutter}>
        <Hero style={styles.hero}>
          {'total' in view.wird ? (
            <PortionRing {...view.wird.total} label={t('reviews.portion')} />
          ) : (
            // One ring, even with the two parts apart.
            <SplitRing memorize={view.wird.memorize} review={view.wird.review} />
          )}
          <View style={[styles.rule, { backgroundColor: ornament.line }]} />
          <StreakStrip days={days} />
        </Hero>
      </Reveal>

      <Reveal index={1}>
        <Section
          title={t('reviews.today')}
          meta={suggested.length > 0 ? t('units.passages', { count: suggested.length }) : undefined}
        >
          {suggested.length > 0 ? (
            <Group>
              {suggested.slice(0, LIMIT).map((candidate) => (
                <ReviewRow
                  key={rowKey(candidate)}
                  candidate={candidate}
                  onPress={() => openLog([candidate.span])}
                />
              ))}
            </Group>
          ) : (
            <View style={styles.gutter}>
              <Text variant="body" tone="ink2">
                {t('reviews.clearBody')}
              </Text>
            </View>
          )}
          {view.alsoDue.length + view.unassessed.length > 0 && (
            <Button
              variant="quiet"
              forward
              label={t('reviews.toReview', {
                count: view.alsoDue.length + view.unassessed.length,
              })}
              onPress={() =>
                router.push({
                  pathname: '/due',
                  params: { view: view.alsoDue.length > 0 ? 'alsoDue' : 'unassessed' },
                })
              }
              style={styles.link}
            />
          )}
        </Section>
      </Reveal>
    </>
  );
  const side = (
    <>
      {/* At the top of its own column on a tablet on its side, level with the wird. */}
      <Reveal index={2} style={[styles.gutter, !expanded && styles.sectionGap]}>
        <HeartGlance rows={rows} />
      </Reveal>

      {/* The encouragement card can be held back while its entries are reconsidered. */}
      {ENCOURAGEMENT_REVIEWED && (
        <Reveal index={3} style={[styles.gutter, styles.sectionGap]}>
          <EncouragementCard now={now} />
        </Reveal>
      )}

      {/* Goals live here, at the foot of the page, as a section like «مراجعة اليوم»: every goal
        begun, and a new one. */}
      <Reveal index={4}>
        <GoalCard now={now} />
      </Reveal>
    </>
  );

  return (
    <Screen
      header={header}
      wide={expanded}
      inTabs
      // On a tablet on its side the rail holds this button (docs/decisions.md#tablets).
      footer={
        expanded ? undefined : (
          <ActionBar inTabs>
            <Button
              label={t('log.open')}
              onPress={() => openLog(view.logPassages)}
              style={styles.flex}
            />
          </ActionBar>
        )
      }
    >
      {expanded ? (
        <View style={styles.columns}>
          <View style={styles.column}>{main}</View>
          <View style={styles.column}>{side}</View>
        </View>
      ) : (
        <>
          {main}
          {side}
        </>
      )}
    </Screen>
  );
}

const rowKey = (candidate: Candidate) => `${candidate.span.from}-${candidate.span.to}`;

/** Today's date in the preferred calendar, the other calendar beside it, as one line. */
function Dates({ now, calendar }: { now: number; calendar: CalendarPreference }) {
  const style = appNumberStyle();
  const other: CalendarPreference = calendar === 'hijri' ? 'gregorian' : 'hijri';
  // A runtime without the Hijri calendar shows the other date alone, never a
  // Gregorian date mislabelled as Hijri.
  const [primary, secondary] = [
    formatDate(now, { ...style, calendar }),
    formatDate(now, { ...style, calendar: other }),
  ].filter((date) => date !== null);
  if (primary === undefined) return null;
  return (
    // One Text, so its changing date never shrink-wraps (see "Dynamic text").
    <Text variant="label" tone="ink2">
      {primary}
      {secondary !== undefined && (
        <Text variant="caption" tone="ink3">
          {`   ${secondary}`}
        </Text>
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gutter: { paddingHorizontal: layout.gutter },
  stacked: { paddingTop: space.md },
  sectionGap: { paddingTop: layout.section },
  hero: { padding: space.lg, gap: space.lg },
  rule: { height: StyleSheet.hairlineWidth * 2, opacity: 0.7 },
  link: { alignSelf: 'flex-start', marginHorizontal: layout.gutter - space.xs },
  columns: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  column: { flex: 1, maxWidth: layout.maxWidth },
});
