// Activity's plain bars: a meter, and a row of a name, its meter and a count. Built from views,
// not a charting library. A meter fills from the start edge (the right in Arabic).

import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

/** A track filled as far as `share` (0 to 1) of the longest. */
export function Meter({ share, style }: { share: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: colors.control }, style]}>
      <View
        style={[
          styles.fill,
          {
            width: `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`,
            backgroundColor: colors.brass,
          },
        ]}
      />
    </View>
  );
}

/** One horizontal bar in a list: a name, a bar as long as its share, a count. */
export function BarRow({
  name,
  share,
  count,
}: {
  readonly name: string;
  /** 0 to 1 of the longest bar. */
  readonly share: number;
  readonly count: string;
}) {
  return (
    <View style={styles.barRow}>
      <Text variant="label" tone="ink2" style={styles.barName}>
        {name}
      </Text>
      <Meter share={share} />
      <Text variant="caption" tone="ink3" style={styles.barCount}>
        {count}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flex: 1, height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 10, borderRadius: radius.pill },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 32 },
  barName: { width: 84 },
  barCount: { width: 32, textAlign: 'right' },
});
