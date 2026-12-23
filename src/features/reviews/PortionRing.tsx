// Today's wird as a ring of inlaid pieces, as many as the look's pattern has points (Wood ten,
// Stone twelve), the amount done large in its centre. Pieces are set one after another when the
// screen opens and after each log, running with the reading direction (anticlockwise in Arabic). It
// sits in Home's hero.

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { appNumberStyle } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import type { PortionUnit } from '@/storage/preferences';
import { readingSign, useMotionValue } from '@/ui/motion';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { mixColor, space } from '@/ui/tokens';

import { portionLabel, portionLeftLabel } from './labels';
import { piecesDone, piecesForMemorization } from './ringPieces';
import { amountIn } from './wird';

export const SIZE = 112;
const STROKE = 9;
/** A margin round the ring, inside its size. */
const RIM = 7;
const R = (SIZE - STROKE) / 2 - RIM;
/** Half the joint between two pieces, in degrees. */
const JOINT = 1.6;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Piece `k` of `count`: a ring sector, clockwise from the right (the Svg turns it to start at the top). */
export function piecePath(k: number, count: number): string {
  const at = (r: number, degrees: number) => {
    const a = (degrees * Math.PI) / 180;
    return `${(SIZE / 2 + r * Math.cos(a)).toFixed(2)},${(SIZE / 2 + r * Math.sin(a)).toFixed(2)}`;
  };
  const from = (360 * k) / count + JOINT;
  const to = (360 * (k + 1)) / count - JOINT;
  const outer = R + STROKE / 2;
  const inner = R - STROKE / 2;
  return `M${at(outer, from)}A${outer},${outer} 0 0,1 ${at(outer, to)}L${at(inner, to)}A${inner},${inner} 0 0,0 ${at(inner, from)}Z`;
}

/** A set piece over its empty place, shown as the ring's count passes it. */
function SetPiece({
  k,
  d,
  fill,
  shown,
}: {
  k: number;
  d: string;
  fill: string;
  shown: SharedValue<number>;
}) {
  const props = useAnimatedProps(() => ({
    fillOpacity: Math.min(1, Math.max(0, shown.get() - k)),
  }));
  return <AnimatedPath d={d} fill={fill} animatedProps={props} />;
}

/** A shell's two gradients, catching the light two ways (`${id}0`, `${id}1`), inside a Defs. */
function shellGradients(id: string, fill: readonly string[]) {
  return [
    ['0', '0', '1', '1'],
    ['1', '0', '0', '1'],
  ].map(([x1, y1, x2, y2], index) => (
    <LinearGradient key={`${id}${index}`} id={`${id}${index}`} x1={x1} y1={y1} x2={x2} y2={y2}>
      {fill.map((colour, stop) => (
        <Stop key={stop} offset={stop / (fill.length - 1)} stopColor={colour} />
      ))}
    </LinearGradient>
  ));
}

/** The pearl gradients the Wood look's pieces are cut from. */
function PearlDefs({ fill }: { fill: readonly string[] }) {
  return <Defs>{shellGradients('pearl', fill)}</Defs>;
}

interface Part {
  readonly done: number;
  readonly budget: number;
  readonly unit: PortionUnit;
}

/**
 * Today's wird with new memorization and review apart, still one ring: its pieces shared by the two
 * amounts, new memorization's first and cut from a second material of the look's kind (Wood:
 * abalone, a second mother-of-pearl; Stone: jasper, review then all black), each part filling on
 * its own; in the centre what is done of the whole day, in review's unit; beside it, the two parts
 * in words.
 */
export function SplitRing({ memorize, review }: { memorize: Part | null; review: Part }) {
  const { t } = useTranslation();
  const { ornament, name } = useTheme();
  const { ring } = ornament;
  const unit = review.unit;
  const asReview = (part: Part, amount: number) => amountIn({ unit: part.unit, amount }, unit);
  const memorizeBudget = memorize ? asReview(memorize, memorize.budget) : 0;
  const memorizeDone = memorize ? asReview(memorize, Math.min(memorize.done, memorize.budget)) : 0;
  const own = piecesForMemorization(memorizeBudget, review.budget, ring.pieces);
  const shareOf = (part: Part) => (part.budget > 0 ? part.done / part.budget : 0);
  const memorizeShown = useMotionValue(memorize ? piecesDone(shareOf(memorize), own) : 0, {
    from: 0,
  });
  const reviewShown = useMotionValue(piecesDone(shareOf(review), ring.pieces - own), { from: 0 });
  const pieces = useMemo(
    () => Array.from({ length: ring.pieces }, (_, k) => piecePath(k, ring.pieces)),
    [ring.pieces],
  );
  // Wood's two pearls catch the light; Stone sets one stone for each part.
  const fillOf = (k: number) =>
    ring.gradient
      ? `url(#${k < own ? 'abalone' : 'pearl'}${k % 2})`
      : k < own
        ? ring.memorize[0]!
        : ring.fill[0]!;
  // Each part's empty places in a dim tint of its own, so the two parts show apart before anything
  // is set.
  const emptyOf = (k: number) =>
    k < own ? mixColor(ring.empty, ring.memorize[0]!, 0.1) : ring.empty;
  const done = memorizeDone + Math.min(review.done, review.budget);
  const budget = memorizeBudget + review.budget;
  const parts = [
    ...(memorize
      ? [
          {
            key: 'memorize',
            part: memorize,
            swatch: ring.memorize[Math.min(1, ring.memorize.length - 1)]!,
          },
        ]
      : []),
    {
      key: 'review',
      part: review,
      swatch: ring.gradient ? (ring.fill[1] ?? ring.fill[0]!) : ring.fill[0]!,
    },
  ];

  return (
    <View style={styles.row}>
      <View
        style={styles.ring}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`${t('reviews.portion')}: ${portionLabel(budget, unit)}`}
      >
        <Svg
          width={SIZE}
          height={SIZE}
          style={{ transform: [{ rotate: '-90deg' }, { scaleY: readingSign() }] }}
        >
          <Defs>
            {ring.gradient && shellGradients('pearl', ring.fill)}
            {ring.gradient && shellGradients('abalone', ring.memorize)}
          </Defs>
          {pieces.map((d, k) => (
            <Path
              key={`${name}-empty-${k}`}
              d={d}
              fill={emptyOf(k)}
              stroke={ring.joint}
              strokeOpacity={0.6}
              strokeWidth={0.5}
            />
          ))}
          {pieces.map((d, k) => (
            <SetPiece
              key={`${name}-set-${k}`}
              k={k < own ? k : k - own}
              d={d}
              fill={fillOf(k)}
              shown={k < own ? memorizeShown : reviewShown}
            />
          ))}
        </Svg>
        <View style={styles.centre}>
          <Text variant="numeral" style={styles.number}>
            {formatNumber(Math.round(done * 10) / 10, appNumberStyle(), 1)}
          </Text>
          <Text variant="caption" tone="ink3" style={styles.of}>
            {t('reviews.ofBudget', { budget: formatNumber(budget, appNumberStyle(), 1) })}
          </Text>
        </View>
      </View>
      <View style={styles.parts}>
        {parts.map(({ key, part, swatch }) => {
          const left = Math.max(0, part.budget - part.done);
          return (
            <View
              key={key}
              style={styles.part}
              accessible
              accessibilityLabel={[
                t(key === 'memorize' ? 'reviews.memorizePart' : 'reviews.reviewPart'),
                portionLabel(part.budget, part.unit),
                portionLeftLabel(left, part.unit),
              ].join(t('log.listSeparator'))}
            >
              <View style={styles.partHead}>
                <View style={[styles.swatch, { backgroundColor: swatch }]} />
                <Text variant="label" tone="ink3">
                  {t(key === 'memorize' ? 'reviews.memorizePart' : 'reviews.reviewPart')}
                </Text>
              </View>
              {/* Smaller than a single ring's amount: two stand side by side here. */}
              <Text variant="surah">{portionLabel(part.budget, part.unit)}</Text>
              <Text variant="caption" tone={left < 0.05 ? 'brass' : 'ink2'}>
                {portionLeftLabel(left, part.unit)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function PortionRing({
  done,
  budget,
  unit,
  label,
}: {
  done: number;
  budget: number;
  unit: PortionUnit;
  /** What this ring counts: today's wird, or its new memorization or review part. */
  label: string;
}) {
  const { t } = useTranslation();
  const { ornament, name } = useTheme();
  const { ring } = ornament;
  const share = budget > 0 ? Math.min(1, done / budget) : 0;
  const shown = useMotionValue(piecesDone(share, ring.pieces), { from: 0 });
  const pieces = useMemo(
    () => Array.from({ length: ring.pieces }, (_, k) => piecePath(k, ring.pieces)),
    [ring.pieces],
  );
  // Wood's pearl catches the light two ways, piece by piece; Stone sets black and jasper in turn.
  const fillOf = (k: number) =>
    ring.gradient ? `url(#pearl${k % 2})` : ring.fill[k % ring.fill.length]!;
  const left = Math.max(0, budget - done);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={[label, portionLabel(budget, unit), portionLeftLabel(left, unit)].join(
        t('log.listSeparator'),
      )}
      style={styles.row}
    >
      <View style={styles.ring}>
        <Svg
          width={SIZE}
          height={SIZE}
          // Starts at the top and runs with the reading direction.
          style={{ transform: [{ rotate: '-90deg' }, { scaleY: readingSign() }] }}
        >
          {ring.gradient && <PearlDefs fill={ring.fill} />}
          {pieces.map((d, k) => (
            <Path
              key={`${name}-empty-${k}`}
              d={d}
              fill={ring.empty}
              stroke={ring.joint}
              strokeOpacity={0.6}
              strokeWidth={0.5}
            />
          ))}
          {pieces.map((d, k) => (
            <SetPiece key={`${name}-set-${k}`} k={k} d={d} fill={fillOf(k)} shown={shown} />
          ))}
        </Svg>
        <View style={styles.centre}>
          <Text variant="numeral" style={styles.number}>
            {formatNumber(Math.round(done * 10) / 10, appNumberStyle(), 1)}
          </Text>
          <Text variant="caption" tone="ink3" style={styles.of}>
            {t('reviews.ofBudget', { budget: formatNumber(budget, appNumberStyle(), 1) })}
          </Text>
        </View>
      </View>
      <View style={styles.words}>
        <Text variant="label" tone="ink3">
          {label}
        </Text>
        <Text variant="title">{portionLabel(budget, unit)}</Text>
        <Text variant="caption" tone={left < 0.05 ? 'brass' : 'ink2'}>
          {portionLeftLabel(left, unit)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  ring: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  centre: { position: 'absolute', alignItems: 'center' },
  number: { textAlign: 'center', fontSize: 34, lineHeight: 42 },
  of: { marginTop: -4 },
  words: { flex: 1, gap: 2 },
  parts: { flex: 1, gap: space.md },
  part: { gap: 0 },
  partHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  swatch: { width: 10, height: 10, borderRadius: 3 },
});
