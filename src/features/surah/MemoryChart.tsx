// The memory curve: strength over time. Time runs with the script, so the past is at the right in
// Arabic and today sits on a brass rule. Circles are logged reviews, the only real data; the line
// between them is inference and the dashed line ahead is the model's projection. The dashed
// level is the due threshold: below it the passage is due. Faint bands behind
// the curve show where each strength band lies, numbered at the end edge.
//
// It answers a finger: a touch or a sideways drag moves a cursor that stops at each logged review
// and at today, and the line above the chart says what that review measured. The drag only claims
// sideways moves, so the sheet keeps
// vertical ones. "How to read the curve" opens its legend underneath.

import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withSpring,
  ReduceMotion,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { DEFAULT_SCHEDULE } from '@/engine/params';
import { appNumberStyle, formatAppNumber } from '@/i18n';
import { formatDate } from '@/i18n/format';
import { relativeDays } from '@/i18n/relative';
import { usePreferences } from '@/state/preferencesStore';
import { Chevron } from '@/ui/Chevron';
import { haptic } from '@/ui/haptics';
import { appear, disappear, relayout } from '@/ui/motion';
import { Segmented } from '@/ui/Segmented';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { bands, space } from '@/ui/tokens';

import { ChartGuide } from './ChartGuide';
import {
  CHART_RANGES,
  chartFrame,
  chartStops,
  hasRanges,
  nearestIndex,
  timeScale,
  ZONES,
  type ChartRange,
} from './chartModel';
import type { CurvePoint, SurahReview } from './surahView';

const HEIGHT = 140;
const PAD = 9;
/** Room at the end edge for the bands' numbers. */
const GUTTER = 24;
/** The cursor settles on its stop without overshoot. */
const SETTLE = { duration: 250, dampingRatio: 1, reduceMotion: ReduceMotion.System };

const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function MemoryChart({
  width,
  now,
  past,
  ahead,
  reviews,
  strength,
  color,
}: {
  width: number;
  now: number;
  past: readonly CurvePoint[];
  ahead: readonly CurvePoint[];
  reviews: readonly SurahReview[];
  /** The surah's strength now; null before its first assessment. */
  strength: number | null;
  /** The curve's colour: the surah's strength band. */
  color: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { calendar } = usePreferences();
  const rtl = I18nManager.isRTL;

  const firstAt = past[0]?.at ?? now;
  const [range, setRange] = useState<ChartRange>('all');
  const [chosen, setChosen] = useState<number | null>(null);
  const [guide, setGuide] = useState(false);

  const frame = chartFrame(range, now, firstAt, ahead.at(-1)?.at ?? null);
  const plot = timeScale(frame, width - GUTTER, PAD, rtl);
  const x = (at: number) => plot(at) + (rtl ? GUTTER : 0);
  const y = (value: number) =>
    PAD + (1 - Math.min(100, Math.max(0, value)) / 100) * (HEIGHT - 2 * PAD);
  const [left, right] = rtl ? [GUTTER + PAD, width - PAD] : [PAD, width - GUTTER - PAD];

  const visible = past.filter((point) => point.at >= frame.from);
  const line = (points: readonly CurvePoint[]) =>
    points
      .map(
        (point, i) =>
          `${i === 0 ? 'M' : 'L'}${x(point.at).toFixed(1)} ${y(point.strength).toFixed(1)}`,
      )
      .join(' ');
  const base = HEIGHT - PAD;
  const fill =
    visible.length > 1
      ? `${line(visible)} L${x(visible.at(-1)!.at).toFixed(1)} ${base} L${x(visible[0]!.at).toFixed(1)} ${base} Z`
      : null;
  const todayX = x(now);

  const stops = chartStops(reviews, frame.from, now, strength);
  const xs = stops.map((stop) => x(stop.at));
  const ys = stops.map((stop) => y(stop.strength));
  const stop = chosen !== null ? stops[chosen] : undefined;

  // The cursor lives on the UI thread; React hears only when it reaches another stop.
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
    const first = index.get() < 0;
    index.set(next);
    cursorX.set(first ? xs[next]! : withSpring(xs[next]!, SETTLE));
    cursorY.set(first ? ys[next]! : withSpring(ys[next]!, SETTLE));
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
  // A finger that travels is scrolling the sheet, not tapping.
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

  const forget = () => {
    index.set(-1);
    shown.set(0);
    setChosen(null);
  };
  const step = (by: 1 | -1) => {
    const from = chosen ?? (by > 0 ? -1 : stops.length);
    const next = Math.min(stops.length - 1, Math.max(0, from + by));
    if (stops.length === 0 || next === chosen) return;
    index.set(-1); // jump rather than glide: the screen reader announces the stop
    goTo(next);
  };
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') step(1);
    if (event.nativeEvent.actionName === 'decrement') step(-1);
  };

  const dateStyle = { ...appNumberStyle(), calendar };
  const readout = stop
    ? {
        title: stop.review
          ? (formatDate(stop.at, dateStyle, 'dayMonth') ?? '')
          : t('surah.chartNow'),
        detail: stop.review
          ? [
              stop.review.before === null
                ? t('surah.chartFirst', { after: Math.round(stop.strength) })
                : t('surah.chartChange', {
                    before: Math.round(stop.review.before),
                    after: Math.round(stop.strength),
                  }),
              stop.review.mistakes === 0
                ? t('surah.noMistakes')
                : t('surah.mistakes', { count: stop.review.mistakes }),
            ].join(t('log.listSeparator'))
          : t('surah.chartStrength', { value: Math.round(stop.strength) }),
      }
    : null;

  return (
    <Animated.View layout={relayout} style={styles.chart}>
      {hasRanges(now, firstAt) && (
        <Segmented
          options={CHART_RANGES.map((key) => ({ key, label: t(`surah.ranges.${key}`) }))}
          value={range}
          onChange={(next) => {
            forget();
            setRange(next);
          }}
        />
      )}

      {/* What the cursor is on; the same height either way, so nothing moves under the finger. */}
      <View style={styles.readout}>
        {readout ? (
          <>
            <Text variant="label" style={styles.line}>
              {readout.title}
            </Text>
            <Text variant="caption" tone="ink2" style={styles.line}>
              {readout.detail}
            </Text>
          </>
        ) : (
          // The touch hint left the screen (docs/decisions.md#screens); the readout keeps its room so
          // the curve does not jump when a finger lands, and screen readers still get the hint.
          <Text variant="caption" style={styles.line}>
            {' '}
          </Text>
        )}
      </View>

      <GestureDetector gesture={gesture}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t('surah.chartLabel')}
          accessibilityHint={t('surah.chartHint')}
          accessibilityValue={{
            text: readout ? `${readout.title}${t('log.listSeparator')}${readout.detail}` : '',
          }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={onAccessibilityAction}
        >
          <Svg width={width} height={HEIGHT}>
            {ZONES.map((zone) => (
              <Rect
                key={zone.band}
                x={left}
                y={y(zone.to)}
                width={right - left}
                height={y(zone.from) - y(zone.to)}
                fill={`${bands[zone.band]}14`}
              />
            ))}
            <Line
              x1={left}
              x2={right}
              y1={y(DEFAULT_SCHEDULE.dueThreshold)}
              y2={y(DEFAULT_SCHEDULE.dueThreshold)}
              stroke={`${bands.stable}80`}
              strokeWidth={1}
              strokeDasharray="5 6"
            />
            {fill && <Path d={fill} fill={`${color}1A`} />}
            {visible.length > 1 && (
              <Path
                d={line(visible)}
                fill="none"
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {ahead.length > 1 && (
              <Path
                d={line(ahead)}
                fill="none"
                stroke={colors.ink3}
                strokeWidth={2}
                strokeDasharray="4 5"
                strokeLinecap="round"
              />
            )}
            <Line
              x1={todayX}
              x2={todayX}
              y1={8}
              y2={HEIGHT - 12}
              stroke={`${colors.brass}80`}
              strokeWidth={1}
            />
            {stops.map((mark, i) =>
              mark.review ? (
                <Circle
                  key={mark.review.id}
                  cx={xs[i]}
                  cy={ys[i]}
                  r={4}
                  fill={colors.surface}
                  stroke={color}
                  strokeWidth={2}
                />
              ) : null,
            )}
            <AnimatedLine
              animatedProps={rule}
              y1={PAD}
              y2={HEIGHT - PAD}
              stroke={colors.brass}
              strokeWidth={1.5}
            />
            <AnimatedCircle
              animatedProps={dot}
              r={5.5}
              fill={color}
              stroke={colors.surface}
              strokeWidth={2}
            />
          </Svg>
          {/* The bands' floors at the end edge; fixed-size chart labels (see "Large text"). */}
          {ZONES.map((zone) => (
            <Text
              key={zone.band}
              variant="caption"
              tone="ink3"
              allowFontScaling={false}
              style={[styles.floor, { top: y(zone.from) - FLOOR_LINE / 2 }]}
            >
              {formatAppNumber(zone.from)}
            </Text>
          ))}
        </View>
      </GestureDetector>

      {/* The past at the start edge, the projection at the end; today under its
          rule. Logical start/end, since React Native swaps left and right in RTL;
          fixed widths, since these words change (see "Dynamic text"). */}
      <View style={[styles.axis, { width }]}>
        <Text variant="caption" tone="ink3" style={styles.past}>
          {relativeDays(-frame.pastDays)}
        </Text>
        <Text
          variant="caption"
          tone="brass"
          style={[styles.today, { start: (rtl ? width - todayX : todayX) - TODAY_LABEL / 2 }]}
        >
          {relativeDays(0)}
        </Text>
        <Text variant="caption" tone="ink3" style={[styles.future, { end: GUTTER }]}>
          {relativeDays(frame.futureDays)}
        </Text>
      </View>

      <Tap
        feedback="none"
        accessibilityRole="button"
        accessibilityState={{ expanded: guide }}
        onPress={() => setGuide((open) => !open)}
        style={styles.how}
      >
        <Text variant="label" tone="brass">
          {t('surah.chartHow')}
        </Text>
        <View style={{ transform: [{ rotate: guide ? '-90deg' : '90deg' }] }}>
          <Chevron color={colors.brass} size={12} reverse={rtl} />
        </View>
      </Tap>
      {guide && (
        <Animated.View entering={appear} exiting={disappear} style={styles.guide}>
          <ChartGuide style={styles.flush} />
          <Tap
            feedback="none"
            accessibilityRole="link"
            onPress={() => router.push('/about-metric')}
            style={styles.more}
          >
            <Text variant="caption" tone="brass">
              {t('surah.chartMore', { page: t('metric.title') })}
            </Text>
          </Tap>
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** Wide enough for "today", centred on its rule. */
const TODAY_LABEL = 64;
/** Wide enough for "in 4 months" at either end. */
const END_LABEL = 120;
/** The floor labels' line height, to centre them on their level. */
const FLOOR_LINE = 16;

const styles = StyleSheet.create({
  chart: { gap: space.sm },
  readout: { minHeight: 44, justifyContent: 'center' },
  // Changing text fills its line (see "Dynamic text"); 'left' reads as the start edge.
  line: { alignSelf: 'stretch', textAlign: 'left' },
  axis: { height: 20 },
  past: { position: 'absolute', start: 2, width: END_LABEL, textAlign: 'left' },
  future: { position: 'absolute', width: END_LABEL, textAlign: 'right' },
  today: { position: 'absolute', width: TODAY_LABEL, textAlign: 'center' },
  floor: {
    position: 'absolute',
    end: 0,
    width: GUTTER - 4,
    lineHeight: FLOOR_LINE,
    fontSize: 11,
    textAlign: 'right',
  },
  how: { flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start' },
  guide: { gap: space.sm },
  // Already inside the sheet's gutter.
  flush: { paddingHorizontal: 0 },
  more: { alignSelf: 'flex-start', paddingHorizontal: space.xs },
});
