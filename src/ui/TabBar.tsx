// The bottom tab bar: fixed chrome on the sunken ground, an icon over each label, the current tab
// in brass, the look's pattern glowing faintly round it; the glow moves to the tab you choose. Tab
// order follows layout direction, so it mirrors in Arabic. On a tablet it is a rail on the reading
// side (docs/decisions.md#tablets): an icon over each label upright, and wider on its side, with
// what the layout puts at its top and foot (the wordmark and the log button, Settings).

import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { haptic } from './haptics';
import { Icon, type IconName } from './icons';
import { useMotionValue } from './motion';
import { TabLines } from './Ornament';
import { Tap } from './Tap';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

const ICONS: Record<string, IconName> = {
  index: 'portion',
  mushaf: 'mushaf',
  heart: 'heart',
  progress: 'insights',
};

/** One tab's glow: shown while the tab is chosen, fading in and out as the choice moves. */
function Glow({ index, count, chosen }: { index: number; count: number; chosen: boolean }) {
  const shown = useMotionValue(chosen ? 1 : 0);
  const style = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <TabLines index={index} count={count} />
    </Animated.View>
  );
}

/** One place on the rail: its icon, its name beside it when the rail is wide, under it when not. */
export function RailItem({
  icon,
  label,
  chosen,
  wide,
  onPress,
  role = 'tab',
}: {
  icon: IconName;
  label: string;
  chosen: boolean;
  wide: boolean;
  onPress: () => void;
  role?: 'tab' | 'button';
}) {
  const { colors } = useTheme();
  const ink = chosen ? colors.brass : colors.ink3;
  return (
    <Tap
      role={role}
      accessibilityState={role === 'tab' ? { selected: chosen } : undefined}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.railItem,
        wide && styles.railItemWide,
        chosen && { backgroundColor: colors.control },
      ]}
    >
      <Icon name={icon} color={ink} size={22} />
      <Text
        variant={wide ? 'row' : 'caption'}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.label, { color: ink }]}
      >
        {label}
      </Text>
    </Tap>
  );
}

export function TabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  rail = false,
  wide = false,
  top,
  foot,
}: BottomTabBarProps & {
  /** A rail on the reading side instead of the bottom bar (a tablet). */
  rail?: boolean;
  /** The wider rail, names beside icons (a tablet on its side). */
  wide?: boolean;
  /** Above the places and at the rail's foot: the layout's own entries. */
  top?: ReactNode;
  foot?: ReactNode;
}) {
  const { colors } = useTheme();
  const press = (key: string, focused: boolean) => () => {
    const event = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) {
      haptic.tick();
      navigateToTab(key);
    }
  };

  if (rail) {
    return (
      <View
        role="tablist"
        style={[
          styles.rail,
          wide && styles.railWide,
          {
            backgroundColor: colors.sunken,
            borderEndColor: colors.hairline,
            paddingTop: insets.top + space.lg,
            paddingBottom: insets.bottom + space.lg,
          },
        ]}
      >
        {top}
        {state.routes.map((route, index) => (
          <RailItem
            key={route.key}
            icon={ICONS[route.name] ?? 'heart'}
            label={descriptors[route.key]?.options.title ?? route.name}
            chosen={index === state.index}
            wide={wide}
            onPress={press(route.key, index === state.index)}
          />
        ))}
        <View style={styles.flex} />
        {foot}
      </View>
    );
  }

  return (
    <View
      role="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.sunken,
          borderTopColor: colors.hairline,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {state.routes.map((route, index) => (
        <Glow
          key={route.key}
          index={index}
          count={state.routes.length}
          chosen={index === state.index}
        />
      ))}
      {state.routes.map((route, index) => {
        const focused = index === state.index;
        const title = descriptors[route.key]?.options.title ?? route.name;
        const ink = focused ? colors.brass : colors.ink3;
        const onPress = press(route.key, focused);
        return (
          <Tap
            key={route.key}
            role="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={title}
            onPress={onPress}
            style={styles.tab}
          >
            <Icon name={ICONS[route.name] ?? 'heart'} color={ink} size={22} />
            {/* One line: «Memorization» broke in two at large text sizes. */}
            <Text
              variant="caption"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.label, { color: ink }]}
            >
              {title}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  tab: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: space.sm,
  },
  label: { fontWeight: '500' },
  flex: { flex: 1 },
  rail: {
    width: 88,
    alignItems: 'stretch',
    gap: space.sm,
    paddingHorizontal: space.sm,
    borderEndWidth: StyleSheet.hairlineWidth,
  },
  railWide: { width: 248, paddingHorizontal: space.lg },
  railItem: {
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: 16,
    paddingVertical: space.sm,
  },
  railItemWide: {
    minHeight: 52,
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: space.md,
    paddingHorizontal: space.md,
  },
});
