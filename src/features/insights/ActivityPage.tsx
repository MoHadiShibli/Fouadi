// Progress → Activity: no switch for the whole page. First the wird by week and by year, each
// browsed back with its arrows (WeekWird, YearWird); then the panels that each keep their own
// period on a chip by their title (PeriodChip): what was recited, split into new memorization and
// review; when and how long; where mistakes gather; reading «نظرًا». Then the khatma and the
// hasanat, all time: the hasanat in a cartouche with its ayah on the look's pattern, a short line
// beside an icon that opens the hadith and a word to the reader on acceptance (after a fatwa on
// counting hasanat). A panel with nothing in any period is left out. The days are on the overview
// (insights/YourDays).

import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { ENCOURAGEMENT, type HadithEntry } from '@/content/encouragement';
import { withHonorifics } from '@/content/honorifics';
import type { Finished } from '@/features/mushaf/readingTracker';
import { pagesLabel } from '@/features/reviews/labels';
import { weekOfWird, wirdUnit } from '@/features/reviews/wird';
import { openSurah } from '@/features/surah/openSurah';
import { appLanguage, appNumberStyle, formatAppNumber } from '@/i18n';
import { formatNumber } from '@/i18n/format';
import { PAGE_COUNT } from '@/quran/divisions';
import { surahName } from '@/quran/names';
import { ordinalOf, SURAH_COUNT } from '@/quran/reference';
import { useContent } from '@/state/contentStore';
import { useAppStore } from '@/state/deviceStore';
import { askPlace, usePlace } from '@/state/place';
import { usePreferences } from '@/state/preferencesStore';
import { useNow } from '@/state/useNow';
import { readSittings } from '@/state/readingSitting';
import { Arabic } from '@/ui/Arabic';
import { Button } from '@/ui/Button';
import { Columns, useColumnCount } from '@/ui/Columns';
import { Chevron } from '@/ui/Chevron';
import { Icon } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { appear, readingSign } from '@/ui/motion';
import { honorificRuns } from '@/ui/Honorifics';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fonts, layout, radius, space, tint } from '@/ui/tokens';

import { periodDays, splitOf, type Measures } from './activity';
import { BarRow, Meter } from './charts';
import { buildInsights, DAY_PARTS, type Insights } from './insights';
import { PeriodChip, UnitChip, useRemembered, type AmountUnit } from './Chips';
import { prayerCounts, PRAYER_PARTS } from './prayers';
import { completionsOf, PERIODS, roundOf, totalsOf, type Period } from './totals';
import { WeekWird } from './WeekWird';
import { CHART_UNITS, firstChartUnit, wirdHistory, type ChartUnit } from './wirdCalendar';
import { YearWird } from './YearWird';

/** «من قرأ حرفًا من كتاب الله فله به حسنة، والحسنة بعشر أمثالها» (Sunan al-Tirmidhi 2910). */
const LETTER_HADITH = ENCOURAGEMENT.find((e) => e.id === 'hadeethenc-6275') as HadithEntry;

export function ActivityPage() {
  const now = useNow();
  const { portion, wird } = usePreferences();
  const replay = useAppStore((state) => state.replay);
  const events = useAppStore((state) => state.events);
  const reviews = replay.reviews;
  const sittings = useMemo(() => readSittings(), []);
  // The wird charts, back to the first sitting from memory, in one unit chosen under the year.
  const history = useMemo(
    () => wirdHistory(events, replay, now, { portion, wird }),
    [events, replay, now, portion, wird],
  );
  const [unit, setUnit] = useRemembered<ChartUnit>(
    'wird.unit',
    CHART_UNITS,
    firstChartUnit({ portion, wird }),
  );
  // Whether a panel has anything at all, in any period: one that has stays, to be set to another.
  const ever = useMemo(() => {
    const measured = wirdUnit({ portion, wird });
    const insights = buildInsights(
      reviews,
      now,
      measured,
      weekOfWird({ portion, wird }, measured, now),
      periodDays('all', reviews, now),
    );
    const totals = totalsOf(reviews, sittings, 'all', now);
    return {
      when: insights.hoursTotal > 0,
      trouble: insights.trouble.length > 0,
      reading: totals.logged.sittings + totals.app.sittings > 0,
      deeds: totals.deeds,
    };
  }, [reviews, now, portion, wird, sittings]);

  // Two columns upright on a tablet, three on its side (docs/decisions.md#tablets).
  const columns = useColumnCount();
  const panels: { key: string; node: ReactNode }[] = [
    // Nothing recited from memory yet (only reading «نظرًا», say): the wird's panels wait for it.
    ...(history.firstDaysAgo >= 0
      ? [
          { key: 'week', node: <WeekWird history={history} /> },
          { key: 'year', node: <YearWird history={history} unit={unit} onUnit={setUnit} /> },
          { key: 'much', node: <HowMuch /> },
        ]
      : []),
    ...(ever.when ? [{ key: 'when', node: <WhenAndHow /> }] : []),
    ...(ever.trouble ? [{ key: 'trouble', node: <Trouble /> }] : []),
    // All reading «نظرًا» in one panel, what was logged and what the Mushaf noticed apart, with no
    // note under it.
    ...(ever.reading ? [{ key: 'reading', node: <ReadingPanel sittings={sittings} /> }] : []),
    { key: 'khatma', node: <Khatma sittings={sittings} /> },
    { key: 'hasanat', node: <Hasanat deeds={ever.deeds} /> },
  ];

  return (
    <View style={styles.page}>
      <Columns count={columns} gap={layout.section}>
        {panels.map(({ key, node }) => (
          <Animated.View key={key} entering={appear}>
            {node}
          </Animated.View>
        ))}
      </Columns>
    </View>
  );
}

/** A panel's own period, remembered under its key, and the chip that changes it. */
function usePanelPeriod(key: string): [Period, ReactNode] {
  const [period, setPeriod] = useRemembered<Period>(`${key}.period`, PERIODS, 'month');
  return [period, <PeriodChip key="period" value={period} onChange={setPeriod} />];
}

/** The insights of a panel's own period: when, how long, and where mistakes gather. */
function usePeriodInsights(period: Period): Insights {
  const now = useNow();
  const { portion, wird } = usePreferences();
  const reviews = useAppStore((state) => state.replay.reviews);
  return useMemo(
    () =>
      buildInsights(
        reviews,
        now,
        wirdUnit({ portion, wird }),
        weekOfWird({ portion, wird }, wirdUnit({ portion, wird }), now),
        periodDays(period, reviews, now),
      ),
    [reviews, now, portion, wird, period],
  );
}

/** Content that is not a row, padded like a row. */
function Pad({ children }: { children: ReactNode }) {
  return <View style={styles.pad}>{children}</View>;
}

/** What was recited in its period: one number, and a bar of what it was. */
function HowMuch() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const now = useNow();
  const replay = useAppStore((state) => state.replay);
  const events = useAppStore((state) => state.events);
  const [period, chip] = usePanelPeriod('much');
  const split = useMemo(
    () => splitOf(events, replay.reviews, period, now),
    [events, replay, period, now],
  );
  return (
    <AmountPanel
      label={t('activity.howMuch')}
      end={chip}
      unitKey="much.unit"
      parts={[
        { key: 'fresh', name: t('activity.fresh'), amount: split.fresh, color: colors.brass },
        {
          key: 'review',
          name: t('activity.review'),
          amount: split.review,
          color: `${colors.brass}8C`,
        },
      ]}
    />
  );
}

const AMOUNT_UNITS: readonly AmountUnit[] = ['ayat', 'pages', 'minutes'];

/**
 * An amount and what it was made of, in one unit at a time: the total large, a bar of its parts,
 * and each part's own number in the legend. A tap on the figure or the bar moves to the next unit,
 * as the unit's chip by the title does. What was recited and what was read share it.
 */
function AmountPanel({
  label,
  end,
  unitKey,
  parts,
}: {
  label: string;
  /** Beside the label, after the unit's chip: the panel's period. */
  end: ReactNode;
  /** Where its unit is remembered on the device. */
  unitKey: string;
  parts: readonly { key: string; name: string; amount: Measures; color: string }[];
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useRemembered<AmountUnit>(unitKey, AMOUNT_UNITS, 'ayat');
  // Minutes only once some sitting was logged with its length.
  const units = AMOUNT_UNITS.filter(
    (unit) => unit !== 'minutes' || parts.some((part) => part.amount.minutes > 0),
  );
  const unit = units.includes(picked) ? picked : 'ayat';
  const values = parts.map(({ amount }) =>
    unit === 'pages' ? Math.round(amount.pages * 10) / 10 : Math.round(amount[unit]),
  );
  const total = values.reduce((sum, value) => sum + value, 0);
  const format = (value: number) => formatNumber(value, appNumberStyle(), unit === 'pages' ? 1 : 0);
  const next = () => setPicked(units[(units.indexOf(unit) + 1) % units.length]!);
  return (
    <Group
      label={label}
      end={
        <View style={styles.chips}>
          <UnitChip value={unit} units={units} onChange={setPicked} />
          {end}
        </View>
      }
    >
      <Pad>
        <Pressable
          onPress={next}
          accessibilityRole="button"
          accessibilityHint={t('activity.switchUnit')}
          style={({ pressed }) => [styles.amount, pressed && styles.pressed]}
        >
          <View style={styles.hero}>
            <Text variant="numeral">{format(total)}</Text>
            <Text variant="label" tone="ink2">
              {t(`activity.${unit}Logged`, { count: total })}
            </Text>
          </View>
          {total > 0 && (
            <View style={styles.split} accessible={false}>
              {parts.map((part, index) =>
                values[index]! > 0 ? (
                  <View
                    key={part.key}
                    style={[styles.segment, { flex: values[index], backgroundColor: part.color }]}
                  />
                ) : null,
              )}
            </View>
          )}
        </Pressable>
        <View style={styles.legend}>
          {parts.map((part, index) => (
            <View key={part.key} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: part.color }]} />
              <Text variant="caption" tone="ink2">
                {`${part.name} ${format(values[index]!)}`}
              </Text>
            </View>
          ))}
        </View>
      </Pad>
    </Group>
  );
}

/**
 * All reading «نظرًا», shaped as what was recited is: what was logged and what the Mushaf noticed
 * in the app as the bar's two parts, in ayat, pages or minutes.
 */
function ReadingPanel({ sittings }: { sittings: readonly Finished[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const now = useNow();
  const reviews = useAppStore((state) => state.replay.reviews);
  const [period, chip] = usePanelPeriod('reading');
  const { logged, app } = useMemo(
    () => totalsOf(reviews, sittings, period, now),
    [reviews, sittings, period, now],
  );
  return (
    <AmountPanel
      label={t('insights.loggedReading')}
      end={chip}
      unitKey="reading.unit"
      parts={[
        { key: 'logged', name: t('insights.readLogged'), amount: logged, color: colors.brass },
        { key: 'app', name: t('insights.readInApp'), amount: app, color: `${colors.brass}8C` },
      ]}
    />
  );
}

/** When in the day, and how long and how fast: two figures over the parts of the day. */
function WhenAndHow() {
  const { t } = useTranslation();
  const [period, chip] = usePanelPeriod('when');
  const insights = usePeriodInsights(period);
  const place = usePlace();
  const [refused, setRefused] = useState(false);
  // By the prayers once the town is known. Until the reader allows it the panel asks for it where
  // the bars go; only a refusal falls back to the clock.
  const parts = useMemo(
    () =>
      place
        ? (() => {
            const counts = prayerCounts(insights.times, place);
            return PRAYER_PARTS.map((part) => ({
              key: part,
              name: t(`insights.prayer.${part}`),
              count: counts[part],
            }));
          })()
        : refused
          ? DAY_PARTS.map((part) => ({
              key: part,
              name: t(`insights.${part}`),
              count: insights.hours[part],
            }))
          : [],
    [place, refused, insights, t],
  );
  const top = Math.max(...parts.map((part) => part.count), 1);
  const { time } = insights;
  return (
    <Group label={t('activity.whenHow')} end={chip}>
      <Pad>
        {insights.hoursTotal === 0 && (
          <Text variant="label" tone="ink3">
            {t('activity.none')}
          </Text>
        )}
        {time && (
          // Each figure keeps to its half: the amount large, what it is per under it.
          <View style={styles.figures}>
            <View style={styles.figure}>
              <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
                {t('units.minutes', { count: time.averageMinutes })}
              </Text>
              <Text variant="caption" tone="ink3">
                {t('insights.timeAverage')}
              </Text>
            </View>
            {time.pagesPerHour !== null && (
              <View style={styles.figure}>
                <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
                  {pagesLabel(time.pagesPerHour)}
                </Text>
                <Text variant="caption" tone="ink3">
                  {t('insights.timePace')}
                </Text>
              </View>
            )}
          </View>
        )}
        {parts.map((part) => (
          <BarRow
            key={part.key}
            name={part.name}
            share={part.count / top}
            count={formatAppNumber(part.count)}
          />
        ))}
        {/* Only the button; the phone's own prompt says the rest. */}
        {!place && (
          <Button
            variant="secondary"
            label={t('insights.usePrayers')}
            onPress={() => void askPlace().then((found) => setRefused(!found))}
          />
        )}
      </Pad>
    </Group>
  );
}

/** Where mistakes gather: up to five surahs by mistakes per hundred words. */
function Trouble() {
  const { t } = useTranslation();
  const [period, chip] = usePanelPeriod('trouble');
  const insights = usePeriodInsights(period);
  const language = appLanguage();
  const top = Math.max(...insights.trouble.map((spot) => spot.per100), 0.0001);
  return (
    <Group label={t('insights.trouble')} end={chip}>
      {insights.trouble.length === 0 && (
        <Pad>
          <Text variant="label" tone="ink3">
            {t('activity.none')}
          </Text>
        </Pad>
      )}
      {insights.trouble.map((spot) => {
        const name = surahName(spot.surahId, language);
        const counts = [
          t('surah.mistakes', { count: spot.mistakes }),
          t('insights.inReviews', { count: spot.reviews }),
        ].join(t('log.listSeparator'));
        return (
          <ListRow
            key={spot.surahId}
            title={name}
            subtitle={counts}
            chevron
            onPress={() => openSurah(spot.surahId)}
            accessibilityLabel={`${name}، ${counts}`}
            end={<Meter share={spot.per100 / top} style={styles.meter} />}
          />
        );
      })}
    </Group>
  );
}

const RING = 120;
const RING_STROKE = 10;

/**
 * The khatma: a ring towards the next completion, how many were completed (all time), and what this
 * round has covered, in whole surahs and pages.
 */
function Khatma({ sittings }: { sittings: readonly Finished[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const reviews = useAppStore((state) => state.replay.reviews);
  const { count, progress, seen } = useMemo(
    () => completionsOf(reviews, sittings),
    [reviews, sittings],
  );
  const round = useMemo(() => roundOf(seen), [seen]);
  const covered = [
    t('insights.roundSurahs', {
      done: formatAppNumber(round.surahs),
      total: formatAppNumber(SURAH_COUNT),
    }),
    t('insights.roundPages', {
      done: formatAppNumber(round.pages),
      total: formatAppNumber(PAGE_COUNT),
    }),
  ];
  const r = (RING - RING_STROKE) / 2;
  const around = 2 * Math.PI * r;
  const percent = t('heart.percent', { value: Math.floor(progress * 100) });
  // The share once, in the ring; beside it how many are complete (none: nothing) and what the
  // ring is towards.
  const completed = count > 0 ? t('insights.completed', { count }) : null;
  const towards = t(count > 0 ? 'insights.towardsNext' : 'insights.towardsFirst');
  return (
    <Group label={t('activity.khatma')}>
      <Pad>
        {/* A tap opens the khatma surah by surah. */}
        <Pressable
          onPress={() => router.push('/khatma')}
          style={({ pressed }) => [styles.khatma, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={[
            completed && `${formatAppNumber(count)} ${completed}`,
            ...covered,
            `${percent} ${towards}`,
          ]
            .filter(Boolean)
            .join(t('log.listSeparator'))}
        >
          <View style={styles.ring}>
            {/* Runs with the reading direction from the top, as the wird's ring does. */}
            <Svg width={RING} height={RING} style={{ transform: [{ scaleX: readingSign() }] }}>
              <Circle
                cx={RING / 2}
                cy={RING / 2}
                r={r}
                stroke={colors.control}
                strokeWidth={RING_STROKE}
                fill="none"
              />
              <Circle
                cx={RING / 2}
                cy={RING / 2}
                r={r}
                stroke={colors.brass}
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={`${around} ${around}`}
                strokeDashoffset={around * (1 - progress)}
                fill="none"
                transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
              />
            </Svg>
            <View style={styles.ringLabel}>
              <Text variant="sheetTitle">{percent}</Text>
            </View>
          </View>
          <View style={styles.flex}>
            {completed && (
              <View style={styles.hero}>
                <Text variant="title">{formatAppNumber(count)}</Text>
                <Text variant="label" tone="ink2">
                  {completed}
                </Text>
              </View>
            )}
            {covered.map((line) => (
              <Text key={line} variant="label" tone="ink2">
                {line}
              </Text>
            ))}
            <Text variant="caption" tone="ink3">
              {towards}
            </Text>
          </View>
          <Chevron color={colors.ink3} />
        </Pressable>
      </Pad>
    </Group>
  );
}

/**
 * A cartouche like a surah's title frame, on a 320 × 96 grid: pointed ends, its edge doubled
 * `inset` units in.
 */
function cartouchePath(inset: number): string {
  const l = 26 + inset;
  const r = 294 - inset;
  const top = 10 + inset;
  const bottom = 86 - inset;
  const m = 48;
  const bend = 18 - inset * 0.3;
  const tip = 14 - inset * 0.6;
  return (
    `M${l - tip} ${m}C${l} ${m - bend} ${l + 4} ${top} ${l + 34} ${top}H${r - 34}` +
    `C${r - 4} ${top} ${r} ${m - bend} ${r + tip} ${m}C${r} ${m + bend} ${r - 4} ${bottom} ${r - 34} ${bottom}` +
    `H${l + 34}C${l + 4} ${bottom} ${l} ${m + bend} ${l - tip} ${m}Z`
  );
}
const CARTOUCHE_OUTER = cartouchePath(0);
const CARTOUCHE_INNER = cartouchePath(6);

/**
 * The hasanat: the number in a cartouche like a surah's title frame, «حسنة» under it and no
 * "estimate" (the explanation says so), the ayah on the panel, and the explanation behind a small
 * icon in the corner.
 */
function Hasanat({ deeds }: { deeds: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  // «وَٱللَّهُ يُضَٰعِفُ لِمَن يَشَآءُۚ» (al-Baqarah 261, words 18–21), from the app's own text.
  const content = useContent();
  const [multiplies, setMultiplies] = useState<string | null>(null);
  useEffect(() => {
    if (multiplies !== null || content.status !== 'ready') return;
    const ordinal = ordinalOf(2, 261);
    let live = true;
    content.store
      .wordsBetween(ordinal, ordinal)
      .then((words) => {
        const text = words
          .filter((word) => word.position >= 18 && word.position <= 21)
          .map((word) => word.hafs)
          .join(' ');
        if (live && text) setMultiplies(text);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [multiplies, content]);
  const unit = t('activity.hasanatUnit', { count: deeds });
  return (
    <Group label={t('activity.hasanat')} lines>
      <Pad>
        {/* The icon leads the short line like a bullet, at the reading start; the explanation opens
            behind it. */}
        <View style={styles.noteRow}>
          <Tap
            accessibilityRole="button"
            accessibilityLabel={t('activity.why')}
            accessibilityState={{ expanded: open }}
            hitSlop={16}
            onPress={() => setOpen((value) => !value)}
          >
            <Icon name="info" color={open ? colors.brass : colors.ink3} size={16} />
          </Tap>
          {/* One line across the panel, smaller rather than wrapped. */}
          <Text
            variant="caption"
            tone="ink3"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[styles.flex, styles.note]}
          >
            {honorificRuns(withHonorifics(t('activity.hasanatNote')))}
          </Text>
        </View>
        <View style={styles.cartouche}>
          <Svg width="100%" height="100%" viewBox="0 0 320 96" style={StyleSheet.absoluteFill}>
            <Path
              d={CARTOUCHE_OUTER}
              fill={`${colors.brass}${tint.subtle}`}
              stroke={colors.brass}
              strokeWidth={1.4}
            />
            <Path
              d={CARTOUCHE_INNER}
              fill="none"
              stroke={colors.brass}
              strokeWidth={0.8}
              strokeOpacity={0.8}
            />
            <Path d="M4 48l8-5 8 5-8 5ZM300 48l8-5 8 5-8 5Z" fill={colors.brass} />
          </Svg>
          <View
            accessible
            accessibilityLabel={`${formatAppNumber(deeds)} ${unit}`}
            style={styles.cartoucheWords}
          >
            <Text variant="sheetTitle" adjustsFontSizeToFit numberOfLines={1}>
              {formatAppNumber(deeds)}
            </Text>
            <Text variant="caption" tone="ink2" style={styles.unit}>
              {unit}
            </Text>
          </View>
        </View>
        {multiplies && (
          <View style={styles.explainAyah}>
            <Text style={[styles.quote, { color: colors.ink }]}>{`﴿${multiplies}﴾`}</Text>
            <Text variant="caption" tone="ink3" style={styles.covers}>
              {t('log.point', { surah: surahName(2, appLanguage()), ayah: 261 })}
            </Text>
          </View>
        )}
        {open && (
          <Animated.View
            entering={appear}
            style={[styles.explain, { borderColor: colors.hairline }]}
          >
            {LETTER_HADITH && (
              <Arabic size="note" tone="ink2">
                {honorificRuns(withHonorifics(LETTER_HADITH.text))}
              </Arabic>
            )}
            {/* Spoken to the reader, after a fatwa on counting hasanat. */}
            {/* The same size as the hadith above it. */}
            {appLanguage() === 'ar' ? (
              <Arabic size="note" tone="ink2">
                {t('activity.hasanatLine')}
              </Arabic>
            ) : (
              <Text variant="body" tone="ink2">
                {t('activity.hasanatLine')}
              </Text>
            )}
          </Animated.View>
        )}
      </Pad>
    </Group>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: space.sm },
  covers: { textAlign: 'center' },
  pad: { padding: space.lg, gap: space.md },
  hero: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  split: {
    flexDirection: 'row',
    height: 14,
    gap: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  segment: { height: 14 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  amount: { gap: space.md },
  chips: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  figures: { flexDirection: 'row', gap: space.xl },
  figure: { flex: 1, gap: 2 },
  meter: { flex: 0, width: 72 },
  khatma: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  pressed: { opacity: 0.6 },
  ring: { width: RING, height: RING },
  ringLabel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quote: { fontFamily: fonts.quran, fontSize: 24, lineHeight: 48, textAlign: 'center' },
  cartouche: {
    width: '100%',
    aspectRatio: 320 / 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartoucheWords: { alignItems: 'center', maxWidth: '62%', paddingTop: space.xs },
  unit: { marginTop: -2 },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  note: { fontSize: 11 },
  flex: { flex: 1, gap: 2 },
  explain: { gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md },
  explainAyah: { gap: 2 },
});
