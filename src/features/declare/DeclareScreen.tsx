// Choosing what you already memorize: two ways to the same data, because the two cases differ.
// Someone holding a few surahs taps them on
// the heart; someone holding thirty juz ticks the list. Pressing and holding a
// surah opens its ayah wheels, for a surah held in part.
//
// Nothing is written until Continue, and then only the difference from what
// history already says: ayat newly held and ayat let go. Everything declared
// lands as memorized but "not yet assessed": a claim is not a measurement.
// Settings opens it as a screen; onboarding as a step, with a Skip.

import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Zone } from '@/features/heart/geometry';
import { HEART_VIEWBOX } from '@/features/heart/geometry';
import { HeartMap } from '@/features/heart/HeartMap';
import { rangeText } from '@/features/heart/rangeText';
import { ZoneChips } from '@/features/heart/ZoneChips';
import { useSaveEvent } from '@/features/logging/useSaveEvent';
import { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import { surahSpan } from '@/quran/ranges';
import { createCoverageEvents } from '@/state/coverageEvents';
import { appStore } from '@/state/deviceStore';
import { Button } from '@/ui/Button';
import { Checkbox } from '@/ui/Checkbox';
import { Chevron } from '@/ui/Chevron';
import { haptic } from '@/ui/haptics';
import { Header } from '@/ui/Header';
import { Section } from '@/ui/Blocks';
import { Group } from '@/ui/List';
import { PageFade } from '@/ui/Ornament';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space, target } from '@/ui/tokens';

import { declareStore, useDeclared } from './declareStore';
import {
  claimRows,
  juzChoices,
  surahChoices,
  type JuzChoice,
  type SurahChoice,
} from './declareView';
import { coverageChanges, holdOf, type Hold } from './selection';

/** What the heart last did, said aloud: a small region is hard to see change. */
interface Touched {
  readonly surahId: number;
  readonly held: boolean;
}

export function DeclareScreen({
  onSaved,
  onSkip,
  eyebrow,
  progress,
}: {
  /** Called once the choice is saved, or at once when it changes nothing. */
  readonly onSaved: () => void;
  /** Present when this is a step that can be passed over; without it the screen has a back chevron. */
  readonly onSkip?: () => void;
  /** As a step: which one it is, above the title. */
  readonly eyebrow?: string;
  /** As a step: the dots that show where in the run it is, above the button. */
  readonly progress?: ReactNode;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const language = appLanguage();
  // The choice starts from what history already holds. Set before the first
  // read of it below, so the very first frame already shows it.
  useState(() => {
    declareStore.getState().start(appStore.getState().replay.memorized);
  });
  const mask = useDeclared();
  const [zone, setZone] = useState<Zone | null>(null);
  // What scrolls under the header fades into the page, as on every page (ui/Screen).
  const [scrollTop, setScrollTop] = useState<number | null>(null);
  const scrolled = useSharedValue(0);
  const [touched, setTouched] = useState<Touched | null>(null);
  const { save, saving, saveError } = useSaveEvent(onSaved);

  const rows = useMemo(() => claimRows(mask), [mask]);
  const juz = useMemo(() => juzChoices(mask), [mask]);
  const [showSurahs, setShowSurahs] = useState(false);
  const surahs = useMemo(() => (showSurahs ? surahChoices(mask) : []), [showSurahs, mask]);
  const marked = juz.filter((choice) => choice.hold === 'all').length;

  const { width: screen, height: tall } = useWindowDimensions();
  // The whole heart at the page's width, at its own proportions, no taller than half the screen, so
  // the heart and its zones fit without scrolling; the lists under them are for whoever would
  // rather choose from a list.
  const mapWidth = Math.min(
    screen,
    Math.round((tall * 0.5 * HEART_VIEWBOX.width) / HEART_VIEWBOX.height),
  );
  const mapSize = {
    width: mapWidth,
    height: Math.round((mapWidth * HEART_VIEWBOX.height) / HEART_VIEWBOX.width),
  };

  const zoneRows = zone === null ? [] : rows.filter((row) => row.zone === zone);
  const zoneHeld = zoneRows.filter((row) => row.summary.memorizedAyahs > 0).length;

  const chooseSurah = (surahId: number) => {
    declareStore.getState().toggleSurah(surahId);
    haptic.light();
    const after = holdOf(declareStore.getState().mask, surahSpan(surahId));
    setTouched({ surahId, held: after !== 'none' });
  };

  const openRange = (surahId: number) => {
    haptic.medium();
    router.push({ pathname: '/declare/[id]', params: { id: String(surahId) } });
  };

  const confirm = () => {
    const changes = coverageChanges(appStore.getState().replay.memorized, mask);
    if (changes.added.length === 0 && changes.removed.length === 0) {
      onSaved();
      return;
    }
    void save(JSON.stringify(changes), (stamp) => createCoverageEvents({ ...stamp, ...changes }));
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.ground }]}>
      <Header
        title={t('declare.title')}
        subtitle={t('declare.sub')}
        eyebrow={eyebrow}
        backLabel={onSkip === undefined ? t('history.back') : undefined}
        end={
          onSkip === undefined ? undefined : (
            <Pressable accessibilityRole="button" hitSlop={10} onPress={onSkip}>
              <Text variant="label" tone="brass">
                {t('declare.skip')}
              </Text>
            </Pressable>
          )
        }
      />
      <ScrollView
        onLayout={(event) => setScrollTop(event.nativeEvent.layout.y)}
        onScroll={(event) => scrolled.set(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scroll}
      >
        {zone !== null && (
          <View style={styles.zoneBar}>
            <View style={styles.flex}>
              <Text variant="label">{t(`zones.${zone}`)}</Text>
              <Text variant="caption" tone="ink3">
                {t('heart.zoneSub', { total: zoneRows.length, held: zoneHeld })}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => setZone(null)}
              style={styles.back}
            >
              <Chevron color={colors.brass} size={13} reverse />
              <Text variant="label" tone="brass">
                {t('heart.back')}
              </Text>
            </Pressable>
          </View>
        )}

        <View style={styles.mapFrame}>
          <HeartMap
            rows={rows}
            size={mapSize}
            focus={zone}
            onFocus={setZone}
            onSurah={chooseSurah}
            onHold={openRange}
            tapZooms={false}
          />
        </View>
        <ZoneChips rows={rows} focus={zone} onFocus={setZone} />

        {/* What the last tap did; a stable line, so the page below never jumps. */}
        <Text variant="caption" tone="ink2" accessibilityLiveRegion="polite" style={styles.touched}>
          {touched === null
            ? ''
            : t(touched.held ? 'declare.chosen' : 'declare.removed', {
                surah: surahName(touched.surahId, language),
              })}
        </Text>

        <Section title={t('declare.juzTitle')} meta={t('declare.juzMarked', { count: marked })} />
        <Group>
          {juz.map((choice) => (
            <JuzRow
              key={choice.juz}
              choice={choice}
              onPress={() => {
                haptic.tick();
                declareStore.getState().toggleJuz(choice.juz);
              }}
            />
          ))}
        </Group>

        {/* The same choice by surah, in a list: for someone who does not use the drawing, and
            for finding a surah by name. Folded away until asked for, since it is long. */}
        <Button
          variant="quiet"
          label={t(showSurahs ? 'declare.hideSurahs' : 'declare.showSurahs')}
          onPress={() => setShowSurahs((shown) => !shown)}
          style={styles.fold}
        />
        {showSurahs && (
          <Group style={styles.surahs}>
            {surahs.map((choice) => (
              <SurahRow
                key={choice.surahId}
                choice={choice}
                onPress={() => {
                  haptic.tick();
                  declareStore.getState().toggleSurah(choice.surahId);
                }}
                onLongPress={() => openRange(choice.surahId)}
              />
            ))}
          </Group>
        )}
      </ScrollView>
      {scrollTop !== null && <PageFade top={scrollTop} scrolled={scrolled} />}

      <View
        style={[
          styles.footer,
          { borderColor: colors.hairline, paddingBottom: insets.bottom + space.md },
        ]}
      >
        {progress}
        {saveError && (
          <Text accessibilityRole="alert" variant="caption" style={styles.note}>
            {t('declare.saveFailed')}
          </Text>
        )}
        <Button label={t('declare.continue')} onPress={confirm} disabled={saving} />
      </View>
    </View>
  );
}

const holdWords = (hold: Hold) =>
  hold === 'all' ? 'declare.holdAll' : hold === 'part' ? 'declare.holdPart' : 'declare.holdNone';

/** A choosable row: its tick, its number, a line on what it is, and how much of it is chosen. */
function ChoiceRow({
  number,
  title,
  detail,
  hold,
  label,
  onPress,
  onLongPress,
  longPressLabel,
}: {
  number: number;
  title: string;
  /** Beneath the title, before how much is chosen. */
  detail?: string;
  hold: Hold;
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  longPressLabel?: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const state = t(holdWords(hold));
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: hold === 'all' ? true : hold === 'part' ? 'mixed' : false }}
      accessibilityValue={{ text: state }}
      accessibilityActions={
        onLongPress && longPressLabel ? [{ name: 'longpress', label: longPressLabel }] : undefined
      }
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onLongPress?.();
      }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.juz, pressed && { backgroundColor: colors.control }]}
    >
      <Checkbox state={hold} />
      <Text variant="surah" style={styles.number}>
        {formatAppNumber(number)}
      </Text>
      <View style={styles.flex}>
        <Text variant="caption" tone="ink2" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" tone="ink3">
          {detail === undefined ? state : `${detail}${t('log.listSeparator')}${state}`}
        </Text>
      </View>
    </Pressable>
  );
}

/** One juz: the ayat it spans. */
function JuzRow({ choice, onPress }: { choice: JuzChoice; onPress: () => void }) {
  const { t } = useTranslation();
  const range = rangeText(choice.span, t);
  return (
    <ChoiceRow
      number={choice.juz}
      title={range}
      hold={choice.hold}
      label={`${t('declare.markJuz', { juz: choice.juz })}, ${range}`}
      onPress={onPress}
    />
  );
}

/** One surah: its length. Pressing and holding it opens its ayat. */
function SurahRow({
  choice,
  onPress,
  onLongPress,
}: {
  choice: SurahChoice;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { t } = useTranslation();
  const name = surahName(choice.surahId, appLanguage());
  return (
    <ChoiceRow
      number={choice.surahId}
      title={name}
      detail={t('units.ayat', { count: choice.ayahs })}
      hold={choice.hold}
      label={t('declare.markSurah', { surah: name })}
      onPress={onPress}
      onLongPress={onLongPress}
      longPressLabel={t('declare.chooseAyat', { surah: name })}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { paddingBottom: space.xl },
  flex: { flex: 1 },
  zoneBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingBottom: space.sm,
  },
  back: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  touched: { textAlign: 'center', minHeight: 20, paddingTop: space.sm },
  juz: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.min + space.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  surahs: { paddingTop: space.md },
  number: { width: 32, textAlign: 'center' },
  mapFrame: { alignItems: 'center' },
  fold: { alignSelf: 'center', marginTop: space.md },
  footer: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  note: { textAlign: 'center' },
});
