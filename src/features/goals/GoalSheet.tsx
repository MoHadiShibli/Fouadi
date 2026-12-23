// A goal, written as one sentence, worded as Arabic says it for each portion: «أنوي أن [أحفظ] [سورة
// الملك] [كاملةً] [حتى ١٠ رجب]», «أنوي أن [أقرأ] [صفحتين] من [القرآن] [كل يوم]», «أنوي أن [أقرأ]
// [القرآن] [١٥ دقيقة] [كل يوم]», «أنوي أن [أقرأ] [شيئًا] من [القرآن] [كل يوم]».
//
// Redesigned. Each gold-grounded word opens its choices under the sentence, under a one-word title,
// with three kinds of control only: a row of options, a number box with its unit, and a day picker
// (a length at a tap, then the day on wheels).
// - النوع: memorize, review or read;
// - المقدار: all of the range, a number of juz, hizb, quarters, pages, surahs, ayat, minutes or
//   hours, or any amount (for a goal that repeats). Only the units the range holds one of are
//   offered; memorization that repeats is not offered all of its range (once held there is nothing
//   left to memorize); hours are kept as minutes;
// - النطاق: picked as a log's passages are (logging's PassagesField), or the whole Qur'an;
// - الموعد: repeating («كل [ ١ ] يوم · أسبوع · شهر», so every day or every 40 days) or until a
//   day; either may start on a later day, and a goal that repeats may stop on one.
// A blank new goal opens on its first word's choices. A name is optional. Opened with an `id`, it
// changes that goal, or removes it.

import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useRef, useState, type ComponentRef, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  Text as NativeText,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  GOAL_KINDS,
  GOAL_NAME_MAX,
  GOAL_PERIODS,
  type GoalKind,
  type GoalPeriod,
  type GoalUnit,
} from '@/engine/events';
import { PassagesField, type Editing } from '@/features/logging/LogSheet';
import type { RecitationSpan } from '@/features/logging/passages';
import { appNumberStyle, formatAppNumber } from '@/i18n';
import { formatDate, localDaysBetween, monthsAfter, parseInteger } from '@/i18n/format';
import { surahSpan } from '@/quran/ranges';
import { useAppStore } from '@/state/deviceStore';
import { removeGoal, saveGoal, useGoals } from '@/state/goals';
import { usePreferences } from '@/state/preferencesStore';
import { useNow } from '@/state/useNow';
import type { CalendarPreference } from '@/storage/preferences';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { useEdgeFade } from '@/ui/EdgeFade';
import { notice } from '@/ui/notice';
import { SheetLines } from '@/ui/Ornament';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { bands, fonts, layout, radius, space } from '@/ui/tokens';
import { SheetGrabber, useSheetMaxHeight } from '@/ui/SheetFrame';

import {
  amountLabel,
  amountObject,
  hoursOf,
  isWholeQuran,
  rangePhrase,
  WHOLE_QURAN,
} from './labels';
import { firstDayOf, lastDayOf, measure, progressOf, unitOfRange, unitsFor } from './progress';
import { isQuickGoal, QUICK } from './quick';
import { DayWheels } from './DayWheels';

type Unit = 'day' | 'week' | 'month';
/** A day picker's chips: a length in a unit (a week, a month, three months, six, a year). */
const PRESETS: readonly (readonly [amount: number, unit: Unit])[] = [
  [1, 'week'],
  [1, 'month'],
  [3, 'month'],
  [6, 'month'],
  [12, 'month'],
];
/** The furthest a goal's first or last day can be: about three years on. */
const MAX_DAYS = 3 * 365;

/** When the goal is: repeating, or until a day. */
type When = 'repeat' | 'until';
const WHENS: readonly When[] = ['repeat', 'until'];

/** How much of the range: all of it, a number of a unit (or of hours, kept as minutes), or any amount. */
type Portion = 'all' | 'any' | 'hour' | GoalUnit;

/** A number of a unit first picked: one, or a usual few ayat or minutes. */
const FIRST_COUNT: Readonly<Record<Exclude<Portion, 'all' | 'any'>, number>> = {
  juz: 1,
  hizb: 1,
  rub: 1,
  page: 1,
  surah: 1,
  ayah: 5,
  minute: 15,
  hour: 1,
};
/** The most minutes a goal asks: as many as an event takes. */
const MAX_MINUTES = 10_000;
/** The most days, weeks or months one period of a goal that repeats can be. */
const MAX_PERIOD = 1000;

/** How many of the amount's choices share a row. */
const COLUMNS = 4;
/** A list cut into rows of `size`. */
const rowsOf = <T,>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, row) =>
    items.slice(row * size, row * size + size),
  );

/** The sentence's word whose choices are open under it. */
type Word = 'kind' | 'amount' | 'range' | 'when';

const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The calendar date `days` after today, as YYYY-MM-DD. */
function dayAfter(days: number): string {
  const now = new Date();
  return isoOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
}

/**
 * The calendar date a length after the day `from` days from today: a month on is the same day, or
 * the month's last, of the reader's calendar (a Hijri month is not a Gregorian one: «شهر واحد»
 * from 10 Jumada al-Akhirah ended on 11 Rajab).
 */
function dayAfterLength(
  amount: number,
  unit: Unit,
  calendar: CalendarPreference,
  from = 0,
): string {
  if (unit !== 'month') return dayAfter(from + (unit === 'week' ? amount * 7 : amount));
  return isoOf(new Date(monthsAfter(firstDayOf(dayAfter(from)), amount, calendar)));
}

/** Days from today to the day `iso` names. */
const daysTo = (iso: string) => localDaysBetween(Date.now(), lastDayOf(iso));

export function GoalSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const edge = useEdgeFade(colors.surface);
  const insets = useSafeAreaInsets();
  const sheetMaxHeight = useSheetMaxHeight();
  const { calendar } = usePreferences();
  const { id, preset } = useLocalSearchParams<{ id?: string; preset?: string }>();
  // A ready goal from Home: reading the whole Qur'an, as it says.
  const [quick] = useState(() => (isQuickGoal(preset) ? QUICK[preset] : null));
  const goals = useGoals();
  const [original] = useState(() => goals.find((goal) => goal.id === id));
  const [kind, setKind] = useState<GoalKind>(original?.kind ?? (quick ? 'read' : 'memorize'));
  const [passages, setPassages] = useState<readonly RecitationSpan[]>(() =>
    (original?.spans ?? [quick ? WHOLE_QURAN : surahSpan(67)]).map((span) => ({
      ...span,
      recitations: 1,
    })),
  );
  const [editing, setEditing] = useState<Editing | null>(null);
  const countInput = useRef<ComponentRef<typeof TextInput>>(null);
  // A blank new goal opens on its first word, so the words read as choices.
  const [open, setOpen] = useState<Word | null>(original || quick ? null : 'kind');
  const [when, setWhen] = useState<When>(original?.every || quick ? 'repeat' : 'until');
  const [every, setEvery] = useState<GoalPeriod>(original?.every ?? quick?.every ?? 'day');
  // How many days, weeks or months a period is: every 40 days, every 2 weeks.
  const [everyCount, setEveryCount] = useState(original?.everyCount ?? 1);
  const [everyText, setEveryText] = useState(() => formatAppNumber(original?.everyCount ?? 1));
  const periodCount = Math.min(Math.max(1, everyCount), MAX_PERIOD);
  const typePeriod = (text: string) => {
    setEveryText(text);
    const value = parseInteger(text);
    if (value !== null && value > 0) setEveryCount(value);
  };
  // A goal of whole hours opens in hours.
  const [hours] = useState(() =>
    original?.unit === 'minute' && original.amount !== null ? hoursOf(original.amount) : null,
  );
  const [portion, setPortion] = useState<Portion>(
    original?.any
      ? 'any'
      : original && original.amount !== null
        ? hours !== null
          ? 'hour'
          : original.unit
        : (quick?.portion ?? 'all'),
  );
  const [count, setCount] = useState(hours ?? original?.amount ?? quick?.count ?? 1);
  const [countText, setCountText] = useState(() =>
    formatAppNumber(hours ?? original?.amount ?? quick?.count ?? 1),
  );
  // A goal that repeats until a day.
  const [ends, setEnds] = useState(Boolean(original?.every && original.by));
  const [name, setName] = useState(original?.name ?? '');
  const spans = passages.map(({ from: first, to }) => ({ from: first, to }));
  const wholeQuran = isWholeQuran(spans);
  // Only the units the range holds one of: al-Mulk is not counted in juz.
  const units = unitsFor(spans);
  // Memorization that repeats is not offered all of its range: once held, nothing is left.
  const allowsAll = !(kind === 'memorize' && when === 'repeat');
  const fallback: Portion = allowsAll ? 'all' : 'ayah';
  // What the choices allow now: a unit the range no longer holds, or any amount by a day, fall
  // back to all of the range (or, where that is not offered, to ayat).
  const shown: Portion =
    portion === 'any'
      ? when === 'repeat'
        ? 'any'
        : fallback
      : portion === 'all'
        ? fallback
        : portion === 'minute' || portion === 'hour' || units.includes(portion)
          ? portion
          : fallback;
  const counted = shown !== 'all' && shown !== 'any';
  // All of a range is shown in the unit it suggests; an amount is in its own; hours in minutes.
  const unit: GoalUnit = shown === 'hour' ? 'minute' : counted ? shown : unitOfRange(spans);
  const maxCount =
    shown === 'hour'
      ? Math.floor(MAX_MINUTES / 60)
      : unit === 'minute'
        ? MAX_MINUTES
        : Math.max(1, Math.floor(measure(spans, unit)));
  // The number as typed, and as the goal keeps it.
  const amount = Math.min(Math.max(1, count), maxCount);
  const asked = shown === 'hour' ? amount * 60 : amount;
  // The first and last days as days from today (0: today): an existing goal's, else today and a
  // month on.
  const [startIn, setStartIn] = useState(() =>
    original?.from ? Math.max(0, localDaysBetween(Date.now(), firstDayOf(original.from))) : 0,
  );
  const [endIn, setEndIn] = useState(() =>
    Math.max(1, daysTo(original?.by ?? dayAfterLength(1, 'month', calendar))),
  );
  // Which of the timing's days has its picker open.
  const [openDay, setOpenDay] = useState<'start' | 'end' | null>(null);
  const [saving, setSaving] = useState(false);
  const replay = useAppStore((state) => state.replay);
  const now = useNow();
  // The goal's days as set now: a first day only when it is not today.
  const from = startIn > 0 ? dayAfter(startIn) : undefined;
  const lastDay = dayAfter(endIn);
  const by = when === 'until' || ends ? lastDay : undefined;

  const dateLabel = (ahead: number): string =>
    formatDate(lastDayOf(dayAfter(ahead)), { ...appNumberStyle(), calendar }) ?? dayAfter(ahead);
  const dayLabel = (ahead: number) => (ahead === 0 ? t('goals.today') : dateLabel(ahead));
  // The chips' lengths: a week, a month, three months, six, a year.
  const presetLabel = (value: number, of: Unit) =>
    value === 1
      ? t(`goals.preset.${of === 'week' ? 'week' : 'month'}`)
      : value === 12
        ? t('goals.preset.year')
        : t('units.months', { count: value });
  const everyLabel = t(`goals.every.${every}`, { count: periodCount });
  // A last day a quick length from today reads as that length: «خلال شهر»، «كل يوم لمدة شهر»; any
  // other day as its date.
  const length =
    from === undefined
      ? (PRESETS.find(
          ([count, of]) => Math.max(1, daysTo(dayAfterLength(count, of, calendar))) === endIn,
        ) ?? null)
      : null;
  const lengthLabel =
    length === null
      ? null
      : length[1] === 'month' && length[0] === 12
        ? t('goals.aYear')
        : t(`goals.length.${length[1]}`, { count: length[0] });
  const whenLabel =
    when === 'repeat'
      ? from !== undefined && by !== undefined
        ? t('goals.repeatBetween', {
            every: everyLabel,
            from: dateLabel(startIn),
            to: dateLabel(endIn),
          })
        : from !== undefined
          ? t('goals.repeatFrom', { every: everyLabel, from: dateLabel(startIn) })
          : by !== undefined
            ? lengthLabel !== null
              ? t('goals.repeatFor', { every: everyLabel, length: lengthLabel })
              : t('goals.repeatUntil', { every: everyLabel, date: dateLabel(endIn) })
            : everyLabel
      : from !== undefined
        ? t('goals.between', { from: dateLabel(startIn), to: dateLabel(endIn) })
        : lengthLabel !== null
          ? t('goals.within', { length: lengthLabel })
          : t('goals.byDate', { date: dateLabel(endIn) });

  const pickPortion = (next: Portion) => {
    setPortion(next);
    if (next === 'all' || next === 'any') return;
    // A unit newly picked starts from its usual first number: twenty pages are not twenty juz.
    if (next !== shown) {
      setCount(FIRST_COUNT[next]);
      setCountText(formatAppNumber(FIRST_COUNT[next]));
    }
  };
  const typeCount = (text: string) => {
    setCountText(text);
    const value = parseInteger(text);
    if (value !== null && value > 0) setCount(value);
  };
  // A choice that leaves memorization repeating all of its range turns it to a few ayat.
  const settle = (nextKind: GoalKind, nextWhen: When) => {
    if (portion === 'all' && nextKind === 'memorize' && nextWhen === 'repeat') pickPortion('ayah');
  };
  const pickKind = (next: GoalKind) => {
    setKind(next);
    settle(next, when);
  };
  const pickWhen = (next: When) => {
    setWhen(next);
    settle(kind, next);
  };
  // The last day stays after the first.
  const pickStart = (next: number) => {
    setStartIn(next);
    setEndIn((end) => Math.max(end, next + 1));
  };

  // What a goal until a day asks of each day, kept current as it is changed.
  const asks = useMemo(() => {
    if (when === 'repeat') return null;
    const draft = {
      id: original?.id ?? '',
      kind,
      spans,
      by: lastDay,
      from: from ?? null,
      since: original?.since ?? now,
      unit,
      every: null,
      everyCount: 1,
      amount: counted ? asked : null,
      any: false,
      name: null,
    };
    // A new goal begins with what is held now.
    const progress = progressOf(draft, replay, now, [], replay.memorized);
    if (progress.pace === 'upcoming') return t('goals.startsOn', { date: dateLabel(startIn) });
    return progress.perDay === null
      ? t('goals.asksNothing')
      : t('goals.perDayAmount', {
          amount: amountLabel(progress.perDay.amount, progress.perDay.unit),
        });
    // `spans` and `dateLabel` follow `passages` and `calendar`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    original,
    kind,
    passages,
    lastDay,
    from,
    startIn,
    unit,
    counted,
    asked,
    when,
    replay,
    now,
    t,
    calendar,
  ]);

  const run = (work: () => Promise<void>) => {
    setSaving(true);
    work().then(
      () => router.back(),
      () => {
        setSaving(false);
        notice(t('goals.title'), t('goals.saveError'));
      },
    );
  };

  const save = () =>
    run(() =>
      saveGoal({
        goalId: original?.id ?? null,
        kind,
        spans,
        unit,
        ...(counted ? { amount: asked } : {}),
        ...(shown === 'any' ? { any: true as const } : {}),
        ...(when === 'repeat' ? { every, everyCount: periodCount } : {}),
        by,
        from,
        ...(name.trim() === '' ? {} : { name: name.trim() }),
      }),
    );

  const remove = () => {
    if (!original) return;
    Alert.alert(t('goals.removeTitle'), t('goals.removeBody'), [
      { text: t('log.cancel'), style: 'cancel' },
      {
        text: t('goals.remove'),
        style: 'destructive',
        onPress: () => run(() => removeGoal(original.id)),
      },
    ]);
  };

  /**
   * A choice in running text: brass on a faint gold ground, the open one deeper. Android drops the
   * underline of a word that can be pressed, even drawn on a word inside it (tried 20 Nov 2026).
   * Text spans, not boxes: as a row of boxes, Android measured a word against what was left of its
   * line and cut «كل يوم» to «كل».
   */
  const choice = (label: string, isOpen: boolean, toggle: () => void, key?: string) => (
    <NativeText
      key={key}
      accessibilityRole="button"
      accessibilityState={{ expanded: isOpen }}
      onPress={toggle}
      style={{ color: colors.brass, backgroundColor: `${colors.brass}${isOpen ? '40' : '1A'}` }}
    >
      {label}
    </NativeText>
  );
  const word = (key: Word, label: string) =>
    choice(label, open === key, () => setOpen((current) => (current === key ? null : key)), key);
  const day = (key: 'start' | 'end', label: string) =>
    choice(label, openDay === key, () => setOpenDay((current) => (current === key ? null : key)));
  const phrase = rangePhrase(spans);
  const words: Readonly<Record<string, () => ReactElement>> = {
    verb: () => word('kind', t(`goals.verb.${kind}`)),
    portion: () =>
      word(
        'amount',
        shown === 'all'
          ? t(`goals.${phrase.whole ? 'whole' : 'all'}.${phrase.gender}`)
          : shown === 'any'
            ? t('goals.anything')
            : amountObject(asked, unit),
      ),
    range: () => word('range', phrase.text),
    rangeOf: () => word('range', phrase.afterOf),
    when: () => word('when', whenLabel),
  };
  // The sentence for this portion, its words that open choices put where the pattern names them.
  const sentence = t(
    `goals.pattern.${shown === 'all' ? 'all' : shown === 'any' ? 'any' : unit === 'minute' ? 'minutes' : 'count'}`,
  )
    .split(/(<\w+>)/)
    .filter((part) => part !== '')
    .map((part, index) => {
      const make = words[/^<(\w+)>$/.exec(part)?.[1] ?? ''];
      return make ? <Fragment key={index}>{make()}</Fragment> : part;
    });
  // The portions the choices offer, in their order.
  const portions: Portion[] = [
    ...(allowsAll ? (['all'] as const) : []),
    ...units,
    'minute',
    'hour',
    ...(when === 'repeat' ? (['any'] as const) : []),
  ];
  const fieldColors = {
    color: colors.ink,
    backgroundColor: colors.control,
    borderColor: colors.hairline,
  };
  // A day, as days from today: a length at a tap, then the day on wheels ("until 12th of February"
  // was some eighty taps of a − / + away). A last day's lengths run from the first day: «من ١ رمضان»
  // and a month is «إلى ١ شوال».
  const dayPicker = (value: number, onChange: (next: number) => void, min: number, base = 0) => (
    <>
      <View style={styles.fillRow}>
        {PRESETS.map(([length, of]) => {
          const ahead = Math.max(min, daysTo(dayAfterLength(length, of, calendar, base)));
          return (
            <Chip
              key={`${length}-${of}`}
              label={presetLabel(length, of)}
              selected={value === ahead}
              onPress={() => onChange(ahead)}
              fill
            />
          );
        })}
      </View>
      <DayWheels
        value={Math.max(value, min)}
        min={min}
        max={MAX_DAYS}
        onChange={onChange}
        calendar={calendar}
      />
    </>
  );

  return (
    <View>
      <ScrollView
        onScroll={edge.onScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: sheetMaxHeight }}
        contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}
      >
        <SheetLines />
        <SheetGrabber />
        <View style={styles.padded} pointerEvents={saving ? 'none' : 'auto'}>
          <Text variant="caption" tone="ink3">
            {original ? t('goals.editTitle') : t('goals.newTitle')}
          </Text>
          <Text variant="sheetTitle">{sentence}</Text>

          {open !== null && (
            <View style={styles.section}>
              <Text variant="caption" tone="ink3">
                {t(`goals.panel.${open}`)}
              </Text>
              {open === 'kind' && (
                <Segmented
                  options={GOAL_KINDS.map((key) => ({ key, label: t(`goals.kind.${key}`) }))}
                  value={kind}
                  onChange={pickKind}
                />
              )}
              {open === 'amount' && (
                <>
                  {/* A grid of equal cells, four to a row, so both edges line up. */}
                  <View style={styles.grid}>
                    {rowsOf(portions, COLUMNS).map((row, at) => (
                      <View key={at} style={styles.fillRow}>
                        {row.map((key) => (
                          <Chip
                            key={key}
                            label={t(`goals.portion.${key}`)}
                            selected={shown === key}
                            onPress={() => pickPortion(key)}
                            fill
                          />
                        ))}
                        {Array.from({ length: COLUMNS - row.length }, (_, pad) => (
                          <View key={`pad-${pad}`} style={styles.flex} />
                        ))}
                      </View>
                    ))}
                  </View>
                  {counted && (
                    // One field the sheet's width, the number then its unit: «٥ آيات». A tap
                    // anywhere on it types the number.
                    <Pressable
                      hitSlop={4}
                      onPress={() => countInput.current?.focus()}
                      style={[styles.amountField, fieldColors]}
                    >
                      <TextInput
                        ref={countInput}
                        value={countText}
                        onChangeText={typeCount}
                        onBlur={() => setCountText(formatAppNumber(amount))}
                        keyboardType="number-pad"
                        selectTextOnFocus
                        maxLength={5}
                        accessibilityLabel={t(`goals.portion.${shown}`)}
                        selectionColor={colors.brass}
                        style={[styles.amountInput, { color: colors.brass }]}
                      />
                      <Text variant="label" tone="ink2">
                        {t(`goals.portion.${shown}`)}
                      </Text>
                    </Pressable>
                  )}
                </>
              )}
              {open === 'range' && (
                <>
                  <View style={styles.fillRow}>
                    <Chip
                      fill
                      label={t('goals.wholeQuran')}
                      selected={wholeQuran}
                      onPress={() => {
                        setEditing(null);
                        setPassages(
                          wholeQuran
                            ? [{ ...surahSpan(67), recitations: 1 }]
                            : [{ ...WHOLE_QURAN, recitations: 1 }],
                        );
                      }}
                    />
                  </View>
                  {/* The whole Qur'an is one choice; its 114 surahs are not listed as passages. */}
                  {!wholeQuran && (
                    <PassagesField
                      passages={passages}
                      onChange={setPassages}
                      counted={null}
                      editing={editing}
                      onEditing={setEditing}
                    />
                  )}
                </>
              )}
              {open === 'when' && (
                <>
                  <Segmented<When>
                    options={WHENS.map((key) => ({
                      key,
                      label: t(key === 'repeat' ? 'goals.repeats' : 'goals.by'),
                    }))}
                    value={when}
                    onChange={pickWhen}
                  />
                  {when === 'repeat' && (
                    <>
                      {/* One line, read as it says: «كل [ ١ ] يوم · أسبوع · شهر», so «كل يوم» or
                        «كل ٤٠ يومًا». */}
                      <View style={styles.periodRow}>
                        <Text variant="label" tone="ink2">
                          {t('goals.everyPrefix')}
                        </Text>
                        <TextInput
                          value={everyText}
                          onChangeText={typePeriod}
                          onBlur={() => setEveryText(formatAppNumber(periodCount))}
                          keyboardType="number-pad"
                          selectTextOnFocus
                          maxLength={4}
                          accessibilityLabel={t('goals.everyPrefix')}
                          selectionColor={colors.brass}
                          style={[styles.count, styles.periodCount, fieldColors]}
                        />
                        {GOAL_PERIODS.map((key) => (
                          <Chip
                            key={key}
                            label={t(`goals.periodUnit.${key}`)}
                            selected={every === key}
                            onPress={() => setEvery(key)}
                            fill
                          />
                        ))}
                      </View>
                    </>
                  )}
                  {when === 'until' && dayPicker(endIn, setEndIn, Math.max(1, startIn), startIn)}
                  {/* Its first day, and a repeating goal's last: «يبدأ اليوم   ينتهي بلا نهاية». */}
                  <Text variant="label" tone="ink2">
                    {t('goals.starts')} {day('start', dayLabel(startIn))}
                    {when === 'repeat' && (
                      <>
                        {'      '}
                        {t('goals.ends')}{' '}
                        {day('end', ends ? dateLabel(endIn) : t('goals.ending.never'))}
                      </>
                    )}
                  </Text>
                  {openDay === 'start' && dayPicker(startIn, pickStart, 0)}
                  {when === 'repeat' && openDay === 'end' && (
                    <>
                      <Segmented<'never' | 'on'>
                        options={(['never', 'on'] as const).map((key) => ({
                          key,
                          label: t(`goals.ending.${key}`),
                        }))}
                        value={ends ? 'on' : 'never'}
                        onChange={(key) => setEnds(key === 'on')}
                      />
                      {ends && dayPicker(endIn, setEndIn, Math.max(1, startIn), startIn)}
                    </>
                  )}
                </>
              )}
            </View>
          )}

          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={GOAL_NAME_MAX}
            placeholder={t('goals.name')}
            placeholderTextColor={colors.ink3}
            accessibilityLabel={t('goals.name')}
            selectionColor={colors.brass}
            returnKeyType="done"
            style={[styles.name, fieldColors]}
          />
          {asks !== null && (
            <Text variant="label" tone="ink2" accessibilityLiveRegion="polite">
              {asks}
            </Text>
          )}
          <Button label={original ? t('goals.saveEdit') : t('goals.save')} onPress={save} />
          {original && (
            <Button
              variant="quiet"
              label={t('goals.remove')}
              onPress={remove}
              textColor={bands.weak}
            />
          )}
        </View>
      </ScrollView>
      {edge.fade}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: space.sm, gap: space.lg },
  padded: { paddingHorizontal: layout.gutter, gap: space.lg },
  section: { gap: space.md },
  // Rows that span the sheet, their parts one height (a chip's): «كل [ ١ ] يوم · أسبوع · شهر», and
  // a day's quick lengths.
  periodRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fillRow: { flexDirection: 'row', gap: space.sm },
  periodCount: { minWidth: 64 },
  grid: { gap: space.sm },
  flex: { flex: 1 },
  amountField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    height: 40,
    borderRadius: radius.chip,
    borderWidth: 1,
  },
  amountInput: {
    minWidth: 40,
    height: 40,
    paddingVertical: 0,
    paddingHorizontal: space.xs,
    textAlignVertical: 'center',
    textAlign: 'center',
    fontFamily: fonts.text,
    fontSize: 17,
  },
  // A number box as tall as a chip: Android pads a text box beyond its height unless told not to.
  count: {
    minWidth: 96,
    height: 40,
    borderRadius: radius.chip,
    borderWidth: 1,
    paddingHorizontal: space.md,
    paddingVertical: 0,
    textAlignVertical: 'center',
    fontFamily: fonts.text,
    fontSize: 17,
    textAlign: 'center',
  },
  name: {
    borderRadius: radius.chip,
    borderWidth: 1,
    paddingHorizontal: space.md,
    minHeight: 46,
    fontFamily: fonts.text,
    fontSize: 15,
  },
});
