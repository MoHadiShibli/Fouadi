// Your insights: plain counts of what the learner has logged. Nothing is scored here and nothing
// is compared with anyone; the numbers are the same ones the engine reads, turned back on the
// person who logged them. Overview's sections with nothing to say yet are left out rather than
// shown empty; Activity is its own page, each panel with its own period (ActivityPage).

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { weekOfWird, wirdUnit } from '@/features/reviews/wird';
import { surahRows } from '@/features/heart/heartData';
import { useAppStore } from '@/state/deviceStore';
import { useNow } from '@/state/useNow';
import { usePreferences } from '@/state/preferencesStore';
import { usePearlSurahs } from '@/state/pearls';
import { scheduleParamsOf } from '@/state/usePreferences';
import { EmptyState, Reveal } from '@/ui/Blocks';
import { Columns, useColumnCount } from '@/ui/Columns';
import { Icon } from '@/ui/icons';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

import { OverviewTiles } from '@/features/progress/OverviewTiles';

import { ActivityPage } from './ActivityPage';
import { BandSpread, Growth } from './Standing';
import { buildInsights } from './insights';
import { YourDays } from './YourDays';

/** Progress's Overview or Activity (docs/decisions.md#screens): the statistics, each in its view. */
export function InsightsSections({ part }: { part: 'overview' | 'activity' }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const now = useNow();
  const replay = useAppStore((state) => state.replay);
  const reviews = replay.reviews;
  const events = useAppStore((state) => state.events);
  const preferences = usePreferences();
  const pearls = usePearlSurahs(now);
  const rows = useMemo(
    () => surahRows(replay, now, scheduleParamsOf(preferences), pearls),
    [replay, now, preferences, pearls],
  );
  const { portion, wird } = preferences;
  // Growth has a line once anything was recited from memory or declared.
  const hasCoverage = useMemo(
    () =>
      reviews.some((review) => review.mode !== 'reading') ||
      events.some((event) => event.type === 'coverage.added'),
    [reviews, events],
  );
  // In the wird's own unit, as Activity's charts are: with two amounts, the review's.
  const unit = wirdUnit({ portion, wird });
  const insights = useMemo(
    () => buildInsights(reviews, now, unit, weekOfWird({ portion, wird }, unit, now)),
    [reviews, now, portion, wird, unit],
  );

  const columns = useColumnCount();

  if (reviews.length === 0) {
    return (
      <EmptyState
        art={<Icon name="insights" color={colors.ink3} size={40} />}
        title={t('insights.empty')}
      />
    );
  }
  if (part === 'activity') return <ActivityPage />;

  const sections = [
    <OverviewTiles key="tiles" insights={insights} unit={unit} />,
    // A section with nothing to show is left out, so it leaves no gap.
    rows.some((row) => row.visual !== 'empty') ? <BandSpread key="bands" rows={rows} /> : null,
    hasCoverage ? <Growth key="growth" events={events} reviews={reviews} now={now} /> : null,
    <YourDays key="days" recent={insights.reviewedDays} longest={insights.longestStreak} />,
  ].filter((section) => section !== null);

  return (
    <View style={styles.content}>
      <Columns count={columns} gap={layout.section}>
        {sections.map((section, index) => (
          <Reveal key={section.key} index={index}>
            {section}
          </Reveal>
        ))}
      </Columns>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.sm },
});
