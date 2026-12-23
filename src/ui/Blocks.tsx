// Small layout blocks every screen shares, so each exists once:
//   Section    a titled part of a page, with an optional count or link at its end.
//   Callout    a tinted box for one thing to notice.
//   ActionBar  the bar pinned at the bottom holding the page's primary action.
//   EmptyState what a page shows before it has anything: art, a line, an action.
//   Reveal     wraps content so it arrives in order on the page's first frame.

import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLite } from './lite';
import { enter } from './motion';
import { EMPTY_GLOW, EmptyLines } from './Ornament';

import { Text } from './Text';
import { useTheme } from './theme';
import { layout, radius, space, tint } from './tokens';
import { useWindowClass } from './windowClass';
import { useContentWidth } from './Screen';

export function Section({
  title,
  meta,
  end,
  children,
  style,
}: {
  title: string;
  /** A count or note at the end of the title line; it changes, so it fills its share. */
  meta?: string;
  end?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, style]}>
      <View accessibilityRole="header" style={styles.sectionHead}>
        <Text variant="surah" style={styles.sectionTitle}>
          {title}
        </Text>
        {meta !== undefined && (
          <Text variant="caption" tone="ink3" style={styles.meta}>
            {meta}
          </Text>
        )}
        {end}
      </View>
      {children}
    </View>
  );
}

export function Callout({
  title,
  children,
  icon,
  style,
}: {
  title?: string;
  children?: ReactNode;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.callout,
        {
          backgroundColor: `${colors.brass}${tint.faint}`,
          borderColor: `${colors.brass}${tint.muted}`,
        },
        style,
      ]}
    >
      {icon !== undefined && <View style={styles.calloutIcon}>{icon}</View>}
      <View style={styles.calloutBody}>
        {title !== undefined && <Text variant="label">{title}</Text>}
        {typeof children === 'string' ? (
          <Text
            textBreakStrategy="balanced"
            variant="caption"
            tone="ink2"
            style={styles.calloutText}
          >
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

export function ActionBar({
  children,
  inTabs = false,
  above,
}: {
  children: ReactNode;
  /** Sits on the tab bar, which keeps clear of the system bar itself. */
  inTabs?: boolean;
  /** A line above the buttons: a note, step dots, an error. */
  above?: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Only a bottom tab bar keeps clear of the system bar; a tablet's rail does not (§9).
  const compact = useWindowClass() === 'compact';
  const onTabBar = inTabs && compact;
  const contentWidth = useContentWidth();
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.ground,
          borderColor: colors.hairline,
          paddingBottom: (onTabBar ? 0 : insets.bottom) + space.md,
        },
      ]}
    >
      {/* As wide as the page's content, however wide the window (tablets). */}
      <View
        style={[
          styles.barInner,
          { maxWidth: contentWidth === undefined ? undefined : contentWidth - 2 * layout.gutter },
        ]}
      >
        {above}
        <View style={styles.barRow}>{children}</View>
      </View>
    </View>
  );
}

/**
 * A page with nothing to show yet, the same on every screen: its art, a title and a line under it,
 * the look's lines glowing around the art, held together low in the page, a set distance above its
 * buttons, which sit at the foot where the main button always is.
 */
export function EmptyState({
  art,
  title,
  body,
  actions,
}: {
  art?: ReactNode;
  title?: string;
  body?: string;
  actions?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptySpace}>
        <View pointerEvents="none" style={styles.glow}>
          <EmptyLines />
        </View>
        <View style={styles.emptyBody}>
          {art !== undefined ? (
            <View style={styles.art}>{art}</View>
          ) : (
            <View style={styles.glowRoom} />
          )}
          {title !== undefined && (
            <Text variant="sheetTitle" style={styles.center}>
              {title}
            </Text>
          )}
          {body !== undefined && (
            <Text variant="body" tone="ink2" style={[styles.center, styles.measure]}>
              {body}
            </Text>
          )}
        </View>
      </View>
      {actions !== undefined && <View style={styles.actions}>{actions}</View>}
    </View>
  );
}

/** Arrives on the page's first frame, `index` steps after the first thing. */
export function Reveal({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  // Lite mode: content is simply there (docs/decisions.md#lite).
  const lite = useLite();
  return (
    <Animated.View entering={lite ? undefined : enter(index)} style={style}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: layout.section, gap: space.sm },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: layout.gutter,
  },
  sectionTitle: { flexShrink: 0 },
  // Counts change: they fill the rest of the line ('right' is the end edge in both languages).
  meta: { flex: 1, textAlign: 'right' },
  callout: {
    flexDirection: 'row',
    gap: space.md,
    marginHorizontal: layout.gutter,
    padding: space.lg,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  calloutIcon: { paddingTop: 2 },
  calloutBody: { flex: 1, gap: space.xs },
  calloutText: { lineHeight: 21 },
  bar: {
    paddingHorizontal: layout.gutter,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  barInner: { gap: space.md, width: '100%', alignSelf: 'center' },
  barRow: { flexDirection: 'row', gap: space.sm },
  empty: {
    flexGrow: 1,
    alignSelf: 'stretch',
    paddingHorizontal: layout.gutter,
    paddingVertical: space.lg,
  },
  // The space above the buttons; what it holds sits at its foot, the lines glowing above.
  emptySpace: { flexGrow: 1, justifyContent: 'flex-end', paddingBottom: space.xxxl * 2 },
  emptyBody: { alignItems: 'center', gap: space.md, paddingHorizontal: space.lg },
  art: { marginBottom: space.lg },
  glowRoom: { height: EMPTY_GLOW },
  // The lines' box reaches past the words above and below, so their fade is never cut off.
  // The whole space above the buttons, where the lines' circle lies (ui/Ornament EmptyLines).
  glow: { ...StyleSheet.absoluteFill, left: -layout.gutter, right: -layout.gutter },

  center: { textAlign: 'center' },
  measure: { maxWidth: 340 },
  actions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.xl },
});
