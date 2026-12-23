// The top of every screen, in one of two forms (three different headers made pages misalign):
//   - 'root': a tab's own page. Large title, an optional line beneath it, and
//     actions at the end edge.
//   - 'pushed': a page reached from another. A back chevron at the start edge,
//     the title beside it, an optional line beneath, and an action at the end.
// Both start `layout.gutter` from the edges and `layout.top` below the status bar.

import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chevron } from './Chevron';
import { Tap } from './Tap';
import { Text } from './Text';
import { useTheme } from './theme';
import { layout, space } from './tokens';
import { useContentWidth } from './Screen';
import { useInFrame } from './SheetFrame';

export interface HeaderProps {
  readonly title: string;
  readonly variant?: 'root' | 'pushed';
  /** A line under the title: what the page is for, or today's date. */
  readonly subtitle?: ReactNode;
  /** A small line above the title, such as "Step 2 of 5". */
  readonly eyebrow?: string;
  /** The back chevron's accessibility label; a pushed header without it has no chevron. */
  readonly backLabel?: string;
  readonly onBack?: () => void;
  /** At the end edge: an icon button, a Skip link. */
  readonly end?: ReactNode;
  /** Leave out the safe-area top: the header sits inside a sheet or below another bar. */
  readonly inset?: boolean;
}

export function Header({
  title,
  variant = 'pushed',
  subtitle,
  eyebrow,
  backLabel,
  onBack = () => router.back(),
  end,
  inset = true,
}: HeaderProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const maxWidth = useContentWidth();
  // In a tablet's frame the page already sits below the status bar.
  const framed = useInFrame();
  const root = variant === 'root';
  return (
    <View
      accessibilityRole="header"
      style={[
        styles.header,
        { paddingTop: (inset && !framed ? insets.top : 0) + layout.top, maxWidth },
      ]}
    >
      {!root && backLabel !== undefined && (
        <Tap
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          hitSlop={12}
          onPress={onBack}
          style={styles.back}
        >
          <Chevron color={colors.brass} size={20} reverse />
        </Tap>
      )}
      <View style={styles.titles}>
        {eyebrow !== undefined && (
          <Text variant="caption" tone="ink3">
            {eyebrow}
          </Text>
        )}
        <Text variant={root ? 'title' : 'sheetTitle'}>{title}</Text>
        {typeof subtitle === 'string' ? (
          <Text variant="caption" tone="ink3">
            {subtitle}
          </Text>
        ) : (
          subtitle
        )}
      </View>
      {end !== undefined && <View style={styles.end}>{end}</View>}
    </View>
  );
}

/** An icon button for a header's end edge: the icon alone, in a full-size touch area. */
export function HeaderButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={2}
      onPress={onPress}
      style={styles.button}
    >
      {children}
    </Tap>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: layout.gutter,
    paddingBottom: space.lg,
    // In line with the page's content, however wide the window (tablets): see useContentWidth.
    width: '100%',
    alignSelf: 'center',
  },
  // The chevron's box overhangs the gutter so the drawn chevron lines up with the content edge.
  back: { width: 36, height: 36, marginStart: -10, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1, gap: 2 },
  end: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
