// The فهرس:
// - a search box that takes a surah's name or number, an ayah («٢:٢٥٥», «البقرة
//   ٢٥٥»), a page («ص ٥٠»), a juz or a hizb;
// - where the reader is, and the places they jumped away from lately; the searches made lately, and
//   a text result opens with its found words lit on the page;
// - the surahs, each with where it was revealed, its ayat and how much of it is
//   held; or the juz, each with its eight quarters of the hizb named by their
//   opening words, as a printed mushaf's index names them.
// Every entry shows the page it opens on in the chosen mushaf. A pushed page, not a
// sheet: Android's form sheet takes a list's downward drags for dismissing itself.

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, PixelRatio, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { CoverageBar } from '@/features/heart/CoverageBar';
import { divisionRows, surahRows } from '@/features/heart/heartData';
import { appLanguage, appNumberStyle, formatAppNumber } from '@/i18n';
import { localizeDigits } from '@/i18n/format';
import { hizbSpan, juzOfOrdinal, juzSpan } from '@/quran/divisions';
import { mushafBySlug, type MushafInfo } from '@/quran/mushaf/mushafs';
import { surahName } from '@/quran/names';
import { parseNavigation, type Target } from '@/quran/navigate';
import { surahSpan } from '@/quran/ranges';
import type { TextHit, TextResult } from '@/quran/textSearch';
import { ayahOfOrdinal, getSurah, surahOfOrdinal } from '@/quran/reference';
import { useAppStore } from '@/state/deviceStore';
import { useContent } from '@/state/contentStore';
import { setBookmark, useBookmarks } from '@/state/bookmarks';
import {
  mushafPlace,
  useMushafOrdinal,
  useMushafRecent,
  type FoundWords,
} from '@/state/mushafPlace';
import { usePreferences } from '@/state/preferencesStore';
import { usePearlSurahs } from '@/state/pearls';
import { clearSearches, rememberSearch, useSearches } from '@/state/searches';
import { useNow } from '@/state/useNow';
import { scheduleParamsOf } from '@/state/usePreferences';
import type { ContentStore, Quarter, SurahInfo } from '@/storage/content/contentStore';
import { haptic } from '@/ui/haptics';
import { Icon } from '@/ui/icons';
import { useLite } from '@/ui/lite';
import { appear, disappear, relayout } from '@/ui/motion';
import { Header } from '@/ui/Header';
import { QuranOpening } from '@/ui/QuranText';
import { FadingList, Screen } from '@/ui/Screen';
import { SearchField } from '@/ui/SearchField';
import { EmptyState } from '@/ui/Blocks';
import { Segmented } from '@/ui/Segmented';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, radius, space, tint } from '@/ui/tokens';
import { printName } from './printName';

import { openingWords, quarterSections, type QuarterEntry } from './fihris';
import { placeOfPage } from './place';
import {
  HitRow,
  SurahHeading,
  TextSummary,
  textItems,
  useTextSearch,
  type TextItem,
} from './TextResults';

type Tab = 'surah' | 'juz' | 'bookmarks';

/** Rows keep one height, so a list can open on the reader's place straight away. */
const scale = Math.min(PixelRatio.getFontScale(), 1.5);
const SURAH_ROW = Math.round(76 * scale);
const JUZ_ROW = Math.round(64 * scale);
const HIZB_ROW = Math.round(70 * scale);
/** Words of a quarter's opening ayah that name it, and of an ayah found by search. */
const OPENING_WORDS = 4;
/**
 * A juz is named by the words it opens with in the print, as many as end its opening phrase:
 * «والمحصنات», «لا يحب الله», «حم», «قال فما خطبكم». The words themselves are the print's, from the
 * content database.
 */
const JUZ_NAME_WORDS = [
  2, 2, 2, 2, 1, 3, 2, 2, 2, 1, 2, 3, 2, 1, 2, 2, 2, 2, 2, 3, 2, 2, 2, 2, 2, 1, 3, 3, 2, 2,
];
const RESULT_WORDS = 6;

interface Data {
  /** The page each listed ayah opens on in the chosen mushaf. */
  readonly pages: ReadonlyMap<number, number>;
  readonly quarters: readonly Quarter[];
  readonly revelations: ReadonlyMap<number, SurahInfo['revelation']>;
}

const SURAH_STARTS = Array.from({ length: 114 }, (_, index) => getSurah(index + 1).firstOrdinal);

function useIndexData(store: ContentStore | null, mushaf: MushafInfo, places: readonly number[]) {
  const [data, setData] = useState<Data>({
    pages: new Map(),
    quarters: [],
    revelations: new Map(),
  });
  const placesKey = places.join(',');
  useEffect(() => {
    if (!store) return;
    let live = true;
    void (async () => {
      const [quarters, revelations] = await Promise.all([store.quarters(), store.revelations()]);
      const wanted = [
        ...SURAH_STARTS,
        ...quarters.map((quarter) => quarter.ordinal),
        ...placesKey.split(',').map(Number),
      ];
      const pages = await store.pagesOf(mushaf.id, [...new Set(wanted)]);
      if (live) setData({ pages, quarters, revelations });
    })();
    return () => {
      live = false;
    };
  }, [store, mushaf.id, placesKey]);
  return data;
}

export function FihrisScreen() {
  const { t } = useTranslation();
  const content = useContent();
  const preferences = usePreferences();
  const mushaf = mushafBySlug(preferences.mushaf);
  const here = useMushafOrdinal();
  const recent = useMushafRecent();
  // A link may open the فهرس already searching (fouadi://fihris?q=…).
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q ?? '');
  const [tab, setTab] = useState<Tab>('surah');
  const store = content.status === 'ready' ? content.store : null;
  // Reading back to a place left earlier makes it the current one: listed once.
  const places = useMemo(() => [here, ...recent.filter((place) => place !== here)], [here, recent]);
  const bookmarks = useBookmarks();
  const listed = useMemo(
    () => [...places, ...bookmarks.map((bookmark) => bookmark.ordinal)],
    [places, bookmarks],
  );
  const data = useIndexData(store, mushaf, listed);
  const targets = useMemo(() => parseNavigation(query, mushaf.pages), [query, mushaf.pages]);

  const open = (ordinal: number, page?: number, lit?: number, found?: FoundWords) => {
    haptic.tick();
    mushafPlace
      .getState()
      .open(ordinal, page === undefined ? undefined : { mushaf: mushaf.id, page }, lit, found);
    router.back();
  };
  const searches = useSearches();
  // The searches made lately show only while the field is in use.
  const [searchFocused, setSearchFocused] = useState(false);
  const text = useTextSearch(store, query);

  const go = (target: Target) => {
    if (query.trim() !== '') rememberSearch(query);
    switch (target.kind) {
      case 'surah':
        return open(getSurah(target.surah).firstOrdinal);
      case 'ayah':
        return open(target.ordinal);
      case 'juz':
        return open(juzSpan(target.juz).from);
      case 'hizb':
        return open(hizbSpan(target.hizb).from);
      case 'page':
        if (!store) return;
        void store.page(mushaf.id, target.page).then((lines) => {
          const ordinal = placeOfPage(lines);
          if (ordinal !== null) open(ordinal, target.page);
        });
    }
  };

  const searching = query.trim() !== '';
  return (
    <Screen
      scroll={false}
      header={<Header title={t('fihris.title')} backLabel={t('history.back')} />}
    >
      <View style={styles.search}>
        <SearchField
          value={query}
          onChange={setQuery}
          // Its examples in the numerals the learner chose, like every number in the app.
          placeholder={localizeDigits(t('fihris.search'), appNumberStyle())}
          clearLabel={t('fihris.clear')}
          onFocusChange={setSearchFocused}
          onSubmit={() => {
            rememberSearch(query);
            const first = targets[0];
            if (first) go(first);
          }}
        />
      </View>
      {searching ? (
        <Results
          store={store}
          targets={targets}
          text={text?.result ?? null}
          mushaf={mushaf}
          pages={data.pages}
          onGo={go}
          onHit={(hit) => {
            rememberSearch(query);
            // The words found are lit on the page; a match in the meaning lights the ayah.
            if (hit.positions.length > 0) {
              open(hit.ordinal, undefined, undefined, {
                ordinal: hit.ordinal,
                positions: hit.positions,
              });
            } else {
              open(hit.ordinal, undefined, hit.ordinal);
            }
          }}
        />
      ) : (
        <>
          {searchFocused && searches.length > 0 && (
            <RecentSearches searches={searches} onPick={setQuery} />
          )}
          <Recent places={places} pages={data.pages} onOpen={(ordinal) => open(ordinal)} />
          <View style={styles.tabs}>
            <Segmented<Tab>
              value={tab}
              onChange={setTab}
              options={[
                { key: 'surah', label: t('fihris.surahs') },
                { key: 'juz', label: t('fihris.juz') },
                { key: 'bookmarks', label: t('fihris.bookmarks') },
              ]}
            />
          </View>
          {tab === 'surah' && <SurahIndex data={data} here={here} onOpen={open} />}
          {tab === 'juz' && <JuzIndex data={data} here={here} onOpen={open} />}
          {tab === 'bookmarks' && (
            <BookmarkIndex
              store={store}
              ordinals={bookmarks.map((bookmark) => bookmark.ordinal)}
              pages={data.pages}
              onOpen={open}
            />
          )}
        </>
      )}
    </Screen>
  );
}

/** The searches made lately, the latest first: one tap searches again. */
function RecentSearches({
  searches,
  onPick,
}: {
  searches: readonly string[];
  onPick: (query: string) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.recent}>
      <View style={[styles.inset, styles.recentHead]}>
        <Text variant="caption" tone="ink3" style={styles.flex}>
          {t('fihris.recentSearches')}
        </Text>
        <Tap accessibilityRole="button" hitSlop={10} onPress={clearSearches}>
          <Text variant="caption" tone="brass">
            {t('fihris.clearSearches')}
          </Text>
        </Tap>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chips}
      >
        {searches.map((query) => (
          <Tap
            key={query}
            feedback="sink"
            accessibilityRole="button"
            onPress={() => onPick(query)}
            style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
          >
            <Icon name="history" color={colors.ink3} size={16} />
            <Text variant="label">{query}</Text>
          </Tap>
        ))}
      </ScrollView>
    </View>
  );
}

/** Where the reader is, then the places they jumped away from. */
function Recent({
  places,
  pages,
  onOpen,
}: {
  places: readonly number[];
  pages: ReadonlyMap<number, number>;
  onOpen: (ordinal: number) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  return (
    <View style={styles.recent}>
      <Text variant="caption" tone="ink3" style={styles.inset}>
        {t('fihris.recent')}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {places.map((ordinal, index) => {
          const current = index === 0;
          const page = pages.get(ordinal);
          const surah = surahOfOrdinal(ordinal);
          const reference = `${formatAppNumber(surah)}:${formatAppNumber(ayahOfOrdinal(ordinal))}`;
          const name = surahName(surah, language);
          const pageLabel = page === undefined ? '' : t('fihris.pageShort', { page });
          return (
            <Tap
              key={ordinal}
              feedback="sink"
              accessibilityRole="button"
              accessibilityLabel={[current ? t('fihris.here') : '', name, reference, pageLabel]
                .filter(Boolean)
                .join(t('log.listSeparator'))}
              onPress={() => (current ? router.back() : onOpen(ordinal))}
              style={[
                styles.chip,
                {
                  backgroundColor: current ? `${colors.brass}${tint.subtle}` : colors.surface,
                  borderColor: current ? colors.brass : colors.hairline,
                },
              ]}
            >
              <Text variant="caption" tone="ink3" style={styles.reference}>
                {reference}
              </Text>
              <View>
                <Text variant="label" style={current && { color: colors.brass }}>
                  {name}
                </Text>
                <Text variant="caption" tone="ink3">
                  {current ? t('fihris.here') : pageLabel}
                </Text>
              </View>
            </Tap>
          );
        })}
      </ScrollView>
    </View>
  );
}

function SurahIndex({
  data,
  here,
  onOpen,
}: {
  data: Data;
  here: number;
  onOpen: (ordinal: number) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const preferences = usePreferences();
  const replay = useAppStore((state) => state.replay);
  const now = useNow();
  const schedule = useMemo(() => scheduleParamsOf(preferences), [preferences]);
  const pearls = usePearlSurahs(now);
  const rows = useMemo(
    () => surahRows(replay, now, schedule, pearls),
    [replay, now, schedule, pearls],
  );
  const current = surahOfOrdinal(here);
  const language = appLanguage();

  return (
    <FadingList>
      {(onScroll) => (
        <FlatList
          onScroll={onScroll}
          scrollEventThrottle={16}
          data={rows}
          keyExtractor={(row) => String(row.surahId)}
          initialScrollIndex={Math.max(0, current - 2)}
          getItemLayout={(_, index) => ({ length: SURAH_ROW, offset: SURAH_ROW * index, index })}
          contentContainerStyle={styles.list}
          renderItem={({ item: row }) => {
            const surah = getSurah(row.surahId);
            const page = data.pages.get(surah.firstOrdinal);
            const revelation = data.revelations.get(row.surahId);
            const ayat = t('units.ayat', { count: surah.ayahCount });
            const meta = revelation
              ? [t(`fihris.${revelation}`), ayat].join(t('log.listSeparator'))
              : ayat;
            const selected = row.surahId === current;
            const name = surahName(row.surahId, language);
            const pageLabel = page === undefined ? '' : t('fihris.pageShort', { page });
            return (
              // The surah the reader is in, tinted as its juz is; on a view of its own, since the
              // row's press wash would cover a colour of its own.
              <View style={selected && { backgroundColor: `${colors.brass}${tint.faint}` }}>
                <Tap
                  feedback="wash"
                  accessibilityRole="button"
                  accessibilityLabel={[name, meta, pageLabel, selected ? t('fihris.here') : '']
                    .filter(Boolean)
                    .join(t('log.listSeparator'))}
                  onPress={() => onOpen(surah.firstOrdinal)}
                  style={[styles.row, { height: SURAH_ROW, borderColor: colors.hairline }]}
                >
                  <Medallion number={row.surahId} selected={selected} />
                  <View style={styles.titles}>
                    <Text variant="row" style={selected && { color: colors.brass }}>
                      {name}
                    </Text>
                    <Text variant="caption" tone="ink3">
                      {meta}
                    </Text>
                    {row.coverage > 0 && (
                      <View style={styles.coverage}>
                        <CoverageBar span={surahSpan(row.surahId)} visual={row.visual} />
                      </View>
                    )}
                  </View>
                  <Text variant="caption" tone="ink2" style={styles.page}>
                    {pageLabel}
                  </Text>
                </Tap>
              </View>
            );
          }}
        />
      )}
    </FadingList>
  );
}

type JuzItem =
  | { readonly kind: 'juz'; readonly juz: number; readonly hafs: string }
  | { readonly kind: 'hizb'; readonly quarter: QuarterEntry };

/**
 * The thirty juz, each one row, closed at first; its chevron opens its two hizbs, each with where
 * it starts and its opening words. A tap on a row opens it.
 */
function JuzIndex({
  data,
  here,
  onOpen,
}: {
  data: Data;
  here: number;
  onOpen: (ordinal: number) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const preferences = usePreferences();
  const replay = useAppStore((state) => state.replay);
  const now = useNow();
  const schedule = useMemo(() => scheduleParamsOf(preferences), [preferences]);
  const juzRows = useMemo(
    () => divisionRows(replay, now, schedule, 'juz'),
    [replay, now, schedule],
  );
  const language = appLanguage();
  const lite = useLite();
  const [opened, setOpened] = useState<ReadonlySet<number>>(() => new Set());
  const toggle = (juz: number) => {
    haptic.tick();
    setOpened((current) => {
      const next = new Set(current);
      if (next.has(juz)) next.delete(juz);
      else next.add(juz);
      return next;
    });
  };

  const items = useMemo<JuzItem[]>(
    () =>
      quarterSections(data.quarters).flatMap((section) => [
        { kind: 'juz' as const, juz: section.juz, hafs: section.quarters[0]?.hafs ?? '' },
        ...(opened.has(section.juz)
          ? section.quarters
              .filter((quarter) => quarter.part === 0)
              .map((quarter) => ({ kind: 'hizb' as const, quarter }))
          : []),
      ]),
    [data.quarters, opened],
  );
  /** Each item's top, for opening the list on the reader's juz. */
  const offsets = useMemo(() => {
    const tops: number[] = [];
    let top = 0;
    for (const item of items) {
      tops.push(top);
      top += item.kind === 'juz' ? JUZ_ROW : HIZB_ROW;
    }
    return tops;
  }, [items]);
  const currentJuz = juzOfOrdinal(here);
  const currentHizb = useMemo(() => {
    let found: number | null = null;
    for (const quarter of data.quarters) {
      if (quarter.ordinal <= here) found = Math.ceil(quarter.number / 4);
    }
    return found;
  }, [data.quarters, here]);
  const currentIndex = items.findIndex((item) => item.kind === 'juz' && item.juz === currentJuz);

  if (items.length === 0) return null;
  return (
    <FadingList>
      {(onScroll) => (
        <Animated.FlatList
          onScroll={onScroll}
          scrollEventThrottle={16}
          data={items}
          keyExtractor={(item) =>
            item.kind === 'juz' ? `juz-${item.juz}` : `hizb-${item.quarter.hizb}`
          }
          initialScrollIndex={Math.max(0, currentIndex - 2)}
          getItemLayout={(_, index) => ({
            length: items[index]?.kind === 'juz' ? JUZ_ROW : HIZB_ROW,
            offset: offsets[index] ?? 0,
            index,
          })}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            if (item.kind === 'juz') {
              const row = juzRows[item.juz - 1];
              const from = juzSpan(item.juz).from;
              const page = data.pages.get(from);
              const selected = currentJuz === item.juz;
              const open = opened.has(item.juz);
              const title = t('mushaf.juz', { juz: item.juz });
              const name = openingWords(item.hafs, JUZ_NAME_WORDS[item.juz - 1] ?? 2);
              return (
                <View
                  style={[
                    styles.row,
                    { height: JUZ_ROW, borderColor: colors.hairline },
                    selected && { backgroundColor: `${colors.brass}${tint.faint}` },
                  ]}
                >
                  <Tap
                    feedback="none"
                    accessibilityRole="button"
                    accessibilityLabel={title}
                    onPress={() => onOpen(from)}
                    style={styles.juzMain}
                  >
                    <Medallion number={item.juz} selected={selected} />
                    <View style={styles.titles}>
                      {name === '' ? (
                        <Text variant="row" style={selected && { color: colors.brass }}>
                          {title}
                        </Text>
                      ) : (
                        <QuranOpening text={name} highlight={selected} />
                      )}
                      {row && row.coverage > 0 && (
                        <View style={styles.coverage}>
                          <CoverageBar span={row.span} visual={row.visual} />
                        </View>
                      )}
                    </View>
                    <Text variant="caption" tone="ink2" style={styles.page}>
                      {page === undefined ? '' : t('fihris.pageShort', { page })}
                    </Text>
                  </Tap>
                  <Tap
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    accessibilityLabel={t(open ? 'fihris.closeJuz' : 'fihris.openJuz', {
                      juz: item.juz,
                    })}
                    hitSlop={8}
                    onPress={() => toggle(item.juz)}
                    style={styles.chevron}
                  >
                    <Animated.View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
                      <Icon name="down" color={colors.ink3} size={20} />
                    </Animated.View>
                  </Tap>
                </View>
              );
            }
            const { quarter } = item;
            const page = data.pages.get(quarter.ordinal);
            const selected = quarter.hizb === currentHizb;
            const opening = openingWords(quarter.hafs, OPENING_WORDS);
            const where = t('fihris.starts', {
              surah: surahName(surahOfOrdinal(quarter.ordinal), language),
              ayah: ayahOfOrdinal(quarter.ordinal),
            });
            const pageLabel = page === undefined ? '' : t('fihris.pageShort', { page });
            return (
              <Animated.View
                entering={lite ? undefined : appear}
                exiting={lite ? undefined : disappear}
              >
                <Tap
                  feedback="wash"
                  accessibilityRole="button"
                  accessibilityLabel={[
                    t('fihris.hizbTitle', { hizb: quarter.hizb }),
                    where,
                    pageLabel,
                  ]
                    .filter(Boolean)
                    .join(t('log.listSeparator'))}
                  onPress={() => onOpen(quarter.ordinal)}
                  style={[
                    styles.row,
                    styles.hizb,
                    { height: HIZB_ROW, borderColor: colors.hairline },
                    selected && { backgroundColor: `${colors.brass}${tint.faint}` },
                  ]}
                >
                  <QuarterMark part={0} hizb={quarter.hizb} />
                  <View style={styles.titles}>
                    <QuranOpening text={opening} highlight={selected} />
                    <Text variant="caption" tone="ink3">
                      {where}
                    </Text>
                  </View>
                  <Text variant="caption" tone="ink2" style={styles.page}>
                    {pageLabel}
                  </Text>
                </Tap>
              </Animated.View>
            );
          }}
          itemLayoutAnimation={lite ? undefined : relayout}
        />
      )}
    </FadingList>
  );
}

/**
 * The bookmarked ayat, the latest first, each with its opening words. A long press removes one,
 * once confirmed.
 */
function BookmarkIndex({
  store,
  ordinals,
  pages,
  onOpen,
}: {
  store: ContentStore | null;
  ordinals: readonly number[];
  pages: ReadonlyMap<number, number>;
  onOpen: (ordinal: number) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  const [openings, setOpenings] = useState<ReadonlyMap<number, string>>(new Map());
  const key = ordinals.join(',');
  useEffect(() => {
    if (!store || key === '') return;
    let live = true;
    const wanted = key.split(',').map(Number);
    void Promise.all(wanted.map((ordinal) => store.ayat(ordinal, ordinal))).then((rows) => {
      if (live) setOpenings(new Map(rows.flat().map((row) => [row.ordinal, row.hafs])));
    });
    return () => {
      live = false;
    };
  }, [store, key]);

  if (ordinals.length === 0) {
    // As every other empty screen: centred in the space left, its art above the words.
    return (
      <View style={styles.emptyState}>
        <EmptyState
          art={<Icon name="bookmark" color={colors.ink3} size={40} />}
          title={t('fihris.noBookmarksTitle')}
          body={t('fihris.noBookmarks')}
        />
      </View>
    );
  }
  const confirmRemove = (ordinal: number, title: string) =>
    Alert.alert(t('fihris.removeBookmark', { place: title }), undefined, [
      { text: t('translations.cancel'), style: 'cancel' },
      {
        text: t('translations.remove'),
        style: 'destructive',
        onPress: () => {
          haptic.tick();
          void setBookmark(ordinal, false);
        },
      },
    ]);
  return (
    <FadingList>
      {(onScroll) => (
        <FlatList
          onScroll={onScroll}
          scrollEventThrottle={16}
          data={ordinals}
          keyExtractor={(ordinal) => String(ordinal)}
          contentContainerStyle={styles.list}
          renderItem={({ item: ordinal }) => {
            const title = t('fihris.starts', {
              surah: surahName(surahOfOrdinal(ordinal), language),
              ayah: ayahOfOrdinal(ordinal),
            });
            const page = pages.get(ordinal);
            const pageLabel = page === undefined ? '' : t('fihris.pageShort', { page });
            const opening = openings.get(ordinal);
            return (
              <Tap
                feedback="wash"
                accessibilityRole="button"
                accessibilityLabel={[title, pageLabel].filter(Boolean).join(t('log.listSeparator'))}
                accessibilityHint={t('fihris.removeBookmarkHint')}
                onPress={() => onOpen(ordinal)}
                onLongPress={() => confirmRemove(ordinal, title)}
                style={[styles.row, styles.result, { borderColor: colors.hairline }]}
              >
                <Icon name="bookmark" color={colors.brass} size={20} filled />
                <View style={styles.titles}>
                  <Text variant="row">{title}</Text>
                  {opening !== undefined && (
                    <QuranOpening text={openingWords(opening, RESULT_WORDS)} />
                  )}
                </View>
                <Text variant="caption" tone="ink2" style={styles.page}>
                  {pageLabel}
                </Text>
              </Tap>
            );
          }}
        />
      )}
    </FadingList>
  );
}

/** What a search can mean, each a row to open. */
type ResultItem =
  | { readonly kind: 'target'; readonly target: Target }
  | { readonly kind: 'summary'; readonly result: TextResult }
  | TextItem;

function Results({
  store,
  targets,
  text,
  mushaf,
  pages,
  onGo,
  onHit,
}: {
  store: ContentStore | null;
  targets: readonly Target[];
  /** The query searched in the Qur'an's text; null until it has been. */
  text: TextResult | null;
  mushaf: MushafInfo;
  pages: ReadonlyMap<number, number>;
  onGo: (target: Target) => void;
  onHit: (hit: TextHit) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  // An ayah found by its reference is shown by its opening words and its page.
  const [ayat, setAyat] = useState<{
    readonly texts: ReadonlyMap<number, string>;
    readonly pages: ReadonlyMap<number, number>;
  }>({ texts: new Map(), pages: new Map() });
  const ordinals = targets.flatMap((target) => (target.kind === 'ayah' ? [target.ordinal] : []));
  const ordinalsKey = ordinals.join(',');
  useEffect(() => {
    if (!store || ordinalsKey === '') return;
    let live = true;
    const wanted = ordinalsKey.split(',').map(Number);
    void Promise.all([
      store.pagesOf(mushaf.id, wanted),
      Promise.all(wanted.map((ordinal) => store.ayat(ordinal, ordinal))),
    ]).then(([found, rows]) => {
      if (!live) return;
      const texts = new Map(rows.flat().map((row) => [row.ordinal, row.hafs]));
      setAyat({ texts, pages: found });
    });
    return () => {
      live = false;
    };
  }, [store, mushaf.id, ordinalsKey]);

  const items: ResultItem[] = [
    ...targets.map((target) => ({ kind: 'target' as const, target })),
    ...(text && (text.hits.length > 0 || targets.length === 0)
      ? [{ kind: 'summary' as const, result: text }, ...textItems(text)]
      : []),
  ];
  if (items.length === 0 && text) {
    return (
      <View style={styles.emptyState}>
        <EmptyState
          art={<Icon name="search" color={colors.ink3} size={40} />}
          title={t('fihris.noResults')}
        />
      </View>
    );
  }
  const describe = (
    target: Target,
  ): { title: string; subtitle: string; opening?: string; page?: number } => {
    switch (target.kind) {
      case 'surah': {
        const surah = getSurah(target.surah);
        return {
          title: t('mushaf.surah', { name: surahName(target.surah, language) }),
          subtitle: t('units.ayat', { count: surah.ayahCount }),
          page: pages.get(surah.firstOrdinal),
        };
      }
      case 'ayah': {
        const text = ayat.texts.get(target.ordinal);
        return {
          title: t('fihris.starts', {
            surah: surahName(surahOfOrdinal(target.ordinal), language),
            ayah: ayahOfOrdinal(target.ordinal),
          }),
          subtitle: t('fihris.ayah'),
          opening: text === undefined ? undefined : openingWords(text, RESULT_WORDS),
          page: ayat.pages.get(target.ordinal),
        };
      }
      case 'page':
        return {
          title: t('fihris.pageTitle', { page: target.page }),
          subtitle: printName(mushaf.slug),
        };
      case 'juz': {
        const from = juzSpan(target.juz).from;
        return {
          title: t('mushaf.juz', { juz: target.juz }),
          subtitle: t('fihris.starts', {
            surah: surahName(surahOfOrdinal(from), language),
            ayah: ayahOfOrdinal(from),
          }),
          page: pages.get(from),
        };
      }
      case 'hizb': {
        const from = hizbSpan(target.hizb).from;
        return {
          title: t('fihris.hizbTitle', { hizb: target.hizb }),
          subtitle: t('fihris.starts', {
            surah: surahName(surahOfOrdinal(from), language),
            ayah: ayahOfOrdinal(from),
          }),
          page: pages.get(from),
        };
      }
    }
  };
  return (
    <FadingList>
      {(onScroll) => (
        <FlatList
          onScroll={onScroll}
          scrollEventThrottle={16}
          data={items}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item) =>
            item.kind === 'target'
              ? JSON.stringify(item.target)
              : item.kind === 'summary'
                ? 'summary'
                : item.kind === 'surah'
                  ? `s${item.surah}`
                  : `h${item.hit.ordinal}`
          }
          contentContainerStyle={styles.list}
          renderItem={({ item: entry }) => {
            if (entry.kind === 'summary') return <TextSummary result={entry.result} />;
            if (entry.kind === 'surah')
              return <SurahHeading surah={entry.surah} count={entry.count} />;
            if (entry.kind === 'hit') {
              return store ? <HitRow store={store} hit={entry.hit} onOpen={onHit} /> : null;
            }
            const item = entry.target;
            const { title, subtitle, opening, page } = describe(item);
            return (
              <Tap
                feedback="wash"
                accessibilityRole="button"
                accessibilityLabel={[title, subtitle].join(t('log.listSeparator'))}
                onPress={() => onGo(item)}
                style={[styles.row, styles.result, { borderColor: colors.hairline }]}
              >
                <View style={styles.titles}>
                  <Text variant="row">{title}</Text>
                  {opening !== undefined ? (
                    <QuranOpening text={opening} />
                  ) : (
                    <Text variant="caption" tone="ink3">
                      {subtitle}
                    </Text>
                  )}
                </View>
                <Text variant="caption" tone="ink2" style={styles.page}>
                  {page === undefined ? '' : t('fihris.pageShort', { page })}
                </Text>
              </Tap>
            );
          }}
        />
      )}
    </FadingList>
  );
}

/** A surah's number in a small eight-pointed star, as mushafs mark it. */
function Medallion({ number, selected }: { number: number; selected: boolean }) {
  const { colors } = useTheme();
  const color = selected ? colors.brass : colors.ink3;
  return (
    <View style={styles.medallion}>
      <Svg width={36} height={36} viewBox="0 0 24 24" style={StyleSheet.absoluteFill}>
        <Path
          d="M12 2.2l2.9 2.9h4v4L21.8 12l-2.9 2.9v4h-4L12 21.8l-2.9-2.9h-4v-4L2.2 12l2.9-2.9v-4h4Z"
          stroke={color}
          strokeWidth={1.1}
          fill="none"
          strokeLinejoin="round"
        />
      </Svg>
      <Text variant="caption" style={[styles.medallionNumber, { color }]}>
        {formatAppNumber(number)}
      </Text>
    </View>
  );
}

/**
 * Where a quarter falls in its hizb, as the quran.com Android app draws it: a ring
 * with the hizb's number where the hizb opens, then a quarter, a half and three
 * quarters of the disc filled.
 */
function QuarterMark({ part, hizb }: { part: QuarterEntry['part']; hizb: number }) {
  const { colors } = useTheme();
  const size = 30;
  const r = 12;
  const c = 15;
  // The filled share, clockwise from the top.
  const share = part / 4;
  const angle = share * 2 * Math.PI;
  const x = c + r * Math.sin(angle);
  const y = c - r * Math.cos(angle);
  const wedge =
    part === 2
      ? `M${c} ${c - r}A${r} ${r} 0 0 1 ${c} ${c + r}Z`
      : `M${c} ${c}L${c} ${c - r}A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`;
  return (
    <View style={styles.mark}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke={colors.brass} strokeWidth={1.2} fill="none" />
        {part > 0 && <Path d={wedge} fill={`${colors.brass}${tint.strong}`} />}
      </Svg>
      {part === 0 && (
        <Text variant="caption" style={[styles.markNumber, { color: colors.brass }]}>
          {formatAppNumber(hizb)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { paddingHorizontal: layout.gutter, paddingBottom: space.md },
  recent: { gap: space.sm, paddingBottom: space.md },
  inset: { paddingHorizontal: layout.gutter },
  recentHead: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  chips: { gap: space.sm, paddingHorizontal: layout.gutter },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.chip,
    borderWidth: 1,
  },
  reference: { minWidth: 36, textAlign: 'center' },
  tabs: { paddingHorizontal: layout.gutter, paddingBottom: space.sm },
  emptyState: { flex: 1 },
  list: { paddingBottom: space.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: layout.gutter,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  result: { paddingVertical: space.md },
  juzMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    alignSelf: 'stretch',
  },
  chevron: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  // A juz's hizbs sit a step in from it.
  hizb: { paddingStart: layout.gutter + space.xl },
  titles: { flex: 1, gap: 2 },
  coverage: { paddingTop: space.xs, alignSelf: 'stretch' },
  // 'right' is the end edge in both languages: React Native swaps it in Arabic.
  page: { minWidth: 52, textAlign: 'right' },
  medallion: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  medallionNumber: { fontSize: 12 },
  mark: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  markNumber: { position: 'absolute', fontSize: 11 },
});
