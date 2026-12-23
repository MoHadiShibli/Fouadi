// The log sheet: what was recited, then the mistakes in each surah. A log holds
// one or more passages; each reads as a sentence, "from [Al-Baqarah 224] to
// [Al Imran 102]", and tapping either end opens a surah wheel and an ayah wheel
// for it, with chips that snap that end to the start or end of its surah, page
// or juz. Mistakes are entered per surah the passages touch. One entry is one sitting, with a
// recitation count per passage and total mistakes across those recitations. Under the title, the
// session's time and length: untouched it is logged as now with no length; tapping either opens
// day, hour and minutes wheels.
//
// Saves to the event log. The Reviews home opens it with passages ready (a
// suggested review, as a `passages` route parameter); without them it starts
// at Al-Fatihah. History opens it on an earlier sitting (an `edit` route
// parameter) to correct or delete it: the same sheet, filled in, saving only
// what changed.
//
// A sitting is recited from memory (غيبًا) or read from the mushaf (نظرًا). A reading has no
// mistakes, so that section leaves; its counter counts readings. A reading is reading, not
// memorization: it adds nothing to the wird, and the button says what is logged («سجّل حفظك», «سجّل
// مراجعتك», «سجّل وِردك» for both, «سجّل قراءتك»). Changing how an earlier sitting was done
// replaces it: the old entry is deleted and a new one logged, in one save.
//
// The redesign's order (docs/decisions.md#screens): the passages and the mistakes first; how,
// when and how long below them, as quiet controls; a line saying what the log adds to
// today's wird; the save button always in view, even with wheels open; a passage not yet
// held carries «حفظ جديد». The Mushaf's own sittings count by themselves, so the sheet no
// longer offers them.

import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { localTimestamp } from '@/engine/time';
import { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import { JUZ_COUNT, PAGE_COUNT } from '@/quran/divisions';
import { surahParts, surahSpan, type Span, type SurahPart } from '@/quran/ranges';
import { ayahOfOrdinal, surahOfOrdinal, surahs } from '@/quran/reference';
import { appStore, useAppStore } from '@/state/deviceStore';
import {
  createReadingReviewEvent,
  createReviewDeleteEvent,
  createReviewEditEvent,
  createSessionReviewEvent,
} from '@/state/reviewEvent';
import { SheetLines } from '@/ui/Ornament';
import { Button } from '@/ui/Button';
import { haptic } from '@/ui/haptics';
import { appear, disappear, enter, relayout } from '@/ui/motion';
import { Chip } from '@/ui/Chip';
import { Segmented } from '@/ui/Segmented';
import { Stepper } from '@/ui/Stepper';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { bands, radius, space, target } from '@/ui/tokens';
import { numberLabels, Wheel } from '@/ui/Wheel';
import { useEdgeFade } from '@/ui/EdgeFade';
import { SheetGrabber, useSheetMaxHeight } from '@/ui/SheetFrame';

import { editChanges, mistakesOf, passagesOf } from './editChanges';
import { dayLabels, fullDate, hourLabel, lengthLabel, whenLabel } from './timeLabels';
import { useSaveEvent } from './useSaveEvent';
import {
  DAYS_BACK,
  LENGTH_HOURS,
  NOW,
  hourRows,
  joinLength,
  splitLength,
  timeOf,
  whenOf,
  withDay,
  type When,
} from './when';

import {
  ayahRanges,
  decodePassages,
  isWholeSurah,
  logKind,
  nextPassage,
  pointOf,
  sessionContent,
  snapEnd,
  unitOfEnd,
  unitNumberAt,
  wholeUnits,
  withAyah,
  withUnit,
  type End,
  type RecitationSpan,
  type Unit,
} from './passages';

/** The save button for each kind of log. */
const ADD_LABELS = {
  reading: 'log.addReading',
  memorize: 'log.addMemorize',
  review: 'log.addReview',
  wird: 'log.addWird',
} as const;

export interface Editing {
  readonly index: number;
  readonly end: End;
}

const UNITS: readonly Unit[] = ['surah', 'page', 'juz'];
type Method = 'memory' | 'reading';
const METHODS: readonly Method[] = ['memory', 'reading'];
/** Each chip snaps the end being edited: the start back, the end forward. */
const SNAP_LABEL = {
  from: { surah: 'log.startOfSurah', page: 'log.startOfPage', juz: 'log.startOfJuz' },
  to: { surah: 'log.endOfSurah', page: 'log.endOfPage', juz: 'log.endOfJuz' },
} as const;

export function LogSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const edge = useEdgeFade(colors.surface);
  const insets = useSafeAreaInsets();
  const sheetMaxHeight = useSheetMaxHeight();
  const language = appLanguage();
  /** When the sheet opened: "now" for a log made straight after the sitting. */
  const [opened] = useState(() => Date.now());
  const { save, saving, saveError } = useSaveEvent(() => router.back());
  const {
    passages: prefill,
    edit,
    method: askedMethod,
    at,
    minutes,
  } = useLocalSearchParams<{
    passages?: string;
    edit?: string;
    method?: string;
    at?: string;
    minutes?: string;
  }>();
  /** The earlier sitting being corrected, when opened from History. Legacy logs are not editable. */
  const [original] = useState(() => {
    const found = edit
      ? appStore.getState().replay.reviews.find((review) => review.id === edit)
      : undefined;
    return found?.mode === 'session' || found?.mode === 'reading' ? found : undefined;
  });
  const [method, setMethod] = useState<Method>(() =>
    (original ? original.mode === 'reading' : askedMethod === 'reading') ? 'reading' : 'memory',
  );
  const reading = method === 'reading';
  const [passages, setPassages] = useState<readonly RecitationSpan[]>(() =>
    original
      ? passagesOf(original)
      : (decodePassages(prefill) ?? [surahSpan(1)]).map((span) => ({ ...span, recitations: 1 })),
  );
  const [editing, setEditing] = useState<Editing | null>(null);
  const [mistakes, setMistakes] = useState<Readonly<Record<number, number>>>(() =>
    original ? mistakesOf(original) : {},
  );
  const [initialWhen] = useState<When>(() => {
    if (original) return whenOf(original.recitedAt, opened);
    // A sitting the Mushaf offers to log starts at its own time (openLog's `at`).
    const asked = Number(at);
    return at && Number.isFinite(asked) && asked < opened ? whenOf(asked, opened) : NOW;
  });
  const [when, setWhen] = useState<When>(initialWhen);
  const [duration, setDuration] = useState<number | null>(() => {
    if (original) return original.durationMinutes;
    const asked = Number(minutes);
    return minutes && Number.isInteger(asked) && asked > 0 ? asked : null;
  });
  /** The session's open wheels, if any: its time, or its length. */
  const [timing, setTiming] = useState<'when' | 'length' | null>(null);

  const parts = useMemo(() => surahParts(passages), [passages]);
  const time = whenLabel(when, opened);
  const date = fullDate(when.daysAgo, opened);
  const length = duration === null ? null : lengthLabel(duration);

  const history = useAppStore((state) => state.replay);
  /** A passage with an ayah not held yet: new memorization. */
  const isNew = (passage: Span) =>
    history.memorized.subarray(passage.from, passage.to + 1).includes(0);
  /** What the save button says: what is being logged. */
  const addLabel = t(ADD_LABELS[logKind(passages, history.memorized, reading)]);

  const partLabel = (part: SurahPart) => {
    const name = surahName(part.surahId, language);
    if (isWholeSurah(part)) return name;
    const spans = ayahRanges(part);
    const ranges = spans.map(([first, lastAyah]) =>
      first === lastAyah
        ? formatAppNumber(first)
        : `${formatAppNumber(first)}–${formatAppNumber(lastAyah)}`,
    );
    // «آية» or «الآيتان» or «الآيات», by how many ayat the ranges hold.
    const count = spans.reduce((sum, [first, lastAyah]) => sum + lastAyah - first + 1, 0);
    return t('log.part', { surah: name, ranges: ranges.join(t('log.listSeparator')), count });
  };

  // One set of wheels is open at a time: a passage end's, the session's time or its length.
  const toggleTiming = (part: 'when' | 'length') => {
    setEditing(null);
    setTiming((open) => (open === part ? null : part));
  };

  const setCount = (surahId: number, count: number) =>
    setMistakes((current) => ({ ...current, [surahId]: count }));

  /** A new entry for this sitting, as the sheet now holds it. */
  const logged = (
    stamp: { id: string; recordedAt: string },
    events: Parameters<typeof createSessionReviewEvent>[1],
  ) => {
    const content = sessionContent(passages, mistakes);
    const recitedAt = localTimestamp(new Date(timeOf(when, opened)));
    const timing = {
      ...(when.hour === null ? {} : { timePrecision: 'hour' as const }),
      ...(duration === null ? {} : { durationMinutes: duration }),
    };
    return reading
      ? createReadingReviewEvent({ ...stamp, ...timing, recitedAt, passages: content.passages })
      : createSessionReviewEvent({ ...content, ...timing, ...stamp, recitedAt }, events);
  };

  const add = () => {
    const switched = original !== undefined && (original.mode === 'reading') !== reading;
    if (original && switched) {
      // How it was done changed: the old entry gives way to a new one, in one save.
      Alert.alert(t('log.switchTitle'), t('log.switchBody'), [
        { text: t('log.cancel'), style: 'cancel' },
        {
          text: t('log.switchConfirm'),
          onPress: () =>
            void save(`switch:${original.id}:${method}`, (stamp, events) => [
              createReviewDeleteEvent({ ...stamp, targetId: original.id }),
              logged(
                { id: `${stamp.id}:${method}`, recordedAt: stamp.recordedAt },
                events.filter((event) => event.id !== original.id),
              ),
            ]),
        },
      ]);
      return;
    }
    if (original) {
      // Only the time the learner picked is rewritten; left alone it stays as logged.
      const picked = JSON.stringify(when) !== JSON.stringify(initialWhen);
      const changes = editChanges(original, {
        passages,
        mistakes,
        time: picked ? timeOf(when, opened) : null,
        toTheHour: when.hour !== null,
        durationMinutes: duration,
      });
      if (changes === null) {
        router.back();
        return;
      }
      void save(`edit:${original.id}:${JSON.stringify(changes)}`, (stamp) =>
        createReviewEditEvent({ ...stamp, targetId: original.id, changes, reading }),
      );
      return;
    }
    const key = { method, passages, mistakes: reading ? {} : mistakes, when, duration };
    void save(JSON.stringify(key), (stamp, events) => logged(stamp, events));
  };

  const confirmDelete = () => {
    if (!original) return;
    haptic.warning();
    const wasReading = original.mode === 'reading';
    Alert.alert(
      t(wasReading ? 'log.deleteReadingTitle' : 'log.deleteTitle'),
      t(wasReading ? 'log.deleteReadingBody' : 'log.deleteBody'),
      [
        { text: t('log.cancel'), style: 'cancel' },
        {
          text: t('log.delete'),
          style: 'destructive',
          onPress: () =>
            void save(`delete:${original.id}`, (stamp) =>
              createReviewDeleteEvent({ ...stamp, targetId: original.id }),
            ),
        },
      ],
    );
  };

  return (
    <View style={{ maxHeight: sheetMaxHeight }}>
      <SheetLines />
      <ScrollView
        onScroll={edge.onScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        style={styles.scroll}
        contentContainerStyle={styles.sheet}
      >
        <SheetGrabber />

        <View pointerEvents={saving ? 'none' : 'auto'}>
          <View style={styles.header}>
            <Text variant="sheetTitle">
              {original
                ? t(original.mode === 'reading' ? 'log.editReadingTitle' : 'log.editTitle')
                : t(reading ? 'log.titleReading' : 'log.title')}
            </Text>
          </View>
          <Animated.View layout={relayout} style={styles.section}>
            <Text variant="row" tone="ink3">
              {t('log.passages')}
            </Text>
            <PassagesField
              passages={passages}
              onChange={setPassages}
              counted={reading ? 'readings' : 'recitations'}
              editing={editing}
              onEditing={(next) => {
                if (next) setTiming(null);
                setEditing(next);
              }}
              isNew={original ? undefined : isNew}
            />
          </Animated.View>

          {!reading && (
            <Animated.View
              entering={appear}
              exiting={disappear}
              layout={relayout}
              style={[styles.rule, { backgroundColor: colors.hairline }]}
            />
          )}
          {!reading && (
            <Animated.View
              entering={appear}
              exiting={disappear}
              layout={relayout}
              style={styles.section}
            >
              <Text variant="row" tone="ink3">
                {t('log.mistakes')}
              </Text>
              {parts.length === 1 ? (
                // One surah: the big counter, centred.
                <Stepper
                  value={mistakes[parts[0]!.surahId] ?? 0}
                  onChange={(count) => setCount(parts[0]!.surahId, count)}
                  increaseLabel={t('log.increase')}
                  decreaseLabel={t('log.decrease')}
                />
              ) : (
                // Several: a row per surah, each counter at the end edge.
                <View>
                  {parts.map((part, index) => {
                    const label = partLabel(part);
                    return (
                      <View
                        key={part.surahId}
                        style={[
                          styles.part,
                          index < parts.length - 1 && {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderColor: colors.hairline,
                          },
                        ]}
                      >
                        {/* Changing text keeps a stable width: see "Dynamic text" in AGENTS.md. */}
                        <Text variant="row" style={styles.flex}>
                          {label}
                        </Text>
                        <Stepper
                          size="compact"
                          value={mistakes[part.surahId] ?? 0}
                          onChange={(count) => setCount(part.surahId, count)}
                          increaseLabel={t('log.increaseIn', { surah: label })}
                          decreaseLabel={t('log.decreaseIn', { surah: label })}
                        />
                      </View>
                    );
                  })}
                </View>
              )}
            </Animated.View>
          )}
          <Animated.View
            layout={relayout}
            style={[styles.rule, { backgroundColor: colors.hairline }]}
          />
          <Animated.View layout={relayout} style={styles.how}>
            <Segmented
              options={METHODS.map((key) => ({ key, label: t(`log.method.${key}`) }))}
              value={method}
              onChange={setMethod}
            />
            <View style={styles.timing}>
              <Pill
                value={time}
                caption={date}
                accessibilityLabel={t('log.whenLabel', {
                  when: t('log.dayDate', { day: time, date }),
                })}
                active={timing === 'when'}
                onPress={() => toggleTiming('when')}
              />
              <Pill
                value={length ?? `+ ${t('log.addDuration')}`}
                caption={t('log.sessionLength')}
                accessibilityLabel={t('log.durationLabel', {
                  duration: length ?? t('log.addDuration'),
                })}
                active={timing === 'length'}
                prompt={length === null}
                onPress={() => toggleTiming('length')}
              />
            </View>
            {timing === 'when' && (
              <Animated.View entering={appear} exiting={disappear}>
                <WhenEditor
                  when={when}
                  opened={opened}
                  onChange={setWhen}
                  onDone={() => setTiming(null)}
                />
              </Animated.View>
            )}
            {timing === 'length' && (
              <Animated.View entering={appear} exiting={disappear}>
                <LengthEditor
                  length={duration}
                  onChange={setDuration}
                  onDone={() => setTiming(null)}
                />
              </Animated.View>
            )}
          </Animated.View>
        </View>
        {saveError && (
          <Text accessibilityRole="alert" variant="caption" style={styles.feedback}>
            {t('log.saveError')}
          </Text>
        )}
        {saving && (
          <Text accessibilityLiveRegion="polite" variant="caption" style={styles.feedback}>
            {t('log.saving')}
          </Text>
        )}
      </ScrollView>
      {edge.fade}
      {/* Pinned under the scrolling part, so open wheels never push it out of sight. */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Button label={original ? t('log.saveEdit') : addLabel} onPress={add} disabled={saving} />
        {original && (
          <Button
            variant="quiet"
            label={t('log.delete')}
            onPress={confirmDelete}
            disabled={saving}
            // A destructive action wears the weak band's colour, never the brass of the rest.
            textColor={bands.weak}
            style={styles.delete}
          />
        )}
      </View>
    </View>
  );
}

/**
 * The passages, each a sentence "from [Al-Baqarah 224] to [Al Imran 102]" whose ends open the juz,
 * surah (or page) and ayah wheels, with a count of recitations or readings when `counted`; passages
 * are added and removed here. Shared by the log sheet and the goal sheet (goals pick ranges as
 * logging does).
 */
export function PassagesField({
  passages,
  onChange,
  counted,
  editing,
  onEditing,
  isNew,
  single = false,
}: {
  passages: readonly RecitationSpan[];
  onChange: (passages: readonly RecitationSpan[]) => void;
  counted: 'recitations' | 'readings' | null;
  editing: Editing | null;
  onEditing: (editing: Editing | null) => void;
  /** Marks a passage «حفظ جديد» when some of it is not held yet (the log sheet). */
  isNew?: (passage: Span) => boolean;
  /** One passage only, with no way to add another (the recitation's passage). */
  single?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  // A key per passage that stays with it, so removing one animates that one away.
  const [keys, setKeys] = useState<readonly number[]>(() => passages.map((_, i) => i));
  const nextKey = useRef(keys.length);
  const [pickBy, setPickBy] = useState<PickBy>('surah');
  const surahLabels = useMemo(() => surahs.map((s) => surahName(s.id, language)), [language]);
  const reading = counted === 'readings';

  const point = (passage: Span, end: End) => {
    const { surahId, ayah } = pointOf(passage, end);
    return t('log.point', { surah: surahName(surahId, language), ayah });
  };
  const replace = (index: number, passage: Span) =>
    onChange(
      passages.map((p, i) => (i === index ? { ...passage, recitations: p.recitations } : p)),
    );
  const toggle = (index: number, end: End) =>
    onEditing(editing?.index === index && editing.end === end ? null : { index, end });
  const addPassage = () => {
    onChange([...passages, { ...nextPassage(passages), recitations: 1 }]);
    setKeys((current) => [...current, nextKey.current++]);
    onEditing({ index: passages.length, end: 'from' });
  };
  const removePassage = (index: number) => {
    onChange(passages.filter((_, i) => i !== index));
    setKeys((current) => current.filter((_, i) => i !== index));
    onEditing(null);
  };
  const setRecitations = (index: number, recitations: number) =>
    onChange(passages.map((p, i) => (i === index ? { ...p, recitations } : p)));

  return (
    <>
      <View style={styles.passages}>
        {passages.map((passage, index) => {
          const active = editing?.index === index ? editing.end : null;
          return (
            <Animated.View
              key={keys[index] ?? index}
              entering={enter(0)}
              exiting={disappear}
              layout={relayout}
              style={styles.passage}
            >
              {passages.length > 1 && (
                <View style={styles.passageHeader}>
                  <Text variant="label" tone="ink2" style={styles.flex}>
                    {t('log.passage', { n: index + 1 })}
                  </Text>
                  <Remove label={t('log.removePassage')} onPress={() => removePassage(index)} />
                </View>
              )}
              <View style={styles.sentence}>
                <Text variant="row" tone="ink3">
                  {t('log.from')}
                </Text>
                <Token
                  label={point(passage, 'from')}
                  accessibilityLabel={t('log.startOf', { point: point(passage, 'from') })}
                  active={active === 'from'}
                  onPress={() => toggle(index, 'from')}
                />
                <Text variant="row" tone="ink3">
                  {t('log.to')}
                </Text>
                <Token
                  label={point(passage, 'to')}
                  accessibilityLabel={t('log.endOf', { point: point(passage, 'to') })}
                  active={active === 'to'}
                  onPress={() => toggle(index, 'to')}
                />
              </View>
              {/* Both ends at once: the whole surahs, pages or juz the passage touches. */}
              <View style={styles.wholes}>
                {UNITS.map((unit) => {
                  const whole = wholeUnits(passage, unit);
                  const several =
                    unitNumberAt(passage.from, unit) !== unitNumberAt(passage.to, unit);
                  return (
                    <Chip
                      key={unit}
                      fill
                      label={t(`log.whole.${unit}${several ? 's' : ''}`)}
                      selected={whole.from === passage.from && whole.to === passage.to}
                      onPress={() => replace(index, whole)}
                    />
                  );
                })}
              </View>
              {isNew?.(passage) && (
                <Text variant="caption" style={[styles.newTag, { color: colors.brass }]}>
                  {t('log.newMemorization')}
                </Text>
              )}
              {counted !== null && (
                <View style={styles.recitations}>
                  <Text variant="row" tone="ink3" style={styles.flex}>
                    {reading ? t('log.readings') : t('log.recitations')}
                  </Text>
                  <Stepper
                    size="compact"
                    min={1}
                    value={passage.recitations}
                    onChange={(count) => setRecitations(index, count)}
                    increaseLabel={
                      reading
                        ? t('log.increaseReadings', { passage: index + 1 })
                        : t('log.increaseRecitations', { passage: index + 1 })
                    }
                    decreaseLabel={
                      reading
                        ? t('log.decreaseReadings', { passage: index + 1 })
                        : t('log.decreaseRecitations', { passage: index + 1 })
                    }
                  />
                </View>
              )}
              {active !== null && (
                <Editor
                  passage={passage}
                  end={active}
                  pickBy={pickBy}
                  onPickBy={setPickBy}
                  surahLabels={surahLabels}
                  onChange={(next) => {
                    replace(index, next);
                    // An end moved before the start became the start: the wheels follow it.
                    if (active === 'to' && next.from !== passage.from)
                      onEditing({ index, end: 'from' });
                  }}
                  onDone={() => onEditing(null)}
                />
              )}
            </Animated.View>
          );
        })}
      </View>
      {!single && (
        <Animated.View layout={relayout}>
          <Button
            variant="quiet"
            label={`+ ${t('log.addPassage')}`}
            onPress={addPassage}
            style={styles.addPassage}
          />
        </Animated.View>
      )}
    </>
  );
}

/** One end of a passage. A stable half-width box, so its changing text never shrink-wraps. */
function Token({
  label,
  accessibilityLabel,
  active,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ expanded: active }}
      hitSlop={2}
      onPress={onPress}
      style={({ pressed }) => [
        styles.token,
        active
          ? { borderColor: colors.brass, backgroundColor: `${colors.brass}1F` }
          : { borderColor: colors.hairline, backgroundColor: colors.control },
        pressed && styles.pressed,
      ]}
    >
      <Text variant="row" style={[styles.centered, active && { color: colors.brass }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * The session's time or length, under the title: the choice, with what it is
 * beneath (the date, or "session length"). A stable half-width pill, so its
 * changing text never shrink-wraps. A prompt (no length yet) reads in brass.
 */
function Pill({
  value,
  caption,
  accessibilityLabel,
  active,
  prompt = false,
  onPress,
}: {
  value: string;
  caption: string;
  accessibilityLabel: string;
  active: boolean;
  prompt?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ expanded: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        active
          ? { borderColor: colors.brass, backgroundColor: `${colors.brass}1F` }
          : { borderColor: `${colors.ink3}55` },
        pressed && styles.pressed,
      ]}
    >
      <Text variant="label" tone={active || prompt ? 'brass' : 'ink'} style={styles.centered}>
        {value}
      </Text>
      <Text variant="caption" tone="ink3" style={styles.centered}>
        {caption}
      </Text>
    </Pressable>
  );
}

const DAY_ROWS = Array.from({ length: DAYS_BACK }, (_, row) => DAYS_BACK - 1 - row);

/**
 * The day and hour wheels. Days run oldest to today, so today sits at the
 * bottom, each with its date; today's hours end at "now". The day wheel holds
 * words, so it is wider.
 */
function WhenEditor({
  when,
  opened,
  onChange,
  onDone,
}: {
  when: When;
  opened: number;
  onChange: (when: When) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const days = useMemo(() => dayLabels(DAY_ROWS, opened), [opened]);
  const hours = useMemo(() => hourRows(when.daysAgo, opened), [when.daysAgo, opened]);
  const hourLabels = useMemo(
    () => hours.map((hour) => (hour === null ? t('log.now') : hourLabel(hour))),
    [hours, t],
  );

  return (
    <View style={styles.editor}>
      <View style={styles.headings}>
        <Text variant="caption" tone="ink3" style={[styles.dayWheel, styles.centered]}>
          {t('log.date')}
        </Text>
        <Text variant="caption" tone="ink3" style={[styles.wheel, styles.heading]}>
          {t('log.hour')}
        </Text>
      </View>
      <View style={styles.wheels}>
        <View style={styles.dayWheel}>
          <Wheel
            variant="names"
            labels={days}
            value={DAYS_BACK - when.daysAgo}
            onChange={(row) => onChange(withDay(when, DAYS_BACK - row, opened))}
            accessibilityLabel={t('log.date')}
          />
        </View>
        <View style={styles.wheel}>
          <Wheel
            variant="names"
            labels={hourLabels}
            value={hours.indexOf(when.hour) + 1}
            onChange={(row) => onChange({ daysAgo: when.daysAgo, hour: hours[row - 1] ?? null })}
            accessibilityLabel={t('log.hour')}
          />
        </View>
      </View>
      <Button variant="quiet" label={t('log.done')} onPress={onDone} style={styles.done} />
    </View>
  );
}

/** 0…23 and 0…59 in the interface's digits. */
const HOUR_LABELS = Array.from({ length: LENGTH_HOURS }, (_, hour) => formatAppNumber(hour));
const MINUTE_LABELS = Array.from({ length: 60 }, (_, minute) => formatAppNumber(minute));

/** Hours and minutes of the session's length; both at zero means no length. */
function LengthEditor({
  length,
  onChange,
  onDone,
}: {
  length: number | null;
  onChange: (length: number | null) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { hours, minutes } = splitLength(length);

  return (
    <View style={styles.editor}>
      <View style={styles.headings}>
        <Text variant="caption" tone="ink3" style={[styles.wheel, styles.heading]}>
          {t('log.hours')}
        </Text>
        <Text variant="caption" tone="ink3" style={[styles.wheel, styles.heading]}>
          {t('log.minutes')}
        </Text>
      </View>
      <View style={styles.wheels}>
        <View style={styles.wheel}>
          <Wheel
            labels={HOUR_LABELS}
            value={hours + 1}
            onChange={(row) => onChange(joinLength(row - 1, minutes))}
            accessibilityLabel={t('log.hours')}
          />
        </View>
        <View style={styles.wheel}>
          <Wheel
            labels={MINUTE_LABELS}
            value={minutes + 1}
            onChange={(row) => onChange(joinLength(hours, row - 1))}
            accessibilityLabel={t('log.minutes')}
          />
        </View>
      </View>
      <Button variant="quiet" label={t('log.done')} onPress={onDone} style={styles.done} />
    </View>
  );
}

function Remove({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
    >
      {/* A drawn ×: two bars, like the stepper's signs. */}
      <View style={[styles.cross, styles.crossA, { backgroundColor: colors.ink3 }]} />
      <View style={[styles.cross, styles.crossB, { backgroundColor: colors.ink3 }]} />
    </Pressable>
  );
}

/** What the middle wheel lists; its heading swaps between the two. */
type PickBy = 'surah' | 'page';

/** Page numbers 1…604 and juz numbers 1…30, shared by every wheel. */
const PAGE_LABELS = numberLabels(PAGE_COUNT);
const JUZ_LABELS = numberLabels(JUZ_COUNT);

/**
 * Three wheels, coarse to fine like a date picker: juz, then surah (or the
 * mushaf's page), then ayah. All three show the end being edited; turning one
 * moves that end, and the others follow. The juz wheel holds at most two
 * digits, so it is narrower; the other two share the rest equally.
 */
function Editor({
  passage,
  end,
  pickBy,
  onPickBy,
  surahLabels,
  onChange,
  onDone,
}: {
  passage: Span;
  end: End;
  pickBy: PickBy;
  onPickBy: (pickBy: PickBy) => void;
  surahLabels: readonly string[];
  onChange: (passage: Span) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  const byPage = pickBy === 'page';
  const ordinal = end === 'from' ? passage.from : passage.to;
  const juz = unitOfEnd(passage, end, 'juz').number;
  const { number, span: ayat } = unitOfEnd(passage, end, pickBy);
  const mixed = surahOfOrdinal(ayat.from) !== surahOfOrdinal(ayat.to);

  // The ayah wheel lists the ayat of that surah or page. On a page holding
  // more than one surah, the first ayah and each new surah carry its name.
  const ayahLabels = useMemo(
    () =>
      Array.from({ length: ayat.to - ayat.from + 1 }, (_, index) => {
        const at = ayat.from + index;
        const ayah = ayahOfOrdinal(at);
        return mixed && (index === 0 || ayah === 1)
          ? t('log.point', { surah: surahName(surahOfOrdinal(at), language), ayah })
          : formatAppNumber(ayah);
      }),
    [ayat.from, ayat.to, mixed, t, language],
  );

  return (
    <View style={styles.editor}>
      <View style={styles.headings}>
        <Text variant="caption" tone="ink3" style={[styles.juzWheel, styles.centered]}>
          {t('log.juz')}
        </Text>
        <View style={[styles.wheel, styles.swap]}>
          {/* The hidden swap: the middle wheel's heading changes what it lists. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={byPage ? t('log.pickBySurah') : t('log.pickByPage')}
            onPress={() => onPickBy(byPage ? 'surah' : 'page')}
            hitSlop={8}
            style={({ pressed }) => [styles.swap, pressed && styles.pressed]}
          >
            {/* The icon sits inline, right after the words; by surah, the flip button
              follows them, so the heading takes only its own width. */}
            <Text variant="caption" tone="brass" style={byPage ? styles.heading : styles.centered}>
              {`${byPage ? t('log.page') : t('log.surah')}  `}
              <SwapIcon color={colors.brass} />
              {byPage && (
                <Text style={[styles.subheading, { color: colors.ink3 }]}>
                  {'\n'}
                  {t('log.mushafName')}
                </Text>
              )}
            </Text>
          </Pressable>
        </View>
        {/* By page, the ayat belong to whichever surah the end is in (it changes
            where a page crosses surahs), so the heading names it. */}
        <Text variant="caption" tone="ink3" style={[styles.wheel, styles.heading]}>
          {t('log.ayah')}
          {byPage && (
            <Text style={[styles.subheading, { color: colors.ink2 }]}>
              {'\n'}
              {surahName(surahOfOrdinal(ordinal), language)}
            </Text>
          )}
        </Text>
      </View>
      <View style={styles.wheels}>
        <View style={styles.juzWheel}>
          <Wheel
            labels={JUZ_LABELS}
            value={juz}
            onChange={(next) => onChange(withUnit(passage, end, 'juz', next))}
            accessibilityLabel={t('log.juz')}
          />
        </View>
        <View key={pickBy} style={styles.wheel}>
          <Wheel
            variant={byPage ? 'numbers' : 'names'}
            labels={byPage ? PAGE_LABELS : surahLabels}
            value={number}
            onChange={(next) => onChange(withUnit(passage, end, pickBy, next))}
            accessibilityLabel={byPage ? t('log.page') : t('log.surah')}
          />
        </View>
        <View key={`${pickBy}-ayah`} style={styles.wheel}>
          <Wheel
            variant={mixed ? 'names' : 'numbers'}
            labels={ayahLabels}
            value={ordinal - ayat.from + 1}
            onChange={(next) => onChange(withAyah(passage, end, ayat.from + next - 1))}
            accessibilityLabel={
              byPage
                ? t('log.ayahOf', { surah: surahName(surahOfOrdinal(ordinal), language) })
                : t('log.ayah')
            }
          />
        </View>
      </View>
      <View style={styles.shortcuts}>
        {UNITS.map((unit) => (
          <Pressable
            key={unit}
            accessibilityRole="button"
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => onChange(snapEnd(passage, end, unit))}
            style={({ pressed }) => [
              styles.chip,
              { borderColor: `${colors.ink3}55` },
              pressed && styles.pressed,
            ]}
          >
            <Text variant="caption" tone="ink2">
              {t(SNAP_LABEL[end][unit])}
            </Text>
          </Pressable>
        ))}
        <View style={styles.flex} />
        <Button variant="quiet" label={t('log.done')} onPress={onDone} />
      </View>
    </View>
  );
}

/** Two opposed arrows: this heading switches what its wheel lists. */
function SwapIcon({ color }: { color: string }) {
  return (
    // Inline in the heading: lowered a little, as inline views sit on the baseline.
    <Svg width={12} height={12} viewBox="0 0 24 24" style={styles.inlineIcon}>
      <Path
        d="M4 8h14l-4-4M20 16H6l4 4"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: space.sm, paddingBottom: space.sm },
  scroll: { flexGrow: 0, flexShrink: 1 },
  footer: { paddingHorizontal: space.xl, paddingTop: space.sm, gap: space.xs },
  how: { paddingHorizontal: space.xl, paddingVertical: space.md, gap: space.sm },
  newTag: { fontWeight: '500' },
  feedback: { marginHorizontal: space.xl, marginTop: space.sm },
  header: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.md },
  timing: { flexDirection: 'row', gap: space.sm, marginTop: space.sm, marginBottom: space.xs },
  pill: {
    flex: 1,
    minHeight: target.min + space.sm,
    borderRadius: radius.card,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  /** Day names with their dates: wider than the hour wheel beside it. */
  dayWheel: { flex: 2.2 },
  done: { alignSelf: 'flex-end' },
  rule: { height: StyleSheet.hairlineWidth },
  section: { paddingHorizontal: space.xl, paddingVertical: space.md, gap: space.md },
  recitations: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  /** Passages stand apart; what belongs to one sits close together. */
  passages: { gap: space.xl },
  passage: { gap: space.sm },
  passageHeader: { flexDirection: 'row', alignItems: 'center' },
  sentence: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  token: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.chip,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: space.xs,
    paddingVertical: space.xs,
  },
  // The × is about 11 wide inside its 36-point box: the negative margin puts
  // the drawn × on the column's edge, with the counters and pills below it.
  remove: {
    width: 36,
    height: 36,
    marginEnd: -12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cross: { position: 'absolute', width: 14, height: 2, borderRadius: 1 },
  crossA: { transform: [{ rotate: '45deg' }] },
  crossB: { transform: [{ rotate: '-45deg' }] },
  editor: { gap: space.sm, paddingTop: space.xs },
  wheels: { flexDirection: 'row', gap: space.sm },
  /** The surah-or-page and ayah wheels, and their headings, share the width equally. */
  wheel: { flex: 1 },
  /** Two digits at most: narrower than the other wheels. */
  juzWheel: { width: 64 },
  headings: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  inlineIcon: { transform: [{ translateY: 2 }] },
  /** A second line under a wheel's heading: the mushaf's name, or the ayah's surah. */
  subheading: { fontSize: 11, lineHeight: 16 },
  heading: { flex: 1, textAlign: 'center' },
  swap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    minHeight: 32,
  },
  shortcuts: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wholes: { flexDirection: 'row', gap: space.sm },
  chip: {
    minHeight: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space.md,
    justifyContent: 'center',
  },
  addPassage: { alignSelf: 'flex-start' },
  part: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: target.min + 2 * space.sm,
    paddingVertical: space.sm,
  },
  centered: { textAlign: 'center' },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  delete: { alignSelf: 'center', marginTop: space.sm },
});
