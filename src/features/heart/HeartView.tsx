// The Heart tab's picture: the map fills the space it is given, the zones run
// beneath it, and once zoomed a button at the corner brings the whole heart back.
// Tapping a surah on the whole heart brings its zone closer; once close, a tap
// opens the surah.

import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';

import { openSurah } from '@/features/surah/openSurah';
import { Icon } from '@/ui/icons';
import { appear, disappear } from '@/ui/motion';
import { Tap } from '@/ui/Tap';
import { useLite } from '@/ui/lite';
import { useTheme } from '@/ui/theme';
import { mixColor, space } from '@/ui/tokens';

import type { Zone } from './geometry';
import { HeartMap } from './HeartMap';
import { memorizedShare, type SurahRow } from './heartData';
import { ZoneChips } from './ZoneChips';

export function HeartView({
  rows,
  focus,
  onFocus,
  zoomed,
  onZoomed,
  reset,
  onReset,
}: {
  readonly rows: readonly SurahRow[];
  readonly focus: Zone | null;
  readonly onFocus: (zone: Zone | null) => void;
  readonly zoomed: boolean;
  readonly onZoomed: (zoomed: boolean) => void;
  /** Changing it sends the camera home. */
  readonly reset: number;
  readonly onReset: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const lite = useLite();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  // The light behind the heart grows, brighter and wider, the more of it is memorized. A little
  // shows from the first ayah; the root makes early progress visible rather than a flat line until
  // half the Qur'an.
  const share = useMemo(() => memorizedShare(rows), [rows]);
  const light = mixColor(colors.ground, colors.glow, share > 0 ? 0.2 + 0.8 * Math.sqrt(share) : 0);
  const reach = { x: Math.round(48 + 34 * share), y: Math.round(36 + 30 * share) };

  return (
    <View style={styles.view}>
      <View
        style={[
          styles.map,
          share > 0 &&
            !lite && {
              // Fades to the light's own colour, transparent, so the page's corner pattern runs on under it.
              backgroundImage: `radial-gradient(ellipse ${reach.x}% ${reach.y}% at 50% 48%, ${light} 0%, ${light}00 100%)`,
            },
        ]}
        onLayout={(event: LayoutChangeEvent) => {
          const { width, height } = event.nativeEvent.layout;
          setSize((current) =>
            current && current.width === width && current.height === height
              ? current
              : { width, height },
          );
        }}
      >
        {size && (
          <HeartMap
            rows={rows}
            size={size}
            focus={focus}
            onFocus={onFocus}
            onSurah={openSurah}
            onZoomed={onZoomed}
            reset={reset}
            onCrown={() => router.push('/settings/heart-style')}
          />
        )}
        {(zoomed || focus !== null) && (
          <Animated.View entering={appear} exiting={disappear} style={styles.corner}>
            <Tap
              accessibilityRole="button"
              accessibilityLabel={t('heart.back')}
              hitSlop={2}
              onPress={() => {
                // Whole heart again: drop the zone, and the camera goes home.
                onReset();
              }}
              style={[
                styles.zoomOut,
                { backgroundColor: colors.surface, borderColor: colors.hairline },
              ]}
            >
              <Icon name="zoomOut" color={colors.ink2} />
            </Tap>
          </Animated.View>
        )}
        {/* Straight to the heart's crowns, in the zoom-out button's corner, above it. */}
        <View style={styles.flowerCorner}>
          <Tap
            accessibilityRole="button"
            accessibilityLabel={t('settings.heartStyle')}
            hitSlop={2}
            onPress={() => router.push('/settings/heart-style')}
            style={[
              styles.zoomOut,
              { backgroundColor: colors.surface, borderColor: colors.hairline },
            ]}
          >
            <Icon name="flower" color={colors.ink2} />
          </Tap>
        </View>
      </View>
      <ZoneChips rows={rows} focus={focus} onFocus={onFocus} />
    </View>
  );
}

const styles = StyleSheet.create({
  view: { flex: 1 },
  map: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', top: space.sm + 44 + space.sm, end: space.lg },
  flowerCorner: { position: 'absolute', top: space.sm, end: space.lg },
  zoomOut: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
