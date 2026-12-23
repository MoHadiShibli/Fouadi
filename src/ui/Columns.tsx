// Panels side by side on a tablet (docs/decisions.md#tablets: Progress in two columns upright, three on its
// side): each column a stack, the panels dealt into them in order (the first to the column on the
// reading side). One column on a phone.

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useWindowClass } from './windowClass';

/** How many columns of panels the window takes: one, two upright, three on its side. */
export function useColumnCount(): number {
  const windowClass = useWindowClass();
  return windowClass === 'expanded' ? 3 : windowClass === 'medium' ? 2 : 1;
}

export function Columns({
  count,
  gap,
  children,
}: {
  count: number;
  /** Between the panels of a column; the panels' own gutters keep the columns apart. */
  gap: number;
  children: readonly ReactNode[];
}) {
  if (count <= 1) return <View style={{ gap }}>{children}</View>;
  const columns = Array.from({ length: count }, () => [] as ReactNode[]);
  children.forEach((child, index) => columns[index % count]!.push(child));
  return (
    <View style={styles.row}>
      {columns.map((items, index) => (
        <View key={index} style={[styles.column, { gap }]}>
          {items}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1 },
});
