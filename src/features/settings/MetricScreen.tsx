// About the index (docs/decisions.md#screens): a picture-led page. A sample curve labels itself:
// a review lifts the index, the days lower it, and each review leaves it falling more
// slowly, over the bands it passes through. Then the bands on a scale of 0 to 100 with the
// pearl past its end; what raises it and what lowers it; and, folded, what it is not, how to
// read a surah's curve, and its limits.

import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { BAND_FLOORS } from '@/engine/summary';
import { ChartGuide } from '@/features/surah/ChartGuide';
import { MaterialSwatch } from '@/features/heart/MaterialSwatch';
import { formatAppNumber } from '@/i18n';
import { Reveal } from '@/ui/Blocks';
import { Header } from '@/ui/Header';
import { Hero } from '@/ui/Hero';
import { Icon } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { Mark } from '@/ui/Mark';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { bands, layout, space } from '@/ui/tokens';

/** The index runs 0 to this. */
const SCORE_MAX = 100;
const NOT = ['not1', 'not2', 'not3'] as const;
/**
 * What the index rests on, as what raises it and what lowers it. Reading «نظرًا» is neither since
 * v5.
 */
const RAISES = ['basis1'] as const;
const LOWERS = ['basis2', 'basis3'] as const;
const NOTES = ['basis4', 'unassessed'] as const;

export function MetricScreen() {
  const { t } = useTranslation();
  return (
    <Screen
      header={<Header title={t('metric.title')} backLabel={t('history.back')} />}
      contentStyle={styles.content}
    >
      <Reveal index={0} style={styles.gutter}>
        <Hero>
          <View style={styles.hero}>
            <SampleCurve />
            <Text variant="body" tone="ink2">
              {t('metric.intro', { max: SCORE_MAX })}
            </Text>
          </View>
        </Hero>
      </Reveal>

      <Reveal index={1}>
        <Group label={t('metric.scaleTitle')} note={t('metric.pearlBody')}>
          <Scale />
        </Group>
      </Reveal>

      <Reveal index={2}>
        <Group label={t('metric.raisesTitle')}>
          {RAISES.map((key) => (
            <ListRow
              key={key}
              icon={<Icon name="rise" color={bands.strong} size={20} />}
              title={t(`metric.${key}`)}
              subtitle={t(`metric.${key}Note`)}
            />
          ))}
        </Group>
      </Reveal>

      <Reveal index={3}>
        <Group label={t('metric.lowersTitle')}>
          {LOWERS.map((key) => (
            <ListRow
              key={key}
              icon={<Icon name="fall" color={bands.weak} size={20} />}
              title={t(`metric.${key}`)}
              subtitle={t(`metric.${key}Note`)}
            />
          ))}
        </Group>
      </Reveal>

      <Reveal index={4}>
        <Group>
          {NOTES.map((key) => (
            <ListRow
              key={key}
              title={t(key === 'basis4' ? 'metric.basis4' : 'metric.unassessedTitle')}
              subtitle={t(key === 'basis4' ? 'metric.basis4Note' : 'metric.unassessedBody')}
            />
          ))}
        </Group>
      </Reveal>

      <Reveal index={5}>
        <Fold title={t('metric.notTitle')}>
          {NOT.map((key) => (
            <ListRow
              key={key}
              // A cross: these are the things it refuses to say.
              icon={<Mark kind="no" />}
              title={t(`metric.${key}`)}
              subtitle={key === 'not3' ? t('metric.not3Why') : undefined}
            />
          ))}
        </Fold>
      </Reveal>

      <Reveal index={6}>
        <ChartGuide label={t('chart.title')} />
      </Reveal>

      <Reveal index={7}>
        <Fold title={t('metric.limitsTitle')}>
          <ListRow title={t('metric.limitsBody')} />
        </Fold>
      </Reveal>
    </Screen>
  );
}

/** A group whose rows show on a tap of its first. */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Group>
      <ListRow
        title={title}
        end={<Icon name={open ? 'up' : 'down'} color={colors.ink3} size={20} />}
        onPress={() => setOpen((value) => !value)}
      />
      {open ? children : null}
    </Group>
  );
}

const HEIGHT = 190;
/** Room over the bands for a label above the curve's last stretch. */
const TOP = 36;
const BOTTOM = 18;
const DAYS = 46;
/** Three reviews of a sample passage: the day, the index after it, and how slowly it then fades. */
const REVIEWS = [
  { day: 0, after: 72, halfLife: 10 },
  { day: 8, after: 86, halfLife: 20 },
  { day: 26, after: 95, halfLife: 40 },
] as const;

/** The sample index on a day: the last review's value, halving over its half-life. */
function sampleOn(day: number): number {
  const last = [...REVIEWS].reverse().find((review) => review.day <= day) ?? REVIEWS[0];
  return last.after * 2 ** (-(day - last.day) / last.halfLife);
}

/** The sample curve over the bands, with its own labels; time runs with the script. */
function SampleCurve() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const xOf = (day: number) => {
    const x = (day / DAYS) * width;
    return I18nManager.isRTL ? width - x : x;
  };
  const yOf = (value: number) => TOP + (1 - value / SCORE_MAX) * (HEIGHT - TOP - BOTTOM);
  // Each review's dip is drawn as the drop before its rise.
  const points: string[] = [];
  for (let step = 0; step <= DAYS * 4; step += 1) {
    const day = step / 4;
    const review = REVIEWS.find((item) => item.day > 0 && Math.abs(item.day - day) < 0.13);
    if (review) points.push(`${xOf(day).toFixed(1)},${yOf(sampleOn(day - 0.01)).toFixed(1)}`);
    points.push(`${xOf(day).toFixed(1)},${yOf(sampleOn(day)).toFixed(1)}`);
  }
  const zones = [
    { from: 0, to: BAND_FLOORS.review, color: bands.weak },
    { from: BAND_FLOORS.review, to: BAND_FLOORS.stable, color: bands.review },
    { from: BAND_FLOORS.stable, to: BAND_FLOORS.strong, color: bands.stable },
    { from: BAND_FLOORS.strong, to: SCORE_MAX, color: bands.strong },
  ];
  // Centred on its point, kept inside the chart; one above its point is held by its foot, and one at
  // an edge by that edge, so a larger font grows away from the curve and into the chart.
  const label = (text: string, day: number, value: number, below = false) => {
    const left = Math.max(xOf(day) - LABEL / 2, 0);
    return (
      <Text
        variant="caption"
        tone="ink2"
        style={[
          styles.label,
          left > width - LABEL ? { right: 0 } : { left },
          below ? { top: yOf(value) + 8 } : { bottom: HEIGHT - yOf(value) + 6 },
        ]}
      >
        {text}
      </Text>
    );
  };
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={[
        t('metric.curveReview'),
        t('metric.curveFades'),
        t('metric.curveSlower'),
      ].join(t('log.listSeparator'))}
      onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}
      // Laid out left to right even in Arabic: positions here are the drawing's own.
      style={[styles.chart, { height: HEIGHT }]}
    >
      {width > 0 && (
        <>
          <Svg width={width} height={HEIGHT}>
            {zones.map((zone) => (
              <Rect
                key={zone.from}
                x={0}
                y={yOf(zone.to)}
                width={width}
                height={yOf(zone.from) - yOf(zone.to)}
                fill={zone.color}
                fillOpacity={0.12}
              />
            ))}
            <Line
              x1={0}
              x2={width}
              y1={yOf(BAND_FLOORS.review)}
              y2={yOf(BAND_FLOORS.review)}
              stroke={colors.ink3}
              strokeWidth={1}
              strokeDasharray="5 5"
            />
            <Path
              d={`M${points.join('L')}`}
              stroke={colors.ink}
              strokeWidth={2}
              fill="none"
              strokeLinejoin="round"
            />
            {REVIEWS.map((review) => (
              <Circle
                key={review.day}
                cx={xOf(review.day)}
                cy={yOf(review.after)}
                r={4.5}
                fill={colors.raised}
                stroke={colors.brass}
                strokeWidth={2}
              />
            ))}
          </Svg>
          {label(t('metric.curveReview'), REVIEWS[1].day, REVIEWS[1].after)}
          {/* Under the first dip, clear of the dots and the rises. */}
          {label(t('metric.curveFades'), 4, sampleOn(REVIEWS[1].day - 0.01), true)}
          {/* Over the last stretch, in the room above the bands: under it, the curve ran through
              its words at the chart's edge. */}
          {label(t('metric.curveSlower'), 40, SCORE_MAX)}
          <Text
            variant="caption"
            tone="ink3"
            style={[
              styles.due,
              I18nManager.isRTL ? { left: 4 } : { right: 4 },
              { top: yOf(BAND_FLOORS.review) + 2 },
            ]}
          >
            {t('metric.dueLabel')}
          </Text>
        </>
      )}
    </View>
  );
}
/** A curve label's box, centred on its point; a longer label widens it. */
const LABEL = 170;

/** The bands on a scale of 0 to 100, each from its floor, and the pearl past the end. */
function Scale() {
  const { t } = useTranslation();
  const steps = [
    { band: 'weak', from: 0, to: BAND_FLOORS.review },
    { band: 'review', from: BAND_FLOORS.review, to: BAND_FLOORS.stable },
    { band: 'stable', from: BAND_FLOORS.stable, to: BAND_FLOORS.strong },
    { band: 'strong', from: BAND_FLOORS.strong, to: SCORE_MAX },
  ] as const;
  const range = (from: number, to: number) =>
    `${formatAppNumber(from)}–${formatAppNumber(to === SCORE_MAX ? to : to - 1)}`;
  return (
    <View style={styles.scale}>
      <View style={styles.bar}>
        {steps.map((step) => (
          <View
            key={step.band}
            style={[
              styles.segment,
              { flex: step.to - step.from, backgroundColor: bands[step.band] },
            ]}
          />
        ))}
        <MaterialSwatch visual="pearl" width={14} height={14} />
      </View>
      <View style={styles.legend}>
        {steps.map((step) => (
          <View key={step.band} style={styles.key}>
            <View style={[styles.dot, { backgroundColor: bands[step.band] }]} />
            <Text variant="caption" tone="ink2">
              {t(`bands.${step.band}`)}
            </Text>
            <Text variant="caption" tone="ink3">
              {range(step.from, step.to)}
            </Text>
          </View>
        ))}
        <View style={styles.key}>
          <MaterialSwatch visual="pearl" width={10} height={10} />
          <Text variant="caption" tone="ink2">
            {t('bands.pearl')}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.sm, gap: layout.section },
  gutter: { paddingHorizontal: layout.gutter },
  hero: { padding: space.lg, gap: space.md },
  chart: { direction: 'ltr' },
  label: { position: 'absolute', minWidth: LABEL, textAlign: 'center' },
  due: { position: 'absolute' },
  scale: { padding: space.lg, gap: space.md },
  bar: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  segment: { height: 10, borderRadius: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.sm },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  dot: { width: 10, height: 10, borderRadius: 3 },
});
