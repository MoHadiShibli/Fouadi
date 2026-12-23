import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { Candidate } from '@/engine/scheduler';
import { bandOf } from '@/engine/summary';
import { heartMaterials, type RegionVisual } from '@/features/heart/materials';
import { appLanguage } from '@/i18n';
import { surahName } from '@/quran/names';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

import { ayahRangeLabel } from './labels';

/** Nacre's pale mid tone, for a band's edge where a flat colour is needed. */
const PEARL = '#DDE7E1';

/**
 * One passage the scheduler lists. It leads with why it surfaced, since a list
 * that only ranks is a list you cannot argue with (the design's reasoning), and
 * ends with how strong it is now: the band's word, and its colour along the start
 * edge. Sits inside a list group, so its insets are the group's.
 */
export function ReviewRow({ candidate, onPress }: { candidate: Candidate; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const name = surahName(candidate.surahId, appLanguage());
  const range = ayahRangeLabel(candidate.span);
  // Never reviewed: the band's word already says so.
  const reason = candidate.reason === 'baseline' ? null : t(`reviews.reason.${candidate.reason}`);
  const visual: RegionVisual =
    candidate.strength === null ? 'unassessed' : bandOf(candidate.strength);
  const material = heartMaterials(colors)[visual];
  const edge =
    material.kind === 'flat' ? material.color : material.kind === 'hatch' ? colors.hatch : PEARL;

  return (
    <Tap
      feedback="wash"
      accessibilityRole="button"
      accessibilityLabel={[`${name} ${range}`, reason, t(`bands.${visual}`)]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.edge, { backgroundColor: edge }]} />
      <View style={styles.body}>
        <View style={styles.title}>
          <Text variant="surah">{name}</Text>
          <Text variant="caption" tone="ink3">
            {range}
          </Text>
        </View>
        {reason && (
          <Text variant="caption" tone="ink2">
            {reason}
          </Text>
        )}
      </View>
      <Text variant="caption" tone="ink2">
        {t(`bands.${visual}`)}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.row + space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  edge: {
    position: 'absolute',
    start: 0,
    top: space.md,
    bottom: space.md,
    width: 3,
    borderRadius: 2,
  },
  body: { flex: 1, gap: 2 },
  title: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
});
