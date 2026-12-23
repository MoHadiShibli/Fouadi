// Appearance's theme choice as small pages, each in its own look: the page's ground and corner
// pattern, a hero with the wird's ring, a list with a switch, and the tab bar. Automatic shows both
// looks, split across a diagonal. Drawn from the same tokens and pattern images the pages use, so a
// preview never drifts from its look.

import {
  Canvas,
  DashPathEffect,
  Group,
  Image as SkiaImage,
  LinearGradient,
  Path,
  Rect,
  RoundedRect,
  Skia,
  vec,
  type SkImage,
} from '@shopify/react-native-skia';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, StyleSheet, View } from 'react-native';

import type { ThemeChoice } from '@/storage/preferences';
import { useLite } from '@/ui/lite';
import { useCornerImage } from '@/ui/Ornament';
import { CORNER_SIZE } from '@/ui/patternCells';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import {
  space,
  stone,
  stoneOrnament,
  wood,
  woodOrnament,
  type Ornament,
  type Palette,
} from '@/ui/tokens';

/** The preview's own units: a page this size, scaled to the room there is. */
const W = 96;
const H = 132;
/** A phone page is about this many dp wide: the corner pattern shrinks with it. */
const PAGE = 390;
const GAP = space.md;
/** The chosen preview's ring, and the room kept for it on the others. */
const FRAME = 2;
const INSET = 3;

const LOOKS = {
  wood: { colors: wood, ornament: woodOrnament },
  stone: { colors: stone, ornament: stoneOrnament },
} as const;

/** The wird's ring, partly set, its pieces running from the top against the clock. */
function Ring({ ornament, cx, cy }: { ornament: Ornament; cx: number; cy: number }) {
  const { ring } = ornament;
  const r = 9;
  const joint = 1.2;
  const piece = (2 * Math.PI * r) / ring.pieces - joint;
  const arc = (sweep: number) =>
    Skia.PathBuilder.Make()
      .addArc({ x: cx - r, y: cy - r, width: 2 * r, height: 2 * r }, -90, -sweep)
      .detach();
  const all = arc(359.9);
  const set = arc(360 * 0.7);
  const stroke = { style: 'stroke' as const, strokeWidth: 3.2 };
  return (
    <Group>
      <Path path={all} {...stroke} color={ring.empty}>
        <DashPathEffect intervals={[piece, joint]} />
      </Path>
      {ring.gradient ? (
        <Path path={set} {...stroke}>
          <LinearGradient
            start={vec(cx - r, cy - r)}
            end={vec(cx + r, cy + r)}
            colors={[...ring.fill]}
          />
          <DashPathEffect intervals={[piece, joint]} />
        </Path>
      ) : (
        // Stones set in turn: each colour every other piece.
        ring.fill.slice(0, 2).map((colour, k) => (
          <Path key={colour} path={set} {...stroke} color={colour}>
            <DashPathEffect intervals={[piece, piece + 2 * joint]} phase={k * (piece + joint)} />
          </Path>
        ))
      )}
    </Group>
  );
}

/** One look's page, drawn in the preview's units, laid out for Arabic (mirrored otherwise). */
function Page({
  colors,
  ornament,
  corner,
}: {
  colors: Palette;
  ornament: Ornament;
  corner: SkImage | null;
}) {
  const size = (CORNER_SIZE * W) / PAGE;
  const line = (x: number, y: number, width: number, color: string, height = 4) => (
    <RoundedRect x={x} y={y} width={width} height={height} r={height / 2} color={color} />
  );
  return (
    <Group>
      <Rect x={0} y={0} width={W} height={H} color={colors.ground} />
      {/* The pattern keeps its physical corner, as on the page. */}
      {corner && (
        <SkiaImage image={corner} x={W - size} y={0} width={size} height={size} fit="fill" />
      )}
      <Group transform={I18nManager.isRTL ? [] : [{ translateX: W }, { scaleX: -1 }]}>
        {line(W - 44, 12, 36, colors.ink, 6)}
        <RoundedRect x={6} y={28} width={W - 12} height={40} r={8} color={colors.raised} />
        <Ring ornament={ornament} cx={W - 24} cy={48} />
        {line(18, 41, 40, colors.ink, 5)}
        {line(30, 51, 28, colors.ink3)}
        <RoundedRect x={6} y={76} width={W - 12} height={36} r={8} color={colors.surface} />
        {line(W - 50, 85, 38, colors.ink2)}
        <Rect x={12} y={94} width={W - 24} height={0.6} color={colors.ink} opacity={0.14} />
        {line(W - 42, 102, 30, colors.ink2)}
        {line(12, 100, 14, colors.brass, 7)}
        <Rect x={0} y={H - 16} width={W} height={16} color={colors.sunken} />
        {line(W - 22, H - 9, 12, colors.brass, 3)}
      </Group>
    </Group>
  );
}

/** The theme choice: Automatic, Mosaic (Wood) and Marble (Stone), each as a page in its look. */
export function LookPreviews({
  value,
  onChange,
}: {
  value: ThemeChoice;
  onChange: (next: ThemeChoice) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const lite = useLite();
  const door = useCornerImage(woodOrnament.corner);
  const field = useCornerImage(stoneOrnament.corner);
  const corners = { wood: lite ? null : door, stone: lite ? null : field };
  const [room, setRoom] = useState(0);
  // Three across, each with its frame's room.
  const width = Math.max(0, (room - 2 * GAP) / 3 - 2 * (FRAME + INSET));
  const scale = width / W;
  const height = H * scale;
  // Automatic: Mosaic above the diagonal, its corner pattern showing; Marble below it.
  const diagonal = Skia.PathBuilder.Make().moveTo(0, 0).lineTo(W, H).lineTo(0, H).close().detach();
  const page = (look: 'wood' | 'stone') => (
    <Page colors={LOOKS[look].colors} ornament={LOOKS[look].ornament} corner={corners[look]} />
  );
  const choices: readonly ThemeChoice[] = ['system', 'wood', 'stone'];
  return (
    <View
      style={styles.row}
      onLayout={(event) => setRoom(event.nativeEvent.layout.width)}
      accessibilityRole="radiogroup"
    >
      {width > 0 &&
        choices.map((choice) => {
          const chosen = choice === value;
          const label = t(`settings.themes.${choice}`);
          return (
            <Tap
              key={choice}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen }}
              accessibilityLabel={label}
              tick
              onPress={() => onChange(choice)}
              style={styles.choice}
            >
              <View style={[styles.frame, { borderColor: chosen ? colors.brass : 'transparent' }]}>
                <View style={[styles.page, { width, height }]}>
                  <Canvas style={StyleSheet.absoluteFill}>
                    <Group transform={[{ scale }]}>
                      {choice === 'system' ? (
                        <>
                          {page('wood')}
                          <Group clip={diagonal}>{page('stone')}</Group>
                        </>
                      ) : (
                        page(choice)
                      )}
                    </Group>
                  </Canvas>
                </View>
              </View>
              <Text variant="label" tone={chosen ? 'ink' : 'ink2'}>
                {label}
              </Text>
            </Tap>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: GAP, paddingTop: space.sm },
  choice: { alignItems: 'center', gap: space.xs },
  frame: { borderWidth: FRAME, borderRadius: 10 + INSET + FRAME, padding: INSET },
  page: { borderRadius: 10, overflow: 'hidden' },
});
