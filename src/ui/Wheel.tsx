// A vertical wheel for picking one of a list: ayah numbers, surah names. Items
// always run top to bottom (the design never mirrors them); five rows show and
// the middle row is the value. Drag to scroll (it carries momentum and snaps to
// a row), or tap a row above or below the centre to step to it.
//
// The labels do not follow the system font size: every row is a fixed 40 points, and a
// larger face would wrap and push the rows out of step.
//
// The labels are one text block moved on the UI thread, with a lens over the
// centre band showing the same block larger and in ink, so the wheel costs the
// same at 4 ayat, 114 surahs or 286 ayat. It is driven by a pan gesture rather
// than a ScrollView: inside Android's bottom sheet a ScrollView loses every
// downward drag to the sheet's swipe-to-dismiss, while the gesture claims it first.

import { useEffect, useMemo } from 'react';
import { PixelRatio, StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { formatAppNumber } from '@/i18n';

import { haptic } from './haptics';
import { useTheme } from './theme';
import { fonts, radius } from './tokens';

/**
 * A row's height: 40 points, made a whole number of pixels. The labels are one block of lines, and
 * Android lays each line out in whole pixels: at a density where 40 points is 112.5 pixels every
 * line took 113, and the half pixel added up down the list, so the names sat a row's third low by
 * the 69th surah.
 */
const ROW = PixelRatio.roundToNearestPixel(40);
/** Width of the label blocks: wider than any wheel. */
const TEXT_WIDTH = 640;
const VISIBLE = 5;
const PAD = (ROW * (VISIBLE - 1)) / 2;
/**
 * Deceleration after a flick, in points per second squared. A flick travels
 * v²/2a, so a fast one crosses dozens of rows (ayah 224 of Al-Baqarah is a few
 * flicks away) while a slow drag settles on the nearest row.
 */
const DECELERATION = 2400;

const offsetOf = (value: number) => (value - 1) * ROW;
const SETTLE = { duration: 260, easing: Easing.out(Easing.cubic) };

/** Longer travel takes a little longer, so long flicks still read as motion. */
const settleDuration = (rows: number) => {
  'worklet';
  return Math.min(1000, 240 + 90 * Math.sqrt(rows));
};

/** Labels 1…count in the interface's digits, for numeric wheels. */
export const numberLabels = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => formatAppNumber(index + 1));

export interface WheelProps {
  /** One label per row; the value is the 1-based row. */
  readonly labels: readonly string[];
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly accessibilityLabel: string;
  /** Names take a smaller face than numbers. */
  readonly variant?: 'numbers' | 'names';
}

export function Wheel({
  labels,
  value,
  onChange,
  accessibilityLabel,
  variant = 'numbers',
}: WheelProps) {
  const { colors } = useTheme();
  const count = labels.length;
  const last = count - 1;
  const offset = useSharedValue(offsetOf(value));
  const start = useSharedValue(0);
  const dragging = useSharedValue(false);
  /** The row the wheel is moving to, so an echo of its own change does not restart the motion. */
  const target = useSharedValue(value - 1);
  const block = useMemo(() => labels.join('\n'), [labels]);
  const face = variant === 'names' ? styles.names : styles.numbers;
  const large = variant === 'names' ? styles.largeName : styles.largeNumber;

  // Follow the value when it changes from outside: the other wheel, a new surah.
  useEffect(() => {
    if (dragging.get() || target.get() === value - 1) return;
    target.set(value - 1);
    offset.set(withTiming(offsetOf(value), SETTLE));
  }, [value, offset, dragging, target]);

  /** The wheel came to rest on a row: a tick if that is a new one, then the choice. */
  const changed = (next: number) => {
    if (next !== value) haptic.tick();
    onChange(next);
  };

  const settle = (index: number) => {
    'worklet';
    const clamped = Math.min(last, Math.max(0, index));
    const rows = Math.abs(clamped * ROW - offset.get()) / ROW;
    target.set(clamped);
    offset.set(
      withTiming(clamped * ROW, { duration: settleDuration(rows), easing: SETTLE.easing }),
    );
    scheduleOnRN(changed, clamped + 1);
  };

  const pan = usePanGesture({
    activeOffsetY: [-4, 4],
    onActivate: () => {
      'worklet';
      cancelAnimation(offset);
      dragging.set(true);
      start.set(offset.get());
    },
    onUpdate: (event) => {
      'worklet';
      // Past either end the wheel gives a little, then resists.
      const raw = start.get() - event.translationY;
      const over = raw < 0 ? raw : raw > last * ROW ? raw - last * ROW : 0;
      offset.set(raw - over + over * 0.3);
    },
    onDeactivate: (event) => {
      'worklet';
      dragging.set(false);
      // Content keeps moving the way the finger went: up the list for an upward flick.
      const velocity = -event.velocityY;
      const travel = (velocity * Math.abs(velocity)) / (2 * DECELERATION);
      settle(Math.round((offset.get() + travel) / ROW));
    },
  });

  // A tap on a row above or below the centre steps to that row.
  const tap = useTapGesture({
    onDeactivate: (event) => {
      'worklet';
      if (event.canceled) return;
      const rows = Math.floor(event.y / ROW) - (VISIBLE - 1) / 2;
      if (rows !== 0) settle(Math.round(offset.get() / ROW) + rows);
    },
  });

  const gesture = useExclusiveGestures(pan, tap);

  const track = useAnimatedStyle(() => ({ transform: [{ translateY: PAD - offset.get() }] }));
  const lens = useAnimatedStyle(() => ({ transform: [{ translateY: -offset.get() }] }));

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const next = Math.min(
      count,
      Math.max(1, value + (event.nativeEvent.actionName === 'increment' ? 1 : -1)),
    );
    if (next !== value) onChange(next);
  };

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ min: 1, max: count, now: value, text: labels[value - 1] }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={onAccessibilityAction}
        style={[styles.frame, { borderColor: `${colors.ink3}40` }]}
      >
        <Animated.View style={[styles.block, { height: count * ROW }, track]}>
          <Text allowFontScaling={false} style={[face, { color: colors.ink3 }]}>
            {block}
          </Text>
        </Animated.View>

        {/* The outer rows recede toward the frame's edges. */}
        <View
          pointerEvents="none"
          style={[styles.fade, styles.top, { backgroundColor: `${colors.surface}A6` }]}
        />
        <View
          pointerEvents="none"
          style={[styles.fade, styles.bottom, { backgroundColor: `${colors.surface}A6` }]}
        />

        {/* The lens: an opaque band that hides the small labels beneath it. */}
        <View pointerEvents="none" style={[styles.band, { backgroundColor: colors.surface }]}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.brass}1A` }]} />
          <Animated.View style={[styles.block, { height: count * ROW }, lens]}>
            <Text allowFontScaling={false} style={[face, large, { color: colors.ink }]}>
              {block}
            </Text>
          </Animated.View>
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  frame: {
    height: ROW * VISIBLE,
    borderRadius: radius.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  // Absolute and full height, so neither block is measured (and clipped) to
  // the frame or the band.
  block: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Wider than any wheel and centred, so a long label is clipped at the frame
  // rather than wrapped: a wrapped line would push every later row out of step.
  numbers: {
    width: TEXT_WIDTH,
    alignSelf: 'center',
    fontFamily: fonts.display,
    fontWeight: '500',
    fontSize: 18,
    lineHeight: ROW,
    textAlign: 'center',
    includeFontPadding: false,
  },
  names: {
    width: TEXT_WIDTH,
    alignSelf: 'center',
    fontFamily: fonts.display,
    fontWeight: '500',
    fontSize: 14,
    lineHeight: ROW,
    textAlign: 'center',
    includeFontPadding: false,
  },
  largeNumber: { fontSize: 26 },
  largeName: { fontSize: 17 },
  fade: { position: 'absolute', left: 0, right: 0, height: ROW },
  top: { top: 0 },
  bottom: { bottom: 0 },
  band: { position: 'absolute', top: PAD, height: ROW, left: 0, right: 0, overflow: 'hidden' },
});
