import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { HeroLines } from './Ornament';
import { useTheme } from './theme';
import { radius, space } from './tokens';

/** A surface panel: radius 16, hairline edge, 16 inset; `lines` gives it its look's pattern. */
export function Card({
  children,
  style,
  lines = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  lines?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.hairline },
        lines && styles.clip,
        style,
      ]}
    >
      {lines && <HeroLines />}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.sm,
  },
  clip: { overflow: 'hidden' },
});
