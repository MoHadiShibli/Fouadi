// «زينة القلب» in Settings → Appearance: big cards to swipe through, the one in the middle the one
// worn, with dots under them; a crown picked grows in through its five stages in about two seconds,
// then stays in full bloom. Each card is the learner's own heart, bare until it comes to the
// middle, where its crown grows in from nothing; only that crown's atlas is loaded, and it is the
// one the Heart tab then shows. The cards work as the prints' do in Mushaf settings (ui/Strip), the
// dots following the finger.

import { Canvas, Group, Path, Picture, type SkPicture } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  Easing,
  ReduceMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { CROWN_FRAME, CROWN_MARGIN, CROWN_VIEWBOX as VB } from '@/features/heart/crown';
import { BLOOM_END, CrownBloom } from '@/features/heart/CrownBloom';
import { useCardImage, usePreloadedCards } from '@/features/heart/crownImage';
import type { FlowerStyle } from '@/features/heart/flowerData';
import { CARD_SCALE } from '@/features/heart/flowers';
import { SEAMS, type RegionState } from '@/features/heart/HeartCanvas';
import { surahRows } from '@/features/heart/heartData';
import { HeartShade } from '@/features/heart/HeartShade';
import { heartMaterials } from '@/features/heart/materials';
import { recordScene } from '@/features/heart/scene';
import { appLanguage } from '@/i18n';
import { useAppStore } from '@/state/deviceStore';
import { usePearlSurahs } from '@/state/pearls';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { scheduleParamsOf } from '@/state/usePreferences';
import { useNow } from '@/state/useNow';
import { HEART_STYLES, type HeartStyle } from '@/storage/preferences';
import { haptic } from '@/ui/haptics';
import { useLite } from '@/ui/lite';
import { Strip, StripDots } from '@/ui/Strip';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { bands, layout, radius, space } from '@/ui/tokens';

/** How much of the screen's width one card takes; its neighbours show in the rest (as the prints'). */
const CARD_SHARE = 0.74;
/**
 * On a page of its own the cards fill the page: as tall as the page allows, up to this share of its
 * width, the room under a card's drawing kept for its name and the dots.
 */
const FILL_SHARE = 0.86;
const BELOW_CARD = 116;
/** Seams stay this wide on screen, as on the Heart tab. */
const SEAM_PX = 1.1;
/**
 * A crown is drawn too small to see for a moment before it grows (CrownBloom), so its atlas goes to
 * the graphics card first: the upload took a few frames, and in the middle of the growth it showed
 * as a stutter.
 */
const UPLOAD_MS = 60;

export function CrownPicker({
  fill = false,
  onDone,
}: {
  fill?: boolean;
  /** Told when the crown worn is tapped again: its own page closes. */
  onDone?: () => void;
}) {
  const { t } = useTranslation();
  const preferences = usePreferences();
  const { heartStyle } = preferences;
  const update = useUpdatePreferences();
  const { width: screen } = useWindowDimensions();
  const [room, setRoom] = useState(0);
  const wide = Math.min(screen, layout.maxWidth);
  const tallest = ((room - BELOW_CARD) * VB.width) / VB.height + 2 * space.sm;
  const card = Math.round(
    fill && room > 0 ? Math.min(wide * FILL_SHARE, tallest) : wide * CARD_SHARE,
  );
  const index = Math.max(HEART_STYLES.indexOf(heartStyle), 0);
  // The crown in the middle grows in: the one worn as the page opens, then each one picked.
  const [picked, setPicked] = useState<HeartStyle>(heartStyle);
  // Where the strip is, between cards as a finger moves it: the dots follow it.
  const position = useSharedValue(index);
  const heart = useHeartPicture(preferences.reviewCycleDays);
  usePreloadedCards(heartStyle === 'plain' ? null : heartStyle);
  const choose = (next: number) => {
    const style = HEART_STYLES[next];
    if (!style || style === heartStyle) return;
    haptic.tick();
    setPicked(style);
    update({ heartStyle: style });
  };
  return (
    <View
      style={fill ? styles.fill : styles.section}
      onLayout={fill ? (event) => setRoom(event.nativeEvent.layout.height) : undefined}
    >
      <View accessibilityRole="radiogroup" accessibilityLabel={t('settings.heartStyle')}>
        <Strip
          count={HEART_STYLES.length}
          start={index}
          focus={index}
          onSettle={choose}
          screen={screen}
          card={card}
          position={position}
        >
          {HEART_STYLES.map((style, at) => (
            <CrownCard
              key={style}
              style={style}
              width={card}
              heart={heart}
              selected={style === heartStyle}
              growing={style === picked && style === heartStyle}
              onPress={() => (style === heartStyle ? onDone?.() : choose(at))}
            />
          ))}
        </Strip>
      </View>
      <StripDots count={HEART_STYLES.length} position={position} />
    </View>
  );
}

/** The learner's own heart as the Heart tab draws it, without its names, recorded once. */
function useHeartPicture(reviewCycleDays: number): SkPicture {
  const { colors, scheme } = useTheme();
  const replay = useAppStore((state) => state.replay);
  const now = useNow();
  const pearls = usePearlSurahs(now);
  const schedule = useMemo(() => scheduleParamsOf({ reviewCycleDays }), [reviewCycleDays]);
  const rows = useMemo(
    () => surahRows(replay, now, schedule, pearls),
    [replay, now, schedule, pearls],
  );
  // Recorded again only when what the heart shows changes, not each minute the rows are worked out.
  const signature = rows.map((row) => `${row.visual}${Math.round(row.coverage * 1000)}`).join(' ');
  return useMemo(
    () =>
      recordScene({
        states: rows.map((row) => ({
          surahId: row.surahId,
          visual: row.visual,
          coverage: row.coverage,
        })) as RegionState[],
        scheme,
        materials: heartMaterials(colors),
        fonts: null,
        names: [],
        metrics: new Map(),
        language: appLanguage(),
        focus: null,
        ground: colors.ground,
        inkDark: bands.ink,
        inkLight: colors.ink,
        inkMuted: colors.ink3,
        inkSoft: colors.ink2,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature, scheme, colors],
  );
}

/** One crown on the learner's heart, under its name; the one worn ringed in brass. */
function CrownCard({
  style,
  width,
  heart,
  selected,
  growing,
  onPress,
}: {
  style: HeartStyle;
  width: number;
  heart: SkPicture;
  selected: boolean;
  growing: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const lite = useLite();
  const flower = growing && style !== 'plain' ? style : null;
  const inner = width - 2 * space.sm;
  const scale = inner / VB.width;
  const transform = useMemo(
    () => [{ scale }, { translateX: -CROWN_FRAME.x }, { translateY: -CROWN_FRAME.y }],
    [scale],
  );
  const name = t(`settings.heartStyles.${style}`);
  return (
    <View style={[styles.column, { width }]}>
      <Tap
        feedback="sink"
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={name}
        onPress={onPress}
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: selected ? colors.brass : colors.hairline,
            borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
          },
        ]}
      >
        {/* The drawing is never mirrored. */}
        <Canvas
          style={{
            width: CROWN_FRAME.width * scale,
            height: CROWN_FRAME.height * scale,
            margin: -CROWN_MARGIN * scale,
            direction: 'ltr',
          }}
        >
          <Group transform={transform}>
            {flower && <GrowingCrown style={flower} />}
            {flower && !lite && <HeartShade />}
            {/* Backed in the card's colour, so nothing behind shows through the gaps. */}
            {flower && <Path path={SEAMS} color={colors.surface} />}
            {flower && <Path path={SEAMS} style="stroke" strokeWidth={5} color={colors.surface} />}
            <Picture picture={heart} />
            <Path path={SEAMS} style="stroke" strokeWidth={SEAM_PX / scale} color={colors.seam} />
          </Group>
        </Canvas>
      </Tap>
      <Text variant="sheetTitle" tone={selected ? 'brass' : 'ink'} style={styles.centred}>
        {name}
      </Text>
    </View>
  );
}

/**
 * A crown just picked, growing in from nothing once its atlas is ready (CrownBloom). The other
 * theme's atlas, once a theme is changed, takes its place in full bloom: it does not grow again.
 */
function GrowingCrown({ style }: { style: FlowerStyle }) {
  const image = useCardImage(style);
  const ready = image !== null;
  const lite = useLite();
  const clock = useSharedValue(0);
  useEffect(() => {
    if (!ready) return;
    clock.set(0);
    clock.set(
      lite
        ? BLOOM_END
        : withDelay(
            UPLOAD_MS,
            withTiming(BLOOM_END, {
              duration: BLOOM_END,
              easing: Easing.linear,
              reduceMotion: ReduceMotion.System,
            }),
          ),
    );
  }, [ready, lite, clock]);
  if (!image) return null;
  return <CrownBloom style={style} image={image} clock={clock} scale={CARD_SCALE} />;
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  fill: { flex: 1, justifyContent: 'center', gap: space.sm },
  column: { gap: space.sm },
  centred: { textAlign: 'center' },
  card: { borderRadius: radius.card, padding: space.sm },
});
