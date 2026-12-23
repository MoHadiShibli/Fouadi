// First run, in six steps: the welcome, where the empty heart draws itself in; the pledge (تعاهد),
// a hadith and the learner's own intention, held to commit; how the daily review works; the daily
// portion; the reminders, each off until the learner chooses it; and what is already memorized.
// Nothing is recorded here but the learner's own choices, and each can be changed later.
// The تعاهد page is there for pure intention, in the spirit of الحفظ الميسر. Each page fills the
// screen: its content arrives in order, and a step slides in from where reading goes next.

import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, I18nManager, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeInLeft,
  FadeInRight,
  ReduceMotion,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, Group } from '@shopify/react-native-skia';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PledgeAction, PledgeBody } from './Pledge';

import { DeclareScreen } from '@/features/declare/DeclareScreen';
import { CROWN_FRAME } from '@/features/heart/crown';
import { BLOOM_END, CrownBloom } from '@/features/heart/CrownBloom';
import { useCardImage } from '@/features/heart/crownImage';
import { CARD_SCALE } from '@/features/heart/flowers';
import { HEART_VIEWBOX } from '@/features/heart/geometry';
import {
  FILL_MS,
  HeartCanvas,
  heartHeight,
  heartOutline,
  type RegionState,
} from '@/features/heart/HeartCanvas';
import { convert } from '@/features/reviews/portion';
import { EncouragementSetting, StreakGuardSetting } from '@/features/reminders/RemindersScreen';
import { ReminderSetting } from '@/features/reminders/ReminderSetting';
import { PortionPicker } from '@/features/settings/PortionPicker';
import { formatAppNumber } from '@/i18n';
import { NAME_AYAH } from '@/quran/quotes';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { Callout } from '@/ui/Blocks';
import { Button } from '@/ui/Button';
import { ease, enter, useMotionValue } from '@/ui/motion';
import { QuranText } from '@/ui/QuranText';
import { StepDots } from '@/ui/StepDots';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { duration, layout, space, tint } from '@/ui/tokens';

const STEPS = 6;
/** The welcome's heart: its outline drawn in, then its regions filled one after another. */
const DRAW_MS = 2600;
/** The fill begins at the heart's foot once most of the outline is drawn. */
const FILL_FROM_MS = 200 + DRAW_MS * 0.75;
/** How far the crown's clock runs behind the fill early on (a power of it). */
const CROWN_LAG = 1.5;
/** Then it beats, slowly, a short swell and a longer rest. */
const BEAT_UP_MS = 420;
const BEAT_DOWN_MS = 620;
const BEAT_REST_MS = 900;
const DAILY = ['does1', 'does2', 'does3'] as const;
/** The welcome's heart starts empty; its fill rises on its own (WelcomeHeart). */
const NO_STATES: readonly RegionState[] = [];

/** A step arrives from where reading goes next (the left in Arabic), or back from the other side. */
function stepIn(forward: boolean) {
  const fromLeft = forward === I18nManager.isRTL;
  return (fromLeft ? FadeInLeft : FadeInRight).duration(duration.slow).easing(ease);
}

export function OnboardingScreen() {
  const { t } = useTranslation();
  const update = useUpdatePreferences();
  const [step, setStep] = useState(0);
  const [forward, setForward] = useState(true);

  const go = (to: number) => {
    setForward(to > step);
    setStep(to);
  };

  // Back goes to the step before, and only from the first step leaves.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false;
      setForward(false);
      setStep(step - 1);
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  const next = () => go(step + 1);
  const finish = () => {
    update({ onboarded: true });
    // Opened over the app (a deep link) there is a screen to return to; on a first run there is not.
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  switch (step) {
    case 0:
      return (
        <Step
          index={0}
          forward={forward}
          action={<Button label={t('onboarding.start')} onPress={next} />}
        >
          <Welcome />
        </Step>
      );
    case 1:
      return (
        <Step
          index={1}
          forward={forward}
          action={
            <PledgeAction
              onPledged={() => {
                update({ pledgedAt: Date.now() });
                next();
              }}
            />
          }
        >
          <Pledge />
        </Step>
      );
    case 2:
      return (
        <Step
          index={2}
          forward={forward}
          action={<Button label={t('onboarding.next')} onPress={next} />}
        >
          <DailyReview />
        </Step>
      );
    case 3:
      return (
        <Step
          index={3}
          forward={forward}
          action={<Button label={t('onboarding.next')} onPress={next} />}
        >
          <Portion />
        </Step>
      );
    case 4:
      return (
        <Step
          index={4}
          forward={forward}
          action={<Button label={t('onboarding.next')} onPress={next} />}
        >
          <Reminders />
        </Step>
      );
    default:
      return (
        <DeclareScreen
          onSaved={finish}
          onSkip={finish}
          eyebrow={t('onboarding.step', { n: STEPS, total: STEPS })}
          progress={<StepDots step={STEPS - 1} total={STEPS} />}
        />
      );
  }
}

/**
 * One step's frame: which step it is, its page, and the dots and action pinned below.
 * The page grows to the screen's height, so a step can centre its content or push a
 * note to the bottom instead of leaving the lower half blank.
 */
function Step({
  index,
  forward,
  action,
  children,
}: {
  index: number;
  forward: boolean;
  action: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { backgroundColor: colors.ground, paddingTop: insets.top }]}>
      {/* Each step fits the screen, with nothing to scroll. */}
      <Animated.View key={index} entering={stepIn(forward)} style={styles.page}>
        {index > 0 && (
          <Text variant="caption" tone="ink3">
            {t('onboarding.step', { n: index + 1, total: STEPS })}
          </Text>
        )}
        {children}
      </Animated.View>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <StepDots step={index} total={STEPS} />
        {action}
      </View>
    </View>
  );
}

/**
 * Where the crown may show round the welcome's heart: everywhere but the heart, a little beyond its
 * edge, so no flower shows through its faint surahs or the gaps between them, and the light behind
 * the heart stays as it was.
 */
const HEART_CLIP = heartOutline(6);

/**
 * The welcome's heart: its outline draws in, then its pearls are laid surah by surah from an-Nas at
 * the foot up to al-Fatihah (HeartCanvas), while the jasmine crown grows in round it from nothing
 * to full bloom, both on one clock so they start and finish together; full, it beats slowly, crown
 * and all, a soft light behind it growing with the fill and swelling with each beat.
 */
function WelcomeHeart({ size }: { size: number }) {
  const { colors } = useTheme();
  const draw = useSharedValue(0);
  const filling = useSharedValue(0);
  const beat = useSharedValue(1);
  useEffect(() => {
    draw.set(
      withDelay(
        200,
        withTiming(1, {
          duration: DRAW_MS,
          easing: Easing.inOut(Easing.cubic),
          reduceMotion: ReduceMotion.System,
        }),
      ),
    );
    // One clock through the fill, 0 to 1, easing in and out: the pearls and the crown both run on
    // it, so they begin together and end together.
    filling.set(
      withDelay(
        FILL_FROM_MS,
        withTiming(1, {
          duration: FILL_MS,
          easing: Easing.inOut(Easing.quad),
          reduceMotion: ReduceMotion.System,
        }),
      ),
    );
    beat.set(
      withDelay(
        FILL_FROM_MS + FILL_MS,
        withRepeat(
          withSequence(
            withTiming(1.035, { duration: BEAT_UP_MS, easing: Easing.out(Easing.quad) }),
            withTiming(1, { duration: BEAT_DOWN_MS, easing: Easing.inOut(Easing.quad) }),
            withTiming(1, { duration: BEAT_REST_MS }),
          ),
          -1,
          false,
          undefined,
          ReduceMotion.System,
        ),
      ),
    );
  }, [draw, filling, beat]);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: beat.get() }] }));
  const jasmine = useCardImage('jasmine');
  // The crown's whole growth runs over the pearls' fill. Its first sprigs are its biggest, so its
  // clock runs a little behind at first: measured on the emulator (26 Nov 2026), on a plain clock it
  // covered 46% of its room while the pearls covered 23% of the heart; behind like this, the two
  // keep pace, and still begin and end together.
  const crownClock = useDerivedValue(() => Math.pow(filling.get(), CROWN_LAG) * BLOOM_END);
  const k = size / HEART_VIEWBOX.width;
  // The light grows with the filling and swells a little more than the heart on each beat.
  const glowStyle = useAnimatedStyle(() => {
    const filled = filling.get();
    return {
      opacity: 0.15 + 0.85 * filled,
      transform: [{ scale: 0.85 + 0.2 * filled + (beat.get() - 1) * 3 }],
    };
  });
  const halo = size * 1.5;
  return (
    // The canvas is never mirrored: laid out left to right even in Arabic.
    <View style={[styles.ltr, { height: heartHeight(size) }]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.halo, { width: halo, height: halo }, glowStyle]}
      >
        <Svg width={halo} height={halo}>
          <Defs>
            <RadialGradient
              id="halo"
              cx={halo / 2}
              cy={halo / 2}
              r={halo / 2}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset={0} stopColor={colors.brass} stopOpacity={0.35} />
              <Stop offset={0.55} stopColor={colors.brass} stopOpacity={0.12} />
              <Stop offset={1} stopColor={colors.brass} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={halo / 2} cy={halo / 2} r={halo / 2} fill="url(#halo)" />
        </Svg>
      </Animated.View>
      <Animated.View style={heartStyle}>
        {jasmine && (
          <Canvas
            pointerEvents="none"
            style={[
              styles.crown,
              {
                left: (CROWN_FRAME.x - HEART_VIEWBOX.x) * k,
                top: (CROWN_FRAME.y - HEART_VIEWBOX.y) * k,
                width: CROWN_FRAME.width * k,
                height: CROWN_FRAME.height * k,
              },
            ]}
          >
            <Group
              transform={[
                { scale: k },
                { translateX: -CROWN_FRAME.x },
                { translateY: -CROWN_FRAME.y },
              ]}
            >
              <Group clip={HEART_CLIP} invertClip>
                <CrownBloom style="jasmine" image={jasmine} clock={crownClock} scale={CARD_SCALE} />
              </Group>
            </Group>
          </Canvas>
        )}
        <HeartCanvas width={size} states={NO_STATES} outline draw={draw} filling={filling} />
      </Animated.View>
    </View>
  );
}

function Welcome() {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const heart = Math.min(width * 0.6, height * 0.32, 280);
  return (
    <View style={styles.welcome}>
      <View style={styles.grow} />
      <WelcomeHeart size={heart} />
      <Animated.View entering={enter(3)} style={styles.titles}>
        <Text variant="display" style={styles.centerText}>
          {t('onboarding.welcomeTitle')}
        </Text>
        <Text textBreakStrategy="balanced" variant="body" tone="ink2" style={styles.centerText}>
          {t('onboarding.welcomeBody')}
        </Text>
      </Animated.View>
      <View style={styles.grow} />
      <Animated.View entering={enter(6)}>
        <QuranText ayat={[NAME_AYAH]} size="title" fragment />
      </Animated.View>
    </View>
  );
}

function Pledge() {
  const { t } = useTranslation();
  return (
    <>
      <Text textBreakStrategy="balanced" variant="title">
        {t('onboarding.pledgeTitle')}
      </Text>
      <PledgeBody />
    </>
  );
}

function DailyReview() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <>
      <Text textBreakStrategy="balanced" variant="title">
        {t('onboarding.honestyTitle')}
      </Text>
      <View style={styles.grow} />
      <View style={styles.stages}>
        {DAILY.map((key, index) => (
          <Animated.View key={key} entering={enter(index + 1)} style={styles.stage}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.badge,
                  { borderColor: colors.brass, backgroundColor: `${colors.brass}${tint.subtle}` },
                ]}
              >
                <Text variant="label" style={{ color: colors.brass }}>
                  {formatAppNumber(index + 1)}
                </Text>
              </View>
              {index < DAILY.length - 1 && (
                <View style={[styles.line, { backgroundColor: `${colors.brass}${tint.strong}` }]} />
              )}
            </View>
            <View style={styles.stageText}>
              <Text textBreakStrategy="balanced" variant="sheetTitle">
                {t(`onboarding.${key}`)}
              </Text>
            </View>
          </Animated.View>
        ))}
      </View>
      <View style={styles.grow} />
      <Animated.View entering={enter(5)}>
        <Callout style={styles.flush}>{t('onboarding.privateNote')}</Callout>
      </Animated.View>
    </>
  );
}

function Portion() {
  const { t } = useTranslation();
  const { portion } = usePreferences();
  return (
    <>
      <Text textBreakStrategy="balanced" variant="title">
        {t('onboarding.portionTitle')}
      </Text>
      <Text textBreakStrategy="balanced" variant="body" tone="ink2">
        {t('onboarding.portionBody')}
      </Text>
      <View style={styles.grow} />
      <Animated.View entering={enter(2)} style={styles.portion}>
        <Pages pages={convert(portion, 'page').amount} />
        <PortionPicker size="large" />
      </Animated.View>
      <View style={styles.grow} />
    </>
  );
}

/** When to be reminded: each one off until chosen here, where the permission is asked. */
function Reminders() {
  const { t } = useTranslation();
  return (
    <>
      <Text textBreakStrategy="balanced" variant="title">
        {t('onboarding.remindersTitle')}
      </Text>
      <Text textBreakStrategy="balanced" variant="body" tone="ink2">
        {t('onboarding.remindersBody')}
      </Text>
      {(
        [
          ['reminder.title', 'reminder.hint', <ReminderSetting key="daily" />],
          [
            'encouragement.settingTitle',
            'encouragement.settingHint',
            <EncouragementSetting key="e" />,
          ],
          ['streakGuard.settingTitle', 'streakGuard.settingHint', <StreakGuardSetting key="g" />],
        ] as const
      ).map(([title, , setting], index) => (
        // Each setting is its own row: its title, its hint, its switch (docs/decisions.md#screens).
        <Animated.View key={title} entering={enter(index + 1)}>
          {setting}
        </Animated.View>
      ))}
    </>
  );
}

/** Ten pages to a row, half a juz; a row more whenever the portion outgrows them, up to two juz. */
const PER_ROW = 10;
const MAX_DRAWN = 40;
const PAGE_GAP = 6;

/** The portion as pages: the day's share filled in brass, half pages half filled. */
function Pages({ pages }: { pages: number }) {
  const { width } = useWindowDimensions();
  const room = Math.min(width, layout.maxWidth) - 2 * layout.gutter;
  const tile = Math.min(34, Math.floor((room - (PER_ROW - 1) * PAGE_GAP) / PER_ROW));
  const rows = Math.ceil(Math.min(Math.max(pages, PER_ROW), MAX_DRAWN) / PER_ROW);
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.pages}>
      {Array.from({ length: rows }, (_, row) => (
        <View key={row} style={styles.pageRow}>
          {Array.from({ length: PER_ROW }, (_, column) => {
            const index = row * PER_ROW + column;
            return <Page key={column} size={tile} fill={Math.min(1, Math.max(0, pages - index))} />;
          })}
        </View>
      ))}
    </View>
  );
}

function Page({ size, fill }: { size: number; fill: number }) {
  const { colors } = useTheme();
  const level = useMotionValue(fill);
  const style = useAnimatedStyle(() => ({ height: `${level.get() * 100}%` }));
  return (
    <View
      style={[
        styles.sheet,
        {
          width: size,
          height: Math.round(size * 1.4),
          borderColor: `${colors.brass}${tint.strong}`,
        },
      ]}
    >
      <Animated.View style={[styles.pageFill, { backgroundColor: colors.brass }, style]} />
    </View>
  );
}

const styles = StyleSheet.create({
  reminder: { gap: space.sm },
  screen: { flex: 1 },
  page: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.gutter,
    paddingTop: space.lg,
    paddingBottom: space.xl,
    gap: space.lg,
  },
  grow: { flexGrow: 1, minHeight: space.lg },
  flex: { flex: 1 },
  ltr: { direction: 'ltr', alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
  crown: { position: 'absolute' },
  centerText: { textAlign: 'center' },
  footer: {
    gap: space.md,
    paddingHorizontal: layout.gutter,
    paddingTop: space.md,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  welcome: { flexGrow: 1, gap: space.xl },
  titles: { gap: space.sm },
  // The three stages sit mid-page, their rail running between them.
  stages: {},
  stage: { flexDirection: 'row', gap: space.lg },
  flush: { marginHorizontal: 0 },
  portion: { gap: space.xl },
  rail: { alignItems: 'center', width: 36 },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { width: 1, flexGrow: 1, minHeight: space.lg, marginVertical: space.xs },
  stageText: { flex: 1, gap: space.xs, paddingBottom: space.xxl },
  pages: { gap: space.sm, alignItems: 'center' },
  pageRow: { flexDirection: 'row', gap: PAGE_GAP },
  sheet: {
    borderRadius: 3,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  pageFill: { width: '100%' },
});
