// The recitation's full panel, one sheet (the passage as quick choices, then the log sheet's
// wheels; repeats as two numbers, with Incremental its own advanced choice). While a recitation
// plays, its card leads: where it is, the plan's steps, and its controls. Below, the rows that
// shape the next one: the passage, the repeats, the reciter and the speed; a row opens its choice
// in place. Under them, what the plan adds up to and how long it takes, then start (or carry on
// where a long plan stopped). The settings are remembered, the last ones only.

import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PassagesField, type Editing } from '@/features/logging/LogSheet';
import { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import { ayahOfOrdinal, getSurah, surahOfOrdinal } from '@/quran/reference';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import {
  forgetSaved,
  pause,
  play,
  resume,
  skip,
  stop,
  timingsFor,
  updateRepeat,
  useRecitation,
} from '@/state/recitation';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Icon, type IconName } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { SheetLines } from '@/ui/Ornament';
import { Segmented } from '@/ui/Segmented';
import { Stepper } from '@/ui/Stepper';
import { Switch } from '@/ui/Switch';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { readingSign } from '@/ui/motion';
import { layout, space } from '@/ui/tokens';
import { useEdgeFade } from '@/ui/EdgeFade';
import { SheetGrabber, useSheetMaxHeight } from '@/ui/SheetFrame';

import { timingsOf } from './queue';
import {
  SPEEDS,
  planSteps,
  planTime,
  repeatSummary,
  type AyahSpan,
  type RepeatSettings,
  type Timings,
} from './repetition';

/** Hours and minutes in words: «٦ ساعات و١٥ دقيقة». */
function useDuration() {
  const { t } = useTranslation();
  return (ms: number) => {
    const minutes = Math.max(1, Math.round(ms / 60_000));
    if (minutes < 60) return t('units.minutes', { count: minutes });
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    const h = t('units.hours', { count: hours });
    return rest === 0
      ? h
      : t('recitation.hoursAndMinutes', { hours: h, minutes: t('units.minutes', { count: rest }) });
  };
}

/** A passage in words: «القدر ١ إلى ٥», or «البقرة ٢٨٦ إلى آل عمران ٢». */
function usePassageWords() {
  const { t } = useTranslation();
  const language = appLanguage();
  return ({ from, to }: AyahSpan) => {
    const first = surahOfOrdinal(from);
    const last = surahOfOrdinal(to);
    const start = t('study.title', {
      surah: surahName(first, language),
      ayah: ayahOfOrdinal(from),
    });
    if (from === to) return start;
    const end =
      first === last
        ? formatAppNumber(ayahOfOrdinal(to))
        : t('study.title', { surah: surahName(last, language), ayah: ayahOfOrdinal(to) });
    return t('recitation.fromTo', { from: start, to: end });
  };
}

/** The repeats in words, for their row. */
function useRepeatWords() {
  const { t } = useTranslation();
  return (settings: RepeatSettings) => {
    if (settings.incremental) {
      return t('recitation.repeatIncremental', {
        start: formatAppNumber(settings.start),
        add: formatAppNumber(settings.add),
        times: formatAppNumber(settings.times),
      });
    }
    const each = formatAppNumber(settings.each);
    const passage = formatAppNumber(settings.passage);
    if (settings.each === 1) {
      return settings.passage <= 1
        ? t('recitation.repeatOnce')
        : t('recitation.repeatPassage', { passage });
    }
    return settings.passage === 0
      ? t('recitation.repeatEach', { each })
      : t('recitation.repeatBoth', { each, passage });
  };
}

type Open = 'passage' | 'repeat' | null;

export function RecitationSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const edge = useEdgeFade(colors.surface);
  const insets = useSafeAreaInsets();
  const sheetMaxHeight = useSheetMaxHeight();
  const duration = useDuration();
  const passageWords = usePassageWords();
  const repeatWords = useRepeatWords();
  const reciter = useRecitation((state) => state.reciter);
  const { followRecitation } = usePreferences();
  const updatePreferences = useUpdatePreferences();
  const remembered = useRecitation((state) => state.settings);
  const playing = useRecitation((state) => state.playing);
  const saved = useRecitation((state) => state.saved);
  const context = useRecitation((state) => state.context);
  const language = appLanguage();

  const [range, setRange] = useState<AyahSpan>(
    () => context?.range ?? playing?.range ?? saved?.range ?? { from: 0, to: 6 },
  );
  const [draft, setDraft] = useState<RepeatSettings>(playing?.settings ?? remembered);
  const [open, setOpen] = useState<Open>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const change = (changes: Partial<RepeatSettings>) => {
    setDraft((current) => ({ ...current, ...changes }));
    updateRepeat(changes);
  };
  const toggle = (row: Open) => setOpen((current) => (current === row ? null : row));

  const steps = useMemo(() => planSteps(range, draft), [range, draft]);
  const [timings, setTimings] = useState<Timings>(() => timingsOf([]));
  useEffect(() => {
    if (!reciter) return;
    let live = true;
    timingsFor(reciter)
      .then((found) => live && setTimings(found))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [reciter]);
  const time = planTime(steps, draft, timings);
  const plays = repeatSummary(steps).plays;
  const sameAs = (other: { range: AyahSpan; settings: RepeatSettings } | null) =>
    other !== null &&
    other.range.from === range.from &&
    other.range.to === range.to &&
    JSON.stringify(other.settings) === JSON.stringify(draft);
  const playingThis = playing !== null && sameAs(playing);

  const start = (position?: { step: number; repetition: number }) => {
    router.back();
    void play(range, draft, position);
  };

  // The quick choices: this ayah, this page, the whole surah of the passage's start.
  const surah = surahOfOrdinal(context?.ayah ?? range.from);
  const wholeSurah: AyahSpan = {
    from: getSurah(surah).firstOrdinal,
    to: getSurah(surah).firstOrdinal + getSurah(surah).ayahCount - 1,
  };
  const quick: { key: string; label: string; span: AyahSpan }[] = [
    ...(context?.ayah != null
      ? [
          {
            key: 'ayah',
            label: t('recitation.thisAyah'),
            span: { from: context.ayah, to: context.ayah },
          },
        ]
      : []),
    ...(context?.page
      ? [{ key: 'page', label: t('recitation.thisPage'), span: context.page }]
      : []),
    {
      key: 'surah',
      label: t('recitation.wholeSurah', { surah: surahName(surah, language) }),
      span: wholeSurah,
    },
  ];

  const control = (icon: IconName, label: string, onPress: () => void, main = false) => (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        main ? styles.mainControl : styles.control,
        { backgroundColor: main ? colors.brass : colors.control },
      ]}
    >
      {/* The steps point the way the text runs: in Arabic the next one lies to the left. */}
      <View style={icon.startsWith('step') && { transform: [{ scaleX: readingSign() }] }}>
        <Icon name={icon} color={main ? colors.onBrass : colors.brass} size={main ? 26 : 20} />
      </View>
    </Tap>
  );
  const stepper = (
    value: number,
    onChange: (next: number) => void,
    min: number,
    max: number,
    format: (n: number) => string = formatAppNumber,
  ) => (
    <Stepper
      size="compact"
      value={value}
      onChange={onChange}
      min={min}
      max={max}
      format={format}
      increaseLabel="+"
      decreaseLabel="−"
    />
  );
  // Short enough for the small steppers: «٣×», and a bare number of ayat.
  const times = (n: number) => `${formatAppNumber(n)}×`;
  const ayat = (n: number) => formatAppNumber(n);

  return (
    <View>
      <ScrollView
        onScroll={edge.onScroll}
        scrollEventThrottle={16}
        style={{ maxHeight: sheetMaxHeight }}
        contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}
        keyboardShouldPersistTaps="handled"
      >
        <SheetLines />
        <SheetGrabber />

        {playing ? (
          <View style={styles.now}>
            <View style={styles.nowHead}>
              <Text variant="sheetTitle" style={styles.flex}>
                {passageWords({
                  from: playing.ordinal ?? playing.range.from,
                  to: playing.ordinal ?? playing.range.from,
                })}
              </Text>
              <Text variant="caption" tone="ink3">
                {[
                  playing.steps.length > 1
                    ? t('recitation.step', {
                        step: formatAppNumber(playing.position.step + 1),
                        steps: formatAppNumber(playing.steps.length),
                      })
                    : null,
                  (playing.steps[playing.position.step]?.times ?? 1) > 1
                    ? t('recitation.repetition', {
                        n: formatAppNumber(playing.position.repetition + 1),
                        times: formatAppNumber(playing.steps[playing.position.step]!.times),
                      })
                    : null,
                ]
                  .filter(Boolean)
                  .join(t('log.listSeparator'))}
              </Text>
            </View>
            {playing.steps.length > 1 && (
              <View style={styles.progress} accessible={false}>
                {playing.steps.slice(0, 40).map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.segment,
                      {
                        backgroundColor:
                          i < playing.position.step
                            ? colors.brass
                            : i === playing.position.step
                              ? `${colors.brass}77`
                              : colors.control,
                      },
                    ]}
                  />
                ))}
              </View>
            )}
            <View style={styles.controls}>
              {control('stepBack', t('recitation.previous'), () => skip(-1))}
              {playing.paused
                ? control('play', t('recitation.play'), resume, true)
                : control('pause', t('recitation.pause'), pause, true)}
              {control('stepNext', t('recitation.next'), () => skip(1))}
              {control('stop', t('recitation.stop'), () => {
                stop();
                router.back();
              })}
            </View>
          </View>
        ) : (
          <Text variant="sheetTitle" style={styles.title}>
            {t('recitation.title')}
          </Text>
        )}

        <Group>
          <ListRow
            title={t('recitation.range')}
            value={passageWords(range)}
            onPress={() => toggle('passage')}
            end={<Icon name={open === 'passage' ? 'up' : 'down'} color={colors.ink3} size={18} />}
            below={
              open === 'passage' ? (
                <View style={styles.choice}>
                  <View style={styles.chips}>
                    {quick.map((choice) => (
                      <Chip
                        key={choice.key}
                        label={choice.label}
                        selected={choice.span.from === range.from && choice.span.to === range.to}
                        onPress={() => {
                          setEditing(null);
                          setRange(choice.span);
                        }}
                      />
                    ))}
                  </View>
                  <PassagesField
                    single
                    passages={[{ ...range, recitations: 1 }]}
                    onChange={([next]) => next && setRange({ from: next.from, to: next.to })}
                    counted={null}
                    editing={editing}
                    onEditing={setEditing}
                  />
                </View>
              ) : undefined
            }
          />
          <ListRow
            title={t('recitation.repeats')}
            value={repeatWords(draft)}
            onPress={() => toggle('repeat')}
            end={<Icon name={open === 'repeat' ? 'up' : 'down'} color={colors.ink3} size={18} />}
            below={
              open === 'repeat' ? (
                <View style={styles.choice}>
                  {!draft.incremental && (
                    <>
                      <View style={styles.line}>
                        <Text variant="row" style={styles.flex}>
                          {t('recitation.eachAyah')}
                        </Text>
                        {stepper(draft.each, (each) => change({ each }), 1, 20, times)}
                      </View>
                      <View style={styles.line}>
                        <Text variant="row" style={styles.flex}>
                          {t('recitation.thenPassage')}
                        </Text>
                        {stepper(
                          draft.passage,
                          (passage) => change({ passage }),
                          0,
                          20,
                          (n) => (n === 0 ? t('recitation.no') : times(n)),
                        )}
                      </View>
                    </>
                  )}
                  <View style={styles.line}>
                    <Text variant="row" style={styles.flex}>
                      {t('recitation.incremental')}
                    </Text>
                    <Switch
                      value={draft.incremental}
                      onChange={(incremental) => change({ incremental })}
                      label={t('recitation.incremental')}
                    />
                  </View>
                  {draft.incremental && (
                    <>
                      <View style={styles.line}>
                        <Text variant="row" style={styles.flex}>
                          {t('recitation.startWith')}
                        </Text>
                        {stepper(draft.start, (value) => change({ start: value }), 1, 30, ayat)}
                      </View>
                      <View style={styles.line}>
                        <Text variant="row" style={styles.flex}>
                          {t('recitation.add')}
                        </Text>
                        {stepper(draft.add, (add) => change({ add }), 1, 10, ayat)}
                      </View>
                      <View style={styles.line}>
                        <Text variant="row" style={styles.flex}>
                          {t('recitation.times')}
                        </Text>
                        {stepper(draft.times, (n) => change({ times: n }), 1, 20, times)}
                      </View>
                      <View style={styles.line}>
                        <Text variant="row" style={styles.flex}>
                          {t('recitation.longest')}
                        </Text>
                        {stepper(
                          draft.longest ?? 0,
                          (n) => change({ longest: n === 0 ? null : Math.max(n, draft.start) }),
                          0,
                          40,
                          (n) => (n === 0 ? t('recitation.noLimit') : ayat(n)),
                        )}
                      </View>
                      <View style={styles.line}>
                        <Text variant="row" style={styles.flex}>
                          {t('recitation.alone')}
                        </Text>
                        {stepper(
                          draft.alone,
                          (alone) => change({ alone }),
                          0,
                          10,
                          (n) => (n === 0 ? t('recitation.no') : times(n)),
                        )}
                      </View>
                    </>
                  )}
                </View>
              ) : undefined
            }
          />
          <ListRow
            title={t('recitation.reciter')}
            value={reciter?.name ?? t('recitation.chooseReciter')}
            chevron
            onPress={() => router.push('/settings/recitations')}
          />
          <ListRow
            title={t('recitation.speed')}
            end={
              <Segmented<string>
                compact
                value={String(draft.speed)}
                onChange={(speed) => change({ speed: Number(speed) })}
                options={SPEEDS.map((speed) => ({
                  key: String(speed),
                  label: `${formatAppNumber(speed, 2)}×`,
                }))}
              />
            }
          />
          <ListRow
            title={t('recitation.follow')}
            end={
              <Switch
                value={followRecitation}
                onChange={(follow) => updatePreferences({ followRecitation: follow })}
                label={t('recitation.follow')}
              />
            }
          />
        </Group>

        <Text variant="caption" tone="ink3" style={styles.summary}>
          {[
            t('recitation.plays', { count: plays }),
            t('recitation.about', { time: duration(time) }),
          ].join(t('log.listSeparator'))}
        </Text>

        <View style={styles.actions}>
          {playingThis ? null : !playing && saved && sameAs(saved) ? (
            <>
              <Button label={t('recitation.carryOn')} onPress={() => start(saved.position)} />
              <Button
                variant="secondary"
                label={t('recitation.startOver')}
                onPress={() => {
                  forgetSaved();
                  start();
                }}
              />
            </>
          ) : (
            <Button
              label={
                !reciter
                  ? t('recitation.chooseReciter')
                  : playing
                    ? t('recitation.restartWith')
                    : t('recitation.listenNow')
              }
              onPress={() => (reciter ? start() : router.push('/settings/recitations'))}
            />
          )}
        </View>
      </ScrollView>
      {edge.fade}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheet: { gap: space.lg, paddingTop: space.sm },
  title: { paddingHorizontal: layout.gutter },
  now: { paddingHorizontal: layout.gutter, gap: space.md },
  nowHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  progress: { flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  controls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.lg },
  control: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainControl: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choice: { gap: space.md, paddingTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  summary: { paddingHorizontal: layout.gutter, textAlign: 'center' },
  actions: { paddingHorizontal: layout.gutter, gap: space.sm },
});
