import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useMotionValue } from './motion';
import { useTheme } from './theme';

/**
 * A track whose brass fill grows from the start edge (the right, in Arabic). The fill
 * eases to its new length rather than jumping, on first show and after each change.
 */
export function ProgressBar({
  progress,
  label,
  height = 6,
}: {
  progress: number;
  label: string;
  height?: number;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const share = Math.min(1, Math.max(0, progress));
  const fill = useMotionValue(share * width, { from: 0, ready: width > 0 });
  const style = useAnimatedStyle(() => ({ width: fill.get() }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: colors.sunken }]}
    >
      <Animated.View
        style={[styles.fill, { backgroundColor: colors.brass, borderRadius: height / 2 }, style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden', flexDirection: 'row' },
  fill: { height: '100%' },
});
