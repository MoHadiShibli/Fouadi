// A size chosen from a few steps, as a track of dots between a small and a large letter. A finger
// slides the thumb along the track: it follows the finger and settles on the nearest step, and each
// step it reaches answers with a tick and is chosen at once, so what it sizes changes under the
// finger. A tap anywhere on the track takes the nearest step. Screen readers adjust it a step at a
// time.

import { useEffect, useRef, useState } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from './haptics';
import { spring } from './motion';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

const THUMB = 24;
const DOT = 7;
/** The track's height: a finger's reach, the rail in its middle. */
const TRACK = 44;

export function SizeSteps<T extends number>({
  steps,
  value,
  onChange,
  label,
  letter,
}: {
  readonly steps: readonly T[];
  readonly value: T;
  readonly onChange: (next: T) => void;
  /** What it sizes, for screen readers. */
  readonly label: string;
  /** Shown small at the start and large at the end. */
  readonly letter: string;
}) {
  const { colors } = useTheme();
  const at = Math.max(0, steps.indexOf(value));
  const last = Math.max(steps.length - 1, 1);
  // The track runs from the start edge, so in Arabic the smallest step is at the right.
  const rtl = I18nManager.isRTL;
  // From the first dot's middle to the last's, once laid out.
  const [length, setLength] = useState(0);
  const span = useSharedValue(0);
  // How far the thumb is from the first dot, along the track.
  const along = useSharedValue(0);
  // The step the thumb is on or nearest: the finger's while it is down.
  const reached = useSharedValue(at);
  const dragging = useSharedValue(false);
  // The chosen step, as the screen holds it.
  const chosen = useSharedValue(at);

  // Steps reached faster than the screen redraws arrive together: only the last is chosen, so
  // the value never replays the steps behind the finger.
  const pending = useRef<number | null>(null);
  const choose = (index: number) => {
    haptic.tick();
    if (pending.current === null) {
      setTimeout(() => {
        const next = pending.current;
        pending.current = null;
        if (next !== null) onChange(steps[Math.min(Math.max(next, 0), steps.length - 1)]!);
      }, 0);
    }
    pending.current = index;
  };

  // A value chosen elsewhere (a screen reader's step) moves the thumb, but never while a finger
  // holds it: worked out on the UI thread, where the finger is, so the two never pull apart.
  useEffect(() => chosen.set(at), [at, chosen]);
  useAnimatedReaction(
    () => chosen.get(),
    (step) => {
      if (dragging.get()) return;
      reached.set(step);
      along.set(withSpring((step / last) * span.get(), spring.gentle));
    },
  );

  /** The thumb under the finger at `x`; a step it reaches is chosen. */
  const follow = (x: number) => {
    'worklet';
    const s = span.get();
    if (s <= 0) return;
    const position = Math.min(s, Math.max(0, rtl ? s + THUMB / 2 - x : x - THUMB / 2));
    along.set(position);
    const index = Math.round((position / s) * last);
    if (index === reached.get()) return;
    reached.set(index);
    scheduleOnRN(choose, index);
  };
  /** The thumb comes to rest on the step it reached. */
  const settle = () => {
    'worklet';
    along.set(withSpring((reached.get() / last) * span.get(), spring.gentle));
  };

  const pan = usePanGesture({
    // Sideways only: a finger moving up or down is scrolling the page.
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onActivate: (event) => {
      'worklet';
      dragging.set(true);
      follow(event.x);
    },
    onUpdate: (event) => {
      'worklet';
      follow(event.x);
    },
    onDeactivate: () => {
      'worklet';
      dragging.set(false);
      settle();
    },
  });
  const tap = useTapGesture({
    maxDistance: 10,
    onDeactivate: (event) => {
      'worklet';
      if (event.canceled) return;
      follow(event.x);
      settle();
    },
  });
  const gesture = useExclusiveGestures(pan, tap);

  // Laid out left to right whatever the language: positions are worked out for each.
  const filled = useAnimatedStyle(() => ({
    width: along.get(),
    left: rtl ? THUMB / 2 + span.get() - along.get() : THUMB / 2,
  }));
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: rtl ? span.get() - along.get() : along.get() }],
  }));
  const dotAt = (index: number) =>
    THUMB / 2 + (rtl ? length - (index / last) * length : (index / last) * length);

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 1, max: steps.length, now: at + 1 }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        const next = at + (event.nativeEvent.actionName === 'increment' ? 1 : -1);
        if (next >= 0 && next < steps.length) choose(next);
      }}
      style={styles.row}
    >
      <Text variant="caption" tone="ink3" style={styles.small}>
        {letter}
      </Text>
      <GestureDetector gesture={gesture}>
        <View
          onLayout={(event) => {
            const next = Math.max(0, event.nativeEvent.layout.width - THUMB);
            span.set(next);
            along.set((at / last) * next);
            setLength(next);
          }}
          style={styles.track}
        >
          <View style={[styles.line, styles.rail, { backgroundColor: colors.hairline }]} />
          <Animated.View style={[styles.line, { backgroundColor: colors.brass }, filled]} />
          {length > 0 &&
            steps.map((step, index) => (
              <View
                key={step}
                style={[
                  styles.dot,
                  {
                    left: dotAt(index) - DOT / 2,
                    backgroundColor: index <= at ? colors.brass : colors.ink3,
                  },
                ]}
              />
            ))}
          {length > 0 && (
            <Animated.View
              style={[
                styles.thumb,
                { backgroundColor: colors.brass, borderColor: colors.ground },
                thumb,
              ]}
            />
          )}
        </View>
      </GestureDetector>
      <Text variant="title" tone="ink2" style={styles.large}>
        {letter}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: TRACK },
  small: { width: 18, textAlign: 'center' },
  large: { width: 30, textAlign: 'center' },
  track: { flex: 1, height: TRACK, direction: 'ltr' },
  line: { position: 'absolute', top: (TRACK - 2) / 2, height: 2, borderRadius: 1 },
  rail: { left: THUMB / 2, right: THUMB / 2 },
  dot: {
    position: 'absolute',
    top: (TRACK - DOT) / 2,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    top: (TRACK - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 3,
  },
});
