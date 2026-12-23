// Cards side by side, the one at the middle whole, its neighbours showing at the edges (the prints
// in Settings, the heart's crowns). A horizontal swipe moves between them and settles on one; a
// vertical swipe still scrolls the page. Laid out here rather than by a native scroll view, so the
// order reads from the right in Arabic and the strip opens on `start` in either direction.

import { useEffect, useRef, type ReactNode } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { spring } from './motion';
import { useTheme } from './theme';
import { space } from './tokens';

export function Strip({
  count,
  start,
  focus,
  onSettle,
  screen,
  card,
  position: shared,
  children,
}: {
  count: number;
  start: number;
  /** The card to bring to the middle, when it changes. */
  focus?: number;
  /** Told the card a swipe settles on. */
  onSettle?: (index: number) => void;
  screen: number;
  card: number;
  /** Where the strip is, in cards, as it moves: given to follow it (StripDots). */
  position?: SharedValue<number>;
  children: ReactNode;
}) {
  const step = card + space.md;
  // In Arabic the row runs from the right: the next card lies to the left, and a finger moving
  // right brings it.
  const toward = I18nManager.isRTL ? 1 : -1;
  const own = useSharedValue(start);
  const position = shared ?? own;
  const from = useSharedValue(start);
  // The card the strip is on or heading to, kept on this side: a swipe that settles on a card makes
  // it the one in focus, and must not be sprung there a second time from a standstill.
  const heading = useRef(start);
  const settle = (target: number) => {
    heading.current = target;
    onSettle?.(target);
  };
  useEffect(() => {
    if (focus === undefined || focus === heading.current) return;
    heading.current = focus;
    position.set(withSpring(focus, spring.gentle));
  }, [focus, position]);
  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    onActivate: () => {
      'worklet';
      from.set(position.get());
    },
    onUpdate: (event) => {
      'worklet';
      const next = from.get() + (toward * event.translationX) / step;
      position.set(Math.min(Math.max(next, -0.3), count - 0.7));
    },
    onDeactivate: (event) => {
      'worklet';
      // A flick carries on to the next card; a slow drag settles on the nearest.
      const speed = (toward * event.velocityX) / step;
      const thrown = position.get() + speed / 6;
      const target = Math.min(Math.max(Math.round(thrown), 0), count - 1);
      // The spring goes on at the finger's speed, so letting go never stops the strip dead first,
      // but never past its card: a fast flick would carry it beyond and back.
      const carried = Math.min(4, Math.max(-4, speed));
      position.set(
        withSpring(target, { ...spring.gentle, velocity: carried, overshootClamping: true }),
      );
      scheduleOnRN(settle, target);
    },
  });
  const row = useAnimatedStyle(() => ({
    transform: [{ translateX: toward * position.get() * step }],
  }));
  return (
    <GestureDetector gesture={pan}>
      <View style={[styles.window, { width: screen }]}>
        <Animated.View style={[styles.row, { paddingHorizontal: (screen - card) / 2 }, row]}>
          {children}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/**
 * The dots under a strip, as StepDots draws them (a brass bar for the card in the middle, small
 * dots for the rest), but following the strip as it moves: a dot stretches into the bar as its card
 * comes to the middle, while the one it leaves shrinks back, so the row never changes width and
 * nothing jumps.
 */
export function StripDots({ count, position }: { count: number; position: SharedValue<number> }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.dots}>
      {Array.from({ length: count }, (_, index) => (
        <StripDot key={index} index={index} position={position} />
      ))}
    </View>
  );
}

function StripDot({ index, position }: { index: number; position: SharedValue<number> }) {
  const { colors } = useTheme();
  // The strip's place is read in each style itself: read through a helper, Reanimated never knew
  // the styles followed it, and the dots stood still.
  const size = useAnimatedStyle(() => ({
    width: DOT + (BAR - DOT) * Math.max(0, 1 - Math.abs(position.get() - index)),
  }));
  const brass = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(position.get() - index)),
  }));
  return (
    <Animated.View style={[styles.dot, { backgroundColor: `${colors.ink}33` }, size]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.brass }, brass]} />
    </Animated.View>
  );
}

/** As StepDots: a dot, and the bar it stretches to. */
const DOT = 4;
const BAR = 20;

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: DOT, borderRadius: DOT / 2, overflow: 'hidden' },
  // The cards beyond the screen's edges stay out of the page's width.
  window: { overflow: 'hidden', alignSelf: 'center' },
  row: { flexDirection: 'row', alignSelf: 'flex-start', gap: space.md, paddingBottom: space.sm },
});
