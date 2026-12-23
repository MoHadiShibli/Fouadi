// The khatma behind Activity's panel: each surah's share read in this round, in any order, the
// Mushaf's own sittings included. A tap opens the Mushaf at the surah's first ayah not yet read in
// this round, or at its start once it is all read: no single "where you stopped", since readers do
// not keep to the Mushaf's order.

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import { surahSpan } from '@/quran/ranges';
import { SURAH_COUNT } from '@/quran/reference';
import { useAppStore } from '@/state/deviceStore';
import { openMushafAt } from '@/state/mushafPlace';
import { useNow } from '@/state/useNow';
import { readSittings } from '@/state/readingSitting';
import { Header } from '@/ui/Header';
import { FadingList, Screen } from '@/ui/Screen';
import { SpanBar } from '@/ui/SpanBar';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

import { completionsOf } from './totals';

const SURAHS = Array.from({ length: SURAH_COUNT }, (_, i) => i + 1);

interface SurahShare {
  readonly surahId: number;
  /** Its share read in this round, 0–1. */
  readonly share: number;
  /** Where a tap opens it: its first ayah not yet read, or its start. */
  readonly open: number;
}

export function KhatmaScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reviews = useAppStore((state) => state.replay.reviews);
  const now = useNow();
  const sittings = useMemo(
    () => readSittings().filter((sitting) => sitting.startedAt <= now),
    [now],
  );
  const { count, progress, seen } = useMemo(
    () => completionsOf(reviews, sittings),
    [reviews, sittings],
  );
  const rows = useMemo(
    () =>
      SURAHS.map((surahId): SurahShare => {
        const span = surahSpan(surahId);
        let read = 0;
        let first: number | null = null;
        for (let o = span.from; o <= span.to; o += 1) {
          if (seen[o] === 1) read += 1;
          else first ??= o;
        }
        return { surahId, share: read / (span.to - span.from + 1), open: first ?? span.from };
      }),
    [seen],
  );
  const language = appLanguage();
  const percent = t('heart.percent', { value: Math.floor(progress * 100) });
  const towards = t(count > 0 ? 'insights.towardsNext' : 'insights.towardsFirst');

  const head = (
    <View style={styles.head}>
      <Text variant="title">{percent}</Text>
      <Text variant="label" tone="ink2">
        {towards}
      </Text>
      {count > 0 && (
        <Text variant="caption" tone="ink3">
          {`${formatAppNumber(count)} ${t('insights.completed', { count })}`}
        </Text>
      )}
    </View>
  );

  return (
    <Screen
      scroll={false}
      header={<Header title={t('activity.khatma')} backLabel={t('history.back')} />}
    >
      <FadingList>
        {(onScroll) => (
          <FlatList
            onScroll={onScroll}
            scrollEventThrottle={16}
            data={rows}
            keyExtractor={(row) => String(row.surahId)}
            ListHeaderComponent={head}
            initialNumToRender={14}
            contentContainerStyle={styles.list}
            renderItem={({ item: row }) => {
              const name = surahName(row.surahId, language);
              const share = t('heart.percent', { value: Math.floor(row.share * 100) });
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${name}، ${share}`}
                  onPress={() => openMushafAt(row.open)}
                  style={({ pressed }) => [
                    styles.row,
                    { borderColor: colors.hairline },
                    pressed && { backgroundColor: colors.control },
                  ]}
                >
                  <View style={styles.line}>
                    <Text variant="surah" style={styles.flex}>
                      {name}
                    </Text>
                    <Text variant="caption" tone={row.share >= 1 ? 'brass' : 'ink3'}>
                      {share}
                    </Text>
                  </View>
                  {/* What was read lies where it lies in the surah. */}
                  <SpanBar spans={[surahSpan(row.surahId)]} lit={seen} color={colors.brass} />
                </Pressable>
              );
            }}
          />
        )}
      </FadingList>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { gap: space.xs, paddingHorizontal: layout.gutter, paddingBottom: space.lg },
  list: { paddingBottom: space.xxl },
  row: {
    gap: space.sm,
    paddingHorizontal: layout.gutter,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
});
