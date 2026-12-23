// The heart by juz (docs/decisions.md#screens): thirty rows, each opening to show
// its two hizbs (this replaces the juz and hizb switch). Juz boundaries fall mid-surah (juz 2
// opens at Al-Baqarah 142), so each is measured over its own ayat rather than averaged from
// whole surahs. A row's percent sits at its bar's end.

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { formatAppNumber } from '@/i18n';
import { Chevron } from '@/ui/Chevron';
import { appear, disappear } from '@/ui/motion';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

import { CoverageBar } from './CoverageBar';
import type { DivisionRow } from './heartData';
import { rangeText } from './rangeText';

export function DivisionList({
  juz,
  hizb,
  onScroll,
}: {
  readonly juz: readonly DivisionRow[];
  readonly hizb: readonly DivisionRow[];
  readonly onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set());
  const toggle = (number: number) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(number)) next.delete(number);
      else next.add(number);
      return next;
    });

  return (
    <FlatList
      onScroll={onScroll}
      scrollEventThrottle={16}
      data={juz}
      keyExtractor={(row) => `juz-${row.number}`}
      renderItem={({ item }) => (
        <View>
          <Row
            row={item}
            division="juz"
            open={open.has(item.number)}
            onPress={() => toggle(item.number)}
          />
          {open.has(item.number) && (
            <Animated.View entering={appear} exiting={disappear}>
              {hizb
                .filter((half) => Math.ceil(half.number / 2) === item.number)
                .map((half) => (
                  <Row key={half.number} row={half} division="hizb" />
                ))}
            </Animated.View>
          )}
        </View>
      )}
      ListHeaderComponent={
        <Text variant="caption" tone="ink3" style={styles.head}>
          {t('heart.juzTotal', { value: juz.length })}
        </Text>
      }
      initialNumToRender={14}
      contentContainerStyle={styles.list}
    />
  );
}

function Row({
  row,
  division,
  open = false,
  onPress,
}: {
  row: DivisionRow;
  division: 'juz' | 'hizb';
  open?: boolean;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const range = rangeText(row.span, t);
  const percent = t('heart.percent', { value: Math.round(row.coverage * 100) });
  const label = `${t(division === 'juz' ? 'heart.juz' : 'heart.hizb')} ${row.number}, ${range}, ${t(`bands.${row.visual}`)}, ${percent}`;
  const body = (
    <>
      <Text
        variant={division === 'juz' ? 'surah' : 'label'}
        tone={division === 'juz' ? 'ink' : 'ink3'}
        style={styles.number}
      >
        {formatAppNumber(row.number)}
      </Text>
      <View style={styles.body}>
        <Text variant="caption" tone="ink2" numberOfLines={1}>
          {range}
        </Text>
        <View style={styles.barLine}>
          <View style={styles.bar}>
            <CoverageBar span={row.span} visual={row.visual} />
          </View>
          <Text variant="caption" tone="ink3" style={styles.percent}>
            {percent}
          </Text>
        </View>
      </View>
      {onPress && (
        // Drawn pointing to the end, turned down when the juz is open.
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <Chevron color={colors.ink3} size={13} />
        </View>
      )}
    </>
  );
  const style = [
    styles.row,
    division === 'hizb' && styles.nested,
    { borderColor: colors.hairline },
  ];
  return onPress ? (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open }}
      feedback="wash"
      onPress={onPress}
      style={style}
    >
      {body}
    </Tap>
  ) : (
    <View accessible accessibilityLabel={label} style={style}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: space.xl },
  head: { paddingHorizontal: space.xl, paddingTop: space.xs, paddingBottom: space.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  // A hizb sits under its juz, set in from the start edge.
  nested: { paddingStart: space.xl + 32 },
  number: { width: 32, textAlign: 'center' },
  body: { flex: 1, gap: space.sm },
  barLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bar: { flex: 1 },
  percent: { width: 40, textAlign: 'right' },
});
