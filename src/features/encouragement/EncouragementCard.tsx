// Home's encouragement of the day: an ayah, a hadith or a dhikr, one a day by the local calendar
// (./daily). An ayah is drawn from the content database as every ayah is shown (ui/QuranText), with
// Saheeh International's meaning in the English interface; a hadith or dhikr is shown whole as its
// source gives it, with its attribution, the collections and numbers, and its grading; its
// honorific formulas are shown as their symbols (content/honorifics). Either can be copied or
// shared with its source (docs/decisions.md#screens).

import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View } from 'react-native';

import { ENCOURAGEMENT, type Encouragement, type HadithEntry } from '@/content/encouragement';
import { withHonorifics } from '@/content/honorifics';
import { shareText } from '@/features/study/shareText';
import i18n, { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import type { AyahQuote } from '@/quran/quotes';
import { ordinalOf } from '@/quran/reference';
import { useContent } from '@/state/contentStore';
import { Arabic } from '@/ui/Arabic';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { useTheme } from '@/ui/theme';
import { Card } from '@/ui/Card';
import { haptic } from '@/ui/haptics';
import { honorificRuns } from '@/ui/Honorifics';
import { QuranText } from '@/ui/QuranText';
import { Text } from '@/ui/Text';
import { space } from '@/ui/tokens';

import { captionOf } from './caption';
import { dayNumber, ofDay } from './daily';

/**
 * Whether Home shows the card; set false to hold it while entries are reconsidered.
 */
export const ENCOURAGEMENT_REVIEWED = true;

/** The entries placed on Home. */
const ON_HOME = ENCOURAGEMENT.filter((entry) => entry.placement.home);
/** A narration longer than this is shown folded, with «اقرأ كاملًا». */
const FOLD_AFTER = 300;

export function EncouragementCard({ now }: { now: number }) {
  return <EncouragementEntryCard entry={ofDay(ON_HOME, dayNumber(now))} />;
}

/** One entry as the card shows it: Home's entry of the day, or the sheet a notification opens. */
export function EncouragementEntryCard({
  entry,
  whole = false,
}: {
  entry: Encouragement;
  /** Never folded: the sheet a notification opens. */
  whole?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const content = useContent();
  const store = content.status === 'ready' ? content.store : null;
  const [copied, setCopied] = useState(false);
  // What a copy or a share carries: the text as its source gives it, with that source.
  const message = async (): Promise<string> => {
    if (entry.kind !== 'ayah') return hadithMessage(entry);
    const first = ordinalOf(entry.surah, entry.from);
    const words = store ? await store.wordsBetween(first, ordinalOf(entry.surah, entry.to)) : [];
    const ayat = words.map((word) => word.hafs).join(' ');
    const numbers =
      entry.from === entry.to
        ? formatAppNumber(entry.from)
        : `${formatAppNumber(entry.from)}–${formatAppNumber(entry.to)}`;
    const reference = `${surahName(entry.surah, appLanguage())}: ${numbers}`;
    return shareText('ayah', { text: ayat, reference }, null);
  };
  return (
    // With its look's pattern, as Home's other panels have.
    <Card style={styles.card} lines>
      <Text variant="caption" tone="brass">
        {/* Every remembrance here is a hadith, so it is named as one. */}
        {t(`encouragement.kind.${entry.kind === 'dhikr' ? 'hadith' : entry.kind}`)}
      </Text>
      {entry.kind === 'ayah' ? (
        <AyahBody surah={entry.surah} from={entry.from} to={entry.to} />
      ) : (
        <HadithBody entry={entry} whole={whole} />
      )}
      {/* Icons, not words. */}
      <View style={styles.actions}>
        <Tap
          accessibilityRole="button"
          accessibilityLabel={copied ? t('mushaf.copied') : t('encouragement.copy')}
          hitSlop={4}
          onPress={() =>
            void message()
              .then((text) => Clipboard.setStringAsync(text))
              .then(() => {
                haptic.success();
                setCopied(true);
              })
              .catch(() => undefined)
          }
          style={styles.action}
        >
          <Icon name={copied ? 'check' : 'copy'} color={colors.brass} size={22} />
        </Tap>
        <Tap
          accessibilityRole="button"
          accessibilityLabel={t('encouragement.share')}
          hitSlop={4}
          onPress={() =>
            void message()
              .then((text) => Share.share({ message: text }))
              .catch(() => undefined)
          }
          style={styles.action}
        >
          <Icon name="share" color={colors.brass} size={22} />
        </Tap>
      </View>
    </Card>
  );
}

/** A hadith, dhikr or athar as shared: its text, then its source and numbers, then its grading. */
function hadithMessage(entry: HadithEntry): string {
  const t = i18n.t.bind(i18n);
  const caption = captionOf(entry, appLanguage() === 'en');
  const text = withHonorifics(entry.text);
  const source = [caption.attribution, referencesOf(entry)]
    .filter(Boolean)
    .join(t('log.listSeparator'));
  return [text, '', source, t('encouragement.grade', { grade: caption.grade })].join('\n');
}

/** The collections and numbers a narration is found at, e.g. «البخاري ٥٠٢٧، مسلم ٨٠٤». */
function referencesOf(entry: HadithEntry): string {
  const t = i18n.t.bind(i18n);
  return entry.references
    .map((reference) =>
      t(`encouragement.collection.${reference.collection}`, {
        n: reference.number.split('-').map(Number).map(formatAppNumber).join('–'),
      }),
    )
    .join(t('log.listSeparator'));
}

function AyahBody({ surah, from, to }: { surah: number; from: number; to: number }) {
  const content = useContent();
  const store = content.status === 'ready' ? content.store : null;
  const [ayat, setAyat] = useState<AyahQuote[] | null>(null);
  useEffect(() => {
    if (!store) return;
    let live = true;
    const first = ordinalOf(surah, from);
    const last = ordinalOf(surah, to);
    void Promise.all([
      store.wordsBetween(first, last),
      store.bookText('sahih-en', first, last).catch(() => []),
    ]).then(([words, english]) => {
      if (!live) return;
      const meanings = new Map(english.map((row) => [row.ordinal, row.text]));
      setAyat(
        Array.from({ length: to - from + 1 }, (_, index) => {
          const ordinal = first + index;
          const meaning = meanings.get(ordinal);
          return {
            surah,
            ayah: from + index,
            text: words
              .filter((word) => word.ordinal === ordinal)
              .map((word) => word.hafs)
              .join(' '),
            ...(meaning ? { meaning: { en: meaning, source: 'Saheeh International' } } : {}),
          };
        }),
      );
    });
    return () => {
      live = false;
    };
  }, [store, surah, from, to]);
  return ayat ? <QuranText ayat={ayat} /> : null;
}

function HadithBody({ entry, whole }: { entry: HadithEntry; whole: boolean }) {
  const { t } = useTranslation();
  const text = withHonorifics(entry.text);
  const long = text.length > FOLD_AFTER;
  const [folded, setFolded] = useState(long && !whole);
  const caption = captionOf(entry, appLanguage() === 'en');
  const references = referencesOf(entry);
  return (
    <View style={styles.body}>
      <Arabic style={styles.narration} numberOfLines={folded ? 6 : undefined}>
        {honorificRuns(text)}
      </Arabic>
      {long && !whole && (
        <Button
          variant="quiet"
          label={folded ? t('encouragement.readAll') : t('encouragement.readLess')}
          onPress={() => setFolded((value) => !value)}
          style={styles.more}
        />
      )}
      {caption.meaning !== null && (
        <Text variant="body" tone="ink2">
          {honorificRuns(caption.meaning)}
        </Text>
      )}
      <Text variant="caption" tone="ink3">
        {honorificRuns(
          [caption.attribution, references].filter(Boolean).join(t('log.listSeparator')),
        )}
      </Text>
      <Text variant="caption" tone="ink3">
        {t('encouragement.grade', { grade: caption.grade })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  // At the card's end, a finger's width apart.
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { gap: space.sm },
  narration: { fontSize: 18, lineHeight: 34 },
  more: { alignSelf: 'flex-start' },
});
