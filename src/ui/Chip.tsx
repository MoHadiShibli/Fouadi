// One choice among a few, in a row that wraps: the review cycle's lengths, the daily portion's
// usual sizes. Chosen, it takes the main button's colour, as every selection does.

import { StyleSheet } from 'react-native';

import { haptic } from './haptics';
import { Tap } from './Tap';
import { useLite } from './lite';
import { Text } from './Text';
import { useTheme } from './theme';
import { radius, space } from './tokens';

export function Chip({
  label,
  selected,
  onPress,
  fill = false,
}: {
  readonly label: string;
  readonly selected: boolean;
  readonly onPress: () => void;
  /** Share a row equally with its siblings instead of wrapping. */
  readonly fill?: boolean;
}) {
  const { colors, ornament } = useTheme();
  const lite = useLite();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        if (!selected) haptic.tick();
        onPress();
      }}
      hitSlop={4}
      style={[
        styles.chip,
        fill && styles.fill,
        selected
          ? {
              borderColor: colors.selected,
              backgroundColor: colors.selected,
              backgroundImage: lite ? undefined : ornament.accentImage,
            }
          : { borderColor: colors.hairline, backgroundColor: colors.control },
      ]}
    >
      <Text
        variant="caption"
        style={[styles.label, { color: selected ? colors.onSelected : colors.ink2 }]}
      >
        {label}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  // Centred on both lines when large text wraps it.
  label: { textAlign: 'center' },
  fill: { flex: 1, paddingHorizontal: space.xs },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: radius.chip,
    borderWidth: 1,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
});
