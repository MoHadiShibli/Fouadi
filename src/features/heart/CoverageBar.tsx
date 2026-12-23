import { useMemo } from 'react';
import { StyleSheet } from 'react-native';

import { strengthAt } from '@/engine/model';
import { bandOf } from '@/engine/summary';

import type { Span } from '@/quran/ranges';
import { useAppStore } from '@/state/deviceStore';
import { useNow } from '@/state/useNow';
import { useTheme } from '@/ui/theme';
import { SpanBar } from '@/ui/SpanBar';

import { heartMaterials, type RegionVisual } from './materials';

/** A flat stand-in for each material, for a 5-point bar: nacre is its pale mid tone. */
const PEARL = '#DDE7E1';

/**
 * Which ayat of a surah, juz or hizb are held, lit where they lie (in place, not filling from the
 * start), each in its own strength band's colour, so a strong opening and a weak end show as such.
 * Nacre marks the pearl, earned by the whole surah through the understanding test; hatching, an
 * ayah held but not yet assessed.
 */
export function CoverageBar({
  span,
  visual,
}: {
  readonly span: Span;
  readonly visual: RegionVisual;
}) {
  const { colors } = useTheme();
  const replay = useAppStore((state) => state.replay);
  const now = useNow();
  const colorOf = useMemo(() => {
    const materials = heartMaterials(colors);
    const flat = (of: RegionVisual) => {
      const material = materials[of];
      return material.kind === 'flat'
        ? material.color
        : material.kind === 'hatch'
          ? `rgb(${material.line.map((channel) => Math.round(channel * 255)).join(',')})`
          : PEARL;
    };
    return (ordinal: number) => {
      if (replay.memorized[ordinal] !== 1) return null;
      if (visual === 'pearl') return PEARL;
      const state = replay.states[ordinal];
      return flat(state ? bandOf(strengthAt(state, now)) : 'unassessed');
    };
  }, [colors, replay, visual, now]);
  return (
    <SpanBar
      spans={[span]}
      colorOf={colorOf}
      segmentStyle={visual === 'pearl' && [styles.pearl, { borderColor: colors.hairline }]}
    />
  );
}

const styles = StyleSheet.create({
  pearl: { borderWidth: StyleSheet.hairlineWidth },
});
