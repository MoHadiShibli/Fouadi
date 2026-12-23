// One goal as Home and the goals page show it, laid out as Home's sections are: its name, or what
// and which range, with its share at the end of the line; its bar; and one line of how it stands,
// with its one action («اقرأ», «احفظ» or «راجع») as a small pill on Home. All of a range lights
// what is done where it lies in it ("in place, not as it fills up"); an amount, or any amount,
// fills a bar towards what it asks. A goal with a last day gives its pace and the amount a day
// still to do; a goal that repeats gives this period's part. The goals page adds its terms: its
// last day, or how much how often.

import { useMemo, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Goal } from '@/engine/goals';
import { openLog } from '@/features/logging/openLog';
import { heldBefore } from '@/features/reviews/wird';
import { appNumberStyle } from '@/i18n';
import { formatDate, formatNumber } from '@/i18n/format';
import { useAppStore } from '@/state/deviceStore';
import { mushafPlace, openMushafAt } from '@/state/mushafPlace';
import { usePreferences } from '@/state/preferencesStore';
import { readSittings } from '@/state/readingSitting';
import { ProgressBar } from '@/ui/ProgressBar';
import { SpanBar } from '@/ui/SpanBar';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

import { amountLabel, hoursOf, rangeLabel, rangePhrase } from './labels';
import {
  endedOf,
  firstDayOf,
  lastDayOf,
  midnightOf,
  nextAyahOf,
  nextReviewOf,
  progressOf,
  repeatOf,
  repeatPeriodOf,
  startOf,
  type Amount,
} from './progress';

const labelOf = (amount: Amount) => amountLabel(amount.amount, amount.unit);

export function GoalRow({
  goal,
  now,
  onPress,
  home = false,
}: {
  goal: Goal;
  now: number;
  onPress: () => void;
  /** Home's row: what was done today, and the goal's action. */
  home?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { calendar } = usePreferences();
  const replay = useAppStore((state) => state.replay);
  const events = useAppStore((state) => state.events);
  // The Mushaf's own sittings count towards a reading goal; read again as time passes.
  const sittings = useMemo(
    () => readSittings().filter((sitting) => sitting.startedAt <= now),
    [now],
  );
  const every = goal.every;
  // A goal that repeats until a last day reads, once it has passed, as it stood on it.
  const ended = endedOf(goal, now);
  // This period, for a goal that repeats; else today.
  const since = every ? repeatPeriodOf(goal, now, calendar).since : midnightOf(now);
  const start = startOf(goal);
  // What a memorization goal had held: as this period began, and as the goal began.
  const held = useMemo(
    () =>
      goal.kind === 'memorize' && every ? heldBefore(events, replay.reviews, since) : undefined,
    [goal.kind, every, events, replay.reviews, since],
  );
  const heldAtStart = useMemo(
    () =>
      goal.kind === 'memorize' && goal.amount !== null && !every
        ? heldBefore(events, replay.reviews, start)
        : undefined,
    [goal.kind, goal.amount, every, events, replay.reviews, start],
  );
  const what = `${t(`goals.kind.${goal.kind}`)}: ${rangeLabel(goal.spans)}`;
  const style = { ...appNumberStyle(), calendar };
  const number = (value: number) =>
    formatNumber(value, appNumberStyle(), goal.unit === 'ayah' || goal.unit === 'minute' ? 0 : 1);

  // The goal's one action on Home: open the Mushaf where it is not yet read or held (a reading
  // goal that repeats: where the reader left off, when that is in its range), or the log sheet on
  // what it has not yet reviewed (in this period, for a goal that repeats).
  const act = () => {
    const from = every ? since : undefined;
    if (goal.kind === 'review') {
      const next = nextReviewOf(goal, replay, from);
      openLog(next ? [next] : []);
      return;
    }
    const place = mushafPlace.getState().ordinal;
    if (every && goal.kind === 'read' && goal.spans.some((s) => s.from <= place && place <= s.to)) {
      openMushafAt(place);
      return;
    }
    const next = nextAyahOf(goal, replay, sittings, goal.kind === 'read' ? from : undefined);
    openMushafAt(next ?? goal.spans[0]!.from);
  };

  // What the row says: its share, its bar, one line of how it stands, and off Home its terms.
  let open = true;
  let share = 0;
  let showShare = true;
  let line: string;
  let lineTone: 'ink2' | 'brass' = 'ink2';
  let bar: ReactElement;
  let terms: string;
  if (every) {
    const period = repeatOf(goal, replay, now, calendar, sittings, held);
    open = !period.finished && !ended && !period.upcoming;
    // Before its first day nothing shows done, though a range already held has nothing to ask.
    share = period.upcoming ? 0 : period.finished ? 1 : period.share;
    // Any amount is done or not: its line says which; nothing is done before the first day.
    showShare = !goal.any && !period.upcoming;
    const asked = amountLabel(period.target, period.unit);
    // Against hours, the minutes done say their unit: «٢٥ دقيقة من ساعة».
    const done =
      period.unit === 'minute' && hoursOf(period.target) !== null
        ? amountLabel(period.done, 'minute')
        : number(period.done);
    // A period longer than a day, week or month is "this stretch", and says when it renews.
    const stretch = period.count > 1 ? 'span' : every;
    const often = t(`goals.every.${every}`, { count: period.count });
    line = period.upcoming
      ? t('goals.startsOn', { date: formatDate(period.since, style) ?? goal.from })
      : ended
        ? t('goals.ended', { date: formatDate(lastDayOf(goal.by!), style) ?? goal.by })
        : period.finished
          ? t('goals.pace.done')
          : goal.any
            ? t(`goals.anySofar.${period.share >= 1 ? 'met' : 'open'}.${stretch}`)
            : t(`goals.sofar.${stretch}`, { done, amount: asked });
    bar = period.inPlace ? (
      <View accessible accessibilityLabel={line}>
        <SpanBar spans={goal.spans} lit={period.doneAyat} color={colors.brass} height={6} />
      </View>
    ) : (
      <ProgressBar progress={share} label={line} />
    );
    const definition = goal.any
      ? t('goals.everyAny', { every: often })
      : goal.amount === null
        ? t(rangePhrase(goal.spans).whole ? 'goals.everyAll' : 'goals.everyAllPart', {
            every: often,
          })
        : t('goals.everyAmount', { amount: asked, every: often });
    const renews = period.count > 1 && (goal.by === null || period.until <= lastDayOf(goal.by));
    terms = [
      definition,
      ...(goal.by !== null && !ended
        ? [t('goals.until', { date: formatDate(lastDayOf(goal.by), style) ?? goal.by })]
        : []),
      ...(renews && !ended
        ? [t('goals.renews', { date: formatDate(period.until, style) ?? '' })]
        : []),
    ].join(t('log.listSeparator'));
  } else {
    const progress = progressOf(goal, replay, now, sittings, heldAtStart);
    open = progress.pace !== 'done' && progress.pace !== 'upcoming';
    share = progress.share;
    // A goal that starts later says when it begins.
    line =
      progress.pace === 'upcoming' && goal.from !== null
        ? t('goals.startsOn', { date: formatDate(firstDayOf(goal.from), style) ?? goal.from })
        : progress.perDay === null
          ? t(`goals.pace.${progress.pace}`)
          : [
              t(`goals.pace.${progress.pace}`),
              t('goals.perDayAmount', { amount: labelOf(progress.perDay) }),
            ].join(t('log.listSeparator'));
    if (progress.pace === 'behind' || progress.pace === 'overdue') lineTone = 'brass';
    const counted = t('goals.progressOf', {
      done:
        progress.unit === 'minute' && hoursOf(progress.total) !== null
          ? amountLabel(progress.done, 'minute')
          : number(progress.done),
      total: amountLabel(progress.total, progress.unit),
    });
    // All of the range lights what is done where it lies.
    bar = progress.inPlace ? (
      <View accessible accessibilityLabel={counted}>
        <SpanBar spans={goal.spans} lit={progress.doneAyat} color={colors.brass} height={6} />
      </View>
    ) : (
      <ProgressBar progress={share} label={counted} />
    );
    terms = [
      ...(progress.inPlace ? [] : [counted]),
      t('goals.until', { date: formatDate(lastDayOf(goal.by!), style) ?? goal.by }),
    ].join(t('log.listSeparator'));
  }

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <View style={styles.titleLine}>
          <Text variant="row" style={styles.flex}>
            {goal.name ?? what}
          </Text>
          {showShare && (
            <Text variant="caption" tone="ink2">
              {t('heart.percent', { value: Math.floor(share * 100) })}
            </Text>
          )}
        </View>
        {goal.name !== null && (
          <Text variant="caption" tone="ink3">
            {what}
          </Text>
        )}
        {bar}
      </Pressable>
      <View style={styles.footLine}>
        <Text variant="caption" tone={lineTone} style={styles.flex}>
          {line}
        </Text>
        {home && open && (
          <Pressable
            accessibilityRole="button"
            onPress={act}
            hitSlop={space.sm}
            style={({ pressed }) => [
              styles.pill,
              { borderColor: colors.brass },
              pressed && styles.pressed,
            ]}
          >
            <Text variant="caption" tone="brass">
              {t(`goals.act.${goal.kind}`)}
            </Text>
          </Pressable>
        )}
      </View>
      {!home && (
        <Text variant="caption" tone="ink3">
          {terms}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md },
  body: { gap: space.sm },
  pressed: { opacity: 0.6 },
  titleLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  footLine: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  pill: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
});
