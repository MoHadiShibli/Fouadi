// The six zones under the heart, in one scrolling row: each a chip with its name
// and how many of its surahs are held. Choosing one brings it closer on the
// heart; choosing it again (or the whole-heart chip) goes back to the whole.

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { haptic } from '@/ui/haptics';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useLite } from '@/ui/lite';
import { useTheme } from '@/ui/theme';
import { layout, radius, space } from '@/ui/tokens';

import { ZONE_ORDER, type Zone } from './geometry';
import { zoneCounts, type SurahRow } from './heartData';

export function ZoneChips({
  rows,
  focus,
  onFocus,
}: {
  readonly rows: readonly SurahRow[];
  readonly focus: Zone | null;
  readonly onFocus: (zone: Zone | null) => void;
}) {
  const { t } = useTranslation();
  const { colors, ornament } = useTheme();
  const lite = useLite();
  const counts = useMemo(() => zoneCounts(rows), [rows]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // A horizontal ScrollView grows to fill a column; this one keeps to its row.
      style={styles.strip}
      contentContainerStyle={styles.row}
    >
      {ZONE_ORDER.map((id) => {
        const chosen = focus === id;
        const count = t('heart.zoneHeld', { held: counts[id].held, total: counts[id].total });
        return (
          <Tap
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected: chosen }}
            accessibilityLabel={`${t(`zones.${id}`)}، ${count}`}
            onPress={() => {
              haptic.tick();
              onFocus(chosen ? null : id);
            }}
            style={[
              styles.chip,
              chosen
                ? {
                    borderColor: colors.selected,
                    backgroundColor: colors.selected,
                    backgroundImage: lite ? undefined : ornament.accentImage,
                  }
                : { borderColor: colors.hairline, backgroundColor: colors.control },
            ]}
          >
            {/* One line («أوساط المفصّل» wrapped): a long name shrinks a little. */}
            <Text
              variant="label"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[styles.centered, chosen && { color: colors.onSelected }]}
            >
              {t(`zones.${id}`)}
            </Text>
            <Text
              variant="caption"
              tone="ink3"
              style={[styles.centered, chosen && { color: `${colors.onSelected}B3` }]}
            >
              {count}
            </Text>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0, flexShrink: 0 },
  centered: { textAlign: 'center', alignSelf: 'stretch' },
  row: { gap: space.sm, paddingHorizontal: layout.gutter, paddingVertical: space.sm },
  // A fixed width: a chip that shrink-wraps its name can be drawn too narrow on Android,
  // losing its last word ("طوال المفصّل" showed as "طوال"); see "Dynamic text" in AGENTS.md.
  chip: {
    width: 132,
    minHeight: 56,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.button,
    borderWidth: 1,
  },
});
