// The counter: one block holding − n +, split by hairlines. It is the app's most-used control. Both
// halves look alike, with no colour for either sign; at its limit a sign only fades. The large size
// keeps 54-point targets; the compact size, for one row per passage or surah, keeps
// 48. Each step gives the numeral a short pulse (1 → 1.08 → 1 over 120 ms),
// skipped under reduced motion.

import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { formatAppNumber } from '@/i18n';

import { haptic } from './haptics';
import { Text } from './Text';
import { useTheme } from './theme';
import { radius, target } from './tokens';

export interface StepperProps {
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly min?: number;
  readonly max?: number;
  readonly increaseLabel: string;
  readonly decreaseLabel: string;
  readonly size?: 'large' | 'compact';
  /** Words the value instead of showing its number, e.g. a number of pages. */
  readonly format?: (value: number) => string;
  /** The width the value needs, when it is words. */
  readonly valueWidth?: number;
  /** Spans the width it is given, the value centred between the buttons. */
  readonly stretch?: boolean;
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  increaseLabel,
  decreaseLabel,
  size = 'large',
  format,
  valueWidth,
  stretch = false,
}: StepperProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const compact = size === 'compact';

  const step = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next === value) return;
    onChange(next);
    haptic.tick();
    if (!reducedMotion) {
      scale.set(withSequence(withTiming(1.08, { duration: 60 }), withTiming(1, { duration: 60 })));
    }
  };

  const divider = <View style={[styles.divider, { backgroundColor: colors.hairline }]} />;

  return (
    <View
      style={[
        styles.capsule,
        compact && styles.compactCapsule,
        stretch && styles.stretch,
        { backgroundColor: colors.control, borderColor: colors.hairline },
      ]}
    >
      <StepButton
        sign="minus"
        label={decreaseLabel}
        compact={compact}
        disabled={value <= min}
        onPress={() => step(-1)}
      />
      {divider}
      <Animated.View
        style={[
          compact ? styles.compactValue : styles.value,
          valueWidth !== undefined && { width: valueWidth },
          stretch && styles.flex,
          pulse,
        ]}
      >
        <Text
          variant="numeral"
          accessibilityLiveRegion="polite"
          style={format ? styles.words : compact ? styles.compactNumeral : styles.numeral}
        >
          {format ? format(value) : formatAppNumber(value)}
        </Text>
      </Animated.View>
      {divider}
      <StepButton
        sign="plus"
        label={increaseLabel}
        compact={compact}
        disabled={value >= max}
        onPress={() => step(1)}
      />
    </View>
  );
}

function StepButton({
  sign,
  label,
  compact,
  disabled,
  onPress,
}: {
  sign: 'plus' | 'minus';
  label: string;
  compact: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const ink = [styles.bar, { backgroundColor: colors.ink2 }, disabled && styles.disabled];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compactButton,
        pressed && { backgroundColor: `${colors.ink3}26` },
      ]}
    >
      {/* Drawn, not typed: − and + centre exactly in any font. */}
      <View style={ink} />
      {sign === 'plus' && <View style={[ink, styles.vertical]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    height: target.stepper,
    // The corners of the sheet's other buttons, at both sizes: fully round ends
    // clashed with the squarer tokens and Add button beside it.
    borderRadius: radius.button,
    borderWidth: 1,
    overflow: 'hidden',
  },
  compactCapsule: { height: target.min },
  stretch: { alignSelf: 'stretch' },
  flex: { flex: 1 },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginVertical: 10 },
  // Fixed widths: the numeral changes on every step, and changing text must
  // not shrink-wrap (see "Dynamic text" in AGENTS.md).
  value: { width: 96 },
  compactValue: { width: 52 },
  numeral: { fontSize: 32, lineHeight: 42, textAlign: 'center' },
  compactNumeral: { fontSize: 22, lineHeight: 30, textAlign: 'center' },
  // A value in words (e.g. "1.5 pages") reads smaller than a lone numeral.
  words: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  button: { width: 68, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  compactButton: { width: target.min },
  bar: { position: 'absolute', width: 16, height: 2, borderRadius: 1 },
  vertical: { transform: [{ rotate: '90deg' }] },
  disabled: { opacity: 0.3 },
});
