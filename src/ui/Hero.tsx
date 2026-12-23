// The one panel per screen that leads (docs/decisions.md#looks): raised above the cards, lit
// softly from above, with its look's pattern as faint lines (docs/patterns.md).

import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useLite } from './lite';
import { HeroLines } from './Ornament';
import { useTheme } from './theme';
import { radius } from './tokens';

export function Hero({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, scheme } = useTheme();
  const lite = useLite();
  return (
    <View
      style={[
        styles.hero,
        {
          backgroundColor: colors.raised,
          borderColor: colors.hairline,
          backgroundImage: lite
            ? undefined
            : `radial-gradient(ellipse 120% 90% at 50% 0%, ${colors.glow} 0%, ${colors.raised} 100%)`,
          boxShadow: scheme === 'light' && !lite ? '0 6px 20px rgba(42, 29, 20, 0.10)' : undefined,
        },
        style,
      ]}
    >
      <HeroLines />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.card + 4,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
