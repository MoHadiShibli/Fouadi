// On or off, everywhere a choice is on or off (docs/decisions.md#looks): a track in the button's
// colour when on, a thumb that settles along the reading direction.

import { StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';

import { haptic } from './haptics';
import { readingSign, useMotionValue } from './motion';
import { Tap } from './Tap';
import { useTheme } from './theme';

const TRACK = { width: 50, height: 30 };
const THUMB = 24;
const TRAVEL = TRACK.width - THUMB - 6;

export function Switch({
  value,
  onChange,
  label,
  disabled = false,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  /** What it switches, for screen readers. */
  label: string;
  /** Shown but not changeable: what it switches is not available here. */
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const on = useMotionValue(value ? 1 : 0, { settle: true });
  // Read on the JS thread: the worklets below run on the UI thread and cannot call it.
  const sign = readingSign();
  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.get(), [0, 1], [colors.control, colors.selected]),
  }));
  const thumb = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.get(), [0, 1], [colors.ink3, colors.onSelected]),
    transform: [{ translateX: on.get() * TRAVEL * sign }],
  }));
  return (
    <Tap
      feedback="none"
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      style={disabled && styles.disabled}
      hitSlop={10}
      onPress={() => {
        haptic.tick();
        onChange(!value);
      }}
    >
      <Animated.View style={[styles.track, { borderColor: colors.hairline }, track]}>
        <Animated.View style={[styles.thumb, thumb]} />
      </Animated.View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.4 },
  track: {
    width: TRACK.width,
    height: TRACK.height,
    borderRadius: TRACK.height / 2,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  // Placed at the start edge; on, it travels to the end.
  thumb: { width: THUMB, height: THUMB, borderRadius: THUMB / 2, marginStart: 3 },
});
