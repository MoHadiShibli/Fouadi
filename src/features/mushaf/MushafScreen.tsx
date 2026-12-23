// The Mushaf tab (docs/decisions.md#mushaf): the chosen mushaf's pages, turned right to left in
// both languages as a printed mushaf is, each with its number below it, under a bar naming the open
// page's surah and juz with the way to the فهرس; or, in the text view, the ayat as one continuous
// text that wraps to the screen and scrolls down through the whole Qur'an (not slides). It opens
// where the learner stopped.

import {
  Canvas,
  Fill,
  Group,
  Picture,
  Rect as SkiaRect,
  RoundedRect,
  type SkPicture,
} from '@shopify/react-native-skia';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppState,
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type ListViewToken,
} from 'react-native';
import { GestureDetector, usePinchGesture } from 'react-native-gesture-handler';
import PagerView from 'react-native-pager-view';
import Animated, { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { appLanguage, formatAppNumber } from '@/i18n';
import { hasPageTajweed, type MushafInfo } from '@/quran/mushaf/mushafs';
import { surahName } from '@/quran/names';
import type { PlacedUnit } from '@/quran/mushaf/units';
import type { Span } from '@/quran/ranges';
import { useContent } from '@/state/contentStore';
import { mushafPlace, useMushafRequest, type FoundWords } from '@/state/mushafPlace';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { downloadPrintNow, useDrawnMushaf, usePrintShare } from '@/state/prints';
import { listenFrom, openPanel, recitationState, useRecitation } from '@/state/recitation';
import { PlayerBar } from '@/features/recitation/PlayerBar';
import { readingSitting } from '@/state/readingSitting';
import type { ContentStore } from '@/storage/content/contentStore';
import { TEXT_SIZES, type TextScript } from '@/storage/preferences';
import { useAvailableBooks } from '@/state/translations';
import { EmptyState } from '@/ui/Blocks';
import { haptic } from '@/ui/haptics';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/icons';
import { ListRow } from '@/ui/List';
import { appear, disappear } from '@/ui/motion';
import { Switch } from '@/ui/Switch';
import { Tap } from '@/ui/Tap';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { useScreenReader } from '@/ui/screenReader';
import { useTheme } from '@/ui/theme';
import { layout, radius, space, tint } from '@/ui/tokens';
import { useWindowClass } from '@/ui/windowClass';

import { readingOf, type Reading } from '@/features/study/books';
import { loadStudy } from '@/features/study/study';
import { printName } from './printName';

import { AyahCard } from './Glances';
import {
  HIDE_UNITS,
  hiddenFrom,
  hiddenRuns,
  hideOrder,
  isHidden,
  numberHidden,
  revealNext,
  revealThrough,
  RUN_LINE,
  runLines,
  shownBefore,
  withHiddenNumbers,
  type HiddenWord,
  type HideUnit,
  type WordKey,
} from './hiding';
import { onPage } from './pageCamera';
import { usePageZoom } from './pageZoom';
import { similarBands, type SimilarBand } from './similarBands';
import { SpokenAyat } from './SpokenAyat';
import { TranslationPage } from './TranslationPage';
import {
  pageHeading,
  pageSpan,
  pageWordsOf,
  placeOfPage,
  turnAccepted,
  wordKey,
  type PageHeading,
} from './place';
import { inTurn, isCancelled } from './drawQueue';
import { renderPage, renderText, type Look } from './renderPage';
import { ayahBands, pageTargets, targetAt, wordBand, type Rect, type Target } from './targets';
import { WordSheet } from './WordSheet';

/**
 * Pages drawn ready around the open one: one behind, two ahead, so quick turning finds the next
 * pages drawn. The pager keeps one either side attached.
 */
const BEHIND = 1;
const AHEAD = 2;

/** A pager's place `ahead` places from the open one: its turn to be drawn (drawQueue). */
function rankOf(ahead: number): number {
  return ahead === 0 ? 0 : ahead === 1 ? 1 : ahead === -1 ? 2 : 3;
}
/** Room for the bar above the pages, and for a page's number below it. */
const BAR = 64;
const FOOTER = 26;
const MARGIN = space.md;
/**
 * The widest a tablet's page is for its height, about the print's own shape: a page wider than this
 * crowded its fifteen lines into one another.
 */
const PAGE_SHAPE = 0.62;
/** The text view's size, in points. */
/** Drawn pages kept: those around the open one, and a few behind for a reader who turns back. */
const KEPT = 8;

interface Box {
  readonly width: number;
  readonly height: number;
}

interface Drawn {
  readonly picture: SkPicture;
  /**
   * The page with the words from `from` on left out (hidden to recite them; null: all of them),
   * and with `numbers`, their ayat's numbers too; laid out the same. The last one drawn is kept,
   * so asking again costs nothing.
   */
  readonly hidden?: (from: WordKey | null, numbers: boolean) => SkPicture;
  readonly height: number;
  /** What a touch can land on: words, ayah numbers, surah headers. */
  readonly targets: readonly Target[];
}

/**
 * What the reader is glancing at: a word's meaning, from a tap on the word, or an ayah's, from a
 * tap on its number.
 */
type Glance =
  | { readonly kind: 'word'; readonly ordinal: number; readonly position: number }
  | { readonly kind: 'ayah'; readonly ordinal: number };

/** The most recently drawn pages, oldest first. */
const drawnPages = new Map<string, Drawn>();

/** A page's drawing without its hidden words, the last one kept (Drawn.hidden). */
function hiddenDrawing(
  repaint: ((hidden: (unit: PlacedUnit) => boolean) => SkPicture) | undefined,
): Drawn['hidden'] {
  if (!repaint) return undefined;
  let last: { key: string; picture: SkPicture } | null = null;
  return (from, numbers) => {
    const key = `${from ? `${from.ordinal}:${from.position}` : ''}${numbers ? '#' : ''}`;
    if (last?.key !== key) {
      last = {
        key,
        picture: repaint((unit) =>
          unit.end ? numbers && numberHidden(unit, from) : isHidden(unit, from),
        ),
      };
    }
    return last.picture;
  };
}

function keep(key: string, drawn: Drawn): void {
  drawnPages.delete(key);
  drawnPages.set(key, drawn);
  for (const oldest of drawnPages.keys()) {
    if (drawnPages.size <= KEPT) break;
    drawnPages.delete(oldest);
  }
}

export function MushafScreen() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const content = useContent();
  const preferences = usePreferences();
  const { mushaf: slug, tajweed, textScript, textSize } = preferences;
  const reading = readingOf(preferences, appLanguage(), useAvailableBooks());
  const [box, setBox] = useState<Box | null>(null);

  // A chosen print not downloaded yet downloads now (its first opening), the 1441 standing in.
  const { mushaf, missing } = useDrawnMushaf(slug);
  const downloading = usePrintShare(missing ?? 'qcf-v1');
  useEffect(() => {
    if (missing) downloadPrintNow(missing).catch(() => undefined);
  }, [missing]);
  const look = useMemo<Look>(
    () => ({ scheme, ink: colors.ink, accent: colors.brass, tajweed, header: 'outline' }),
    [scheme, colors, tajweed],
  );

  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBox({ width: Math.floor(width), height: Math.floor(height) });
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.ground, paddingTop: insets.top }]}>
      <View style={styles.flex} onLayout={measure}>
        {content.status === 'ready' && box && (
          <Pager
            key={`${mushaf.slug}:${reading}`}
            store={content.store}
            mushaf={mushaf}
            view={reading}
            script={textScript}
            textSize={textSize}
            look={look}
            box={box}
          />
        )}
        {content.status === 'failed' && (
          <EmptyState
            art={<Icon name="mushaf" color={colors.ink3} size={40} />}
            title={t('sources.contentFailed')}
          />
        )}
        <PlayerBar />
        {missing && (
          <Animated.View
            entering={appear}
            pointerEvents="none"
            style={[styles.printNotice, { backgroundColor: colors.surface }]}
          >
            <Text variant="caption" tone="ink2">
              {t('mushaf.printDownloading', {
                name: printName(slug),
                percent: formatAppNumber(Math.floor((downloading ?? 0) * 100)),
              })}
            </Text>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

/**
 * How long after the pager last moved a page it reports still counts as a turn.
 * The pager can report the page after it has gone idle, so the moment it moved
 * is kept rather than whether it is moving.
 */
const TURN_MS = 1000;

/** Pages the continuous text adds at a time, above or below those it holds. */
const FLOW_STEP = 3;

/** How long a screen may take to come to the front, on a slow phone too. */
const TO_FRONT_MS = 600;

/**
 * The continuous text: each page's part, one under the other, scrolled down through the whole
 * Qur'an. It holds a few pages around where it started and adds more as the reader nears either
 * end; parts added above keep the text in place. The page at the top is the open one.
 */
function TextFlow({
  start,
  pages,
  onArrive,
  placeRef,
  children,
}: {
  start: number;
  pages: number;
  onArrive: (page: number) => void;
  /** Set to tell the first part whose top is in view (or the one in view, when none starts there). */
  placeRef: { current: (() => number | null) | null };
  children: (page: number) => ReactNode;
}) {
  const [range, setRange] = useState<readonly [number, number]>(() => [
    start,
    Math.min(start + FLOW_STEP - 1, pages),
  ]);
  const data = useMemo(
    () => Array.from({ length: range[1] - range[0] + 1 }, (_, k) => range[0] + k),
    [range],
  );
  // Android keeps the list's place, as parts come in above, only while the list is on screen; and a
  // jump starts it under the page it was asked from. So the first ones wait until the screen has been
  // in front for a moment, or until the reader takes hold of the text.
  const settled = useRef(false);
  const addAbove = () =>
    setRange(([low, high]) => (low > 1 ? [Math.max(1, low - FLOW_STEP), high] : [low, high]));
  const settle = useCallback(() => {
    if (settled.current) return;
    settled.current = true;
    addAbove();
  }, []);
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(settle, TO_FRONT_MS);
      return () => clearTimeout(timer);
    }, [settle]),
  );
  const arrive = useRef(onArrive);
  useEffect(() => {
    arrive.current = onArrive;
  });
  // The list refuses a new callback after it mounts: one for its whole life.
  const viewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const top = viewableItems[0]?.item;
    if (top !== undefined) arrive.current(top);
  }, []);
  // Where the list is scrolled to, and each part's height: hiding begins at the first part whose
  // top is in view, so the first word a tap reveals is on screen.
  const offset = useRef(0);
  const heights = useRef(new Map<number, number>());
  useEffect(() => {
    placeRef.current = () => {
      let top = 0;
      for (const item of data) {
        const height = heights.current.get(item);
        if (height === undefined || top >= offset.current - 1) return item;
        top += height;
      }
      return data[data.length - 1] ?? null;
    };
  });
  return (
    <FlatList
      style={styles.flex}
      data={data}
      keyExtractor={String}
      renderItem={({ item }) => (
        <View onLayout={(event) => heights.current.set(item, event.nativeEvent.layout.height)}>
          {children(item)}
        </View>
      )}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={32}
      maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
      onScrollBeginDrag={settle}
      onStartReached={() => {
        if (settled.current) addAbove();
      }}
      onEndReached={() =>
        setRange(([low, high]) =>
          high < pages ? [low, Math.min(pages, high + FLOW_STEP)] : [low, high],
        )
      }
      onStartReachedThreshold={1}
      onEndReachedThreshold={1}
      onViewableItemsChanged={viewable}
      viewabilityConfig={{ itemVisiblePercentThreshold: 1 }}
      windowSize={5}
    />
  );
}

interface PagerProps {
  readonly store: ContentStore;
  readonly mushaf: MushafInfo;
  readonly view: Reading;
  /** The script the text view writes the ayat in. */
  readonly script: TextScript;
  /** The text view's size, in points. */
  readonly textSize: number;
  readonly look: Look;
  readonly box: Box;
}

function Pager({ store, mushaf, view, script, textSize, look, box }: PagerProps) {
  const request = useMushafRequest();
  const pager = useRef<PagerView>(null);
  // On a tablet on its side two pages face each other, the odd one on the right as in the printed
  // Mushaf, and a turn moves both (docs/decisions.md#tablets). The pager's places are then spreads.
  const spread = useWindowClass() === 'expanded' && view === 'page';
  const per = spread ? 2 : 1;
  /** The pager's place holding page `p`. */
  const slotOf = (p: number) => Math.floor((p - 1) / per);
  /** The first (right) page of a pager's place. */
  const firstOf = (slot: number) => slot * per + 1;
  /** The lines of the page shown (`asked`), and of every open page (`both`: the spread's two). */
  const shownLines = async (target: number) => {
    const first = firstOf(slotOf(target));
    const open = spread ? [first, first + 1].filter((at) => at <= mushaf.pages) : [target];
    const lines = await Promise.all(open.map((at) => store.page(mushaf.id, at)));
    return { asked: lines[open.indexOf(target)] ?? lines[0]!, both: lines.flat() };
  };
  const shown = useRef<number | null>(null);
  /** When the pager last reported a drag, a settle or an idle: a turn comes with these. */
  const movedAt = useRef(0);
  /** An ayah to light once the jump to its page has settled. */
  const pendingLit = useRef<number | null>(null);
  /** Words a search found, to light once the jump to their page has settled. */
  const pendingFound = useRef<FoundWords | null>(null);
  /** Words a search found, lit until the next tap or turn. */
  const [found, setFound] = useState<FoundWords | null>(null);
  /** The ayah held down, on the page it was chosen on. */
  const [selected, setSelected] = useState<number | null>(null);
  const [page, setPage] = useState<number | null>(null);
  /** Where the continuous text starts: the page opened on, or the last one jumped to, and which jump. */
  const [flowStart, setFlowStart] = useState<{ page: number; request: number } | null>(null);
  const [heading, setHeading] = useState<PageHeading | null>(null);
  /** The ayat of the open page, for reading capture. */
  const [span, setSpan] = useState<Span | null>(null);
  useReadingCapture(span);
  /** The open page's words: in the page view the word card moves only among them. */
  const [pageWords, setPageWords] = useState<ReadonlySet<string>>(() => new Set());
  // The page follows the ayah being recited, unless that is turned off in the recitation sheet.
  const recited = useRecitation((state) => state.playing?.ordinal ?? null);
  const { followRecitation, hideAyahNumbers } = usePreferences();
  const updatePreferences = useUpdatePreferences();
  useEffect(() => {
    if (!followRecitation || recited === null || !span) return;
    if (recited >= span.from && recited <= span.to) return;
    mushafPlace.getState().follow(recited);
  }, [followRecitation, recited, span]);

  // The page of the remembered ayah in this mushaf: on opening, and whenever
  // another screen asks for a place (a page of this mushaf, when it names one).
  useEffect(() => {
    let live = true;
    (async () => {
      const { ordinal, page: asked, lit, found: words } = mushafPlace.getState();
      // The light is for this arrival only; a later remount must not light it again.
      if (lit !== null || words !== null) mushafPlace.setState({ lit: null, found: null });
      const askedPage =
        asked?.mushaf === mushaf.id ? asked.page : (await store.placeOf(mushaf.id, ordinal))?.page;
      const target = Math.min(Math.max(askedPage ?? 1, 1), mushaf.pages);
      const { asked: right, both } = await shownLines(target);
      if (!live) return;
      if (view !== 'page') {
        // The text starts again at the place asked for, even the page it started from before.
        setFlowStart({ page: target, request });
        if (lit !== null) setSelected(lit);
        setFound(words);
      } else if (shown.current !== null && slotOf(shown.current) !== slotOf(target)) {
        pendingLit.current = lit;
        pendingFound.current = words;
        pager.current?.setPageWithoutAnimation(slotOf(target));
      } else {
        if (lit !== null) setSelected(lit);
        setFound(words);
      }
      shown.current = target;
      setPage(target);
      setHeading(pageHeading(right));
      setSpan(pageSpan(both));
      setPageWords(pageWordsOf(both));
    })();
    return () => {
      live = false;
    };
    // The spread changes with the window; its helpers are remade each render with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, mushaf, request, view, spread]);

  const [glance, setGlance] = useState<Glance | null>(null);
  /** The open page is zoomed in: its swipe to the next page is off until it is whole again. */
  const [zoomed, setZoomed] = useState(false);
  /** Hiding the page to recite it: what one tap reveals, and the first word still hidden. */
  const [hiding, setHiding] = useState<Hiding | null>(null);
  // In the continuous text a pinch steps the type's size, as the display panel's sizes do (the
  // pages zoom instead).
  const stepSize = (direction: 1 | -1) => {
    const at = TEXT_SIZES.findIndex((size) => size >= textSize);
    const next =
      TEXT_SIZES[
        Math.min(
          TEXT_SIZES.length - 1,
          Math.max(0, (at < 0 ? TEXT_SIZES.length - 1 : at) + direction),
        )
      ]!;
    if (next === textSize) return;
    haptic.tick();
    updatePreferences({ textSize: next });
  };
  const sizePinch = usePinchGesture({
    enabled: view === 'flow',
    onDeactivate: (event) => {
      'worklet';
      if (event.scale > 1.2) scheduleOnRN(stepSize, 1);
      else if (event.scale < 0.83) scheduleOnRN(stepSize, -1);
    },
  });
  /** In the continuous text, the first part whose top is in view (TextFlow). */
  const flowPlace = useRef<(() => number | null) | null>(null);
  /** In the continuous text, each part's words in reading order, by page, as they are drawn. */
  const flowWords = useRef(new Map<number, readonly HiddenWord[]>());
  /**
   * A tap while the continuous text is hidden: wherever it lands, it reveals the next word, line,
   * ayah or page from where hiding stands (in whichever part that is), or, on an ayah's number,
   * everything through that ayah. Counting from the tapped part instead revealed whole parts above.
   */
  const stepFlow = (at: number, tappedTarget: Target | null) => {
    if (!hiding) return;
    let target = tappedTarget;
    let words: readonly HiddenWord[] | undefined;
    const tapped = flowWords.current.get(at) ?? [];
    // A number hidden with its ayah is not there to be tapped: the tap reveals as any other.
    if (
      target?.kind === 'end' &&
      hideAyahNumbers &&
      ayahHidden(tapped, target.ordinal, hiding.from)
    )
      target = null;
    if (target?.kind === 'end') words = tapped;
    else {
      const parts = [...flowWords.current.entries()].sort(([a], [b]) => a - b);
      words = parts.find(([, order]) => order.some((word) => isHidden(word, hiding.from)))?.[1];
    }
    if (!words) return;
    const shown = shownBefore(words, hiding.from);
    const next =
      target?.kind === 'end'
        ? revealThrough(words, shown, target.ordinal)
        : revealNext(words, shown, hiding.unit);
    if (next === shown) return;
    haptic.tick();
    setHiding({ ...hiding, from: hiddenFrom(words, next) });
  };
  /** المتشابهات underlined on the page. */
  const [similar, setSimilar] = useState(false);
  /** The display panel over the page (docs/decisions.md#screens): marks, colours, Mushaf settings. */
  const [panel, setPanel] = useState(false);

  const settle = useCallback(
    (position: number) => {
      const was = shown.current === null ? null : slotOf(shown.current);
      const scrolling = Date.now() - movedAt.current < TURN_MS;
      if (!turnAccepted({ shown: was, next: position, scrolling })) {
        // Not a turn: keep the reader where they are.
        if (was !== null) pager.current?.setPageWithoutAnimation(was);
        return;
      }
      const next = was === position && shown.current !== null ? shown.current : firstOf(position);
      shown.current = next;
      setPage(next);
      // A search result lights its ayah or words on arrival; any other turn clears the light.
      setSelected(pendingLit.current);
      pendingLit.current = null;
      setFound(pendingFound.current);
      pendingFound.current = null;
      setGlance(null);
      setHiding((current) => current && { ...current, from: null });
      void shownLines(next).then(({ asked: right, both }) => {
        if (shown.current !== next) return;
        setHeading(pageHeading(right));
        setSpan(pageSpan(both));
        setPageWords(pageWordsOf(both));
        const ordinal = placeOfPage(right);
        if (ordinal !== null) mushafPlace.getState().read(ordinal);
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, mushaf, spread],
  );

  /** The continuous text scrolled another page to its top: the bar and the place follow it. */
  const arrive = useCallback(
    (next: number) => {
      if (shown.current === next) return;
      shown.current = next;
      setPage(next);
      void store.page(mushaf.id, next).then((lines) => {
        if (shown.current !== next) return;
        setHeading(pageHeading(lines));
        setSpan(pageSpan(lines));
        const ordinal = placeOfPage(lines);
        if (ordinal !== null) mushafPlace.getState().read(ordinal);
      });
    },
    [store, mushaf],
  );

  /**
   * Hides from the start of the open page; in the continuous text, from the first word of the first
   * part whose top is in view, so the text above stays and the first tap reveals what is on screen.
   */
  const hideFromHere = (unit: HideUnit) => {
    if (view === 'page') {
      setHiding({ unit, from: null });
      return;
    }
    // From the first word of the first part in view that has words (a part may hold none).
    const at = flowPlace.current?.() ?? page ?? 1;
    const first = [...flowWords.current.entries()]
      .filter(([part, words]) => part >= at && words.length > 0)
      .sort(([a], [b]) => a - b)[0]?.[1][0];
    setHiding({ unit, from: first ? { ordinal: first.ordinal, position: first.position } : null });
  };

  if (page === null) return null;
  const pageProps = (at: number) => ({
    store,
    mushaf,
    page: at,
    view,
    script,
    textSize,
    look,
    box,
    similar: similar && !hiding,
    onSelect: (ordinal: number | null) => {
      setGlance(null);
      setFound(null);
      setSelected(ordinal);
    },
    onGlance: (next: Glance | null) => {
      setSelected(null);
      setFound(null);
      setGlance(next);
    },
  });
  return (
    <View style={styles.flex}>
      <Bar
        heading={heading}
        page={page}
        hiding={hiding !== null}
        panel={panel}
        onDisplay={() => {
          haptic.tick();
          setPanel((open) => !open);
        }}
        onListen={() => {
          haptic.tick();
          if (span) openPanel({ range: span, page: span, ayah: null });
        }}
        controls={
          hiding && (
            <HidingBar
              hiding={hiding}
              numbers={hideAyahNumbers}
              onNumbers={() => {
                haptic.tick();
                updatePreferences({ hideAyahNumbers: !hideAyahNumbers });
              }}
              onUnit={(unit) => setHiding({ ...hiding, unit })}
              onHideAgain={() => hideFromHere(hiding.unit)}
            />
          )
        }
        onHide={
          view === 'ayat'
            ? undefined
            : () => {
                haptic.tick();
                setGlance(null);
                setSelected(null);
                if (hiding) setHiding(null);
                else hideFromHere('word');
              }
        }
      />
      {view !== 'page' && flowStart !== null && (
        <GestureDetector gesture={sizePinch}>
          <TextFlow
            key={flowStart.request}
            start={flowStart.page}
            pages={mushaf.pages}
            onArrive={arrive}
            placeRef={flowPlace}
          >
            {(at) =>
              view === 'ayat' ? (
                <TranslationPage
                  store={store}
                  mushaf={mushaf}
                  page={at}
                  script={script}
                  look={look}
                  width={box.width}
                />
              ) : (
                <PageView
                  {...pageProps(at)}
                  selected={selected}
                  glance={glance}
                  found={found}
                  // One place where hiding begins, for every part: above it the text shows.
                  hiding={hiding}
                  onReveal={(from) => setHiding((current) => current && { ...current, from })}
                  onWords={(words) => flowWords.current.set(at, words)}
                  onStep={(target) => stepFlow(at, target)}
                />
              )
            }
          </TextFlow>
        </GestureDetector>
      )}
      {view === 'page' && (
        <PagerView
          // A new pager when the window turns between one page and two, opened on the right place.
          key={spread ? 'spread' : 'page'}
          ref={pager}
          style={styles.flex}
          initialPage={slotOf(page)}
          // Right to left in both languages: the next page lies to the left.
          layoutDirection="rtl"
          offscreenPageLimit={BEHIND}
          scrollEnabled={!zoomed}
          onPageSelected={(event) => settle(event.nativeEvent.position)}
          onPageScrollStateChanged={() => {
            movedAt.current = Date.now();
          }}
        >
          {Array.from({ length: Math.ceil(mushaf.pages / per) }, (_, slot) => (
            <View key={slot} collapsable={false} style={spread ? styles.spread : styles.flex}>
              {slot - slotOf(page) >= -BEHIND &&
                slot - slotOf(page) <= AHEAD &&
                view === 'page' &&
                Array.from({ length: per }, (_, side) => firstOf(slot) + side)
                  .filter((at) => at <= mushaf.pages)
                  .map((at) => {
                    // The open pages: the one shown, and the one facing it in a spread.
                    const open = slotOf(at) === slotOf(page);
                    return (
                      <PageView
                        key={at}
                        store={store}
                        mushaf={mushaf}
                        page={at}
                        rank={rankOf(slot - slotOf(page))}
                        view={view}
                        script={script}
                        textSize={textSize}
                        look={look}
                        box={
                          spread ? { width: Math.floor(box.width / 2), height: box.height } : box
                        }
                        selected={open ? selected : null}
                        glance={open ? glance : null}
                        found={open ? found : null}
                        // Only the open pages reveal: the pages either side stay hidden, so a swipe
                        // never shows their first words.
                        hiding={hiding && !open ? { ...hiding, from: null } : hiding}
                        similar={similar && !hiding}
                        onReveal={(from) => setHiding((current) => current && { ...current, from })}
                        onZoomed={open ? setZoomed : undefined}
                        onSelect={(ordinal) => {
                          setGlance(null);
                          setFound(null);
                          setSelected(ordinal);
                        }}
                        onGlance={(next) => {
                          setSelected(null);
                          setFound(null);
                          setGlance(next);
                        }}
                      />
                    );
                  })}
            </View>
          ))}
        </PagerView>
      )}
      {glance?.kind === 'ayah' && (
        <AyahCard
          store={store}
          ordinal={glance.ordinal}
          reachable={(ordinal) =>
            view !== 'page' || (span !== null && ordinal >= span.from && ordinal <= span.to)
          }
          onAyah={(ordinal) => setGlance({ kind: 'ayah', ordinal })}
          onListen={(ordinal) => {
            setGlance(null);
            if (!recitationState().reciter) router.push('/settings/recitations');
            else listenFrom(ordinal);
          }}
          onRepeat={(ordinal) => {
            setGlance(null);
            openPanel({ range: { from: ordinal, to: ordinal }, page: span, ayah: ordinal });
          }}
          onMore={() => {
            setGlance(null);
            router.push(`/ayah/${glance.ordinal}`);
          }}
          onClose={() => setGlance(null)}
        />
      )}
      {glance?.kind === 'word' && (
        <WordSheet
          store={store}
          word={glance}
          reachable={(word) => view !== 'page' || pageWords.has(wordKey(word))}
          onWord={(word) => setGlance({ kind: 'word', ...word })}
          onClose={() => setGlance(null)}
        />
      )}
      {panel && (
        <DisplayPanel
          similar={similar}
          onSimilar={
            view === 'ayat'
              ? undefined
              : (on) => {
                  setGlance(null);
                  setSelected(null);
                  setSimilar(on);
                }
          }
          colourless={view === 'page' && !hasPageTajweed(mushaf.font)}
          onClose={() => setPanel(false)}
        />
      )}
    </View>
  );
}

/**
 * Tells reading capture which page is open while the Mushaf is in sight: the tab
 * focused and the app in the foreground. Out of sight, the page's clock stops.
 */
function useReadingCapture(span: Span | null) {
  const focused = useRef(false);
  const active = useRef(AppState.currentState === 'active');
  const page = useRef(span);
  const report = useCallback(() => {
    if (focused.current && active.current && page.current) readingSitting.shown(page.current);
    else readingSitting.hidden();
  }, []);
  useEffect(() => {
    page.current = span;
    report();
  }, [report, span]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      report();
      return () => {
        focused.current = false;
        report();
      };
    }, [report]),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      active.current = state === 'active';
      report();
    });
    return () => {
      subscription.remove();
      readingSitting.hidden();
    };
  }, [report]);
}

/**
 * The open page's surah, page, juz and hizb, as one button that opens the فهرس.
 */
interface Hiding {
  readonly unit: HideUnit;
  /** The first word still hidden; null: the whole page. */
  readonly from: WordKey | null;
}

/** Whether some word of ayah `ordinal` among `words` is still hidden. */
function ayahHidden(words: readonly HiddenWord[], ordinal: number, from: WordKey | null): boolean {
  return words.some((word) => word.ordinal === ordinal && isHidden(word, from));
}

/** While the page is hidden: what one tap reveals, and the way to hide it again. */
function HidingBar({
  hiding,
  numbers,
  onUnit,
  onNumbers,
  onHideAgain,
}: {
  hiding: Hiding;
  /** Whether the ayat's numbers are hidden too. */
  numbers: boolean;
  onUnit: (unit: HideUnit) => void;
  onNumbers: () => void;
  onHideAgain: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.hiding}>
      <View style={styles.flex}>
        <Segmented
          options={HIDE_UNITS.map((key) => ({ key, label: t(`mushaf.hideUnit.${key}`) }))}
          value={hiding.unit}
          onChange={onUnit}
        />
      </View>
      <Tap accessibilityRole="button" hitSlop={10} onPress={onHideAgain}>
        <Text variant="label" tone="brass">
          {t('mushaf.hideAgain')}
        </Text>
      </Tap>
      <Tap
        feedback="sink"
        accessibilityRole="switch"
        accessibilityState={{ checked: numbers }}
        accessibilityLabel={t('mushaf.hideNumbers')}
        onPress={onNumbers}
        style={[
          styles.hideButton,
          {
            backgroundColor: numbers ? colors.brass : colors.surface,
            borderColor: colors.hairline,
          },
        ]}
      >
        <Icon name="numerals" color={numbers ? colors.ground : colors.brass} size={22} />
      </Tap>
    </View>
  );
}

/**
 * The Mushaf's bar (docs/decisions.md#screens): the place, with a search icon (it opens the fihris);
 * the display button, which opens a small panel over the page; and hide, one tap as before.
 */
function Bar({
  heading,
  page,
  hiding,
  panel,
  controls,
  onHide,
  onDisplay,
  onListen,
}: {
  heading: PageHeading | null;
  page: number;
  hiding: boolean;
  panel: boolean;
  onDisplay: () => void;
  /** Opens the recitation's panel on the page being read. */
  onListen: () => void;
  /** Shown in place of the surah while the page is hidden. */
  controls?: ReactNode;
  onHide?: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const surah = heading ? t('mushaf.surah', { name: surahName(heading.surah, appLanguage()) }) : '';
  const where = heading
    ? [
        t('fihris.pageShort', { page }),
        t('mushaf.juz', { juz: heading.juz }),
        t('fihris.hizbTitle', { hizb: heading.hizb }),
      ].join(t('log.listSeparator'))
    : '';
  return (
    <View style={styles.bar}>
      {controls}
      {!controls && (
        <Tap
          feedback="sink"
          accessibilityRole="button"
          accessibilityLabel={[t('fihris.title'), surah, where].join(t('log.listSeparator'))}
          onPress={() => router.push('/fihris')}
          onLongPress={
            heading
              ? () => {
                  haptic.light();
                  router.push({
                    pathname: '/surah-info/[id]',
                    params: { id: String(heading.surah) },
                  });
                }
              : undefined
          }
          style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
        >
          {/* One line, as tall as the two square buttons beside it; the juz and hizb are in its
              label. It stretches rather than shrink-wraps as pages turn. */}
          <Text
            variant="label"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            style={styles.flex}
          >
            {heading ? `${surah} · ${t('fihris.pageShort', { page })}` : ''}
          </Text>
          <Icon name="search" color={colors.brass} size={20} />
        </Tap>
      )}
      {!controls && (
        <Tap
          feedback="sink"
          accessibilityRole="button"
          accessibilityLabel={t('recitation.title')}
          onPress={onListen}
          style={[
            styles.hideButton,
            { backgroundColor: colors.surface, borderColor: colors.hairline },
          ]}
        >
          <Icon name="play" color={colors.brass} size={20} />
        </Tap>
      )}
      {!controls && (
        <Tap
          feedback="sink"
          accessibilityRole="button"
          accessibilityState={{ expanded: panel }}
          accessibilityLabel={t('mushaf.display')}
          onPress={onDisplay}
          style={[
            styles.hideButton,
            {
              backgroundColor: panel ? colors.brass : colors.surface,
              borderColor: colors.hairline,
            },
          ]}
        >
          <Icon name="display" color={panel ? colors.ground : colors.brass} size={20} />
        </Tap>
      )}
      {onHide && (
        <Tap
          feedback="sink"
          accessibilityRole="switch"
          accessibilityState={{ checked: hiding }}
          accessibilityLabel={t('mushaf.hide')}
          onPress={onHide}
          style={[
            styles.hideButton,
            {
              backgroundColor: hiding ? colors.brass : colors.surface,
              borderColor: colors.hairline,
            },
          ]}
        >
          <Icon name="hide" color={hiding ? colors.ground : colors.brass} size={20} />
        </Tap>
      )}
    </View>
  );
}

/** The small panel the display button opens: similar-ayat marks, tajweed colours, settings. */
function DisplayPanel({
  similar,
  onSimilar,
  colourless,
  onClose,
}: {
  similar: boolean;
  /** Not in the translation view, which has no marks. */
  onSimilar?: (on: boolean) => void;
  /** The print's pages have no tajweed colours (the 1405 print): the switch stays off. */
  colourless: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { tajweed } = usePreferences();
  const update = useUpdatePreferences();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={t('mushaf.closePanel')}
        onPress={onClose}
      />
      <Animated.View
        entering={appear}
        exiting={disappear}
        style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
      >
        {onSimilar && (
          <ListRow
            icon={<Icon name="similar" color={colors.brass} size={22} />}
            title={t('mushaf.similar')}
            end={<Switch value={similar} onChange={onSimilar} label={t('mushaf.similar')} />}
          />
        )}
        <ListRow
          icon={<Icon name="tajweed" color={colors.brass} size={22} />}
          title={t('settings.tajweed')}
          end={
            <Switch
              value={tajweed && !colourless}
              onChange={(on) => update({ tajweed: on })}
              label={t('settings.tajweed')}
              disabled={colourless}
            />
          }
        />
        <ListRow
          icon={<Icon name="index" color={colors.brass} size={22} />}
          title={t('guide.title')}
          chevron
          onPress={() => {
            onClose();
            router.push('/guide');
          }}
        />
        <ListRow
          icon={<Icon name="rahl" color={colors.brass} size={22} />}
          title={t('settings.mushafSettings')}
          chevron
          onPress={() => {
            onClose();
            router.push('/settings/reading');
          }}
        />
      </Animated.View>
    </View>
  );
}

interface PageProps extends PagerProps {
  readonly page: number;
  /** Its turn to be drawn (drawQueue): 0 the open page, 1 the next, 2 the one behind, 3 two ahead. */
  readonly rank?: number;
  /** The ayah held down on this page, highlighted. */
  readonly selected: number | null;
  readonly glance: Glance | null;
  /** Words a search found on this page, lit. */
  readonly found: FoundWords | null;
  /** The page hidden for reciting, or null. */
  readonly hiding: Hiding | null;
  /** المتشابهات underlined. */
  readonly similar: boolean;
  readonly onReveal: (from: WordKey | null) => void;
  /** Told when the page is zoomed in, and whole again. */
  readonly onZoomed?: (zoomed: boolean) => void;
  /** In the continuous text: told this part's words while hidden, and handed its taps. */
  readonly onWords?: (words: readonly HiddenWord[]) => void;
  readonly onStep?: (target: Target | null) => void;
  readonly onSelect: (ordinal: number | null) => void;
  readonly onGlance: (glance: Glance | null) => void;
}

/** How far outside a word a finger still counts as on it. */
const REACH = 14;

/**
 * A mushaf lying open (docs/decisions.md#screens), in the pages view, in the page's side margins
 * and never over the text, from the top down past the page number: the spine's soft shadow in the
 * inner margin; two to five page edges in the outer one, following the place: a right-hand page
 * shows the pages already read, a left-hand page those still ahead. Odd pages are right-hand in the
 * Madani prints.
 */
function PageEdges({ page, pages }: { page: number; pages: number }) {
  const { colors, scheme } = useTheme();
  const right = page % 2 === 1;
  const share = right ? page / pages : (pages - page) / pages;
  const edges = Math.max(2, Math.min(5, Math.ceil(share * 5)));
  // On Wood's dark page a shadow alone is lost: there a soft light starts at the fold, kept faint,
  // then the shadow, fading into the page.
  const seam =
    scheme === 'dark'
      ? 'rgba(255, 236, 214, 0.045) 0%, rgba(255, 236, 214, 0.045) 12%, rgba(0, 0, 0, 0.45) 38%, rgba(0, 0, 0, 0) 100%'
      : 'rgba(0, 0, 0, 0.2) 0%, rgba(0, 0, 0, 0) 100%';
  return (
    <View pointerEvents="none" style={styles.edges}>
      <View
        style={[
          styles.spine,
          right ? { left: 0 } : { right: 0 },
          { backgroundImage: `linear-gradient(${right ? 90 : 270}deg, ${seam})` },
        ]}
      />
      {Array.from({ length: edges }, (_, k) => (
        <View
          key={k}
          style={[
            styles.edge,
            right ? { right: 1.5 + k * 2.4 } : { left: 1.5 + k * 2.4 },
            { backgroundColor: colors.ink3, opacity: 0.45 - k * 0.06 },
          ]}
        />
      ))}
    </View>
  );
}

/** A line under each run of hidden words, where the words are left out of the page. */
function HiddenRuns({
  runs,
  targets,
  color,
}: {
  runs: readonly Rect[];
  targets: readonly Target[];
  color: string;
}) {
  const headers = targets.flatMap((target) => (target.kind === 'header' ? [target.rect] : []));
  return runLines(runs, headers).map((line, index) => (
    <SkiaRect
      key={index}
      x={line.x}
      y={line.y}
      width={line.width}
      height={RUN_LINE}
      color={color}
    />
  ));
}

const REVEAL_MS = 160;
/** The corners of a wash over an ayah or a word. */
const MARK_RADIUS = 6;

/**
 * The page as it was before the last reveal, the new drawing fading in over it: what a tap reveals
 * comes in softly. Hiding again is at once.
 */
function useRevealFade(picture: SkPicture | null, shown: number) {
  const opacity = useSharedValue(1);
  const last = useRef({ picture, shown });
  const [before, setBefore] = useState<SkPicture | null>(null);
  useEffect(() => {
    const was = last.current;
    last.current = { picture, shown };
    if (shown > was.shown && was.picture && picture) {
      setBefore(was.picture);
      opacity.set(0);
      opacity.set(
        withTiming(1, { duration: REVEAL_MS, easing: Easing.out(Easing.quad) }, (finished) => {
          if (finished) scheduleOnRN(setBefore, null);
        }),
      );
    } else if (shown !== was.shown) setBefore(null);
  }, [picture, shown, opacity]);
  return { before, opacity };
}

function PageView(props: PageProps) {
  const { store, mushaf, page, view, script, textSize, look, box, selected, glance, found } = props;
  const rank = props.rank ?? 0;
  const { hiding } = props;
  const { onReveal } = props;
  const { onSelect, onGlance, similar } = props;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const ground = colors.ground;
  const recited = useRecitation((state) => state.playing?.ordinal ?? null);
  const spoken = useScreenReader();
  const height = box.height - BAR - FOOTER;
  // On a tablet a page keeps the print's shape and stands in the middle, and the continuous text
  // keeps to a readable column; a phone's page fills its width as it always has.
  const tablet = useWindowClass() !== 'compact';
  const width = Math.min(
    box.width - 2 * MARGIN,
    !tablet ? Infinity : view === 'page' ? Math.floor(height * PAGE_SHAPE) : layout.maxWidth,
  );
  const key = [
    mushaf.id,
    page,
    view,
    script,
    textSize,
    width,
    height,
    look.scheme,
    look.ink,
    look.tajweed,
  ].join(':');
  // What was drawn, and for which key: a page drawn before comes from the cache.
  const [result, setResult] = useState<{ key: string; drawn: Drawn } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const drawn = drawnPages.get(key) ?? (result?.key === key ? result.drawn : null);
  /** The underlines of المتشابهات, for the page drawn under `key`. */
  const [underlines, setUnderlines] = useState<{ key: string; bands: SimilarBand[] } | null>(null);
  const drawnTargets = drawn?.targets;
  useEffect(() => {
    if (!similar || !drawnTargets || drawnTargets.length === 0) return;
    let live = true;
    const ordinals = drawnTargets.flatMap((target) =>
      target.kind === 'header' ? [] : [target.ordinal],
    );
    void store.similarMarks(Math.min(...ordinals), Math.max(...ordinals)).then((found) => {
      if (live) {
        setUnderlines({
          key: `${key}:${drawnTargets.length}`,
          bands: similarBands(drawnTargets, found),
        });
      }
    });
    return () => {
      live = false;
    };
  }, [similar, drawnTargets, key, store]);

  useEffect(() => {
    if (drawnPages.has(key)) return;
    let live = true;
    const draw = async (): Promise<Drawn> => {
      let next: Drawn;
      if (view === 'flow') {
        const made = await renderText(store, mushaf, page, width, textSize, look, script);
        next = {
          picture: made.picture,
          hidden: hiddenDrawing(made.repaint),
          height: made.height,
          targets: made.targets,
        };
      } else {
        const { drawn: page_, repaint } = await renderPage(
          store,
          mushaf,
          page,
          width,
          height,
          look,
        );
        next = {
          picture: page_.picture,
          hidden: hiddenDrawing(repaint),
          height,
          targets: pageTargets(page_.lines, page_.headers),
        };
      }
      // Kept even when no longer shown: a page drawn ahead is ready when the reader turns to it.
      keep(key, next);
      return next;
    };
    // The pages view draws its pages in turn, the open one first (drawQueue); the continuous text
    // draws its parts as they come.
    const turn = view === 'page' ? inTurn(key, rank, draw) : { result: draw(), release: () => {} };
    turn.result.then(
      (next) => {
        if (live) setResult({ key, drawn: next });
      },
      (error: unknown) => {
        if (live && !isCancelled(error)) setFailed(key);
      },
    );
    return () => {
      live = false;
      turn.release();
    };
  }, [key, store, mushaf, page, view, script, textSize, width, height, look, attempt, rank]);

  // The page zooms (pageZoom); the continuous text sizes its type instead.
  const zoom = usePageZoom(width, height, view === 'page', props.onZoomed);
  // What hiding covers: worked out before any early return, as hooks must be.
  const hidingOn = hiding !== null;
  const drawnWords = drawn?.targets;
  const order = hidingOn && drawnWords ? hideOrder(drawnWords) : [];
  const from = hiding?.from ?? null;
  const shown = hiding ? shownBefore(order, from) : 0;
  const { hideAyahNumbers } = usePreferences();
  const runs = !hidingOn
    ? []
    : hideAyahNumbers && drawnWords
      ? hiddenRuns(withHiddenNumbers(order, shown, drawnWords), 0, true)
      : hiddenRuns(order, shown);
  // Hidden words are left out of the drawing itself, the page laid out as ever: nothing of them can
  // show, and the ayah numbers, headers and words beside them are never covered.
  const hiddenPicture = hidingOn && drawn?.hidden ? drawn.hidden(from, hideAyahNumbers) : null;
  const fading = useRevealFade(hiddenPicture, shown);
  const { onWords } = props;
  // The part's words, told whenever it is drawn: hiding begins at a part's own first word.
  useEffect(() => {
    if (drawnWords) onWords?.(hideOrder(drawnWords));
  }, [drawnWords, onWords]);

  if (failed === key && !drawn) {
    return (
      <EmptyState
        art={<Icon name="mushaf" color={colors.ink3} size={40} />}
        title={t('mushaf.failed')}
        body={t('mushaf.failedHint')}
        actions={
          <Button
            variant="secondary"
            label={t('mushaf.retry')}
            onPress={() => {
              setFailed(null);
              setAttempt((n) => n + 1);
            }}
          />
        }
      />
    );
  }

  const number = (
    <Text variant="caption" tone="ink3" style={styles.number}>
      {t('mushaf.page', { page })}
    </Text>
  );
  const targets = drawn?.targets ?? [];
  // A touch on the frame, carried back through the zoom to the page.
  const pointOf = (event: GestureResponderEvent) =>
    onPage(zoom.camera(), event.nativeEvent.locationX, event.nativeEvent.locationY);
  const at = (event: GestureResponderEvent): Target | null => {
    const point = pointOf(event);
    return targetAt(targets, point.x, point.y, REACH);
  };
  // المتشابهات of this page's ayat, while underlined.
  const targetsKey = `${key}:${targets.length}`;
  const alike = similar && underlines?.key === targetsKey ? underlines.bands : [];
  const openSimilar = (ordinal: number) => {
    haptic.light();
    void loadStudy(store, ordinal)
      .catch(() => null)
      .then(() =>
        router.push({
          pathname: '/ayah/[ordinal]',
          params: { ordinal: String(ordinal), topic: 'similar' },
        }),
      );
  };
  // Hidden for reciting, a tap reveals instead of explaining.
  const reveal = (hidden: Hiding, target: Target | null) => {
    if (props.onStep) {
      props.onStep(target);
      return;
    }
    const next =
      target?.kind === 'end'
        ? revealThrough(order, shown, target.ordinal)
        : revealNext(order, shown, hidden.unit);
    if (next !== shown) {
      haptic.tick();
      onReveal(hiddenFrom(order, next));
    }
  };
  const tap = (event: GestureResponderEvent) => {
    let target = at(event);
    // A number hidden with its ayah is not there to be tapped: the tap reveals as any other.
    if (
      hiding &&
      hideAyahNumbers &&
      target?.kind === 'end' &&
      ayahHidden(order, target.ordinal, hiding.from)
    )
      target = null;
    if (hiding) {
      reveal(hiding, target);
      return;
    }
    // On an underlined phrase, a tap opens the ayat it is alike with.
    const { x, y } = pointOf(event);
    const band = alike.find(
      ({ rect }) =>
        x >= rect.x - REACH / 2 &&
        x <= rect.x + rect.width + REACH / 2 &&
        y >= rect.y &&
        y < rect.y + rect.height,
    );
    if (band) {
      onGlance(null);
      openSimilar(band.ordinal);
      return;
    }
    // A tap on what is lit puts it out: the ayah held or opened, or the word whose card is open.
    const litAyah =
      tapped !== null && target && target.kind !== 'header' && target.ordinal === tapped;
    const litWord =
      glance?.kind === 'word' &&
      target?.kind === 'word' &&
      target.ordinal === glance.ordinal &&
      target.position === glance.position;
    if (litAyah || litWord) {
      onGlance(null);
      onSelect(null);
      return;
    }
    if (target?.kind === 'word') {
      onGlance({ kind: 'word', ordinal: target.ordinal, position: target.position });
    } else if (target?.kind === 'end') {
      onGlance({ kind: 'ayah', ordinal: target.ordinal });
    } else {
      onGlance(null);
      onSelect(null);
    }
  };
  const hold = (event: GestureResponderEvent) => {
    const target = at(event);
    if (!target) return;
    haptic.light();
    if (target.kind === 'header') {
      router.push({ pathname: '/surah-info/[id]', params: { id: String(target.surah) } });
      return;
    }
    onSelect(target.ordinal);
    // The sheet opens once it knows what each source has, at its full height.
    const ordinal = target.ordinal;
    void loadStudy(store, ordinal)
      .catch(() => null)
      .then(() => router.push(`/ayah/${ordinal}`));
  };
  // What to tint: the ayah held or explained, line by line, or the word explained, or a search's
  // found words; and the ayah being recited too, in the same wash.
  const foundBands = found
    ? found.positions
        .map((position) => wordBand(targets, found.ordinal, position))
        .filter((band) => band !== null)
    : [];
  const tapped = selected ?? (glance?.kind === 'ayah' ? glance.ordinal : null);
  const reader: readonly Rect[] =
    tapped !== null
      ? ayahBands(targets, tapped)
      : glance?.kind === 'word'
        ? [wordBand(targets, glance.ordinal, glance.position)].filter((band) => band !== null)
        : foundBands;
  // The ayah being recited keeps its wash under anything held or tapped; not drawn twice on the
  // same ayah. Told apart from what the reader lit by a lighter wash (no line under it).
  const recitedMarks: readonly Rect[] =
    recited !== null && recited !== tapped ? ayahBands(targets, recited) : [];
  const hideLine = `${look.accent}${tint.strong}`;
  // Laid out left to right even in Arabic: a Skia drawing is never mirrored.
  // The page and its marks are drawn together under the zoom, so the marks stay on their words.
  const canvas = drawn && (
    <GestureDetector gesture={zoom.gesture}>
      <Pressable
        onLongPress={hold}
        onPress={tap}
        importantForAccessibility={spoken ? 'no' : 'auto'}
        style={[styles.canvas, { width, height: drawn.height }]}
      >
        <Canvas opaque style={{ width, height: drawn.height }}>
          <Fill color={ground} />
          <Group transform={zoom.transform}>
            {hiddenPicture && fading.before && <Picture picture={fading.before} />}
            {hiddenPicture ? (
              <Group opacity={fading.before ? fading.opacity : 1}>
                <Picture picture={hiddenPicture} />
              </Group>
            ) : (
              <Picture picture={drawn.picture} />
            )}
            {hiding && <HiddenRuns runs={runs} targets={targets} color={hideLine} />}
            {recitedMarks.map((mark, index) => (
              <RoundedRect
                key={`r${index}`}
                x={mark.x}
                y={mark.y}
                width={mark.width}
                height={mark.height}
                r={MARK_RADIUS}
                color={`${look.accent}${tint.subtle}`}
              />
            ))}
            {reader.map((mark, index) => (
              <RoundedRect
                key={`m${index}`}
                x={mark.x}
                y={mark.y}
                width={mark.width}
                height={mark.height}
                r={MARK_RADIUS}
                color={`${look.accent}${tint.muted}`}
              />
            ))}
            {alike.map(({ rect }, index) => (
              <RoundedRect
                key={`s${index}`}
                x={rect.x}
                y={rect.y + rect.height - 5}
                width={rect.width}
                height={2.5}
                r={2}
                color={look.accent}
              />
            ))}
          </Group>
        </Canvas>
        {spoken && (
          <SpokenAyat
            store={store}
            targets={targets}
            width={width}
            isHidden={(ordinal) => hiding !== null && ayahHidden(order, ordinal, hiding.from)}
            onAyah={(ordinal) => {
              const number = targets.find(
                (target) => target.kind === 'end' && target.ordinal === ordinal,
              );
              if (hiding) reveal(hiding, number ?? null);
              else onGlance({ kind: 'ayah', ordinal });
            }}
          />
        )}
      </Pressable>
    </GestureDetector>
  );

  if (view === 'flow') {
    // One part of the flow: as tall as its ayat, or a screen while it is drawn.
    return (
      <View
        style={[styles.text, !drawn && { height }]}
        accessibilityLabel={t('mushaf.pageLabel', { page })}
      >
        {canvas}
      </View>
    );
  }
  return (
    <View style={styles.flex} accessibilityLabel={t('mushaf.pageLabel', { page })}>
      <View style={{ height }}>{canvas}</View>
      {number}
      {view === 'page' && <PageEdges page={page} pages={mushaf.pages} />}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Two facing pages, the first on the right in either language, as a printed Mushaf opens.
  spread: { flex: 1, flexDirection: 'row', direction: 'rtl' },
  printNotice: {
    position: 'absolute',
    bottom: space.lg,
    alignSelf: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
  actions: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    bottom: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  action: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.chip },
  bar: {
    height: BAR,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  panel: {
    position: 'absolute',
    top: BAR,
    start: space.md,
    end: space.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  hideButton: {
    width: 48,
    alignSelf: 'stretch',
    marginVertical: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.chip,
    borderWidth: StyleSheet.hairlineWidth,
  },
  // As tall as the bar, so its square button matches the hide button beside it.
  hiding: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  // As tall as the square buttons beside it (`hideButton`).
  pill: {
    flex: 1,
    alignSelf: 'stretch',
    marginVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.chip,
    borderWidth: StyleSheet.hairlineWidth,
  },
  canvas: { alignSelf: 'center', direction: 'ltr' },
  // Physical sides whatever the reading direction: a page's spine is where the print puts it.
  edges: { ...StyleSheet.absoluteFill, direction: 'ltr' },
  spine: { position: 'absolute', top: 0, bottom: 0, width: MARGIN },
  edge: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth * 2 },
  number: { height: FOOTER, textAlign: 'center', textAlignVertical: 'center' },
  text: { paddingTop: space.sm },
});
