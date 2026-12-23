// Lists and settings, in one anatomy (rows once had four different heights and
// dividers). A Group is a rounded surface holding rows,
// with an optional label above it and a note below; a row has a start column
// (icon), a title with an optional line under it, and an end column (a value,
// a control, a chevron). Rows inside a group are separated by inset hairlines.

import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Chevron } from './Chevron';
import { HeroLines } from './Ornament';
import { Tap } from './Tap';
import { Text } from './Text';
import { useTheme } from './theme';
import { layout, radius, space } from './tokens';

export function Group({
  label,
  end,
  note,
  children,
  style,
  lines = false,
}: {
  label?: string;
  /** Beside the label, at its end: a small control for the whole group (a period). */
  end?: ReactNode;
  /** Under the group, in small text: what its settings do. */
  note?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** The look's pattern on the surface, as a hero card has it. */
  lines?: boolean;
}) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.group, style]}>
      {label !== undefined &&
        (end === undefined ? (
          <Text variant="label" tone="ink3" accessibilityRole="header" style={styles.label}>
            {label}
          </Text>
        ) : (
          <View style={[styles.label, styles.labelRow]}>
            <Text variant="label" tone="ink3" accessibilityRole="header" style={styles.labelText}>
              {label}
            </Text>
            {end}
          </View>
        ))}
      <View
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
      >
        {lines && <HeroLines />}
        {rows.map((row, index) => (
          <Fragment key={row.key ?? index}>
            {index > 0 && <View style={[styles.divider, { backgroundColor: colors.hairline }]} />}
            {row}
          </Fragment>
        ))}
      </View>
      {note !== undefined && (
        <Text variant="caption" tone="ink3" style={styles.note}>
          {note}
        </Text>
      )}
    </View>
  );
}

export interface ListRowProps {
  readonly title: string;
  readonly subtitle?: string;
  /** At the start edge, usually an Icon. */
  readonly icon?: ReactNode;
  /** At the end edge, a short current value ("كل ٣٠ يومًا"). */
  readonly value?: string;
  /** At the end edge, after the value: a control. */
  readonly end?: ReactNode;
  /** Shows a chevron: the row opens another page. */
  readonly chevron?: boolean;
  /** Under the row's head, full width: a segmented control, chips, a stepper. */
  readonly below?: ReactNode;
  readonly onPress?: () => void;
  /** Holding the row this long (ms) does this instead. */
  readonly onLongPress?: () => void;
  readonly delayLongPress?: number;
  readonly accessibilityLabel?: string;
  /** A row that chooses something (a tick box at its start) says whether it is chosen. */
  readonly checked?: boolean;
  /** Destructive rows read in the weak band's colour. */
  readonly danger?: string;
}

export function ListRow({
  title,
  subtitle,
  icon,
  value,
  end,
  chevron = false,
  below,
  onPress,
  onLongPress,
  delayLongPress,
  accessibilityLabel,
  checked,
  danger,
}: ListRowProps) {
  const { colors } = useTheme();
  const body = (
    <>
      <View style={styles.head}>
        {icon !== undefined && <View style={styles.icon}>{icon}</View>}
        <View style={styles.titles}>
          <Text variant="row" style={danger !== undefined && { color: danger }}>
            {title}
          </Text>
          {subtitle !== undefined && (
            <Text textBreakStrategy="balanced" variant="caption" tone="ink3">
              {subtitle}
            </Text>
          )}
        </View>
        {value !== undefined && (
          <Text variant="label" tone="ink2" style={styles.value}>
            {value}
          </Text>
        )}
        {end}
        {chevron && <Chevron color={colors.ink3} size={14} />}
      </View>
      {below !== undefined && <View style={styles.below}>{below}</View>}
    </>
  );
  if (!onPress) {
    return (
      <View
        style={styles.row}
        accessible={accessibilityLabel !== undefined}
        accessibilityLabel={accessibilityLabel}
      >
        {body}
      </View>
    );
  }
  return (
    <Tap
      feedback="wash"
      accessibilityRole={checked === undefined ? 'button' : 'checkbox'}
      accessibilityState={checked === undefined ? undefined : { checked }}
      accessibilityLabel={accessibilityLabel ?? [title, value].filter(Boolean).join('، ')}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={delayLongPress}
      style={styles.row}
    >
      {body}
    </Tap>
  );
}

const styles = StyleSheet.create({
  group: { paddingHorizontal: layout.gutter, gap: space.sm },
  label: { paddingHorizontal: space.xs },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  labelText: { flex: 1 },
  card: { borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  // Inset from the start edge, as the rows' text is.
  divider: { height: StyleSheet.hairlineWidth, marginStart: space.lg },
  note: { paddingHorizontal: space.xs },
  row: {
    minHeight: layout.row,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    justifyContent: 'center',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 24, alignItems: 'center' },
  titles: { flex: 1, gap: 2 },
  // A value changes (a cycle, a portion): it keeps a stable width rather than shrink-wrap.
  value: { maxWidth: '45%', textAlign: 'right' },
  below: { paddingTop: space.md },
});
