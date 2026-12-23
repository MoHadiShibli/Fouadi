// A few views of the same thing, chosen with one tap (the Heart tab's heart,
// surahs and juz; a setting's options). The chosen segment is a tile in the main button's colour
// that slides to the new choice. Order follows layout direction, so it mirrors in Arabic, and the
// tile slides the matching way. A short choice sits at the end of its row (`compact`); a longer one
// under the row's title.

import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { haptic } from './haptics';
import { readingSign, useMotionValue } from './motion';
import { Tap } from './Tap';
import { Text } from './Text';
import { useLite } from './lite';
import { useTheme } from './theme';
import { radius, space } from './tokens';

export interface SegmentedProps<T extends string> {
  readonly options: readonly { readonly key: T; readonly label: string }[];
  readonly value: T;
  readonly onChange: (key: T) => void;
  /** Sized to its options, for the end of a row. */
  readonly compact?: boolean;
}

const PAD = 3;
const COMPACT_SEGMENT = 84;
/**
 * Three or more at a row's end take less each: at 84 the recitation panel's three speeds left its
 * «السرعة» about 42 dp on a phone 384 dp wide at font scale 1.15, and its last letter fell to a
 * line below.
 */
const COMPACT_SEGMENT_MANY = 72;

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  compact = false,
}: SegmentedProps<T>) {
  const { colors, ornament } = useTheme();
  const lite = useLite();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((option) => option.key === value),
  );
  const segment = width > 0 ? (width - 2 * PAD) / options.length : 0;
  // Four or more in a row: less room round each, so a longer word («صفحة» in the Mushaf's hiding
  // bar) keeps its size.
  const crowded = options.length >= 4;

  const offset = useMotionValue(index * segment * readingSign(), {
    settle: true,
    ready: width > 0,
  });
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={[
        styles.bar,
        { backgroundColor: colors.control, borderColor: colors.hairline },
        compact && {
          width:
            options.length * (options.length > 2 ? COMPACT_SEGMENT_MANY : COMPACT_SEGMENT) +
            2 * PAD,
        },
      ]}
    >
      {segment > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              width: segment,
              backgroundColor: colors.selected,
              backgroundImage: lite ? undefined : ornament.accentImage,
              borderColor: colors.hairline,
            },
            thumb,
          ]}
        />
      )}
      {options.map((option) => {
        const chosen = option.key === value;
        return (
          <Tap
            key={option.key}
            feedback="none"
            accessibilityRole="tab"
            accessibilityState={{ selected: chosen }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => {
              if (chosen) return;
              haptic.tick();
              onChange(option.key);
            }}
            style={[styles.segment, compact && styles.compact, crowded && styles.crowded]}
          >
            {/* Room for a final letter's tail (ر in «السور»), which reaches below its line and was
                cut off. */}
            <Text
              variant="label"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={crowded ? 0.6 : 0.75}
              style={[styles.label, { color: chosen ? colors.onSelected : colors.ink2 }]}
            >
              {option.label}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // A taller line than a label's: Android cuts what falls below the line, as ر's tail does. The
  // label fills its segment, centred, rather than shrink-wrapping its word: Android drew a
  // shrink-wrapped «English» too narrow and dropped its «h» onto a line below (AGENTS.md, "Dynamic
  // text"). The room at its sides is the segment's, never its own (AGENTS.md, "Large text").
  label: { lineHeight: 30, alignSelf: 'stretch', textAlign: 'center' },
  bar: {
    flexDirection: 'row',
    borderRadius: radius.button,
    borderWidth: StyleSheet.hairlineWidth,
    padding: PAD,
  },
  // Placed at the start edge; the slide moves it along the reading direction.
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    start: PAD,
    borderRadius: radius.button - PAD,
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.22)',
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: space.lg,
  },
  compact: { minHeight: 36, paddingHorizontal: space.sm },
  crowded: { paddingHorizontal: 2 },
});
