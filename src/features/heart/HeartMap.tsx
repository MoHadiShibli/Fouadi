// The heart itself: 114 regions in their materials with every surah's name set inside its own
// region, drawn by Skia as one recorded picture under a camera. Pinch to zoom about the fingers,
// drag to move once zoomed, and a zone (tapped on the whole heart, or chosen below) comes closer
// with a spring while the others are veiled. The camera runs on the UI thread, so the map follows
// the fingers at the display's frame rate.
// The drawing is never mirrored for RTL; only the names' words read with the script.

import {
  Atlas,
  Canvas,
  FilterMode,
  Group,
  Image,
  ImageShader,
  LinearGradient,
  Mask,
  MipmapMode,
  Path,
  Picture,
  Rect,
  Shader,
  Skia,
  useRSXformBuffer,
  vec,
  type SkImage,
  type SkRSXform,
} from '@shopify/react-native-skia';
import { useFocusEffect, useIsFocused, useNavigationContainerRef } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  useExclusiveGestures,
  useLongPressGesture,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import {
  cancelAnimation,
  useAnimatedReaction,
  useDerivedValue,
  Easing,
  ReduceMotion,
  useSharedValue,
  withDecay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { appLanguage } from '@/i18n';
import { usePreferences } from '@/state/preferencesStore';
import { loadCrownSeen, saveCrownSeen } from '@/storage/device';
import { useLite } from '@/ui/lite';
import { ease, spring } from '@/ui/motion';
import { SHEET_ROUTES } from '@/ui/sheets';
import { useTheme } from '@/ui/theme';
import { bands } from '@/ui/tokens';

import labelData from '../../../assets/heart/labels.json';
import {
  clampCamera,
  focusOn,
  overview,
  overviewScale,
  pinching,
  settleAt,
  toHeart,
  zoomAbout,
  type Camera,
  type Size,
} from './camera';
import { HEART_REGIONS, HEART_VIEWBOX, zoneOfSurah, type Box, type Zone } from './geometry';
import { heartOutline, REGION_PATHS, SEAMS, surahAtPoint, type RegionState } from './HeartCanvas';
import { measureNames, useHeartFont } from './heartText';
import type { SurahRow } from './heartData';
import { layoutNames, type RegionFits } from './labelLayout';
import { memorizedShare } from './heartData';
import { CROWN_FRAME, CROWN_ROOM, CROWN_VIEWBOX, crown, crownCounts } from './crown';
import { useCrownImage } from './crownImage';
import { HeartShade } from './HeartShade';
import { FLOWERS } from './flowers';
import { heartSnapshot } from './heartSnapshot';
import { heartMaterials, SHEEN_SHADER } from './materials';
import { buildNameAtlas, type NameAtlas } from './nameAtlas';
import { nameInks, recordScene } from './scene';
import { SEAM_FIELD, SEAM_SAMPLING, SEAM_SHADER, useSeamField } from './seamField';

const LABEL_REGIONS = labelData.regions as RegionFits[];
const NAMES_LAID = new Map<
  string,
  { metrics: ReturnType<typeof measureNames>; names: ReturnType<typeof layoutNames> }
>();
/** Seams stay this wide on screen at every zoom. */
const SEAM_PX = 1.1;
/** The crown's grow-in: all of it within about a second, each piece a third of one; then the new. */
const GROW_ALL_MS = 900;
const GROW_PIECE_MS = 360;
const GROW_NEW_MS = 800;
const GROW_NEW_STAGGER_MS = 220;
const EMPTY_MOTION: number[] = new Array<number>(CROWN_ROOM * 8)
  .fill(0)
  .map((_, i) => (i % 8 === 7 ? 1 : 0));
const JASMINE_SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear } as const;
/** The names' image, smoothed when drawn smaller than set (the whole heart) or larger (zoomed). */
const NAME_SAMPLING = JASMINE_SAMPLING;
/** Behind the heart, in the ground's colour, so none of the crown shows between the surahs. */
const BACKING = heartOutline(5);
/** The largest the still heart's image may be, a side, in pixels. */
const SNAPSHOT_MAX_PX = 4096;
/** How long the heart stays still before its image is made, in ms. */
const SNAPSHOT_SETTLE_MS = 250;
/** The names set as one image, per language: the same on every heart. */
const NAME_ATLASES = new Map<string, NameAtlas | null>();

/**
 * A crown piece's transform as it grows in from its stem's end, easing out: `motion` holds 8
 * numbers a slot (its transform, its stem's end, when it starts and how long it takes, in ms).
 */
function growIn(val: SkRSXform, index: number, motion: readonly number[], clock: number) {
  'worklet';
  const at = index * 8;
  const progress = Math.min(1, Math.max(0, (clock - motion[at + 6]!) / motion[at + 7]!));
  const k = progress >= 1 ? 1 : 1 - Math.pow(1 - progress, 3);
  const x = motion[at + 4]!;
  const y = motion[at + 5]!;
  val.set(
    motion[at]! * k,
    motion[at + 1]! * k,
    x + (motion[at + 2]! - x) * k,
    y + (motion[at + 3]! - y) * k,
  );
}

/**
 * Whether heart point (x, y) lies on one of the crown's pieces as drawn in full: within its
 * sprite's rectangle, carried back through its transform (scale·cos, scale·sin, translation).
 */
function onCrownPiece(
  ornament: { motion: readonly number[]; sprites: readonly { width: number; height: number }[] },
  x: number,
  y: number,
): boolean {
  return ornament.sprites.some((sprite, slot) => {
    const at = slot * 8;
    const scos = ornament.motion[at]!;
    const ssin = ornament.motion[at + 1]!;
    const size = scos * scos + ssin * ssin;
    if (size === 0) return false;
    const dx = x - ornament.motion[at + 2]!;
    const dy = y - ornament.motion[at + 3]!;
    const u = (dx * scos + dy * ssin) / size;
    const v = (dy * scos - dx * ssin) / size;
    return u >= 0 && v >= 0 && u <= sprite.width && v <= sprite.height;
  });
}

/** The light's one pass over the pearls and the crown. */
const SWEEP_MS = 1600;
/** How strongly the passing light shows on the flowers, against the pearls' full sheen. */
const FLOWER_LIGHT = 0.6;
/** How far the heart fades at the map's top and bottom once zoomed, as ui/EdgeFade's band. */
const FADE_PX = 32;
/** Zoomed in further than this (× overview) counts as zoomed: taps open surahs, drags pan. */
const ZOOMED = 1.08;

/** Each zone's box: the union of its regions. */
const ZONE_BOXES: Record<Zone, Box> = HEART_REGIONS.reduce(
  (boxes, region) => {
    const zone = region.zone as Zone;
    const box = boxes[zone];
    boxes[zone] = box
      ? {
          x0: Math.min(box.x0, region.bounds.x0),
          y0: Math.min(box.y0, region.bounds.y0),
          x1: Math.max(box.x1, region.bounds.x1),
          y1: Math.max(box.y1, region.bounds.y1),
        }
      : region.bounds;
    return boxes;
  },
  {} as Record<Zone, Box>,
);

export interface HeartMapProps {
  readonly rows: readonly SurahRow[];
  readonly size: Size;
  /** The zone the camera is on, or null for the whole heart. */
  readonly focus: Zone | null;
  readonly onFocus: (zone: Zone | null) => void;
  /** A tap on a surah once zoomed (or always, when `tapZooms` is off). */
  readonly onSurah: (surahId: number) => void;
  /** Pressing and holding a surah, if anything. */
  readonly onHold?: (surahId: number) => void;
  /** Pressing and holding the crown's flowers, if anything (to choose another). */
  readonly onCrown?: () => void;
  /** On the whole heart, a tap brings that surah's zone closer instead of opening it. */
  readonly tapZooms?: boolean;
  /** Told when the map goes from whole to zoomed and back. */
  readonly onZoomed?: (zoomed: boolean) => void;
  /** Changing it sends the camera back to the focused zone, or the whole heart. */
  readonly reset?: number;
}

export function HeartMap({
  rows,
  size,
  focus,
  onFocus,
  onSurah,
  onHold,
  onCrown,
  tapZooms = true,
  onZoomed,
  reset = 0,
}: HeartMapProps) {
  const { colors, scheme } = useTheme();
  const language = appLanguage();
  const fonts = useHeartFont();

  // The names' sizes and places are the same on every heart: worked out once per language, not on
  // each heart opened (the Declare page opens one every time).
  const laid = useMemo(() => {
    if (!fonts) return null;
    let found = NAMES_LAID.get(language);
    if (!found) {
      const measured = measureNames(fonts, language);
      found = { metrics: measured, names: layoutNames(LABEL_REGIONS, measured) };
      NAMES_LAID.set(language, found);
    }
    return found;
  }, [fonts, language]);
  const metrics = laid?.metrics ?? null;
  const names = useMemo(() => laid?.names ?? [], [laid]);
  const lite = useLite();
  const { heartStyle } = usePreferences();
  // Wearing the jasmine, the heart is framed with room above it for the crown.
  const flower = heartStyle === 'plain' ? null : FLOWERS[heartStyle];
  const VB = flower ? CROWN_VIEWBOX : HEART_VIEWBOX;
  // VB places the heart; what is drawn reaches past it.
  const DRAWN = flower ? CROWN_FRAME : HEART_VIEWBOX;
  // What the heart shows, kept the same object while nothing on it changes: the rows are worked
  // out again every minute, and each new object re-recorded the whole drawing, names and all.
  const signature = rows.map((row) => `${row.visual}${Math.round(row.coverage * 1000)}`).join(' ');
  const { states, share } = useMemo(
    () => ({
      states: rows.map((row) => ({
        surahId: row.surahId,
        visual: row.visual,
        coverage: row.coverage,
      })) as RegionState[],
      share: memorizedShare(rows),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature],
  );
  // The tiles as one recorded picture; the names over them from one image (nameAtlas), drawn once
  // per language: set as text in the picture, every name was shaped and drawn again at each step of
  // a zoom.
  const inks = {
    states,
    scheme,
    materials: heartMaterials(colors),
    names,
    focus,
    ground: colors.ground,
    inkDark: bands.ink,
    inkLight: colors.ink,
    inkMuted: colors.ink3,
    inkSoft: colors.ink2,
  };
  const picture = useMemo(
    () => recordScene({ ...inks, fonts: null, names: [], metrics: new Map(), language }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [states, scheme, focus, colors, language],
  );
  const atlas = useMemo(() => {
    if (!fonts || !metrics || names.length === 0) return null;
    if (!NAME_ATLASES.has(language)) {
      NAME_ATLASES.set(language, buildNameAtlas(fonts, names, metrics, language));
    }
    return NAME_ATLASES.get(language) ?? null;
  }, [fonts, metrics, names, language]);
  // Each name's outline first (only where a region is partly filled), then its letters, each
  // tinted its own colour.
  const nameColors = useMemo(() => {
    const each = nameInks(inks);
    return [
      ...each.map(({ outline }) => Skia.Color(outline ?? 'transparent')),
      ...each.map(({ ink }) => Skia.Color(ink)),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [states, scheme, focus, colors, names]);
  const nameSprites = useMemo(() => (atlas ? [...atlas.halos, ...atlas.fills] : []), [atlas]);
  const namePlaces = useMemo(
    () => (atlas ? [...atlas.transforms, ...atlas.transforms] : []),
    [atlas],
  );

  // The pearls, for the light that passes over them once when the heart appears, and again when
  // one more surah earns its pearl (docs/decisions.md#motion: "pearl catches the light once").
  const pearls = useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    let count = 0;
    HEART_REGIONS.forEach((region, index) => {
      if (states.find((state) => state.surahId === region.surahId)?.visual !== 'pearl') return;
      builder.addPath(REGION_PATHS[index]!);
      count += 1;
    });
    return { path: builder.detach(), count };
  }, [states]);
  // The crown for what is held: it blooms with the share of the Qur'an held.
  const crownImage = useCrownImage(heartStyle === 'plain' ? null : heartStyle);
  // Each time the heart is opened the crown grows in, piece by piece in its spread order, and the
  // pieces earned since it was last seen grow in after, slower, to be noticed. Each piece grows
  // from its stem's end, on the UI thread. A panel risen over the heart leaves it in view, so
  // closing one is not opening the heart again.
  const [opened, setOpened] = useState(0);
  const navigation = useNavigationContainerRef();
  const underPanel = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!underPanel.current) setOpened((count) => count + 1);
      underPanel.current = false;
      return () => {
        const top = navigation.getCurrentRoute() as { name: string } | undefined;
        underPanel.current = SHEET_ROUTES.includes(top?.name ?? '');
      };
    }, [navigation]),
  );
  const ornament = useMemo(() => {
    if (!flower) return null;
    const placements = crown(flower, share);
    const counts = crownCounts(flower, share);
    const seen = loadCrownSeen(heartStyle) ?? counts;
    const isNew = (p: (typeof placements)[number]) => p.order >= seen.grown;
    const old = placements.filter((p) => !isNew(p)).sort((a, b) => a.order - b.order);
    const fresh = placements.filter(isNew).sort((a, b) => a.order - b.order);
    // One atlas draw, in the crown's layers back to front (crown.ts gives them in that order). Per
    // slot: scos, ssin, tx, ty, x, y, start (ms), duration (ms); empty slots never show. Each
    // piece's tint is multiplied into its colours.
    const motion = [...EMPTY_MOTION];
    const sprites = Array.from({ length: CROWN_ROOM }, () => Skia.XYWHRect(0, 0, 1, 1));
    const tints = Array.from({ length: CROWN_ROOM }, () => Skia.Color('white'));
    let end = 0;
    // Each piece grows in by its place in the crown's growth...
    const timing = new Map<(typeof placements)[number], { start: number; duration: number }>();
    [...old, ...fresh].forEach((p, rank) => {
      const later = rank >= old.length;
      const start = later
        ? GROW_ALL_MS + (rank - old.length) * GROW_NEW_STAGGER_MS
        : (rank / Math.max(1, old.length)) * GROW_ALL_MS * 0.6;
      const duration = later ? GROW_NEW_MS : GROW_PIECE_MS;
      timing.set(p, { start, duration });
      end = Math.max(end, start + duration);
    });
    // ...and is drawn in its layer.
    placements.slice(0, CROWN_ROOM).forEach((p, slot) => {
      const { start, duration } = timing.get(p)!;
      motion.splice(slot * 8, 8, p.scos, p.ssin, p.tx, p.ty, p.x, p.y, start, duration);
      const [x, y, w, h] = flower.pieces[p.piece]!.rect as [number, number, number, number];
      sprites[slot] = Skia.XYWHRect(x, y, w, h);
      const [r = 1, g = 1, b = 1] = p.tint;
      tints[slot] = Skia.Color(
        `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`,
      );
    });
    return { motion, sprites, tints, end, counts };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heartStyle, share, opened]);
  const crownClock = useSharedValue(0);
  useEffect(() => {
    if (!ornament) return;
    saveCrownSeen(heartStyle, ornament.counts);
    crownClock.set(0);
    if (lite) crownClock.set(ornament.end);
    else
      crownClock.set(
        withTiming(ornament.end, {
          duration: ornament.end,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.System,
        }),
      );
  }, [ornament, lite, crownClock, heartStyle]);
  const crownMotion = ornament?.motion ?? EMPTY_MOTION;
  const crownTransforms = useRSXformBuffer(CROWN_ROOM, (val, index) => {
    'worklet';
    growIn(val, index, crownMotion, crownClock.get());
  });
  const light = useSharedValue(-1);
  // The same light crosses the crown's flowers as it crosses the pearls. While it passes, the crown
  // is drawn on a layer of its own, so the light falls only on its flowers; otherwise there is
  // none.
  const hasCrown = flower !== null;
  const [sweeping, setSweeping] = useState(false);
  useEffect(() => {
    if ((pearls.count === 0 && !hasCrown) || lite) return;
    light.set(-0.15);
    light.set(
      withTiming(1.15, { duration: SWEEP_MS, easing: ease, reduceMotion: ReduceMotion.System }),
    );
  }, [pearls.count, hasCrown, lite, light]);
  // The crown's layer is there only while the light passes.
  useAnimatedReaction(
    () => light.get() > -0.15 && light.get() < 1.15,
    (passing, was) => {
      if (passing !== was) scheduleOnRN(setSweeping, passing);
    },
  );
  const sheen = useDerivedValue(() => ({
    u_heart: [HEART_VIEWBOX.x, HEART_VIEWBOX.y, HEART_VIEWBOX.width, HEART_VIEWBOX.height],
    u_light: light.get(),
  }));

  // ---- camera ----
  const home = overview(size, VB);
  const scale = useSharedValue(home.scale);
  const x = useSharedValue(home.x);
  const y = useSharedValue(home.y);
  const pinchStart = useSharedValue<Camera>(home);
  const panStart = useSharedValue<Camera>(home);
  const focal = useSharedValue({ x: 0, y: 0 });
  /** The pinch's scale and finger count when it was last anchored. */
  const pinchBase = useSharedValue({ scale: 1, pointers: 2 });
  /** Where the two fingers last were: a pinch settles about it on release. */
  const lastFocal = useSharedValue({ x: 0, y: 0 });
  const [zoomed, setZoomed] = useState(false);

  // While the heart moves (fingers on it, or a spring or a fling carrying it), it is drawn from one
  // image of itself made while it was still (heartSnapshot); the count of what is moving it tells.
  const motions = useSharedValue(0);
  const [moving, setMoving] = useState(false);
  const tell = (now: boolean) => {
    'worklet';
    scheduleOnRN(setMoving, now);
  };
  const begin = () => {
    'worklet';
    motions.set(motions.get() + 1);
    if (motions.get() === 1) tell(true);
  };
  const end = () => {
    'worklet';
    motions.set(Math.max(0, motions.get() - 1));
    if (motions.get() === 0) tell(false);
  };

  const moveTo = (camera: Camera) => {
    'worklet';
    begin();
    begin();
    begin();
    scale.set(withSpring(camera.scale, spring.gentle, end));
    x.set(withSpring(camera.x, spring.gentle, end));
    y.set(withSpring(camera.y, spring.gentle, end));
  };

  /** Straight there, with nothing to watch it move: the heart is out of view. */
  const jumpTo = (camera: Camera) => {
    'worklet';
    cancelAnimation(scale);
    cancelAnimation(x);
    cancelAnimation(y);
    scale.set(camera.scale);
    x.set(camera.x);
    y.set(camera.y);
  };
  const inView = useIsFocused();

  // The view's size or the zone in focus changed: go there.
  useEffect(() => {
    // On the UI thread, as every move of the camera is.
    scheduleOnUI(
      inView ? moveTo : jumpTo,
      focus ? focusOn(ZONE_BOXES[focus], size, VB) : overview(size, VB),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, size.width, size.height, reset, heartStyle]);

  useAnimatedReaction(
    () => scale.get() > overview(size, VB).scale * ZOOMED,
    (now, before) => {
      if (now !== before) {
        scheduleOnRN(setZoomed, now);
        if (onZoomed) scheduleOnRN(onZoomed, now);
      }
    },
    [size.width, size.height, heartStyle],
  );

  const current = (): Camera => {
    'worklet';
    return { scale: scale.get(), x: x.get(), y: y.get() };
  };
  /** Fingers take the map from wherever a spring or a fling has carried it. */
  const hold = () => {
    'worklet';
    cancelAnimation(scale);
    cancelAnimation(x);
    cancelAnimation(y);
  };

  // Android keeps a pinch going until the last finger lifts, and its centre jumps to the finger
  // left behind; following it made the map leap the moment a pinch ended. So the pinch holds still
  // on one finger, and starts afresh from wherever the map is whenever a finger comes or goes.
  const anchor = (event: {
    focalX: number;
    focalY: number;
    scale: number;
    numberOfPointers: number;
  }) => {
    'worklet';
    pinchStart.set(current());
    focal.set({ x: event.focalX, y: event.focalY });
    lastFocal.set({ x: event.focalX, y: event.focalY });
    pinchBase.set({ scale: event.scale, pointers: event.numberOfPointers });
  };
  const pinch = usePinchGesture({
    onActivate: (event) => {
      'worklet';
      hold();
      begin();
      anchor(event);
    },
    onUpdate: (event) => {
      'worklet';
      if (event.numberOfPointers < 2) {
        pinchBase.set({ ...pinchBase.get(), pointers: event.numberOfPointers });
        return;
      }
      if (event.numberOfPointers !== pinchBase.get().pointers) {
        anchor(event);
        return;
      }
      lastFocal.set({ x: event.focalX, y: event.focalY });
      const from = pinchStart.get();
      const first = focal.get();
      const factor = event.scale / pinchBase.get().scale;
      // The point first touched follows the fingers; a little give past the limits,
      // then the spring back on release.
      const next = pinching(from, factor, first.x, first.y, event.focalX, event.focalY, size, VB);
      scale.set(next.scale);
      x.set(next.x);
      y.set(next.y);
    },
    onDeactivate: () => {
      'worklet';
      const at = lastFocal.get();
      const settled = settleAt(current(), at.x, at.y, size, VB);
      moveTo(settled);
      end();
      if (settled.scale <= overview(size, VB).scale * 1.02 && focus !== null)
        scheduleOnRN(onFocus, null);
    },
  });

  // One finger only: two fingers are the pinch, which carries the map itself. A drag that
  // also ran during a pinch fought it, and made the map jump and drift on release.
  const pan = usePanGesture({
    enabled: zoomed,
    minDistance: 6,
    maxPointers: 1,
    onActivate: () => {
      'worklet';
      hold();
      begin();
      panStart.set(current());
    },
    onUpdate: (event) => {
      'worklet';
      const from = panStart.get();
      const next = {
        scale: from.scale,
        x: from.x + event.translationX,
        y: from.y + event.translationY,
      };
      const limited = clampCamera(next, size, VB);
      x.set(limited.x + (next.x - limited.x) * 0.3);
      y.set(limited.y + (next.y - limited.y) * 0.3);
    },
    onDeactivate: (event) => {
      'worklet';
      // Cancelled when a second finger lands: the pinch has the map now, so no fling.
      if (event.canceled) {
        end();
        return;
      }
      const camera = current();
      const low = clampCamera({ ...camera, x: -1e9, y: -1e9 }, size, VB);
      const high = clampCamera({ ...camera, x: 1e9, y: 1e9 }, size, VB);
      begin();
      begin();
      x.set(
        withDecay(
          { velocity: event.velocityX, clamp: [low.x, high.x], rubberBandEffect: true },
          end,
        ),
      );
      y.set(
        withDecay(
          { velocity: event.velocityY, clamp: [low.y, high.y], rubberBandEffect: true },
          end,
        ),
      );
      end();
    },
  });

  const tapAt = (hx: number, hy: number, isZoomed: boolean) => {
    const surahId = surahAtPoint(hx, hy);
    if (surahId === null) return;
    // A zone in focus may be shown barely larger than the whole heart, to fit it whole: its surahs
    // open as when zoomed in.
    if (tapZooms && !isZoomed && focus === null) onFocus(zoneOfSurah(surahId));
    else onSurah(surahId);
  };
  const holdAt = (hx: number, hy: number) => {
    const surahId = surahAtPoint(hx, hy);
    if (surahId !== null) onHold?.(surahId);
    else if (onCrown && ornament && onCrownPiece(ornament, hx, hy)) onCrown();
  };

  // Two taps zoom in on that spot, or, once zoomed, back out to where the view began.
  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDistance: 16,
    maxDelay: 240,
    onDeactivate: (event) => {
      'worklet';
      if (event.canceled) return;
      const home = overview(size, VB);
      if (scale.get() > home.scale * ZOOMED) {
        if (focus !== null) moveTo(focusOn(ZONE_BOXES[focus], size, VB));
        else moveTo(home);
        return;
      }
      moveTo(clampCamera(zoomAbout(current(), 2.4, event.x, event.y), size, VB));
    },
  });

  const tap = useTapGesture({
    maxDistance: 10,
    onDeactivate: (event) => {
      'worklet';
      if (event.canceled) return;
      const point = toHeart(current(), VB, event.x, event.y);
      scheduleOnRN(tapAt, point.x, point.y, scale.get() > overview(size, VB).scale * ZOOMED);
    },
  });
  const longPress = useLongPressGesture({
    enabled: onHold !== undefined || (onCrown !== undefined && ornament !== null),
    minDuration: 450,
    maxDistance: 10,
    onActivate: (event) => {
      'worklet';
      const point = toHeart(current(), VB, event.x, event.y);
      scheduleOnRN(holdAt, point.x, point.y);
    },
  });

  const moves = useSimultaneousGestures(pinch, pan);
  const presses = useExclusiveGestures(longPress, doubleTap, tap);
  const gesture = useCompetingGestures(moves, presses);

  const transform = useDerivedValue(() => [
    { translateX: x.get() },
    { translateY: y.get() },
    { scale: scale.get() },
    { translateX: -VB.x },
    { translateY: -VB.y },
  ]);
  // The seams from their distance field (seamField): SEAM_PX wide on screen at every zoom, edges
  // smoothed over a pixel. Until the field is decoded, stroked as paths: a new width re-strokes all
  // of them, so that width steps with the zoom, an eighth of a doubling at a time, too fine to see.
  const seamField = useSeamField();
  const pixelRatio = PixelRatio.get();
  const seamInk = Array.from(Skia.Color(colors.seam));
  const seamUniforms = useDerivedValue(() => ({
    reach: SEAM_FIELD.reach,
    halfWidth: SEAM_PX / 2 / scale.get(),
    aa: 0.5 / (scale.get() * pixelRatio),
    color: seamInk,
  }));
  const seamWidth = useDerivedValue(
    () => SEAM_PX / Math.pow(2, Math.round(Math.log2(scale.get()) * 8) / 8),
  );
  const seams = seamField ? (
    <Rect x={SEAM_FIELD.x} y={SEAM_FIELD.y} width={SEAM_FIELD.width} height={SEAM_FIELD.height}>
      <Shader source={SEAM_SHADER} uniforms={seamUniforms}>
        <ImageShader
          image={seamField}
          x={SEAM_FIELD.x}
          y={SEAM_FIELD.y}
          width={SEAM_FIELD.width}
          height={SEAM_FIELD.height}
          fit="fill"
          tx="clamp"
          ty="clamp"
          sampling={SEAM_SAMPLING}
        />
      </Shader>
    </Rect>
  ) : (
    <Path path={SEAMS} style="stroke" strokeWidth={seamWidth} color={colors.seam} />
  );
  // Zoomed in, the heart fades out at the map's top and bottom edges, as a page's content does
  // under its header; whole, it shows edge to edge. The fade is a layer of its own, so it is there
  // only while zoomed: it comes in from where the map counts as zoomed.
  const fadeEdges = useDerivedValue(() => {
    const zoom = scale.get() / overviewScale(size, VB);
    const edge = `rgba(0,0,0,${1 - Math.min(1, Math.max(0, (zoom - ZOOMED) / 0.12))})`;
    return [edge, 'black', 'black', edge];
  });
  const fadeBand = Math.min(0.2, FADE_PX / Math.max(1, size.height));

  // Sharp to twice the whole heart's size; beyond, softer only while moving. The seams are not in
  // it: drawn over it, they stay their width on screen as it is zoomed.
  const resolution = Math.min(
    2 * overviewScale(size, VB) * PixelRatio.get(),
    SNAPSHOT_MAX_PX / Math.max(DRAWN.width, DRAWN.height),
  );
  const snapshotInput = {
    viewBox: DRAWN,
    resolution,
    crown:
      ornament && crownImage
        ? {
            pieces: {
              image: crownImage,
              sprites: ornament.sprites,
              transforms: ornament.sprites.map((_, slot) =>
                Skia.RSXform(
                  ornament.motion[slot * 8]!,
                  ornament.motion[slot * 8 + 1]!,
                  ornament.motion[slot * 8 + 2]!,
                  ornament.motion[slot * 8 + 3]!,
                ),
              ),
              colors: ornament.tints,
            },
            backing: BACKING,
          }
        : null,
    shade: !lite,
    light: scheme === 'light',
    ground: colors.ground,
    tiles: picture,
    names: atlas
      ? { image: atlas.image, sprites: nameSprites, transforms: namePlaces, colors: nameColors }
      : null,
  };
  const snapshotKey = [
    picture,
    atlas,
    nameColors,
    ornament,
    crownImage,
    lite,
    scheme,
    colors,
    size.width,
    size.height,
  ];
  const [snapshot, setSnapshot] = useState<{ key: unknown[]; image: SkImage } | null>(null);
  const snapshotReady =
    snapshot && snapshot.key.every((value, index) => value === snapshotKey[index])
      ? snapshot.image
      : null;
  const snapshotDue = !moving && !snapshotReady;
  useEffect(() => {
    if (!snapshotDue) return;
    // After the crown has grown in and the light has passed, so neither is caught half way.
    const wait = Math.max(ornament?.end ?? 0, sweeping ? SWEEP_MS : 0) + SNAPSHOT_SETTLE_MS;
    const key = snapshotKey;
    const input = snapshotInput;
    const timer = setTimeout(() => {
      const image = heartSnapshot(input);
      if (image) setSnapshot({ key, image });
    }, wait);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshotDue, ...snapshotKey]);

  const scene = (
    <Group transform={transform}>
      {moving && snapshotReady ? (
        <Image
          image={snapshotReady}
          x={DRAWN.x}
          y={DRAWN.y}
          width={DRAWN.width}
          height={DRAWN.height}
          fit="fill"
          sampling={JASMINE_SAMPLING}
        />
      ) : (
        <>
          {/* The crown grows behind the heart, which is backed in the ground's colour so none of it
          shows through the gaps between the surahs. */}
          {ornament && crownImage && (
            <>
              <Group layer={sweeping}>
                <Atlas
                  image={crownImage}
                  sprites={ornament.sprites}
                  transforms={crownTransforms}
                  colors={ornament.tints}
                  colorBlendMode="modulate"
                  // Drawn smaller than painted until well zoomed in: smoothed, so it does not shimmer.
                  sampling={JASMINE_SAMPLING}
                />
                {sweeping && (
                  <Rect
                    x={DRAWN.x}
                    y={DRAWN.y}
                    width={DRAWN.width}
                    height={DRAWN.height}
                    blendMode="srcATop"
                    opacity={FLOWER_LIGHT}
                  >
                    <Shader source={SHEEN_SHADER} uniforms={sheen} />
                  </Rect>
                )}
              </Group>
              {!lite && <HeartShade />}
              <Path path={BACKING} color={colors.ground} />
            </>
          )}
          <Picture picture={picture} />
          {atlas && (
            <Atlas
              image={atlas.image}
              sprites={nameSprites}
              transforms={namePlaces}
              colors={nameColors}
              colorBlendMode="modulate"
              sampling={NAME_SAMPLING}
            />
          )}
          {/* Only while the light passes: drawn after, it showed nothing and still cost every frame. */}
          {pearls.count > 0 && !lite && sweeping && (
            <Path path={pearls.path}>
              <Shader source={SHEEN_SHADER} uniforms={sheen} />
            </Path>
          )}
        </>
      )}
      {seams}
    </Group>
  );

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible={false}
        style={[styles.map, { width: size.width, height: size.height }]}
        collapsable={false}
      >
        <Canvas style={{ width: size.width, height: size.height }}>
          {zoomed ? (
            <Mask
              mask={
                <Rect x={0} y={0} width={size.width} height={size.height}>
                  <LinearGradient
                    start={vec(0, 0)}
                    end={vec(0, size.height)}
                    colors={fadeEdges}
                    positions={[0, fadeBand, 1 - fadeBand, 1]}
                  />
                </Rect>
              }
            >
              {scene}
            </Mask>
          ) : (
            scene
          )}
        </Canvas>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // Clipped to its frame; laid out left to right even in Arabic, as the drawing is never mirrored.
  map: { overflow: 'hidden', direction: 'ltr' },
});
