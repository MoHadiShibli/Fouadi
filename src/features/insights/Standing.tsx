// How memorization stands: the surahs and memorized ayat in each strength band, pearls first; how
// much was memorized over time, with a cursor that names any day (as the memory curve's does); and
// the learner's goals.

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  useAnimatedProps,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { AppEvent } from '@/engine/events';
import type { ActiveReview } from '@/engine/replay';
import { MaterialSwatch } from '@/features/heart/MaterialSwatch';
import type { SurahRow } from '@/features/heart/heartData';
import { nearestIndex } from '@/features/surah/chartModel';
import { appNumberStyle, formatAppNumber } from '@/i18n';
import { shortDate } from '@/i18n/format';
import { AYAH_COUNT } from '@/quran/reference';
import { usePreferences } from '@/state/preferencesStore';
import { useNow } from '@/state/useNow';
import { haptic } from '@/ui/haptics';
import { Group, ListRow } from '@/ui/List';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { bands, space } from '@/ui/tokens';

import { bandSpread, growthOf } from './growth';

const SWATCH = {
  pearl: bands.pearl[0],
  strong: bands.strong,
  stable: bands.stable,
  review: bands.review,
  weak: bands.weak,
  unassessed: bands.unassessed,
  empty: 'transparent',
} as const;

export function BandSpread({ rows }: { rows: readonly SurahRow[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const spread = useMemo(() => bandSpread(rows), [rows]);
  if (spread.length === 0) return null;
  return (
    <Group label={t('insights.bands')}>
      <View style={styles.pad}>
        {/* Memorized ayat by band, strongest at the start edge. */}
        <View style={[styles.stack, { backgroundColor: colors.sunken }]}>
          {spread.map((share) => (
            <View
              key={share.visual}
              style={{ flex: share.ayat, backgroundColor: SWATCH[share.visual] }}
            />
          ))}
        </View>
      </View>
      {spread.map((share) => (
        <ListRow
          key={share.visual}
          title={t(`bands.${share.visual}`)}
          icon={<MaterialSwatch visual={share.visual} width={16} height={16} />}
          value={t('insights.bandValue', {
            surahs: t('insights.surahCount', { count: share.surahs }),
            ayat: t('insights.ayatCount', { count: share.ayat }),
          })}
        />
      ))}
    </Group>
  );
}

const HEIGHT = 120;
const PAD = 8;
const SETTLE = { duration: 250, dampingRatio: 1, reduceMotion: ReduceMotion.System };
const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function Growth({
  events,
  reviews,
  now,
}: {
  events: readonly AppEvent[];
  reviews: readonly ActiveReview[];
  now: number;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { calendar } = usePreferences();
  const points = useMemo(() => growthOf(events, reviews, now), [events, reviews, now]);
  const [width, setWidth] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);

  const rtl = I18nManager.isRTL;
  const first = points[0]?.at ?? now;
  const span = Math.max(1, now - first);
  // Time runs with the script: the first day at the start edge (the right in Arabic).
  const x = (at: number) => {
    const along = PAD + ((at - first) / span) * (width - 2 * PAD);
    return rtl ? width - along : along;
  };
  const top = Math.max(1, ...points.map((point) => point.ayat));
  const y = (ayat: number) => PAD + (1 - ayat / top) * (HEIGHT - 2 * PAD);
  const xs = points.map((point) => x(point.at));
  const ys = points.map((point) => y(point.ayat));
  // A step line: each count holds until the next day that changed it.
  const line = points
    .map((point, i) =>
      i === 0
        ? `M${xs[0]!.toFixed(1)} ${ys[0]!.toFixed(1)}`
        : `H${xs[i]!.toFixed(1)} V${ys[i]!.toFixed(1)}`,
    )
    .join(' ');
  const base = HEIGHT - PAD;
  const area = points.length > 1 ? `${line} V${base} H${xs[0]!.toFixed(1)} Z` : null;

  const index = useSharedValue(-1);
  const cursorX = useSharedValue(0);
  const cursorY = useSharedValue(0);
  const shown = useSharedValue(0);
  const choose = (next: number) => {
    setChosen(next);
    haptic.tick();
  };
  const goTo = (next: number) => {
    'worklet';
    if (next < 0 || next === index.get()) return;
    const firstMove = index.get() < 0;
    index.set(next);
    cursorX.set(firstMove ? xs[next]! : withSpring(xs[next]!, SETTLE));
    cursorY.set(firstMove ? ys[next]! : withSpring(ys[next]!, SETTLE));
    shown.set(1);
    scheduleOnRN(choose, next);
  };
  const pan = usePanGesture({
    activeOffsetX: [-8, 8],
    failOffsetY: [-12, 12],
    onActivate: (event) => {
      'worklet';
      goTo(nearestIndex(xs, event.x));
    },
    onUpdate: (event) => {
      'worklet';
      goTo(nearestIndex(xs, event.x));
    },
  });
  const tap = useTapGesture({
    maxDistance: 10,
    onDeactivate: (event) => {
      'worklet';
      if (event.canceled) return;
      goTo(nearestIndex(xs, event.x));
    },
  });
  const gesture = useExclusiveGestures(pan, tap);
  const rule = useAnimatedProps(() => ({
    x1: cursorX.get(),
    x2: cursorX.get(),
    strokeOpacity: shown.get(),
  }));
  const dot = useAnimatedProps(() => ({
    cx: cursorX.get(),
    cy: cursorY.get(),
    opacity: shown.get(),
  }));

  const today = useNow();
  if (points.length === 0) return null;
  // Now until a point is touched (the value, not an instruction).
  const at = chosen ?? points.length - 1;
  const point = points[at]!;
  const dateStyle = { ...appNumberStyle(), calendar };
  const readout = `${at === points.length - 1 ? t('surah.chartNow') : (shortDate(point.at, dateStyle, today) ?? '')}: ${t(
    'insights.memorizedValue',
    {
      ayat: t('insights.ayatCount', { count: point.ayat }),
      percent: formatAppNumber(Math.round((point.ayat / AYAH_COUNT) * 1000) / 10),
    },
  )}`;

  return (
    <Group label={t('insights.growth')}>
      <View style={styles.pad}>
        <Text variant="label" style={styles.readout}>
          {readout}
        </Text>
        {points.length > 1 && (
          <>
            <GestureDetector gesture={gesture}>
              <View
                accessible
                accessibilityLabel={`${t('insights.growth')}، ${readout}`}
                onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
                style={styles.plot}
              >
                {width > 0 && (
                  <Svg width={width} height={HEIGHT}>
                    {area && <Path d={area} fill={`${colors.brass}26`} />}
                    <Path d={line} stroke={colors.brass} strokeWidth={2} fill="none" />
                    <AnimatedLine
                      animatedProps={rule}
                      y1={PAD}
                      y2={base}
                      stroke={colors.ink2}
                      strokeWidth={1}
                    />
                    <AnimatedCircle
                      animatedProps={dot}
                      r={5}
                      fill={colors.brass}
                      stroke={colors.surface}
                      strokeWidth={2}
                    />
                  </Svg>
                )}
              </View>
            </GestureDetector>
            <View style={styles.axis}>
              <Text variant="caption" tone="ink3" style={styles.axisStart}>
                {shortDate(first, dateStyle, today) ?? ''}
              </Text>
              <Text variant="caption" tone="ink3" style={styles.axisEnd}>
                {t('surah.chartNow')}
              </Text>
            </View>
          </>
        )}
      </View>
    </Group>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.lg, gap: space.md },
  stack: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 },
  readout: { minHeight: 22 },
  plot: { height: HEIGHT },
  axis: { flexDirection: 'row', gap: space.md },
  axisStart: { flex: 1, textAlign: 'left' },
  axisEnd: { flex: 1, textAlign: 'right' },
});
