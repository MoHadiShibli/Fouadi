// The frame both glances share, the word card and the ayah card: it rises at the foot of the page,
// the page live above it, clear of the recitation's bar. A grabber and a swipe down or ✕ close it.
// Its subject sits large at the top; what follows moves with the steps. The next one lies to the
// left, as in the text, in both languages: its button is on the left, and a swipe moves along as
// the pages turn (a finger moving right brings the next).

import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  I18nManager,
  StyleSheet,
  View,
  useWindowDimensions,
  type HostInstance,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector, ScrollView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { PLAYER_SPACE, usePlayerShown } from '@/features/recitation/PlayerBar';
import { ARABIC_LINE } from '@/ui/Arabic';
import { haptic } from '@/ui/haptics';
import { Icon, type IconName } from '@/ui/icons';
import { useScreenReader } from '@/ui/screenReader';
import { Tap } from '@/ui/Tap';
import { MAX_FONT_SCALE, Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);
const RISE_MS = 300;
const RISE = SlideInDown.duration(RISE_MS).easing(EASE_SHEET);
const FALL = SlideOutDown.duration(200).easing(EASE_OUT);
/** How far the shown one slides as it leaves or comes, in points. */
const OUT = 36;
/** A swipe carried this far (its flick included) moves on. */
const COMMIT = 56;

/** Where a flick would come to rest (Apple's decay), for a quick short swipe to count. */
function project(velocity: number): number {
  'worklet';
  return ((velocity / 1000) * 0.998) / (1 - 0.998);
}

/** Past an edge the sheet follows less and less. */
function resist(overshoot: number, dimension: number): number {
  'worklet';
  return (overshoot * dimension * 0.55) / (dimension + 0.55 * Math.abs(overshoot));
}

/** Lines of a glance's text in sight at once: the page stays in view above a long tafsir. */
const LINES = 4;

/** Children laid out left to right in both languages. */
const leftToRight = () => ({ flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row' }) as const;

export interface GlanceSheetProps {
  /** What is shown, large at the top: the word, or the ayah's place. */
  readonly subject: ReactNode;
  /** What moves with the steps, under the subject. */
  readonly children: ReactNode;
  /** What stays as the steps move, above them. */
  readonly foot?: ReactNode;
  /** Identifies what is shown: when it changes after a step, it slides in from that side. */
  readonly shownKey: string;
  readonly hasNext: boolean;
  readonly hasPrevious: boolean;
  readonly nextLabel: string;
  readonly previousLabel: string;
  /** Moves to the next (+1) or previous (−1). */
  readonly onStep: (step: 1 | -1) => void;
  readonly onClose: () => void;
}

export function GlanceSheet({
  subject,
  children,
  foot,
  shownKey,
  hasNext,
  hasPrevious,
  nextLabel,
  previousLabel,
  onStep,
  onClose,
}: GlanceSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const playerShown = usePlayerShown();

  // A screen reader goes to the card once it has risen: it opens at the page's foot, after every
  // ayah, and would not be noticed there. The subject is a live region, so each step is heard.
  const spoken = useScreenReader();
  const subjectView = useRef<HostInstance>(null);
  useEffect(() => {
    if (!spoken) return;
    const timer = setTimeout(() => {
      if (subjectView.current)
        AccessibilityInfo.sendAccessibilityEvent(subjectView.current, 'focus');
    }, RISE_MS);
    return () => clearTimeout(timer);
  }, [spoken]);

  // Motion, on the UI thread: the sheet's way down while dragged, the shown one's way sideways.
  const drag = useSharedValue(0);
  const dragFrom = useSharedValue(0);
  const height = useSharedValue(400);
  const slide = useSharedValue(0);
  const fade = useSharedValue(1);
  const nextOpen = useSharedValue(false);
  const previousOpen = useSharedValue(false);
  useEffect(() => {
    nextOpen.set(hasNext);
    previousOpen.set(hasPrevious);
  }, [hasNext, hasPrevious, nextOpen, previousOpen]);

  // Kept fresh for the gestures, which call back after renders they did not see.
  const latest = useRef({ hasNext, hasPrevious, onStep, onClose });
  useEffect(() => {
    latest.current = { hasNext, hasPrevious, onStep, onClose };
  });
  /** Which way what is being shown comes in from, once it shows. */
  const coming = useRef<0 | 1 | -1>(0);

  const go = (step: 1 | -1) => {
    const open = step === 1 ? latest.current.hasNext : latest.current.hasPrevious;
    if (!open) {
      slide.set(withSpring(0, { duration: 300, dampingRatio: 1 }));
      fade.set(withTiming(1, { duration: 140 }));
      return;
    }
    haptic.tick();
    coming.current = step;
    latest.current.onStep(step);
  };
  const close = () => latest.current.onClose();

  useEffect(() => {
    const step = coming.current;
    coming.current = 0;
    if (step === 0) return;
    // What is shown now comes from the side the last one left by, and settles.
    slide.set(-step * OUT);
    slide.set(withSpring(0, { duration: 300, dampingRatio: 1 }));
    fade.set(withTiming(1, { duration: 180, easing: EASE_OUT }));
  }, [shownKey, slide, fade]);

  const along = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-10, 10],
    onUpdate: (event) => {
      'worklet';
      // A finger moving right brings the next, as it turns to the next page.
      const step = event.translationX > 0 ? 1 : -1;
      const open = step === 1 ? nextOpen.get() : previousOpen.get();
      slide.set(open ? event.translationX * 0.6 : resist(event.translationX, 160));
    },
    onDeactivate: (event) => {
      'worklet';
      const step = event.translationX > 0 ? 1 : -1;
      const open = step === 1 ? nextOpen.get() : previousOpen.get();
      const travel = event.translationX + project(event.velocityX);
      if (!event.canceled && open && Math.abs(travel) > COMMIT && Math.sign(travel) === step) {
        fade.set(withTiming(0, { duration: 120, easing: EASE_OUT }));
        slide.set(
          withTiming(step * OUT, { duration: 120, easing: EASE_OUT }, (finished) => {
            if (finished) scheduleOnRN(go, step);
          }),
        );
      } else {
        slide.set(withSpring(0, { duration: 300, dampingRatio: 0.8, velocity: event.velocityX }));
      }
    },
  });

  const down = usePanGesture({
    activeOffsetY: [-8, 8],
    failOffsetX: [-14, 14],
    onActivate: () => {
      'worklet';
      dragFrom.set(drag.get());
    },
    onUpdate: (event) => {
      'worklet';
      const moved = dragFrom.get() + event.translationY;
      drag.set(moved >= 0 ? moved : resist(moved, 120));
    },
    onDeactivate: (event) => {
      'worklet';
      const travel = drag.get() + project(event.velocityY);
      if (!event.canceled && travel > height.get() * 0.35) {
        drag.set(
          withSpring(
            height.get() + space.xxxl,
            { duration: 300, dampingRatio: 1, velocity: event.velocityY, overshootClamping: true },
            (finished) => {
              if (finished) scheduleOnRN(close);
            },
          ),
        );
      } else {
        drag.set(withSpring(0, { duration: 300, dampingRatio: 0.8, velocity: event.velocityY }));
      }
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: drag.get() }] }));
  const shownStyle = useAnimatedStyle(() => ({
    opacity: fade.get(),
    transform: [{ translateX: slide.get() }],
  }));

  return (
    <Animated.View
      entering={RISE}
      exiting={FALL}
      pointerEvents="box-none"
      style={[styles.place, { bottom: playerShown ? PLAYER_SPACE : space.sm }]}
    >
      <GestureDetector gesture={along}>
        <Animated.View
          onLayout={(event: LayoutChangeEvent) => height.set(event.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.hairline },
            sheetStyle,
          ]}
        >
          <GestureDetector gesture={down}>
            <View style={styles.head}>
              <View style={[styles.grabber, { backgroundColor: colors.hairline }]} />
              <View style={styles.headRow}>
                <View style={styles.side} />
                <Animated.View
                  ref={subjectView}
                  accessible
                  accessibilityLiveRegion="polite"
                  style={[styles.subject, shownStyle]}
                >
                  {subject}
                </Animated.View>
                <Tap
                  accessibilityRole="button"
                  accessibilityLabel={t('mushaf.close')}
                  hitSlop={8}
                  onPress={close}
                  style={styles.side}
                >
                  <Icon name="cross" color={colors.ink3} size={18} />
                </Tap>
              </View>
            </View>
          </GestureDetector>
          <Animated.View style={[styles.body, shownStyle]}>{children}</Animated.View>
          {foot}
          <View style={[styles.steps, leftToRight()]}>
            <Step icon="left" label={nextLabel} disabled={!hasNext} onPress={() => go(1)} />
            <Step
              icon="right"
              label={previousLabel}
              disabled={!hasPrevious}
              onPress={() => go(-1)}
              iconLast
            />
          </View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

/**
 * The text of a glance: four lines, and the rest by scrolling. Its `key` names what it holds, so the
 * next text starts at its top.
 */
export function GlanceText({ children }: { children: ReactNode }) {
  const { fontScale } = useWindowDimensions();
  const maxHeight = LINES * ARABIC_LINE * Math.min(fontScale, MAX_FONT_SCALE);
  return (
    <ScrollView style={{ maxHeight }} nestedScrollEnabled>
      {children}
    </ScrollView>
  );
}

/** A step to the next or previous: its arrow on the outer side. */
function Step({
  icon,
  label,
  disabled,
  onPress,
  iconLast = false,
}: {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
  iconLast?: boolean;
}) {
  const { colors } = useTheme();
  const parts: ReactNode[] = [
    <Icon key="icon" name={icon} color={colors.brass} size={18} />,
    <Text key="label" variant="label" tone="brass">
      {label}
    </Text>,
  ];
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={[styles.step, leftToRight(), disabled && styles.disabled]}
    >
      {iconLast ? parts.reverse() : parts}
    </Tap>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: space.md, right: space.md },
  sheet: {
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
    borderRadius: radius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 8,
  },
  head: { alignItems: 'center', paddingTop: space.sm },
  grabber: { width: 36, height: 4, borderRadius: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  side: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  subject: { flex: 1, alignItems: 'center' },
  body: { gap: space.sm },
  steps: { justifyContent: 'space-between', alignItems: 'center' },
  step: { alignItems: 'center', gap: space.xs, minHeight: 44 },
  disabled: { opacity: 0.35 },
});
