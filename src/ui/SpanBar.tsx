// A stretch of the Qur'an as a thin bar, its done parts lit where they lie. Each ayah takes its
// share of the bar by its words, the stretch's first ayah at the start edge (the right in Arabic).
// Ayat already done read 1 in `lit`, indexed by ordinal.

import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Span } from '@/quran/ranges';

import { keyedSegments } from './spanSegments';
import { useTheme } from './theme';

export function SpanBar({
  spans,
  lit,
  color,
  colorOf,
  height = 5,
  segmentStyle,
}: {
  spans: readonly Span[];
  lit?: ArrayLike<number>;
  color?: string;
  /** Each ayah's own colour, or null to leave it dark: in place of `lit` and `color`. */
  colorOf?: (ordinal: number) => string | null;
  height?: number;
  /** Extra style for each lit part (a pearl's edge). */
  segmentStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const segments = useMemo(
    () => keyedSegments(spans, colorOf ?? ((o) => (lit?.[o] === 1 && color ? color : null))),
    [spans, lit, color, colorOf],
  );
  return (
    <View style={[styles.track, { height, backgroundColor: colors.hairline }]}>
      {segments.map((segment) => (
        <View
          key={segment.start}
          style={[
            styles.segment,
            {
              start: `${segment.start * 100}%`,
              width: `${segment.width * 100}%`,
              backgroundColor: segment.key,
            },
            segmentStyle,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: 3, overflow: 'hidden' },
  // Never thinner than a hair, so a single short ayah still shows.
  segment: { position: 'absolute', top: 0, bottom: 0, minWidth: 1.5 },
});
