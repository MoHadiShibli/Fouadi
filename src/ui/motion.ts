// Motion: one small vocabulary for the whole app, so things move alike. Content
// arrives with a short rise and fade, in order; presses answer at once and settle
// with a spring; things that grow (a bar, a section) ease out. Reanimated already
// skips layout animations when the system asks for reduced motion; springs and
// timings here are used through these helpers so they can do the same.

import { useEffect, useRef } from 'react';
import { I18nManager } from 'react-native';
import {
  Easing,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated';

import { duration } from './tokens';

export const ease = Easing.out(Easing.cubic);

export const timing = {
  fast: { duration: duration.fast, easing: ease, reduceMotion: ReduceMotion.System },
  base: { duration: duration.base, easing: ease, reduceMotion: ReduceMotion.System },
  slow: { duration: duration.slow, easing: ease, reduceMotion: ReduceMotion.System },
} satisfies Record<string, WithTimingConfig>;

// Calm and weighty (docs/decisions.md#motion): both springs are critically damped, so things settle
// into place without overshooting (damping ≥ 2·√(stiffness·mass)).
export const spring = {
  /** Things settling into place: a thumb, an indicator, the heart's camera. */
  gentle: { damping: 30, stiffness: 200, mass: 1, reduceMotion: ReduceMotion.System },
  /** A press letting go. */
  snappy: { damping: 32, stiffness: 420, mass: 0.6, reduceMotion: ReduceMotion.System },
} satisfies Record<string, WithSpringConfig>;

/** Delay between items arriving one after another; capped so long lists never wait. */
const STAGGER = 45;
const MAX_STAGGER = 8;

/** Content arriving on a screen's first frame: rise 10pt and fade, the nth item a little later. */
export function enter(index = 0) {
  return FadeInDown.duration(duration.slow)
    .delay(Math.min(index, MAX_STAGGER) * STAGGER)
    .easing(ease)
    .withInitialValues({ transform: [{ translateY: 10 }] });
}

export const appear = FadeIn.duration(duration.base).easing(ease);
export const disappear = FadeOut.duration(duration.fast).easing(ease);

/** Siblings sliding to make room when something opens or closes. */
export const relayout = LinearTransition.duration(duration.base).easing(ease);

/**
 * A number that follows `target` on the UI thread. `settle` springs into place (positions);
 * otherwise it eases (lengths, fills). With `from` it starts there and moves on its first frame;
 * without, it starts at the target. Until `ready` (e.g. a layout measured) it follows without
 * motion, so nothing slides in from zero when a size first becomes known.
 */
export function useMotionValue(
  target: number,
  { settle = false, from, ready = true }: { settle?: boolean; from?: number; ready?: boolean } = {},
): SharedValue<number> {
  const value = useSharedValue(from ?? target);
  const moved = useRef(false);
  useEffect(() => {
    if (!ready) {
      value.set(from ?? target);
      return;
    }
    const instant = !moved.current && from === undefined;
    moved.current = true;
    value.set(
      instant
        ? target
        : settle
          ? withSpring(target, spring.gentle)
          : withTiming(target, timing.slow),
    );
  }, [target, settle, ready, from, value]);
  return value;
}

/** +1 where reading runs left to right, −1 in Arabic: for anything that moves along the line. */
export const readingSign = (): 1 | -1 => (I18nManager.isRTL ? -1 : 1);
