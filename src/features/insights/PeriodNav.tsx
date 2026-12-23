// The header of «وِرد الأسبوع» and «وِرد السنة»: the week or year shown, between arrows that go back
// to the first log and forward to now. The earlier one sits at the reading start, where time begins
// in both charts.

import { StyleSheet, View } from 'react-native';

import { haptic } from '@/ui/haptics';
import { Chevron } from '@/ui/Chevron';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

export function PeriodNav({
  label,
  earlier,
  later,
  earlierLabel,
  laterLabel,
}: {
  label: string;
  /** Null when there is nothing earlier, or later. */
  earlier: (() => void) | null;
  later: (() => void) | null;
  earlierLabel: string;
  laterLabel: string;
}) {
  const { colors } = useTheme();
  const arrow = (go: (() => void) | null, name: string, reverse: boolean) => (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled: go === null }}
      disabled={go === null}
      hitSlop={space.md}
      onPress={() => {
        if (!go) return;
        haptic.tick();
        go();
      }}
      style={styles.arrow}
    >
      {/* Faded by its colour: Tap animates its own opacity. */}
      <Chevron color={go ? colors.ink2 : `${colors.ink3}40`} size={16} reverse={reverse} />
    </Tap>
  );
  return (
    <View style={styles.nav}>
      {arrow(earlier, earlierLabel, true)}
      <Text variant="label" style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {arrow(later, laterLabel, false)}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  arrow: { padding: space.xs },
  label: { flex: 1, textAlign: 'center' },
});
