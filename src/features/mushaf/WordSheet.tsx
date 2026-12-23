// The word card, in the frame it shares with the ayah card (GlanceSheet): a word tapped in the
// Mushaf rises at the foot of the page, lit on it. The card holds the word in the Mushaf's script,
// its meaning (Tafsir Center), its root and how often the root occurs in the Qur'an, and, when the
// reader chooses, its English gloss and transliteration (quran.com). The next word lies to the
// left, as in the text; in the page view the card moves only among the page's words.

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { appLanguage } from '@/i18n';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import type { ContentStore, WordRow } from '@/storage/content/contentStore';
import { Arabic } from '@/ui/Arabic';
import { Chip } from '@/ui/Chip';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fonts, radius, space } from '@/ui/tokens';

import { GlanceSheet, GlanceText } from './GlanceSheet';
import { wordBeside, wordKey, type WordPlace } from './place';

/** Words already read, by ayah: a reader taps and swipes along a line. */
const wordsOf = new Map<number, Promise<WordRow[]>>();
function loadWords(store: ContentStore, ordinal: number): Promise<WordRow[]> {
  let words = wordsOf.get(ordinal);
  if (!words) {
    words = store.words(ordinal);
    words.catch(() => wordsOf.delete(ordinal));
    wordsOf.set(ordinal, words);
    if (wordsOf.size > 40) wordsOf.delete(wordsOf.keys().next().value!);
  }
  return words;
}

export interface WordSheetProps {
  readonly store: ContentStore;
  readonly word: WordPlace;
  /** Whether a word may be moved to (in the page view, only the page's own words). */
  readonly reachable: (word: WordPlace) => boolean;
  readonly onWord: (word: WordPlace) => void;
  readonly onClose: () => void;
}

export function WordSheet({ store, word, reachable, onWord, onClose }: WordSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const english = preferences.wordEnglish ?? appLanguage() === 'en';
  const key = wordKey(word);
  const { ordinal, position } = word;

  // The word shown stays until the next one is read, so the card never empties as it moves.
  const [shown, setShown] = useState<{ key: string; row: WordRow | null } | null>(null);
  const [beside, setBeside] = useState<{
    key: string;
    next: WordPlace | null;
    previous: WordPlace | null;
  } | null>(null);
  useEffect(() => {
    let live = true;
    const read = (at: number) => loadWords(store, at);
    const place = { ordinal, position };
    read(ordinal).then(
      (rows) => live && setShown({ key, row: rows.find((r) => r.position === position) ?? null }),
      () => live && setShown({ key, row: null }),
    );
    Promise.all([wordBeside(place, 1, read), wordBeside(place, -1, read)]).then(
      ([next, previous]) => live && setBeside({ key, next, previous }),
      () => live && setBeside({ key, next: null, previous: null }),
    );
    return () => {
      live = false;
    };
  }, [store, ordinal, position, key]);

  const next = beside?.key === key && beside.next && reachable(beside.next) ? beside.next : null;
  const previous =
    beside?.key === key && beside.previous && reachable(beside.previous) ? beside.previous : null;

  if (!shown) return null;
  const row = shown.row;
  const roots = row?.roots ?? [];
  const rootLine =
    roots.length === 1
      ? t('mushaf.rootTimes', { root: roots[0]!.root, count: roots[0]!.count })
      : roots.length > 1
        ? t('mushaf.rootsTimes', {
            parts: roots
              .map((r) => t('mushaf.rootPart', { root: r.root, count: r.count }))
              .join(t('mushaf.rootJoin')),
          })
        : null;

  return (
    <GlanceSheet
      shownKey={shown.key}
      subject={
        row && (
          <Text style={[styles.word, { color: colors.brass }]} allowFontScaling={false}>
            {row.hafs}
          </Text>
        )
      }
      hasNext={next !== null}
      hasPrevious={previous !== null}
      nextLabel={t('mushaf.nextWord')}
      previousLabel={t('mushaf.previousWord')}
      onStep={(step) => {
        const target = step === 1 ? next : previous;
        if (target) onWord(target);
      }}
      onClose={onClose}
      foot={
        <View style={styles.foot}>
          {rootLine ? (
            <View style={[styles.root, { borderColor: colors.hairline }]}>
              <Text variant="caption" tone="ink2">
                {rootLine}
              </Text>
            </View>
          ) : (
            <View />
          )}
          <Chip
            label={t('mushaf.wordEnglish')}
            selected={english}
            onPress={() => update({ wordEnglish: !english })}
          />
        </View>
      }
    >
      <GlanceText key={shown.key}>
        <Arabic>{row?.meaning ?? t('study.noWords')}</Arabic>
      </GlanceText>
      {english && row && (row.gloss || row.translit) && (
        <View style={[styles.english, { borderColor: colors.hairline }]}>
          {row.translit && (
            <Text variant="label" tone="ink3" style={styles.translit}>
              {row.translit}
            </Text>
          )}
          {row.gloss && (
            <Text variant="body" style={styles.center}>
              {row.gloss}
            </Text>
          )}
        </View>
      )}
    </GlanceSheet>
  );
}

const styles = StyleSheet.create({
  word: { fontFamily: fonts.quran, fontSize: 30, lineHeight: 56, textAlign: 'center' },
  english: {
    alignItems: 'center',
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.sm,
  },
  translit: { fontStyle: 'italic', textAlign: 'center' },
  center: { textAlign: 'center' },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  root: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    flexShrink: 1,
  },
});
