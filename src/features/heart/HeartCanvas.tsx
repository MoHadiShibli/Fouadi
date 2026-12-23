// The heart drawn on the GPU with Skia: 114 surah regions. A region's colour
// shows its strength band; its fill rises from the base in proportion to how
// much of the surah is memorized. The drawing is never mirrored for RTL.

import {
  Canvas,
  Group,
  LinearGradient,
  Path,
  PathOp,
  Shader,
  Skia,
  rect,
  vec,
  type SkPath,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { useTheme } from '@/ui/theme';

import { HEART_REGIONS, HEART_VIEWBOX, type Box, type ViewBox } from './geometry';
import { fillStarts } from './regionArea';
import {
  HATCH_SHADER,
  heartMaterials,
  NACRE_SHADER,
  nacreUniforms,
  type Material,
  type RegionVisual,
} from './materials';

export interface RegionState {
  readonly surahId: number;
  readonly visual: RegionVisual;
  /** Share of the surah memorized, 0–1. */
  readonly coverage: number;
}

export const REGION_PATHS: readonly SkPath[] = HEART_REGIONS.map((region) => {
  const path = Skia.Path.MakeFromSVGString(region.d);
  if (!path) throw new Error(`Invalid heart path for surah ${region.surahId}`);
  return path;
});

export const SEAMS: SkPath = (() => {
  const builder = Skia.PathBuilder.Make();
  for (const path of REGION_PATHS) builder.addPath(path);
  return builder.detach();
})();

/**
 * The whole heart, grown past its edge by half of `width` (heart units): its seams filled and
 * stroked that wide, as one path made once. Drawing it is one fill; stroking the seams again on
 * every frame of a zoom cost the phone.
 */
export function heartOutline(width: number): SkPath {
  const edge = Skia.Path.Stroke(SEAMS, { width });
  return (edge && Skia.Path.MakeFromOp(SEAMS, edge, PathOp.Union)) ?? SEAMS;
}

/** Shader child for materials that are not a plain colour. */
function MaterialFill({
  material,
  bounds,
  surahId,
}: {
  material: Material;
  bounds: Box;
  surahId: number;
}) {
  switch (material.kind) {
    case 'flat':
      return null;
    case 'gradient':
      if (material.nacre)
        return (
          <Shader
            source={NACRE_SHADER}
            uniforms={nacreUniforms(surahId, bounds, material.nacre) as never}
          />
        );
      return (
        <LinearGradient
          start={vec(bounds.x0, bounds.y0)}
          end={vec(bounds.x1, bounds.y1)}
          colors={[...material.colors]}
          positions={[...material.positions]}
        />
      );
    case 'hatch':
      return (
        <Shader
          source={HATCH_SHADER}
          uniforms={{ u_base: material.base, u_line: material.line, u_spacing: 9 }}
        />
      );
  }
}

function RegionPath({
  path,
  material,
  bounds,
  surahId,
}: {
  path: SkPath;
  material: Material;
  bounds: Box;
  surahId: number;
}) {
  return (
    <Path path={path} color={material.kind === 'flat' ? material.color : undefined}>
      <MaterialFill material={material} bounds={bounds} surahId={surahId} />
    </Path>
  );
}

/**
 * The surah whose region contains a point in heart (viewBox) units, or null for
 * the gaps between regions.
 */
export function surahAtPoint(x: number, y: number): number | null {
  for (const [index, region] of HEART_REGIONS.entries()) {
    const { x0, y0, x1, y1 } = region.bounds;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && REGION_PATHS[index]!.contains(x, y)) {
      return region.surahId;
    }
  }
  return null;
}

/** The canvas height that keeps the drawing's proportions at a width. */
export function heartHeight(width: number, viewBox: ViewBox = HEART_VIEWBOX): number {
  return Math.round((width * viewBox.height) / viewBox.width);
}

/**
 * The first run's welcome lays the heart's pearls surah by surah, from an-Nas at its foot to
 * al-Fatihah at its top, the way most memorize. They are laid at an even pace of the heart's area,
 * not one surah every so often: the foot's many small surahs are little of the heart, and the crown
 * growing on the same clock rose ahead of them.
 */
export const FILL_MS = 2400;
/** How long a pearl takes to settle into place, as a share of the fill. */
const LAYING = 180 / FILL_MS;
const FILL_STARTS = fillStarts(HEART_REGIONS, LAYING);

/** A region's pearl, laid when the fill reaches its turn: it fades in, growing a little to its place. */
function FillingRegion({
  path,
  bounds,
  surahId,
  start,
  filling,
  material,
}: {
  path: SkPath;
  bounds: Box;
  surahId: number;
  /** Where in the fill (0 to 1) this region's pearl begins to be laid. */
  start: number;
  filling: SharedValue<number>;
  material: Material;
}) {
  const { x0, y0, x1, y1 } = bounds;
  // Easing out: quick to appear, gentle to settle. Unseen before its turn, so not drawn at all.
  const laid = useDerivedValue(() => {
    const k = Math.min(1, Math.max(0, (filling.get() - start) / LAYING));
    return 1 - (1 - k) * (1 - k);
  });
  const transform = useDerivedValue(() => [{ scale: 0.9 + 0.1 * laid.get() }]);
  return (
    <Group opacity={laid} transform={transform} origin={vec((x0 + x1) / 2, (y0 + y1) / 2)}>
      <RegionPath path={path} material={material} bounds={bounds} surahId={surahId} />
    </Group>
  );
}

/**
 * Day one's drawing: every region faintly filled, the seams in the accent. It is drawn small, so
 * the seams keep a fixed width on screen rather than in drawing units, which would shrink to a hair.
 */
const OUTLINE_SEAM_PX = 1.25;

export function HeartCanvas({
  width,
  states,
  viewBox = HEART_VIEWBOX,
  outline = false,
  draw,
  filling,
}: {
  readonly width: number;
  readonly states: readonly RegionState[];
  /** The part of the heart to show; the whole heart by default. */
  readonly viewBox?: ViewBox;
  /** Draws the empty heart as an outline in brass, for the first run, instead of tiles. */
  readonly outline?: boolean;
  /** How much of the seams is drawn, 0 to 1: animate it to draw the heart in. */
  readonly draw?: SharedValue<number>;
  /**
   * The welcome's fill, from 0 to 1 (run over FILL_MS). Regions take their pearl surah by surah
   * from an-Nas up, at an even pace of the heart's area.
   */
  readonly filling?: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const vb = viewBox;
  const height = heartHeight(width, vb);
  const palette = heartMaterials(colors);
  const empty: Material = outline ? { kind: 'flat', color: `${colors.ink}14` } : palette.empty;
  const byId = useMemo(() => new Map(states.map((s) => [s.surahId, s])), [states]);

  const scale = width / vb.width;
  const matrix = useMemo(() => {
    const m = Skia.Matrix();
    m.scale(scale, scale);
    m.translate(-vb.x, -vb.y);
    return m;
  }, [scale, vb.x, vb.y]);

  return (
    <Canvas androidWarmup style={{ width, height }}>
      <Group matrix={matrix}>
        {HEART_REGIONS.map((region, index) => {
          const state = byId.get(region.surahId);
          const visual = state?.visual ?? 'empty';
          const coverage = Math.min(1, Math.max(0, state?.coverage ?? 0));
          const path = REGION_PATHS[index]!;
          const { x0, y0, x1, y1 } = region.bounds;
          return (
            <Group key={region.surahId}>
              <RegionPath
                path={path}
                material={empty}
                bounds={region.bounds}
                surahId={region.surahId}
              />
              {visual !== 'empty' && coverage > 0 && (
                <Group
                  clip={
                    coverage < 1
                      ? rect(x0, y1 - coverage * (y1 - y0), x1 - x0, coverage * (y1 - y0))
                      : undefined
                  }
                >
                  <RegionPath
                    path={path}
                    material={palette[visual]}
                    bounds={region.bounds}
                    surahId={region.surahId}
                  />
                </Group>
              )}
            </Group>
          );
        })}
        {filling &&
          HEART_REGIONS.map((region, index) => (
            <FillingRegion
              key={region.surahId}
              path={REGION_PATHS[index]!}
              bounds={region.bounds}
              surahId={region.surahId}
              start={FILL_STARTS.get(region.surahId) ?? 0}
              filling={filling}
              material={palette.pearl}
            />
          ))}
        <Path
          path={SEAMS}
          style="stroke"
          strokeWidth={outline ? OUTLINE_SEAM_PX / scale : 1.2}
          color={outline ? `${colors.brass}B3` : colors.seam}
          end={draw ?? 1}
        />
      </Group>
    </Canvas>
  );
}
