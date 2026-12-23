// Everything pressable answers the finger at once. A button or chip sinks a
// little (scale) and springs back; a full-width row washes its background
// instead, since a whole row shrinking looks broken. Both run on the UI thread.

import type { ReactNode } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { haptic } from './haptics';
import { spring, timing } from './motion';
import { useTheme } from './theme';
import { tint } from './tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface TapProps extends Omit<PressableProps, 'style' | 'children'> {
  readonly children: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  /** 'sink' for buttons, chips and tiles; 'wash' for full-width rows. */
  readonly feedback?: 'sink' | 'wash' | 'none';
  /** The resting background, for 'wash' (it blends from this to the pressed tint). */
  readonly background?: string;
  /** A tick under the finger, for choices; saves and warnings use their own haptics. */
  readonly tick?: boolean;
}

export function Tap({
  children,
  style,
  feedback = 'sink',
  background = 'transparent',
  tick = false,
  disabled,
  onPressIn,
  onPressOut,
  onPress,
  ...props
}: TapProps) {
  const { colors } = useTheme();
  const pressed = useSharedValue(0);
  const washed = `${colors.ink}${tint.faint}`;

  const animated = useAnimatedStyle(() => {
    const p = pressed.get();
    if (feedback === 'sink')
      return { transform: [{ scale: 1 - 0.035 * p }], opacity: 1 - 0.12 * p };
    if (feedback === 'wash')
      return { backgroundColor: interpolateColor(p, [0, 1], [background, washed]) };
    return {};
  });

  return (
    <AnimatedPressable
      {...props}
      disabled={disabled}
      onPressIn={(event: GestureResponderEvent) => {
        pressed.set(withTiming(1, timing.fast));
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        pressed.set(withSpring(0, spring.snappy));
        onPressOut?.(event);
      }}
      onPress={(event: GestureResponderEvent) => {
        if (tick) haptic.tick();
        onPress?.(event);
      }}
      style={[feedback === 'wash' && { backgroundColor: background }, style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}
