// Qur'an text search in the فهرس: a query that is not only a
// surah, juz, page or reference falls through to the Qur'an's text. The index is
// built once per launch from the content database (src/quran/textSearch.ts);
// results are grouped by surah with how often the words occur, and each ayah is
// shown in the Hafs face with the found words lit.

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text as NativeText, View } from 'react-native';

import { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import { ayahOfOrdinal, surahOfOrdinal } from '@/quran/reference';
import {
  buildTextIndex,
  searchText,
  type TextHit,
  type TextIndex,
  type TextResult,
} from '@/quran/textSearch';
import type { ContentStore, PlacedWord } from '@/storage/content/contentStore';
import { arabicAlign } from '@/ui/Arabic';
import { Tap } from '@/ui/Tap';
import { Text, inked } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fonts, layout, space, tint } from '@/ui/tokens';

/** How long typing must pause before the text is searched. */
const DEBOUNCE_MS = 120;
/** The most ayat listed; the summary still counts them all. */
export const MAX_SHOWN = 300;

let built: Promise<TextIndex> | null = null;

function textIndex(store: ContentStore): Promise<TextIndex> {
  built ??= (async () => {
    const [rows, english] = await Promise.all([
      store.searchRows(),
      store.bookText('sahih-en', 0, 6235).catch(() => []),
    ]);
    const meanings = new Map(english.map((row) => [row.ordinal, row.text]));
    return buildTextIndex(rows.map((row) => ({ ...row, english: meanings.get(row.ordinal) })));
  })();
  built.catch(() => {
    built = null;
  });
  return built;
}

/** The text results for a query, searched once typing pauses; stale ones are dropped. */
export function useTextSearch(
  store: ContentStore | null,
  query: string,
): { query: string; result: TextResult } | null {
  const [found, setFound] = useState<{ query: string; result: TextResult } | null>(null);
  useEffect(() => {
    const wanted = query.trim();
    if (!store || wanted === '') return;
    let live = true;
    const timer = setTimeout(() => {
      void textIndex(store).then((index) => {
        if (live) setFound({ query: wanted, result: searchText(index, wanted) });
      });
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [store, query]);
  return found && found.query === query.trim() ? found : null;
}

/** The rows of a result: a heading per surah, then its ayat. */
export type TextItem =
  | { readonly kind: 'surah'; readonly surah: number; readonly count: number }
  | { readonly kind: 'hit'; readonly hit: TextHit };

export function textItems(result: TextResult): TextItem[] {
  const items: TextItem[] = [];
  let current = -1;
  for (const hit of result.hits.slice(0, MAX_SHOWN)) {
    const surah = surahOfOrdinal(hit.ordinal);
    if (surah !== current) {
      current = surah;
      const count = result.hits
        .filter((other) => surahOfOrdinal(other.ordinal) === surah)
        .reduce((sum, other) => sum + other.count, 0);
      items.push({ kind: 'surah', surah, count });
    }
    items.push({ kind: 'hit', hit });
  }
  return items;
}

/** The line over the results: how often, in how many surahs, and how it was matched. */
export function TextSummary({ result }: { result: TextResult }) {
  const { t } = useTranslation();
  const note =
    result.stage === 'near' || result.stage === 'part'
      ? t('fihris.textNear')
      : result.stage === 'meaning'
        ? t('fihris.textMeaning')
        : null;
  return (
    <View style={styles.summary}>
      <Text variant="label" tone="ink2">
        {result.hits.length === 0
          ? t('fihris.textNone')
          : `${t('fihris.textTimes', { count: result.occurrences })} ${t('fihris.textSurahs', {
              count: result.surahs,
            })}`}
      </Text>
      {note && (
        <Text variant="caption" tone="ink3">
          {note}
        </Text>
      )}
      {result.hits.length > MAX_SHOWN && (
        <Text variant="caption" tone="ink3">
          {t('fihris.textFirst', { count: MAX_SHOWN })}
        </Text>
      )}
    </View>
  );
}

export function SurahHeading({ surah, count }: { surah: number; count: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.heading}>
      <Text variant="label" tone="brass">
        {t('mushaf.surah', { name: surahName(surah, appLanguage()) })}
      </Text>
      <Text variant="caption" tone="ink3">
        {t('fihris.textTimesShort', { count })}
      </Text>
    </View>
  );
}

const words = new Map<number, Promise<PlacedWord[]>>();

/** One ayah found: its number, and its words with the found ones lit. */
export function HitRow({
  store,
  hit,
  onOpen,
}: {
  store: ContentStore;
  hit: TextHit;
  onOpen: (hit: TextHit) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [ayah, setAyah] = useState<readonly PlacedWord[] | null>(null);
  useEffect(() => {
    let live = true;
    let loading = words.get(hit.ordinal);
    if (!loading) {
      loading = store.wordsBetween(hit.ordinal, hit.ordinal);
      words.set(hit.ordinal, loading);
    }
    void loading.then((found) => live && setAyah(found));
    return () => {
      live = false;
    };
  }, [store, hit.ordinal]);
  const lit = new Set(hit.positions);
  const reference = t('fihris.textAyah', { ayah: formatAppNumber(ayahOfOrdinal(hit.ordinal)) });
  return (
    <Tap
      feedback="wash"
      accessibilityRole="button"
      accessibilityLabel={[surahName(surahOfOrdinal(hit.ordinal), appLanguage()), reference].join(
        t('log.listSeparator'),
      )}
      onPress={() => onOpen(hit)}
      style={[styles.hit, { borderColor: colors.hairline }]}
    >
      <Text variant="caption" tone="ink3">
        {reference}
      </Text>
      <NativeText style={[styles.ayah, arabicAlign(), { color: colors.ink }]}>
        {(ayah ?? []).map((word) => (
          <NativeText
            key={word.position}
            style={
              lit.has(word.position)
                ? { color: colors.brass, backgroundColor: `${colors.brass}${tint.subtle}` }
                : undefined
            }
          >
            {`${word.hafs} `}
          </NativeText>
        ))}
      </NativeText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  summary: { paddingHorizontal: layout.gutter, paddingTop: space.lg, gap: 2 },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: layout.gutter,
    paddingTop: space.lg,
    paddingBottom: space.xs,
  },
  hit: {
    paddingHorizontal: layout.gutter,
    paddingVertical: space.md,
    gap: space.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  ayah: {
    ...inked,
    fontFamily: fonts.quran,
    fontSize: 21,
    lineHeight: 42,
    writingDirection: 'rtl',
  },
});
