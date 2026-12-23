// The little heart on Home: a small, still drawing of the heart and how many surahs are held.
// Tapping it opens the Heart tab.

import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { HeartCanvas, type RegionState } from '@/features/heart/HeartCanvas';
import type { SurahRow } from '@/features/heart/heartData';
import { Chevron } from '@/ui/Chevron';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

export function HeartGlance({ rows }: { rows: readonly SurahRow[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const states: RegionState[] = useMemo(
    () => rows.map((row) => ({ surahId: row.surahId, visual: row.visual, coverage: row.coverage })),
    [rows],
  );
  const held = rows.filter((row) => row.visual !== 'empty').length;
  const coverage = t('heart.coverage', { held, total: rows.length });

  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={`${t('tabs.heart')}، ${coverage}`}
      onPress={() => router.navigate('/heart')}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
    >
      {/* The drawing is never mirrored. */}
      <View style={styles.art}>
        <HeartCanvas width={58} states={states} />
      </View>
      <View style={styles.body}>
        <Text variant="surah">{t('tabs.heart')}</Text>
        <Text variant="caption" tone="ink2" style={styles.line}>
          {coverage}
        </Text>
      </View>
      <Chevron color={colors.ink3} size={14} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  art: { direction: 'ltr' },
  body: { flex: 1, gap: 2 },
  // The count changes with history: it fills its column (see "Dynamic text").
  line: { alignSelf: 'stretch', textAlign: 'left' },
});
