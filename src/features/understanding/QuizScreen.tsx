// A surah's understanding test: short questions on the surah's meaning, one at a time, asked
// directly with no book named. A tap answers; the right option is shown at once. Passing (all but
// one right) earns the pearl until the next Ramadan. Retakes are unlimited, each with fresh
// questions. It is a way to see what was understood, not an exam, so nothing here praises or
// scolds: the result says what was right, lists what was missed with its answer, and what the pearl
// means. The header names the surah, with the question's count at its end; the Qur'an words asked
// about sit in a frame, a passage by where it begins and ends, with their surah and ayat in a small
// grey line under them; an answer shows a tick or a cross as well as its colour
// (docs/decisions.md#screens).

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text as NativeText, StyleSheet, View } from 'react-native';

import { nextRamadanStart } from '@/engine/pearl';
import { appLanguage, appNumberStyle, formatAppNumber } from '@/i18n';
import { formatDate } from '@/i18n/format';
import { surahName } from '@/quran/names';
import { buildQuiz, type Question } from '@/quran/quiz/quiz';
import { newSeed } from '@/quran/quiz/random';
import { surahSpan } from '@/quran/ranges';
import { ayahOfOrdinal, SURAH_COUNT, surahOfOrdinal } from '@/quran/reference';
import { useAppStore } from '@/state/deviceStore';
import { useContent } from '@/state/contentStore';
import { usePreferences } from '@/state/preferencesStore';
import { recordAttempt } from '@/state/understanding';
import { arabicAlign, Arabic } from '@/ui/Arabic';
import { Button } from '@/ui/Button';
import { ActionBar, EmptyState } from '@/ui/Blocks';
import { haptic } from '@/ui/haptics';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { MaterialSwatch } from '@/features/heart/MaterialSwatch';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { Text, inked } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { bands, fonts, layout, radius, space, tint } from '@/ui/tokens';

import { loadQuizMaterial } from './material';

interface Taken {
  readonly seed: number;
  readonly questions: readonly Question[];
}

export function QuizScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { surah: param } = useLocalSearchParams<{ surah: string }>();
  const surah = Number(param);
  const valid = Number.isInteger(surah) && surah >= 1 && surah <= SURAH_COUNT;
  const content = useContent();
  const store = content.status === 'ready' ? content.store : null;
  const replay = useAppStore((state) => state.replay);
  const held = useMemo(() => {
    if (!valid) return false;
    const span = surahSpan(surah);
    for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
      if (!replay.memorized[ordinal]) return false;
    }
    return true;
  }, [replay, surah, valid]);

  const [taken, setTaken] = useState<Taken | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!store || !valid || !held) return;
    let live = true;
    loadQuizMaterial(store, surah).then(
      (material) => {
        const seed = newSeed();
        if (live) setTaken({ seed, questions: buildQuiz(material, seed) });
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [store, surah, valid, held, round]);

  const header = <Header title={t('understanding.title')} backLabel={t('understanding.back')} />;
  if (!valid) return null;
  if (!held) {
    return (
      <Screen header={header} fill>
        <EmptyState
          art={<Icon name="intention" color={colors.ink3} size={40} />}
          title={t('understanding.notHeld')}
        />
      </Screen>
    );
  }
  if (failed || content.status === 'failed') {
    return (
      <Screen header={header} fill>
        <EmptyState
          art={<Icon name="intention" color={colors.ink3} size={40} />}
          title={t('understanding.failedLoad')}
        />
      </Screen>
    );
  }
  if (!taken || !store) return <Screen header={header}>{null}</Screen>;
  return (
    <Quiz
      key={taken.seed}
      surah={surah}
      taken={taken}
      contentVersion={store.meta.contentVersion}
      onRetake={() => {
        setTaken(null);
        setRound((value) => value + 1);
      }}
    />
  );
}

function Quiz({
  surah,
  taken,
  contentVersion,
  onRetake,
}: {
  surah: number;
  taken: Taken;
  contentVersion: string;
  onRetake: () => void;
}) {
  const { t } = useTranslation();
  const { questions } = taken;
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<{ passed: boolean; at: number } | null>(null);
  /** The questions answered wrongly, in order, for the result. */
  const [missed, setMissed] = useState<readonly Question[]>([]);
  const saving = useRef(false);

  const question = questions[index];
  const last = index === questions.length - 1;
  const count = t('understanding.count', { n: index + 1, total: questions.length });
  // The surah named at the top, with the question's count at the end.
  const header = (
    <Header
      title={surahName(surah, appLanguage())}
      subtitle={t('understanding.title')}
      backLabel={t('understanding.back')}
      end={
        result ? undefined : (
          <Text
            variant="label"
            tone="ink3"
            accessibilityLabel={t('understanding.progress', {
              n: index + 1,
              total: questions.length,
            })}
          >
            {count}
          </Text>
        )
      }
    />
  );

  const answer = (option: number) => {
    if (picked !== null || !question) return;
    setPicked(option);
    if (option === question.answer) {
      setScore((value) => value + 1);
      haptic.light();
    } else {
      haptic.tick();
      setMissed((list) => [...list, question]);
    }
  };

  const next = () => {
    if (!last) {
      setIndex((value) => value + 1);
      setPicked(null);
      return;
    }
    if (saving.current) return;
    saving.current = true;
    const at = Date.now();
    void recordAttempt({
      surah,
      contentVersion,
      seed: taken.seed,
      score,
      total: questions.length,
    }).then(
      (passed) => {
        if (passed) haptic.success();
        setResult({ passed, at });
      },
      () => {
        saving.current = false;
      },
    );
  };

  if (result) {
    return (
      <Screen header={header} fill>
        <Result
          surah={surah}
          score={score}
          total={questions.length}
          passed={result.passed}
          at={result.at}
          missed={missed}
          onRetake={onRetake}
        />
      </Screen>
    );
  }
  if (!question) return null;

  return (
    <Screen
      header={header}
      footer={
        picked !== null ? (
          <ActionBar>
            <View style={styles.grow}>
              <Button
                label={last ? t('understanding.finish') : t('understanding.next')}
                onPress={next}
                forward={!last}
              />
            </View>
          </ActionBar>
        ) : undefined
      }
    >
      <View style={styles.progress}>
        <ProgressBar
          progress={(index + (picked !== null ? 1 : 0)) / Math.max(questions.length, 1)}
          label={t('understanding.progress', { n: index + 1, total: questions.length })}
        />
      </View>
      <Stem question={question} surah={surah} />
      <View style={styles.options}>
        {question.options.map((option, at) => (
          <Option
            key={at}
            text={option}
            quran={question.kind === 'continue'}
            state={
              picked === null
                ? 'open'
                : at === question.answer
                  ? 'right'
                  : at === picked
                    ? 'wrong'
                    : 'other'
            }
            onPress={() => answer(at)}
          />
        ))}
      </View>
      {picked !== null &&
        question.kind === 'meaning' &&
        question.full !== question.options[question.answer] && (
          // The option showed the sense alone; the source's whole text follows.
          <View style={styles.full}>
            <Arabic size="note" tone="ink2">
              {question.full}
            </Arabic>
          </View>
        )}
    </Screen>
  );
}

/** What a question asks, in words, as directly as it is put: the stem's title, and the missed list's. */
function useAsk(): (question: Question, surah: number) => string {
  const { t } = useTranslation();
  return (question, surah) =>
    question.kind === 'aim'
      ? t('understanding.ask.aim', { surah: surahName(surah, appLanguage()) })
      : t(`understanding.ask.${question.kind}`);
}

/** The surah and ayat the Qur'an words asked about are from: «الملك ١٣–٢٦». */
function useWhere(): (question: Question) => string | null {
  const { t } = useTranslation();
  return (question) => {
    if (question.kind === 'aim') return null;
    const first = question.kind === 'faida' ? question.first : question.ordinal;
    const last = question.kind === 'faida' ? question.last : question.ordinal;
    const from = ayahOfOrdinal(first);
    const to = ayahOfOrdinal(last);
    return t('log.part', {
      surah: surahName(surahOfOrdinal(first), appLanguage()),
      ranges:
        from === to ? formatAppNumber(from) : `${formatAppNumber(from)}–${formatAppNumber(to)}`,
      count: to - from + 1,
    });
  };
}

/**
 * The Qur'an words a question asks about, in the Hafs face, with their surah and ayat in a
 * small grey line under them: a passage by where it begins and where it ends, an ayah whole
 * or begun, a word large with the words around it. Framed in the question; bare in the list
 * of what was missed.
 */
function Passage({ question, framed = true }: { question: Question; framed?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const where = useWhere()(question);
  if (question.kind === 'aim' || where === null) return null;
  const inset = framed ? styles.inset : null;
  const line = (text: string) => (
    <NativeText style={[styles.quran, inset, arabicAlign(), { color: colors.ink }]}>
      {text}
    </NativeText>
  );
  const word = question.kind === 'meaning';
  return (
    <View
      style={
        framed
          ? [styles.frame, { borderColor: colors.hairline, backgroundColor: colors.surface }]
          : styles.bare
      }
    >
      {question.kind === 'continue' && line(`${question.shown} …`)}
      {question.kind === 'tafsir' && line(question.ayah)}
      {question.kind === 'faida' && (
        <>
          {line(question.start)}
          {question.end !== null && (
            <>
              <Text variant="caption" tone="ink3" style={styles.center}>
                {t('understanding.until')}
              </Text>
              {line(question.end)}
            </>
          )}
        </>
      )}
      {question.kind === 'meaning' && (
        <>
          <NativeText style={[styles.quranWord, { color: colors.brass }]}>
            {question.word}
          </NativeText>
          <NativeText style={[styles.quranContext, inset, { color: colors.ink2 }]}>
            {question.before === '' ? '' : `${question.before} `}
            <NativeText style={{ color: colors.brass }}>{question.word}</NativeText>
            {question.after === '' ? '' : ` ${question.after}`}
          </NativeText>
        </>
      )}
      <Text variant="caption" tone="ink3" style={[inset, word ? styles.center : arabicAlign()]}>
        {where}
      </Text>
    </View>
  );
}

/** The question, with the Qur'an words it asks about framed. */
function Stem({ question, surah }: { question: Question; surah: number }) {
  const ask = useAsk();
  return (
    <View style={styles.stemBlock}>
      <Text variant="title" style={styles.stem}>
        {ask(question, surah)}
      </Text>
      <Passage question={question} />
    </View>
  );
}

type OptionState = 'open' | 'right' | 'wrong' | 'other';

function Option({
  text,
  quran,
  state,
  onPress,
}: {
  text: string;
  quran: boolean;
  state: OptionState;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const accent = state === 'right' ? bands.strong : state === 'wrong' ? bands.weak : null;
  return (
    <Tap
      feedback="sink"
      disabled={state !== 'open'}
      accessibilityRole="button"
      accessibilityState={{ disabled: state !== 'open' }}
      accessibilityLabel={
        state === 'right'
          ? `${text}، ${t('understanding.right')}`
          : state === 'wrong'
            ? `${text}، ${t('understanding.wrong')}`
            : text
      }
      onPress={onPress}
      style={[
        styles.option,
        {
          borderColor: accent ?? colors.hairline,
          backgroundColor: accent ? `${accent}${tint.subtle}` : colors.control,
          opacity: state === 'other' ? 0.55 : 1,
        },
      ]}
    >
      <View style={styles.optionRow}>
        <View style={styles.grow}>
          {quran ? (
            <NativeText style={[styles.quranOption, arabicAlign(), { color: colors.ink }]}>
              {text}
            </NativeText>
          ) : (
            <Arabic>{text}</Arabic>
          )}
        </View>
        {accent && <Icon name={state === 'right' ? 'check' : 'cross'} color={accent} size={22} />}
      </View>
    </Tap>
  );
}

function Result({
  surah,
  score,
  total,
  passed,
  at,
  missed,
  onRetake,
}: {
  surah: number;
  score: number;
  total: number;
  passed: boolean;
  at: number;
  missed: readonly Question[];
  onRetake: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const ask = useAsk();
  const preferences = usePreferences();
  const name = surahName(surah, appLanguage());
  const until = formatDate(nextRamadanStart(at), {
    ...appNumberStyle(),
    calendar: preferences.calendar,
  });
  return (
    <View style={styles.result}>
      {passed && <MaterialSwatch visual="pearl" width={88} height={88} />}
      <Text variant="numeral" style={styles.score}>
        {t('understanding.score', { score, total })}
      </Text>
      <Text variant="title" style={styles.center}>
        {passed ? t('understanding.passedTitle', { surah: name }) : t('understanding.failedTitle')}
      </Text>
      <Text variant="body" tone="ink2" style={styles.center}>
        {passed
          ? t('understanding.passedBody', { date: until ?? '' })
          : t('understanding.failedBody')}
      </Text>
      {passed && (
        <Text variant="caption" tone="ink3" style={styles.center}>
          {t('understanding.passedShows')}
        </Text>
      )}
      {missed.length > 0 && (
        <View style={styles.missed}>
          <Text variant="label" tone="ink3" accessibilityRole="header">
            {t('understanding.missed')}
          </Text>
          {missed.map((question, index) => (
            <View
              key={index}
              style={[
                styles.miss,
                { borderColor: colors.hairline, backgroundColor: colors.surface },
              ]}
            >
              <Text variant="row">{ask(question, surah)}</Text>
              <Passage question={question} framed={false} />
              <Text variant="caption" tone="ink3">
                {t('understanding.right')}
              </Text>
              {question.kind === 'continue' ? (
                <NativeText style={[styles.quranOption, arabicAlign(), { color: colors.ink }]}>
                  {question.options[question.answer]}
                </NativeText>
              ) : (
                <Arabic>{question.options[question.answer] ?? ''}</Arabic>
              )}
            </View>
          ))}
        </View>
      )}
      <View style={styles.actions}>
        {passed && <Button label={t('understanding.done')} onPress={() => router.back()} />}
        <Button
          variant={passed ? 'secondary' : 'primary'}
          label={t('understanding.retake')}
          onPress={onRetake}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  progress: { paddingHorizontal: layout.gutter, gap: space.sm, paddingTop: space.md },
  stemBlock: { gap: space.md },
  frame: {
    marginHorizontal: layout.gutter,
    borderWidth: 1,
    borderRadius: radius.card,
    paddingVertical: space.md,
  },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  missed: { alignSelf: 'stretch', gap: space.sm },
  miss: { gap: space.xs, borderWidth: 1, borderRadius: radius.card, padding: space.md },
  stem: { paddingHorizontal: layout.gutter, paddingTop: space.xl },
  quran: {
    ...inked,
    fontFamily: fonts.quran,
    fontSize: 22,
    lineHeight: 42,
    writingDirection: 'rtl',
  },
  inset: { paddingHorizontal: layout.gutter },
  bare: { gap: space.xs },
  quranContext: {
    ...inked,
    fontFamily: fonts.quran,
    fontSize: 20,
    lineHeight: 38,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  quranOption: {
    ...inked,
    fontFamily: fonts.quran,
    fontSize: 22,
    lineHeight: 42,
    writingDirection: 'rtl',
  },
  quranWord: {
    ...inked,
    fontFamily: fonts.quran,
    fontSize: 34,
    lineHeight: 60,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  options: { gap: space.md, paddingHorizontal: layout.gutter, paddingTop: space.xl },
  option: {
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    minHeight: 56,
    justifyContent: 'center',
  },
  full: { paddingHorizontal: layout.gutter, paddingTop: space.lg },
  result: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
    paddingHorizontal: layout.gutter,
    paddingVertical: space.xl,
  },
  score: { fontSize: 40, lineHeight: 48 },
  center: { textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: space.md, paddingTop: space.lg },
});
