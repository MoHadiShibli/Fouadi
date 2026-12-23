// Press and hold to commit, as a thumbprint (docs/decisions.md#screens, the pledge): the finger is
// placed on a print (ui/thumbprint) whose ridges fill, from the core out, while it stays, a light
// growing behind it; the ring round the print closes as the hold completes. Letting go early drains
// it. The step
// is taken the moment the hold completes, the finger still down: a button on the next screen acts
// only on a touch that began on it. Screen readers get a plain activation instead of the hold.

import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from './haptics';
import { PRINT_RIDGES, PRINT_STROKE } from './thumbprint';
import { timing } from './motion';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

/** How long the finger must stay. */
const HOLD_MS = 1300;
const SIZE = 120;
const CENTRE = SIZE / 2;
/** The ring round the print. */
const RING = 54;
const RING_LENGTH = 2 * Math.PI * RING;

const RIDGES = PRINT_RIDGES;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Ridge `k` drawn along as the hold passes its share of the time. */
function Ridge({
  k,
  d,
  length,
  color,
  progress,
}: {
  k: number;
  d: string;
  length: number;
  color: string;
  progress: SharedValue<number>;
}) {
  const props = useAnimatedProps(() => {
    const drawn = Math.min(1, Math.max(0, progress.get() * RIDGES.length - k));
    // A round end drawn at no length is a dot: a ridge not yet begun is not drawn.
    return { strokeDashoffset: length * (1 - drawn), strokeOpacity: drawn > 0 ? 1 : 0 };
  });
  return (
    <AnimatedPath
      d={d}
      stroke={color}
      strokeWidth={PRINT_STROKE}
      strokeLinecap="round"
      fill="none"
      strokeDasharray={[length, length]}
      animatedProps={props}
    />
  );
}

export function ThumbprintHold({
  label,
  hint,
  onComplete,
}: {
  readonly label: string;
  /** Said by screen readers, and worth showing near the print: it is not an ordinary tap. */
  readonly hint: string;
  readonly onComplete: () => void;
}) {
  const { colors } = useTheme();
  const progress = useSharedValue(0);
  const [held, setHeld] = useState(false);
  const done = useRef(false);

  const reached = () => {
    setHeld(true);
    haptic.success();
    complete();
  };
  const complete = () => {
    if (done.current) return;
    done.current = true;
    onComplete();
  };

  const ring = useAnimatedProps(() => ({
    strokeDashoffset: RING_LENGTH * (1 - progress.get()),
  }));
  // A soft light behind the print, growing as the finger stays.
  const glow = useAnimatedProps(() => ({ opacity: 0.25 + 0.75 * progress.get() }));

  return (
    <View style={styles.column}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'activate') complete();
        }}
        onPressIn={() => {
          if (done.current) return;
          haptic.light();
          const left = 1 - progress.get();
          // A timer, not decoration: it keeps its pace even when the system reduces motion.
          progress.set(
            withTiming(
              1,
              { duration: HOLD_MS * left, easing: Easing.linear, reduceMotion: ReduceMotion.Never },
              (finished) => {
                if (finished) scheduleOnRN(reached);
              },
            ),
          );
        }}
        onPressOut={() => {
          if (progress.get() < 1) progress.set(withTiming(0, timing.base));
        }}
        hitSlop={12}
        style={styles.print}
      >
        <Svg width={SIZE} height={SIZE}>
          <Defs>
            <RadialGradient
              id="glow"
              cx={CENTRE}
              cy={CENTRE}
              r={RING}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset={0} stopColor={colors.brass} stopOpacity={held ? 0.4 : 0.22} />
              <Stop offset={1} stopColor={colors.brass} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <AnimatedCircle cx={CENTRE} cy={CENTRE} r={RING} fill="url(#glow)" animatedProps={glow} />
          {RIDGES.map((ridge, k) => (
            <Path
              key={`base-${k}`}
              d={ridge.d}
              stroke={colors.ink3}
              strokeOpacity={0.4}
              strokeWidth={PRINT_STROKE}
              strokeLinecap="round"
              fill="none"
            />
          ))}
          {RIDGES.map((ridge, k) => (
            <Ridge
              key={k}
              k={k}
              d={ridge.d}
              length={ridge.length}
              color={colors.brass}
              progress={progress}
            />
          ))}
          <Circle
            cx={CENTRE}
            cy={CENTRE}
            r={RING}
            stroke={colors.ink3}
            strokeOpacity={0.3}
            strokeWidth={1}
            fill="none"
          />
          {/* The ring closes from the top as the hold completes. */}
          <AnimatedCircle
            cx={CENTRE}
            cy={CENTRE}
            r={RING}
            stroke={colors.brass}
            strokeWidth={2}
            fill="none"
            strokeDasharray={[RING_LENGTH, RING_LENGTH]}
            transform={`rotate(-90 ${CENTRE} ${CENTRE})`}
            animatedProps={ring}
          />
        </Svg>
      </Pressable>
      <Text variant="action" tone={held ? 'brass' : 'ink'}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: space.sm },
  print: { width: SIZE, height: SIZE },
});
