// Progress's four tiles (docs/decisions.md#screens): the streak with the longest; what is memorized,
// with its share of the Qur'an; this week against seven days of the wird; the khatma. One large
// number each, its meaning under it.

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { Insights } from '@/features/insights/insights';
import { completionsOf } from '@/features/insights/totals';
import { portionLabel } from '@/features/reviews/labels';
import { formatAppNumber } from '@/i18n';
import { AYAH_COUNT } from '@/quran/reference';
import { useAppStore } from '@/state/deviceStore';
import { readSittings } from '@/state/readingSitting';
import type { PortionUnit } from '@/storage/preferences';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, radius, space } from '@/ui/tokens';

export function OverviewTiles({ insights, unit }: { insights: Insights; unit: PortionUnit }) {
  const { t } = useTranslation();
  const replay = useAppStore((state) => state.replay);
  const held = useMemo(
    () => replay.memorized.reduce((sum, flag) => sum + flag, 0),
    [replay.memorized],
  );
  // The Mushaf's own sittings count too.
  const sittings = useMemo(() => readSittings(), []);
  const khatma = useMemo(() => completionsOf(replay.reviews, sittings), [replay.reviews, sittings]);
  const week = insights.weeks.find((bar) => bar.weeksAgo === 0)?.amount ?? 0;

  return (
    <View style={styles.grid}>
      <Tile
        value={formatAppNumber(insights.currentStreak)}
        label={t('progress.streak')}
        note={t('progress.longest', { value: formatAppNumber(insights.longestStreak) })}
      />
      <Tile
        value={formatAppNumber(held)}
        label={t('progress.memorized')}
        note={t('progress.share', {
          value: formatAppNumber(Math.round((held / AYAH_COUNT) * 1000) / 10),
        })}
      />
      <Tile
        value={portionLabel(week, unit)}
        label={t('progress.thisWeek')}
        note={t('progress.ofTarget', { target: portionLabel(insights.weeklyTarget, unit) })}
      />
      <Tile
        value={formatAppNumber(khatma.count)}
        label={t('progress.khatma')}
        note={t('progress.towardsNext', {
          value: formatAppNumber(Math.floor(khatma.progress * 100)),
        })}
      />
    </View>
  );
}

function Tile({ value, label, note }: { value: string; label: string; note: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={[label, value, note].join('، ')}
      style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
    >
      <Text variant="label" tone="ink3">
        {label}
      </Text>
      <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="caption" tone="ink3">
        {note}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    paddingHorizontal: layout.gutter,
    paddingBottom: space.md,
  },
  tile: {
    width: '48.5%',
    flexGrow: 1,
    gap: 2,
    padding: space.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
