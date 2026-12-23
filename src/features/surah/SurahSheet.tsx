// Surah details, as a sheet (docs/decisions.md#screens): one header that says everything once (the
// name, the strength with its band, and one line with the status, when it is due and the last
// review); the memory curve; up to five last reviews; three tiles (the Mushaf, about the surah,
// the understanding test); one main button. A surah not memorized shows its facts, the tiles and
// the button. The number appears here because the learner asked for detail; elsewhere it is a
// band.

import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bandOf } from '@/engine/summary';
import { BandLabel } from '@/features/heart/BandLabel';
import { zoneOfSurah } from '@/features/heart/geometry';
import { MaterialSwatch } from '@/features/heart/MaterialSwatch';
import type { RegionVisual } from '@/features/heart/materials';
import { encodePassages } from '@/features/logging/passages';
import { renewalSoon, understandingState } from '@/features/understanding/eligibility';
import { appLanguage, appNumberStyle, formatAppNumber } from '@/i18n';
import { formatDate } from '@/i18n/format';
import { relativeTo } from '@/i18n/relative';
import { surahName } from '@/quran/names';
import { surahSpan } from '@/quran/ranges';
import { getSurah, SURAH_COUNT } from '@/quran/reference';
import { useAppStore } from '@/state/deviceStore';
import { openMushafAt } from '@/state/mushafPlace';
import { usePearl } from '@/state/understanding';
import { useNow } from '@/state/useNow';
import { scheduleParamsOf, usePreferences } from '@/state/usePreferences';
import { RAMADAN_REVIEW } from '@/content/hadith';
import { SheetLines } from '@/ui/Ornament';
import { Callout, Reveal } from '@/ui/Blocks';
import { Icon } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { Button } from '@/ui/Button';
import { HadithQuote } from '@/ui/HadithQuote';
import { Group, ListRow } from '@/ui/List';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { bands, layout, radius, space } from '@/ui/tokens';
import { useEdgeFade } from '@/ui/EdgeFade';
import { SheetGrabber, useSheetMaxHeight, useSheetWidth } from '@/ui/SheetFrame';

import { MemoryChart } from './MemoryChart';
import { buildSurahView, type SurahStatus } from './surahView';

/** The colour of a status where a line or a mark carries it. */
function statusColor(status: SurahStatus, fallback: string): string {
  switch (status) {
    case 'strong':
      return bands.strong;
    case 'stable':
      return bands.stable;
    case 'review':
      return bands.review;
    case 'weak':
      return bands.weak;
    default:
      return fallback;
  }
}

/** One of the sheet's three ways on: an icon, its name, a note under it; dimmed when locked. */
function Tile({
  icon,
  label,
  caption,
  onPress,
}: {
  icon: ReactNode;
  label: string;
  caption?: string;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={caption ? `${label}، ${caption}` : label}
      accessibilityState={{ disabled: onPress === undefined }}
      disabled={onPress === undefined}
      onPress={onPress}
      style={[
        styles.tile,
        { backgroundColor: colors.surface, borderColor: colors.hairline },
        onPress === undefined && styles.locked,
      ]}
    >
      {icon}
      <Text variant="label" style={styles.tileLabel} numberOfLines={2}>
        {label}
      </Text>
      {caption !== undefined && (
        <Text variant="caption" tone="ink3" style={styles.tileLabel} numberOfLines={3}>
          {caption}
        </Text>
      )}
    </Tap>
  );
}

export function SurahSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const edge = useEdgeFade(colors.surface);
  const insets = useSafeAreaInsets();
  const width = useSheetWidth();
  const sheetMaxHeight = useSheetMaxHeight();
  const language = appLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  const replay = useAppStore((state) => state.replay);
  const preferences = usePreferences();
  const now = useNow();
  const pearl = usePearl(Number(id), now);

  const surahId = Number(id);
  const valid = Number.isInteger(surahId) && surahId >= 1 && surahId <= SURAH_COUNT;
  const view = useMemo(
    () => (valid ? buildSurahView(replay, surahId, now, scheduleParamsOf(preferences)) : null),
    [valid, replay, surahId, now, preferences],
  );
  if (!view) return null;

  const { summary, status, reviews } = view;
  const surah = getSurah(surahId);
  const zone = zoneOfSurah(surahId);
  const latest = reviews[0];
  const strength = summary.strength === null ? null : Math.round(summary.strength);
  const dateStyle = { ...appNumberStyle(), calendar: preferences.calendar };

  const memorized =
    summary.memorizedAyahs === 0
      ? t('surah.notMemorized')
      : summary.memorizedAyahs === summary.ayahs
        ? t('surah.memorizedFull')
        : t('surah.memorizedPart', { done: summary.memorizedAyahs, total: summary.ayahs });
  const meta = [t('units.ayat', { count: surah.ayahCount }), t(`zones.${zone}`), memorized].join(
    t('log.listSeparator'),
  );
  const mistakes = (count: number) =>
    count === 0 ? t('surah.noMistakes') : t('surah.mistakes', { count });

  const understanding = understandingState({
    held: summary.memorizedAyahs === summary.ayahs,
    strength: summary.strength,
    pearl,
  });
  const pearlUntil = pearl ? (formatDate(pearl.validUntil, dateStyle) ?? '') : '';

  const nextDue = summary.nextDueAt;
  const nextText =
    nextDue === null
      ? t('surah.noSchedule')
      : nextDue <= now
        ? t('surah.dueNow')
        : t('surah.nextDue', { when: relativeTo(nextDue, now) });
  const held = summary.memorizedAyahs > 0;
  const lastText = latest
    ? t('surah.lastReview', {
        when: relativeTo(latest.at, now),
        mistakes: mistakes(latest.mistakes),
      })
    : t('surah.noReviews');
  // Held: what it says once, in one line. Not held: its facts.
  const line = held
    ? [t(`surah.status.${status}`), nextText, lastText].join(t('log.listSeparator'))
    : meta;

  return (
    <View>
      <ScrollView
        onScroll={edge.onScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        style={{ maxHeight: sheetMaxHeight }}
        contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}
      >
        <SheetLines />
        <SheetGrabber />

        <View style={styles.header}>
          <View style={styles.flex}>
            <Text variant="sheetTitle">{surahName(surahId, language)}</Text>
            <Text variant="caption" tone="ink3">
              {line}
            </Text>
          </View>
          {strength !== null && (
            <View
              accessible
              accessibilityLabel={t('surah.strengthLabel', { value: strength, max: 100 })}
              style={styles.score}
            >
              <Text variant="numeral" style={styles.scoreNumber}>
                {formatAppNumber(strength)}
              </Text>
              <BandLabel visual={status} />
            </View>
          )}
        </View>

        {view.past.length > 0 && (
          <Reveal index={1} style={styles.chart}>
            <MemoryChart
              width={width - 2 * layout.gutter}
              now={now}
              past={view.past}
              ahead={view.ahead}
              reviews={[...reviews].reverse()}
              strength={summary.strength}
              color={statusColor(status, colors.ink3)}
            />
          </Reveal>
        )}

        {reviews.length > 0 && (
          <Reveal index={3}>
            <Group label={t('surah.lastReviews')}>
              {reviews.slice(0, 5).map((review) => {
                const visual: RegionVisual =
                  review.after === null ? 'unassessed' : bandOf(review.after);
                return (
                  <ListRow
                    key={review.id}
                    icon={<MaterialSwatch visual={visual} width={16} height={16} />}
                    title={formatDate(review.at, dateStyle, 'dayMonth') ?? ''}
                    subtitle={relativeTo(review.at, now)}
                    end={
                      // The count changes with history: a fixed width (see "Dynamic text").
                      <Text variant="label" tone="ink2" style={styles.missed}>
                        {mistakes(review.mistakes)}
                      </Text>
                    }
                  />
                );
              })}
            </Group>
          </Reveal>
        )}

        <View style={styles.tiles}>
          <Tile
            icon={<Icon name="mushaf" color={colors.brass} size={22} />}
            label={t('surah.openMushaf')}
            onPress={() => openMushafAt(getSurah(surahId).firstOrdinal)}
          />
          <Tile
            icon={<Icon name="index" color={colors.brass} size={22} />}
            label={t('surahInfo.about')}
            onPress={() =>
              router.push({ pathname: '/surah-info/[id]', params: { id: String(surahId) } })
            }
          />
          <Tile
            icon={
              understanding === 'waiting' || understanding === 'shown' ? (
                <MaterialSwatch visual="pearl" width={22} height={22} />
              ) : (
                <Icon name="intention" color={colors.brass} size={22} />
              )
            }
            label={t('understanding.row.title')}
            // Only why it cannot open yet (no line otherwise; a surah wearing its pearl shows it as
            // the tile's icon).
            caption={understanding === 'locked' ? t('understanding.row.locked') : undefined}
            onPress={
              understanding === 'locked'
                ? undefined
                : () =>
                    router.push({ pathname: '/quiz/[surah]', params: { surah: String(surahId) } })
            }
          />
        </View>
        {renewalSoon(pearl, now) && (
          // Before Ramadan, the pearl's renewal, with the report of Jibril reviewing the
          // Qur'an with the Prophet ﷺ every night of Ramadan (al-Bukhari 4997).
          <View style={styles.renew}>
            <Callout title={t('understanding.renewTitle')}>
              {t('understanding.renewBody', { date: pearlUntil })}
            </Callout>
            <HadithQuote hadith={RAMADAN_REVIEW} />
          </View>
        )}

        <Button
          label={t('surah.logThis')}
          onPress={() =>
            router.push({
              pathname: '/log',
              params: { passages: encodePassages([surahSpan(surahId)]) },
            })
          }
          style={styles.log}
        />
      </ScrollView>
      {edge.fade}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: space.sm, gap: space.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.lg,
    paddingHorizontal: layout.gutter,
    paddingTop: space.md,
  },
  flex: { flex: 1 },
  score: { alignItems: 'center', gap: space.xs },
  scoreNumber: { fontSize: 34, lineHeight: 40 },
  tiles: { flexDirection: 'row', gap: space.sm, marginHorizontal: layout.gutter },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tileLabel: { textAlign: 'center' },
  locked: { opacity: 0.55 },
  chart: { paddingHorizontal: layout.gutter },
  missed: { width: 96, textAlign: 'right' },
  log: { marginHorizontal: layout.gutter },
  renew: { gap: space.lg },
});
