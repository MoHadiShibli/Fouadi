// Where you are in a short run of steps: the current one a brass bar, the rest small dots. The bar
// stretches to the next step as you go. Decorative; the step's own label says it in words.

import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useMotionValue } from './motion';
import { useTheme } from './theme';

export function StepDots({ step, total }: { step: number; total: number }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.row}>
      {Array.from({ length: total }, (_, index) => (
        <Dot key={index} current={index === step} />
      ))}
    </View>
  );
}

function Dot({ current }: { current: boolean }) {
  const { colors } = useTheme();
  const width = useMotionValue(current ? 20 : 4, { settle: true });
  const grow = useAnimatedStyle(() => ({ width: width.get() }));
  return (
    <Animated.View
      style={[styles.dot, { backgroundColor: current ? colors.brass : `${colors.ink}33` }, grow]}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 4, borderRadius: 2 },
});
