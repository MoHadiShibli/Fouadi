// إعدادات المصحف (docs/decisions.md#screens). Two ways of reading: the Mushaf's pages or its text.
// Under them a live preview stays pinned while the settings scroll beneath it, always one height
// whatever it shows, so every change shows at once and nothing moves under the finger; it scrolls
// within its frame to show all of it. The pages take a print and its tajweed colours. The text
// takes a script, a size and its colours, then what is written under each ayah: a translation, a
// tafsir and the transliteration, each a switch with its own size once it is on ("no need to add
// a separate mode for translation/tafsir"). With all three off, the text flows as one.

import { Canvas, Fill, Picture, type SkPicture } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { appLanguage } from '@/i18n';
import { PagePicture } from '@/features/mushaf/PagePicture';
import { renderAyat, type Look } from '@/features/mushaf/renderPage';
import { AyatWithMeanings } from '@/features/mushaf/TranslationPage';
import {
  BUNDLED_TAFSIRS,
  BUNDLED_TRANSLATIONS,
  readingOf,
  shownTafsirs,
  shownTranslations,
  showsTranslation,
  showsTransliteration,
} from '@/features/study/books';
import { hasPageTajweed, mushafBySlug } from '@/quran/mushaf/mushafs';
import { ordinalOf } from '@/quran/reference';
import { useContent } from '@/state/contentStore';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { useDrawnMushaf } from '@/state/prints';
import { bookOf, useAvailableBooks } from '@/state/translations';
import {
  MEANING_SCALES,
  TEXT_SIZES,
  type MushafView,
  type TextScript,
} from '@/storage/preferences';
import { Reveal } from '@/ui/Blocks';
import { Chevron } from '@/ui/Chevron';
import { Header } from '@/ui/Header';
import { Icon, type IconName } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { appear } from '@/ui/motion';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { SizeSteps } from '@/ui/SizeSteps';
import { Switch } from '@/ui/Switch';
import { Tap } from '@/ui/Tap';
import { useEdgeFade } from '@/ui/EdgeFade';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, radius, space } from '@/ui/tokens';
import { printName } from '@/features/mushaf/printName';

/** The preview's share of the window's height: a few lines, and what is under them. */
const PREVIEW_SHARE = 0.34;
/** Al-ʿAsr, with its header and basmala: a short surah that carries most of the colours. */
const PREVIEW = [ordinalOf(103, 1), ordinalOf(103, 3)] as const;
/** The fade at the preview's foot, where the Mushaf goes on. */
const FADE = 36;

type Scale = (typeof MEANING_SCALES)[number];

export function MushafSettingsScreen() {
  const { t } = useTranslation();
  const { mushafView: view } = usePreferences();
  const update = useUpdatePreferences();
  const { height } = useWindowDimensions();
  return (
    <Screen
      scrollKey={view}
      header={
        <>
          <Header title={t('settings.mushafSettings')} backLabel={t('history.back')} />
          <View style={styles.pinned}>
            <Segmented<MushafView>
              value={view}
              onChange={(mushafView) => update({ mushafView })}
              options={[
                { key: 'page', label: t('settings.viewPage') },
                { key: 'text', label: t('settings.viewText') },
              ]}
            />
            <Preview height={Math.round(height * PREVIEW_SHARE)} />
          </View>
        </>
      }
    >
      <Reveal key={view} index={0}>
        {view === 'page' ? <PagesSettings /> : <TextSettings />}
      </Reveal>
    </Screen>
  );
}

/** A row's own icon (icons rather than bare switches). */
function RowIcon({ name }: { name: IconName }) {
  const { colors } = useTheme();
  return <Icon name={name} color={colors.brass} size={22} />;
}

/** The print and its colours. */
function PagesSettings() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  // A print without colours has no tajweed to turn on in its pages.
  const colourless = !hasPageTajweed(mushafBySlug(preferences.mushaf).font);
  return (
    <Group style={styles.first}>
      <ListRow
        icon={<RowIcon name="books" />}
        title={t('settings.mushafChoice')}
        value={printName(preferences.mushaf)}
        chevron
        onPress={() => router.push('/settings/mushaf')}
      />
      <ListRow
        icon={<RowIcon name="tajweed" />}
        title={t('settings.tajweed')}
        subtitle={colourless ? t('settings.tajweedPrintUnavailable') : undefined}
        end={
          <Switch
            value={preferences.tajweed && !colourless}
            onChange={(tajweed) => update({ tajweed })}
            label={t('settings.tajweed')}
            disabled={colourless}
          />
        }
      />
      <ListRow
        icon={<RowIcon name="index" />}
        title={t('guide.title')}
        chevron
        onPress={() => router.push('/guide')}
      />
    </Group>
  );
}

/** The ayat's script, size and colours; then what is written under each ayah. */
function TextSettings() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const language = appLanguage();
  const available = useAvailableBooks();
  const translations = shownTranslations(preferences.translations, language, available);
  const translation =
    showsTranslation(preferences.translation, language) && translations.length > 0;
  const tafsirs = shownTafsirs(preferences.tafsirs, available);
  const tafsir = preferences.tafsir && tafsirs.length > 0;
  const names = (ids: readonly string[]) =>
    ids.map((id) => bookOf(id, t).title).join(t('log.listSeparator'));
  const transliteration = showsTransliteration(preferences.transliteration, language);
  const scale = (key: 'meaningScale' | 'tafsirScale' | 'translitScale', letter: string) => (
    <SizeSteps
      steps={MEANING_SCALES}
      value={preferences[key] as Scale}
      onChange={(next) => update({ [key]: next })}
      label={t(
        key === 'meaningScale'
          ? 'settings.translationSize'
          : key === 'tafsirScale'
            ? 'settings.tafsirSize'
            : 'settings.transliterationSize',
      )}
      letter={letter}
    />
  );
  return (
    <>
      <Group label={t('settings.ayatGroup')} style={styles.first}>
        <ListRow
          icon={<RowIcon name="script" />}
          title={t('settings.textScript')}
          end={
            <Segmented<TextScript>
              compact
              value={preferences.textScript}
              onChange={(textScript) => update({ textScript })}
              options={[
                { key: 'hafs', label: t('settings.scriptHafs') },
                { key: 'indopak', label: t('settings.scriptIndopak') },
              ]}
            />
          }
        />
        <ListRow
          icon={<RowIcon name="textSize" />}
          title={t('settings.ayatSize')}
          below={
            <SizeSteps
              steps={TEXT_SIZES}
              value={preferences.textSize as (typeof TEXT_SIZES)[number]}
              onChange={(textSize) => update({ textSize })}
              label={t('settings.ayatSize')}
              letter="ب"
            />
          }
        />
        <ListRow
          icon={<RowIcon name="tajweed" />}
          title={t('settings.tajweed')}
          end={
            <Switch
              value={preferences.tajweed}
              onChange={(tajweed) => update({ tajweed })}
              label={t('settings.tajweed')}
            />
          }
        />
        <ListRow
          icon={<RowIcon name="index" />}
          title={t('guide.title')}
          chevron
          onPress={() => router.push('/guide')}
        />
      </Group>

      <Group label={t('settings.underAyah')} style={styles.after}>
        <ListRow
          icon={<RowIcon name="translation" />}
          title={t('settings.translation')}
          end={
            <Switch
              value={translation}
              // Turned on with none chosen, it starts with the first translation in the app.
              onChange={(on) =>
                update(
                  on && translations.length === 0
                    ? { translation: true, translations: [BUNDLED_TRANSLATIONS[0]] }
                    : { translation: on },
                )
              }
              label={t('settings.translation')}
            />
          }
          below={
            translation ? (
              <Unfolded>
                <Chosen
                  names={names(translations)}
                  label={t('settings.chooseTranslations')}
                  onPress={() => router.push('/settings/translations')}
                />
                {scale('meaningScale', bookOf(translations[0]!, t).rtl ? 'أ' : 'A')}
              </Unfolded>
            ) : undefined
          }
        />
        <ListRow
          icon={<RowIcon name="tafsir" />}
          title={t('settings.tafsir')}
          end={
            <Switch
              value={tafsir}
              // Turned on with none chosen (or none left on the device), it starts with al-Muyassar.
              onChange={(on) =>
                update(
                  on && tafsirs.length === 0
                    ? { tafsir: true, tafsirs: [BUNDLED_TAFSIRS[0]] }
                    : { tafsir: on },
                )
              }
              label={t('settings.tafsir')}
            />
          }
          below={
            tafsir ? (
              <Unfolded>
                <Chosen
                  names={names(tafsirs)}
                  label={t('settings.chooseTafsirs')}
                  onPress={() => router.push('/settings/tafsirs')}
                />
                {scale('tafsirScale', bookOf(tafsirs[0]!, t).rtl ? 'أ' : 'A')}
              </Unfolded>
            ) : undefined
          }
        />
        <ListRow
          icon={<RowIcon name="transliteration" />}
          title={t('settings.transliteration')}
          end={
            <Switch
              value={transliteration}
              onChange={(on) => update({ transliteration: on })}
              label={t('settings.transliteration')}
            />
          }
          below={transliteration ? <Unfolded>{scale('translitScale', 'a')}</Unfolded> : undefined}
        />
      </Group>
    </>
  );
}

/** What a switch turned on opens under its row. */
function Unfolded({ children }: { children: ReactNode }) {
  return (
    <Animated.View entering={appear} style={styles.unfolded}>
      {children}
    </Animated.View>
  );
}

/** The translations chosen, a tap from the page that chooses and orders them. */
function Chosen({ names, label, onPress }: { names: string; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={`${label}، ${names}`}
      hitSlop={2}
      onPress={onPress}
      style={[styles.chosen, { backgroundColor: colors.control }]}
    >
      <Text variant="label" tone="ink2" style={styles.names}>
        {names}
      </Text>
      <Chevron color={colors.ink3} size={14} />
    </Tap>
  );
}

/** The reader's look, as the Mushaf draws with it. */
function useLook(): Look {
  const { colors, scheme } = useTheme();
  const { tajweed } = usePreferences();
  return useMemo(
    () => ({ scheme, ink: colors.ink, accent: colors.brass, tajweed, header: 'outline' }),
    [scheme, colors, tajweed],
  );
}

/** What the Mushaf looks like with these settings, in a frame that keeps one height. */
function Preview({ height }: { height: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const edge = useEdgeFade(colors.ground);
  const preferences = usePreferences();
  const reading = readingOf(preferences, appLanguage(), useAvailableBooks());
  const [width, setWidth] = useState(0);
  const inner = width - 2 * space.md;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('settings.previewLabel')}
      onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}
      style={[
        styles.preview,
        { height, backgroundColor: colors.ground, borderColor: colors.hairline },
      ]}
    >
      {/* It scrolls within its frame to show all of it, starting at the top for each way of
          reading; a word or an ayah here opens nothing. */}
      <ScrollView
        key={reading}
        onScroll={edge.onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.inside}
      >
        <View pointerEvents="none" style={styles.centred}>
          {inner > 0 && reading === 'page' && <PagesPreview width={inner} />}
          {inner > 0 && reading === 'flow' && <FlowPreview width={inner} />}
          {inner > 0 && reading === 'ayat' && <AyatPreview width={inner} />}
        </View>
      </ScrollView>
      <Svg pointerEvents="none" width="100%" height={FADE} style={styles.fade}>
        <Defs>
          <LinearGradient id="previewFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.ground} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.ground} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#previewFade)" />
      </Svg>
      {edge.fade}
    </View>
  );
}

/** The top of the chosen print's page of short surahs, as the pages view draws it. */
function PagesPreview({ width }: { width: number }) {
  const { mushaf, tajweed } = usePreferences();
  const look = useLook();
  // A print not downloaded yet shows as the 1441 does in the Mushaf until it is.
  const print = useDrawnMushaf(mushaf).mushaf;
  // A print without colours draws in ink, as its pages do.
  const shown = useMemo(
    () => ({ ...look, tajweed: tajweed && hasPageTajweed(print.font) }),
    [look, tajweed, print],
  );
  return <PagePicture mushaf={print} width={width} look={shown} />;
}

/** Al-ʿAsr flowing as one text, drawn by the Mushaf's own engine. */
function FlowPreview({ width }: { width: number }) {
  const { colors } = useTheme();
  const { textScript: script, textSize } = usePreferences();
  const look = useLook();
  const content = useContent();
  const store = content.status === 'ready' ? content.store : null;
  const [drawn, setDrawn] = useState<{ picture: SkPicture; height: number } | null>(null);

  useEffect(() => {
    if (!store) return;
    let live = true;
    renderAyat(store, script, PREVIEW[0], PREVIEW[1], width, textSize, look)
      .then((made) => {
        if (live) setDrawn({ picture: made.picture, height: made.height });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [store, script, width, textSize, look]);

  if (!drawn) return null;
  return (
    // Laid out left to right even in Arabic: a Skia drawing is never mirrored.
    <View style={styles.ltr}>
      <Canvas style={{ width, height: drawn.height }}>
        <Fill color={colors.ground} />
        <Picture picture={drawn.picture} />
      </Canvas>
    </View>
  );
}

/** Al-ʿAsr ayah by ayah, with what is written under each, as the text shows it. */
function AyatPreview({ width }: { width: number }) {
  const { textScript } = usePreferences();
  const look = useLook();
  const content = useContent();
  if (content.status !== 'ready') return null;
  return (
    <AyatWithMeanings
      store={content.store}
      script={textScript}
      look={look}
      width={width}
      from={PREVIEW[0]}
      to={PREVIEW[1]}
      inset={false}
    />
  );
}

const styles = StyleSheet.create({
  // In the page's column, as the rows under it are, however wide the window (tablets).
  pinned: {
    paddingHorizontal: layout.gutter,
    paddingBottom: space.md,
    gap: space.md,
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
  },
  preview: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  // The last lines can scroll clear of the fade.
  inside: { padding: space.md, paddingBottom: FADE },
  centred: { alignItems: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  ltr: { direction: 'ltr' },
  first: { marginTop: space.md },
  after: { marginTop: space.lg },
  unfolded: { gap: space.md },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.button,
  },
  names: { flex: 1 },
});
