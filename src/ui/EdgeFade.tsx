// What scrolls past the top of a sheet, a card or a list under fixed controls fades into what it is
// on, as a page's content fades under its header (ui/Screen). Unseen at rest.

import { useCallback, type ReactNode } from 'react';
import { StyleSheet, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

/** How far content fades as it goes past the edge, as ui/Ornament's page fade. */
const BAND = 32;

/**
 * For a scroll view on `color` (a #rrggbb colour): its `onScroll`, and the fade to put after it in
 * a view holding it, so the fade lies over its top edge.
 */
export function useEdgeFade(
  color: string,
  radius = 0,
): {
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  fade: ReactNode;
} {
  const scrolled = useSharedValue(0);
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) =>
      scrolled.set(event.nativeEvent.contentOffset.y),
    [scrolled],
  );
  const shown = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, scrolled.get() / BAND)),
  }));
  const fade = (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.fade,
        {
          backgroundImage: `linear-gradient(180deg, ${color} 0%, ${color}00 100%)`,
          borderTopLeftRadius: radius,
          borderTopRightRadius: radius,
        },
        shown,
      ]}
    />
  );
  return { onScroll, fade };
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', top: 0, left: 0, right: 0, height: BAND },
});
