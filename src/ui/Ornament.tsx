// The looks' ornament (docs/decisions.md#looks, docs/patterns.md). A page shows its look's pattern,
// very large, in its top-right corner, fading away (Wood: the door; Stone: the twelve-fold field).
// Elsewhere the pattern shows as faint lines, each place on its own lattice and fading from its own
// point: a hero from its bottom-left corner, a sheet from its top corner, the tab bar round the
// chosen tab. An empty page's lines line up with the corner. Both are built by
// scripts/patterns/build.py. No borders. Content scrolling under the header fades into the page
// instead of being cut (PageFade): the band re-paints the page, corner and all, from the same
// image, so it matches to the pixel.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Canvas,
  Image as SkiaImage,
  LinearGradient,
  Mask,
  Rect,
  useImage,
  vec,
} from '@shopify/react-native-skia';
import {
  I18nManager,
  StyleSheet,
  View,
  useWindowDimensions,
  type HostInstance,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Mask as SvgMask,
  Path,
  RadialGradient,
  Rect as SvgRect,
  Stop,
} from 'react-native-svg';

import { useLite } from './lite';
import { CORNER_SIZE, type PatternName } from './patternCells';
import {
  heroLattice,
  latticeOrigin,
  linesPath,
  sheetLattice,
  tabLattice,
  type Lattice,
} from './patternLines';
import { useTheme } from './theme';

const CORNERS: Record<PatternName, number> = {
  door: require('../../assets/patterns/corner-door.webp'),
  field: require('../../assets/patterns/corner-field.webp'),
};

/** A pattern's corner image, whichever look is in use (Appearance's previews show both). */
export function useCornerImage(name: PatternName) {
  return useImage(CORNERS[name]);
}

function useCorner() {
  const { ornament } = useTheme();
  return useCornerImage(ornament.corner);
}

/** The page's pattern, seen in its top-right corner and fading away; it stays put as the page scrolls. */
export function PageCorner() {
  const image = useCorner();
  if (useLite()) return null;
  return (
    <View pointerEvents="none" style={styles.corner}>
      <Canvas style={styles.cornerImage}>
        {image && (
          <SkiaImage
            image={image}
            x={0}
            y={0}
            width={CORNER_SIZE}
            height={CORNER_SIZE}
            fit="fill"
          />
        )}
      </Canvas>
    </View>
  );
}

/** How far content fades as it goes under the header (not cut sharply). */
const FADE_BAND = 32;

/**
 * Lies over the top of a page's scrolling content, `top` dp below the screen's top: the page itself
 * (its ground and its corner), solid at the top and gone at the bottom, so content passing under
 * the header fades away. Unseen until the content has scrolled (`scrolled`, dp): at rest nothing is
 * faded.
 */
export function PageFade({
  top,
  scrolled,
  offset = 0,
}: {
  top: number;
  scrolled: SharedValue<number>;
  /** Where its parent's top lies below the screen's, when that is not the screen itself. */
  offset?: number;
}) {
  const { colors } = useTheme();
  const image = useCorner();
  const { width } = useWindowDimensions();
  const shown = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, scrolled.get() / FADE_BAND)),
  }));
  if (useLite()) {
    // No corner to re-paint: the ground alone, fading.
    const ground = `linear-gradient(180deg, ${colors.ground} 0%, ${colors.ground}00 100%)`;
    return (
      <Animated.View
        pointerEvents="none"
        style={[styles.fade, { top, backgroundImage: ground }, shown]}
      />
    );
  }
  return (
    <Animated.View pointerEvents="none" style={[styles.fade, { top }, shown]}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Mask
          mode="alpha"
          mask={
            <Rect x={0} y={0} width={width} height={FADE_BAND}>
              <LinearGradient
                start={vec(0, 0)}
                end={vec(0, FADE_BAND)}
                colors={['rgba(0, 0, 0, 1)', 'rgba(0, 0, 0, 0)']}
              />
            </Rect>
          }
        >
          <Rect x={0} y={0} width={width} height={FADE_BAND} color={colors.ground} />
          {image && (
            <SkiaImage
              image={image}
              x={width - CORNER_SIZE}
              y={-(offset + top)}
              width={CORNER_SIZE}
              height={CORNER_SIZE}
              fit="fill"
            />
          )}
        </Mask>
      </Canvas>
    </Animated.View>
  );
}

/**
 * The page itself (its ground, and its corner where it reaches), behind a view pinned `top` dp
 * below the screen's top: what a sticky header shows, so it reads as part of the page, not a band
 * across it (History's pinned dates).
 */
export function PageBackdrop({ top }: { top: number }) {
  const { colors } = useTheme();
  const image = useCorner();
  const { width } = useWindowDimensions();
  const lite = useLite();
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.ground }]}
    >
      {!lite && image && (
        <Canvas style={StyleSheet.absoluteFill}>
          <SkiaImage
            image={image}
            x={width - CORNER_SIZE}
            y={-top}
            width={CORNER_SIZE}
            height={CORNER_SIZE}
            fit="fill"
          />
        </Canvas>
      )}
    </View>
  );
}

/** Where faint lines are strongest, and how far away they are gone, in the box's own dp. */
interface Fade {
  readonly x: number;
  readonly y: number;
  readonly reach: number;
}

// The fade: strength × (1 − distance / reach)^1.1.
const FADE = [0, 0.25, 0.5, 0.75, 1].map((t) => [t, (1 - t) ** 1.1] as const);
const LINE_WIDTH = 0.46; // 1.3 px at density 450

/** The lines themselves, over a box of the given size. */
function LinesSvg({
  width,
  height,
  d,
  fade,
  strength,
  softTop = 0,
}: {
  width: number;
  height: number;
  d: string;
  fade: Fade;
  strength: number;
  /** Lines fade in over this many dp from the box's top, so they never stop at a hard edge. */
  softTop?: number;
}) {
  const { ornament } = useTheme();
  const { colour, opacity } = ornament.heroLines;
  return (
    <Svg width={width} height={height}>
      <Defs>
        {softTop > 0 && (
          <SvgLinearGradient
            id="softTop"
            x1="0"
            y1="0"
            x2="0"
            y2={softTop}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset={0} stopColor="#fff" stopOpacity={0} />
            <Stop offset={1} stopColor="#fff" stopOpacity={1} />
          </SvgLinearGradient>
        )}
        {softTop > 0 && (
          <SvgMask id="soft" maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
            <SvgRect x={0} y={0} width={width} height={height} fill="url(#softTop)" />
          </SvgMask>
        )}
        <RadialGradient
          id="fade"
          cx={fade.x}
          cy={fade.y}
          r={fade.reach}
          gradientUnits="userSpaceOnUse"
        >
          {FADE.map(([offset, share]) => (
            <Stop
              key={offset}
              offset={offset}
              stopColor={colour}
              stopOpacity={Math.min(1, opacity * strength * share)}
            />
          ))}
        </RadialGradient>
      </Defs>
      <Path
        d={d}
        fill="none"
        stroke="url(#fade)"
        strokeWidth={LINE_WIDTH}
        mask={softTop > 0 ? 'url(#soft)' : undefined}
      />
    </Svg>
  );
}

/** Faint lines on a lattice of their own, over the view they fill. */
function OwnLines({
  lattice,
  fade,
  strength = 1,
}: {
  lattice: (name: PatternName, width: number, height: number) => Lattice;
  fade: (width: number, height: number) => Fade;
  strength?: number;
}) {
  const { ornament } = useTheme();
  const lite = useLite();
  const name = ornament.heroLines.pattern;
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((current) =>
      current.width === width && current.height === height ? current : { width, height },
    );
  };
  const d = useMemo(() => {
    const { unit, origin } = lattice(name, size.width, size.height);
    return linesPath(name, size.width, size.height, origin, unit);
  }, [lattice, name, size]);
  if (lite) return null;
  return (
    <View onLayout={onLayout} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {d !== '' && (
        <LinesSvg
          width={size.width}
          height={size.height}
          d={d}
          fade={fade(size.width, size.height)}
          strength={strength}
        />
      )}
    </View>
  );
}

const fromBottomLeft = (width: number, height: number): Fade => ({
  x: 0,
  y: height,
  reach: 0.95 * Math.hypot(width, height),
});

/** A hero's lines, fading out from its bottom-left corner. */
export function HeroLines() {
  return <OwnLines lattice={heroLattice} fade={fromBottomLeft} />;
}

const sheet = (name: PatternName, width: number) => sheetLattice(name, width);
const fromTopRight = (width: number): Fade => ({ x: width, y: 0, reach: 1.05 * width });

/** A sheet's lines, fading out from its top-right corner. Put it first in the sheet. */
export function SheetLines() {
  return <OwnLines lattice={sheet} fade={fromTopRight} />;
}

/** The lines glowing round the chosen tab, tab `index` of `count` in reading order. */
export function TabLines({ index, count }: { index: number; count: number }) {
  const centre = useCallback(
    (width: number) => {
      const x = ((index + 0.5) * width) / count;
      return I18nManager.isRTL ? width - x : x;
    },
    [index, count],
  );
  const lattice = useCallback(
    (_: PatternName, width: number) => tabLattice(centre(width)),
    [centre],
  );
  const fade = useCallback(
    (width: number): Fade => ({ x: centre(width), y: 0, reach: 140 }),
    [centre],
  );
  return <OwnLines lattice={lattice} fade={fade} strength={1.4} />;
}

// Content arrives with a short rise (motion.enter): an empty page's lines are placed once it has
// settled, then fade in.
const SETTLE = 700;

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const same = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < 0.5 &&
  Math.abs(a.y - b.y) < 0.5 &&
  Math.abs(a.width - b.width) < 0.5 &&
  Math.abs(a.height - b.height) < 0.5;

/** Room above an empty page's words, where the pattern's lines glow. */
export const EMPTY_GLOW = 112;
/** How far an empty page's lines reach from the middle of its art, every way. */
export const EMPTY_REACH = 180;

/**
 * An empty page's lines, glowing from the middle of the box they fill (ui/Blocks EmptyState) and
 * lined up with the page's corner: they find their own place on the screen.
 */
export function EmptyLines() {
  const { ornament } = useTheme();
  const lite = useLite();
  const name = ornament.heroLines.pattern;
  const { width: page, height: screen } = useWindowDimensions();
  const ref = useRef<HostInstance>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [settled, setSettled] = useState(false);
  const measure = useCallback(() => {
    ref.current?.measureInWindow((x, y, width, height) => {
      const next = { x, y, width, height };
      setBox((current) => (current && same(current, next) ? current : next));
    });
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      measure();
      setSettled(true);
    }, SETTLE);
    return () => clearTimeout(timer);
  }, [measure]);
  const d = useMemo(
    () =>
      box ? linesPath(name, box.width, box.height, latticeOrigin(name, page, box.x, box.y)) : '',
    [box, name, page],
  );
  if (lite) return null;
  return (
    <View ref={ref} onLayout={measure} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {settled && box && d !== '' && (
        <Animated.View entering={FadeIn.duration(500)} style={StyleSheet.absoluteFill}>
          <LinesSvg
            width={box.width}
            height={box.height}
            d={d}
            // A circle about the screen's middle, wide enough to meet the page's corner pattern
            // above, which its lines line up with.
            fade={{
              x: box.width / 2,
              y: screen / 2 - box.y,
              reach: Math.min(EMPTY_REACH, page / 2 - 16),
            }}
            softTop={60}
            strength={1.6}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Physical corners whatever the reading direction: the pattern is not text.
  corner: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    direction: 'ltr',
    alignItems: 'flex-end',
  },
  cornerImage: { width: CORNER_SIZE, height: CORNER_SIZE },
  fade: { position: 'absolute', left: 0, right: 0, height: FADE_BAND },
});
