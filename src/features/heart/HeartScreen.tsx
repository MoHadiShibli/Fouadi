// The Heart tab: the whole Qur'an as one organ, with the same data as a list of surahs and as juz.
// One tap switches between them, because a shape you recognise and a table you can scan do
// different jobs.
// The heart fills the page under the header; Android's back button zooms out
// before it leaves the tab.

import {
  useFocusEffect,
  useIsFocused,
  useLocalSearchParams,
  useNavigation,
  useNavigationContainerRef,
} from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { openSurah } from '@/features/surah/openSurah';
import { heartLinkOf } from '@/features/widgets/links';
import { useAppStore } from '@/state/deviceStore';
import { usePearlSurahs } from '@/state/pearls';
import { useNow } from '@/state/useNow';
import { scheduleParamsOf, usePreferences } from '@/state/usePreferences';
import { Header } from '@/ui/Header';
import { PageCorner, PageFade } from '@/ui/Ornament';
import { WideContent } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';
import { useWindowClass } from '@/ui/windowClass';

import { DivisionList } from './DivisionList';
import type { Zone } from './geometry';
import { divisionRows, surahRows } from './heartData';
import { HeartView } from './HeartView';
import { SurahList } from './SurahList';
import { SettingsButton } from '@/features/settings/SettingsButton';

type Mode = 'heart' | 'surahs' | 'juz';

/** Just longer than the tabs' cross-fade (150 ms): the heart has gone from view by then. */
const FADED_MS = 200;
/** Longer than a panel's closing: a panel opened during one is lost. */
const SHEET_CLOSE_MS = 450;

export function HeartScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const replay = useAppStore((state) => state.replay);
  const preferences = usePreferences();
  const now = useNow();
  const [view, setView] = useState<Mode>('heart');
  const [focus, setFocus] = useState<Zone | null>(null);
  const [bodyTop, setBodyTop] = useState<number | null>(null);
  const scrolled = useSharedValue(0);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    scrolled.set(event.nativeEvent.contentOffset.y);
  const [zoomed, setZoomed] = useState(false);
  const [reset, setReset] = useState(0);
  const zoomOut = useCallback(() => {
    setFocus(null);
    setReset((count) => count + 1);
  }, []);

  const schedule = useMemo(() => scheduleParamsOf(preferences), [preferences]);
  const pearls = usePearlSurahs(now);
  const rows = useMemo(
    () => surahRows(replay, now, schedule, pearls),
    [replay, now, schedule, pearls],
  );
  // The juz and hizb rows are only worked out when their view is open.
  const juz = useMemo(
    () => (view === 'juz' ? divisionRows(replay, now, schedule, 'juz') : []),
    [view, replay, now, schedule],
  );
  const hizb = useMemo(
    () => (view === 'juz' ? divisionRows(replay, now, schedule, 'hizb') : []),
    [view, replay, now, schedule],
  );

  // Left for another tab, the heart is whole again for next time, once it has faded from view; a
  // panel or a page opened over it leaves it as it was.
  const navigation = useNavigationContainerRef();
  const leaving = useRef<ReturnType<typeof setTimeout> | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (leaving.current) clearTimeout(leaving.current);
      leaving.current = null;
      return () => {
        const root = navigation.getRootState() as
          { index: number; routes: { name: string }[] } | undefined;
        if (root?.routes[root.index]?.name === '(tabs)') {
          leaving.current = setTimeout(zoomOut, FADED_MS);
        }
      };
    }, [navigation, zoomOut]),
  );

  // Opened from the heart widget (features/widgets/links.ts): the heart itself, whole, with the
  // surah's panel over it when a surah was tapped. A new link resets the view as the tab renders
  // (React's way for state that follows a prop); then the panel opens and the link is forgotten,
  // while the tab is the screen in front, so the same tap later opens it again.
  const { widget, surah } = useLocalSearchParams<{ widget?: string; surah?: string }>();
  const link = heartLinkOf({ widget, surah });
  const linked = link ? String(link.surahId) : null;
  const [lastLinked, setLastLinked] = useState(linked);
  if (linked !== lastLinked) {
    setLastLinked(linked);
    if (linked !== null) {
      setView('heart');
      setFocus(null);
      setReset((count) => count + 1);
    }
  }
  // The panel waits for the tab to be in front: from another tab the link lands here first.
  const inFront = useIsFocused();
  const tab = useNavigation();
  const wasInFront = useRef(inFront);
  useEffect(() => {
    const opened = heartLinkOf({ widget, surah });
    if (!opened || !inFront) return;
    // Forgotten on this tab's own route: the router's setParams goes to whichever route the whole
    // app has in front, which on a cold start was not this one, so the link stayed and the panel
    // opened again each time the tab came back (found in the release build).
    tab.setParams({ widget: undefined, surah: undefined } as never);
    scrolled.set(0);
    const id = opened.surahId;
    if (id === null) return;
    // Brought to the front by the link (from another tab, or from under a panel the link closed),
    // the panel waits for that closing to finish: opened during it, it was lost (on the emulator).
    if (wasInFront.current) openSurah(id);
    else setTimeout(() => openSurah(id), SHEET_CLOSE_MS);
  }, [widget, surah, inFront, scrolled, tab]);
  useEffect(() => {
    wasInFront.current = inFront;
  }, [inFront]);

  // Back zooms out first.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (focus === null && !zoomed) return false;
        zoomOut();
        return true;
      });
      return () => subscription.remove();
    }, [focus, zoomed, zoomOut]),
  );

  // On a tablet on its side the heart stays, and the list beside it switches between the surahs
  // and the juz (docs/decisions.md#tablets).
  const expanded = useWindowClass() === 'expanded';
  const list = view === 'juz' ? 'juz' : 'surahs';
  const heartShown = expanded || view === 'heart';
  const held = rows.filter((row) => row.summary.memorizedAyahs > 0).length;
  const zoneRows = focus === null ? [] : rows.filter((row) => row.zone === focus);
  const zoneHeld = zoneRows.filter((row) => row.summary.memorizedAyahs > 0).length;

  const heart = (
    <HeartView
      rows={rows}
      focus={focus}
      onFocus={setFocus}
      zoomed={zoomed}
      onZoomed={setZoomed}
      reset={reset}
      onReset={zoomOut}
    />
  );
  const views = (
    <Segmented
      value={expanded ? list : view}
      onChange={(next) => {
        setView(next);
        scrolled.set(0);
        if (!expanded) {
          setFocus(null);
          setZoomed(false);
        }
      }}
      options={[
        ...(expanded ? [] : [{ key: 'heart' as const, label: t('heart.views.heart') }]),
        { key: 'surahs' as const, label: t('heart.views.surahs') },
        { key: 'juz' as const, label: t('heart.views.juz') },
      ]}
    />
  );

  return (
    <WideContent>
      <View style={[styles.screen, { backgroundColor: colors.ground }]}>
        <PageCorner />
        <Header
          variant="root"
          title={focus && heartShown ? t(`zones.${focus}`) : t('tabs.heart')}
          subtitle={
            focus && heartShown
              ? t('heart.zoneSub', { total: zoneRows.length, held: zoneHeld })
              : t('heart.coverage', { held, total: rows.length })
          }
          end={<SettingsButton />}
        />
        {!expanded && <View style={styles.segmented}>{views}</View>}
        <View style={styles.body} onLayout={(event) => setBodyTop(event.nativeEvent.layout.y)}>
          {expanded ? (
            <View style={styles.split}>
              <View style={styles.flex}>{heart}</View>
              <View style={styles.listSide}>
                <View style={styles.segmented}>{views}</View>
                {list === 'surahs' ? (
                  <SurahList rows={rows} onScroll={onScroll} />
                ) : (
                  <DivisionList juz={juz} hizb={hizb} onScroll={onScroll} />
                )}
              </View>
            </View>
          ) : view === 'heart' ? (
            heart
          ) : view === 'surahs' ? (
            <SurahList rows={rows} onScroll={onScroll} />
          ) : (
            <DivisionList juz={juz} hizb={hizb} onScroll={onScroll} />
          )}
        </View>
        {/* The lists fade as they scroll under the header; the heart does not scroll. */}
        {!heartShown && bodyTop !== null && <PageFade top={bodyTop} scrolled={scrolled} />}
      </View>
    </WideContent>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  segmented: { paddingHorizontal: layout.gutter, paddingBottom: space.sm },
  body: { flex: 1 },
  flex: { flex: 1 },
  split: { flex: 1, flexDirection: 'row' },
  listSide: { width: 440 },
});
