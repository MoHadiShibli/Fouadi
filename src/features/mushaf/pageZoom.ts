// Zooming a Mushaf page: pinch to zoom from 1× to 5× about the fingers, drag to move while zoomed,
// pinch back to 1× to turn pages again. The page and everything on it is drawn in one Skia canvas
// under one transform (translate, then scale), so marks stay on their words; taps are carried back
// through it to the page.

import { useState } from 'react';
import {
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import {
  cancelAnimation,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withDecay,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { spring } from '@/ui/motion';

import { clampCamera, pinchCamera, settleAt, ZOOMED, type PageCamera } from './pageCamera';

/**
 * A page's zoom: the gesture to wrap the page in, the transform to draw it under, and the camera
 * now (for taps). `onZoomed` is told when the page becomes zoomed or whole again.
 */
export function usePageZoom(
  width: number,
  height: number,
  enabled: boolean,
  onZoomed?: (zoomed: boolean) => void,
) {
  const zoom = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const start = useSharedValue<PageCamera>({ zoom: 1, x: 0, y: 0 });
  const focal = useSharedValue({ x: 0, y: 0 });
  /** The pinch's scale and finger count when it was last anchored. */
  const base = useSharedValue({ scale: 1, pointers: 2 });
  /** Where the two fingers last were: a pinch settles about it on release. */
  const lastFocal = useSharedValue({ x: 0, y: 0 });
  const [zoomed, setZoomed] = useState(false);
  const current = (): PageCamera => {
    'worklet';
    return { zoom: zoom.get(), x: x.get(), y: y.get() };
  };
  const settle = (camera: PageCamera) => {
    'worklet';
    const to = clampCamera(camera, width, height);
    // Near 1×, the page is whole again, exactly.
    const whole = to.zoom < ZOOMED ? { zoom: 1, x: 0, y: 0 } : to;
    zoom.set(withSpring(whole.zoom, spring.gentle));
    x.set(withSpring(whole.x, spring.gentle));
    y.set(withSpring(whole.y, spring.gentle));
  };
  useAnimatedReaction(
    () => zoom.get() > ZOOMED,
    (now, before) => {
      if (now === before) return;
      scheduleOnRN(setZoomed, now);
      if (onZoomed) scheduleOnRN(onZoomed, now);
    },
  );
  // As the heart's pinch (HeartMap): Android keeps a pinch going until the last finger lifts, and
  // its centre jumps to the finger left behind, so the pinch holds still on one finger and starts
  // afresh from wherever the page is whenever a finger comes or goes; let go, it settles about where
  // the two fingers last were.
  const anchor = (event: {
    focalX: number;
    focalY: number;
    scale: number;
    numberOfPointers: number;
  }) => {
    'worklet';
    start.set(current());
    focal.set({ x: event.focalX, y: event.focalY });
    lastFocal.set({ x: event.focalX, y: event.focalY });
    base.set({ scale: event.scale, pointers: event.numberOfPointers });
  };
  const pinch = usePinchGesture({
    enabled,
    onActivate: (event) => {
      'worklet';
      cancelAnimation(zoom);
      cancelAnimation(x);
      cancelAnimation(y);
      anchor(event);
    },
    onUpdate: (event) => {
      'worklet';
      if (event.numberOfPointers < 2) {
        base.set({ ...base.get(), pointers: event.numberOfPointers });
        return;
      }
      if (event.numberOfPointers !== base.get().pointers) {
        anchor(event);
        return;
      }
      lastFocal.set({ x: event.focalX, y: event.focalY });
      const first = focal.get();
      const next = pinchCamera(
        start.get(),
        event.scale / base.get().scale,
        first.x,
        first.y,
        event.focalX,
        event.focalY,
      );
      zoom.set(next.zoom);
      x.set(next.x);
      y.set(next.y);
    },
    onDeactivate: () => {
      'worklet';
      const at = lastFocal.get();
      settle(settleAt(current(), at.x, at.y, width, height));
    },
  });
  // One finger moves a zoomed page; two are the pinch.
  const pan = usePanGesture({
    enabled: enabled && zoomed,
    minDistance: 6,
    maxPointers: 1,
    onActivate: () => {
      'worklet';
      cancelAnimation(x);
      cancelAnimation(y);
      start.set(current());
    },
    onUpdate: (event) => {
      'worklet';
      const from = start.get();
      const wanted = {
        zoom: from.zoom,
        x: from.x + event.translationX,
        y: from.y + event.translationY,
      };
      const limited = clampCamera(wanted, width, height);
      x.set(limited.x + (wanted.x - limited.x) * 0.3);
      y.set(limited.y + (wanted.y - limited.y) * 0.3);
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.canceled) return;
      const low = clampCamera({ zoom: zoom.get(), x: -1e9, y: -1e9 }, width, height);
      x.set(withDecay({ velocity: event.velocityX, clamp: [low.x, 0], rubberBandEffect: true }));
      y.set(withDecay({ velocity: event.velocityY, clamp: [low.y, 0], rubberBandEffect: true }));
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan);
  const transform = useDerivedValue(() => [
    { translateX: x.get() },
    { translateY: y.get() },
    { scale: zoom.get() },
  ]);
  return {
    gesture,
    transform,
    zoomed,
    camera: (): PageCamera => ({ zoom: zoom.get(), x: x.get(), y: y.get() }),
  };
}
