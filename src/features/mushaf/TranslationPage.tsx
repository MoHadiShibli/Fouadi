// The text ayah by ayah, when something is written under each ayah (switches in the text, not a
// view of their own): each ayah drawn by the Mushaf's engine in the chosen script and tajweed
// colours (docs/decisions.md#screens), then its transliteration, then the chosen translations, then
// the tafsir, each at its own chosen size. One part of the continuous flow: the ayat that begin on
// one page of the chosen mushaf, so the place and the page number stay the same; the same ayat draw
// the text's preview in settings. Tapping a word shows its meaning under the ayah; tapping the
// ayah's number, or holding the ayah, opens the ayah sheet; tapping a surah's header opens what is
// known about the surah.

import { Canvas, Fill, Picture } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';

import { appLanguage } from '@/i18n';
import type { MushafInfo } from '@/quran/mushaf/mushafs';
import { bookOf, readMeanings, useAvailableBooks } from '@/state/translations';
import { usePreferences } from '@/state/preferencesStore';
import { useRecitation } from '@/state/recitation';
import type { ContentStore, PlacedWord } from '@/storage/content/contentStore';
import type { TextScript } from '@/storage/preferences';
import type { TranslatedAyah } from '@/storage/translationsDevice';
import { Arabic } from '@/ui/Arabic';
import { haptic } from '@/ui/haptics';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fonts, layout, radius, space, tint } from '@/ui/tokens';

import { booksUnderAyah, isTafsir, showsTransliteration } from '@/features/study/books';
import { loadStudy } from '@/features/study/study';

import { renderEachAyah, type Look, type RenderedText } from './renderPage';
import { useSpokenAyah } from './SpokenAyat';
import { targetAt, wordBand } from './targets';

interface Ayah {
  readonly ordinal: number;
  readonly drawn: RenderedText;
  readonly words: readonly PlacedWord[];
  /** Its words in everyday spelling, for a screen reader. */
  readonly simple: string | undefined;
}

interface Loaded {
  readonly key: string;
  /** The ayat drawn, as `from:to`. */
  readonly range: string;
  readonly ayat: readonly Ayah[];
  /** Each shown book's text, by ordinal. */
  readonly meanings: readonly { id: string; texts: Map<number, TranslatedAyah> }[];
}

/** How far outside a word a finger still counts as on it. */
const REACH = 14;

export function TranslationPage({
  store,
  mushaf,
  page,
  script,
  look,
  width,
}: {
  store: ContentStore;
  mushaf: MushafInfo;
  page: number;
  script: TextScript;
  look: Look;
  /** The width the view has, its margins included. */
  width: number;
}) {
  const { t } = useTranslation();
  // The ayat that begin on this page: each ayah once in the flow.
  const [range, setRange] = useState<{ page: number; ayat: [number, number] | null } | null>(null);
  useEffect(() => {
    let live = true;
    void store.page(mushaf.id, page).then((lines) => {
      const begun = lines
        .flatMap((line) => line.units)
        .filter((unit) => unit.position === 1)
        .map((unit) => unit.ordinal);
      if (!live) return;
      setRange({ page, ayat: begun.length > 0 ? [Math.min(...begun), Math.max(...begun)] : null });
    });
    return () => {
      live = false;
    };
  }, [store, mushaf, page]);
  if (!range || range.page !== page) return <View style={{ height: 400 }} />;
  if (!range.ayat) return null;
  return (
    <View style={styles.page} accessibilityLabel={t('mushaf.pageLabel', { page })}>
      <AyatWithMeanings
        store={store}
        script={script}
        look={look}
        width={width}
        from={range.ayat[0]}
        to={range.ayat[1]}
      />
    </View>
  );
}

/** Ayat `from` to `to`, each drawn by the engine with its transliteration and meanings under it. */
export function AyatWithMeanings({
  store,
  script,
  look,
  width: screen,
  from,
  to,
  inset = true,
}: {
  store: ContentStore;
  script: TextScript;
  look: Look;
  /** The width the view has, its margins included. */
  width: number;
  from: number;
  to: number;
  /** Whether `width` includes the page's margins (false in a card that has its own). */
  inset?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const spoken = useSpokenAyah();
  const language = appLanguage();
  const preferences = usePreferences();
  const recited = useRecitation((state) => state.playing?.ordinal ?? null);
  const { textSize, meaningScale, tafsirScale, translitScale } = preferences;
  const shown = booksUnderAyah(preferences, language, useAvailableBooks());
  const transliteration = showsTransliteration(preferences.transliteration, language);
  // The tafsirs share a size of their own; the translations share another.
  const scaleOf = (id: string) => (isTafsir(id) ? tafsirScale : meaningScale);
  const width = inset ? Math.min(screen, layout.maxWidth) - 2 * layout.gutter : screen;
  const key = [
    from,
    to,
    script,
    width,
    textSize,
    look.scheme,
    look.ink,
    look.tajweed,
    ...shown,
  ].join(':');
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [word, setWord] = useState<PlacedWord | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const [drawn, words, texts, meanings] = await Promise.all([
        renderEachAyah(store, script, from, to, width, textSize, look),
        store.wordsBetween(from, to),
        store.ayat(from, to),
        Promise.all(
          shown.map(async (id) => ({ id, texts: await readMeanings(store, id, from, to) })),
        ),
      ]);
      if (!live) return;
      setLoaded({
        key,
        range: `${from}:${to}`,
        ayat: drawn.map((ayah) => ({
          ...ayah,
          words: words.filter((entry) => entry.ordinal === ayah.ordinal),
          simple: texts.find((entry) => entry.ordinal === ayah.ordinal)?.simple,
        })),
        meanings,
      });
    })().catch(() => undefined);
    return () => {
      live = false;
    };
    // `shown`, `script`, `width`, `textSize` and `look` are part of `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, from, to, key]);

  // The same ayat drawn before stay while they are drawn again at a new size or in a new look,
  // so a slider moving never blanks them.
  if (!loaded || loaded.range !== `${from}:${to}`) return <View style={{ height: 400 }} />;
  const hold = (ordinal: number) => {
    haptic.light();
    void loadStudy(store, ordinal)
      .catch(() => null)
      .then(() => router.push(`/ayah/${ordinal}`));
  };
  const titleOf = (id: string) => bookOf(id, t).title;
  const rtlOf = (id: string) => bookOf(id, t).rtl;

  return (
    <View style={styles.ayat}>
      {loaded.ayat.map((ayah) => {
        const chosen = word?.ordinal === ayah.ordinal ? word : null;
        const band = chosen && wordBand(ayah.drawn.targets, ayah.ordinal, chosen.position);
        return (
          <View key={ayah.ordinal} style={[styles.ayah, { borderColor: colors.hairline }]}>
            {/* Laid out left to right even in Arabic: a Skia drawing is never mirrored. */}
            <Pressable
              style={[styles.drawn, { width, height: ayah.drawn.height }]}
              accessibilityLabel={spoken(ayah.ordinal, ayah.simple)}
              onLongPress={() => hold(ayah.ordinal)}
              onPress={(event) => {
                const { locationX: x, locationY: y } = event.nativeEvent;
                // A screen reader's tap lands nowhere on the drawing: it is for the ayah.
                if (x === undefined) {
                  hold(ayah.ordinal);
                  return;
                }
                const target = targetAt(ayah.drawn.targets, x, y, REACH);
                if (target?.kind === 'header') {
                  router.push({
                    pathname: '/surah-info/[id]',
                    params: { id: String(target.surah) },
                  });
                } else if (target?.kind === 'end') {
                  hold(target.ordinal);
                } else if (target?.kind === 'word') {
                  const entry = ayah.words.find((item) => item.position === target.position);
                  setWord(chosen?.position === target.position ? null : (entry ?? null));
                } else {
                  setWord(null);
                }
              }}
            >
              <Canvas style={{ width, height: ayah.drawn.height }}>
                <Fill color={colors.ground} />
                <Picture picture={ayah.drawn.picture} />
              </Canvas>
              {/* The ayah being recited, in the pages' wash. */}
              {recited === ayah.ordinal && (
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: `${colors.brass}${tint.muted}` },
                  ]}
                />
              )}
              {band && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.band,
                    { left: band.x, top: band.y, width: band.width, height: band.height },
                    { backgroundColor: `${colors.brass}${tint.muted}` },
                  ]}
                />
              )}
            </Pressable>
            {chosen && (
              <View style={[styles.gloss, { backgroundColor: colors.control }]}>
                <Text style={[styles.glossWord, { color: colors.brass }]}>{chosen.hafs}</Text>
                {language === 'en' && chosen.gloss && (
                  <Text variant="body">
                    {chosen.translit ? `${chosen.translit} — ` : ''}
                    {chosen.gloss}
                  </Text>
                )}
                {chosen.meaning && <Arabic size="note">{chosen.meaning}</Arabic>}
              </View>
            )}
            {transliteration && (
              <Text
                variant="label"
                tone="ink3"
                style={[
                  styles.translit,
                  styles.ltr,
                  { fontSize: 13.5 * translitScale, lineHeight: 21 * translitScale },
                ]}
              >
                {ayah.words.map((entry) => entry.translit ?? '').join(' ')}
              </Text>
            )}
            {loaded.meanings.map(({ id, texts }) => {
              const text = texts.get(ayah.ordinal)?.text;
              if (!text) return null;
              const scale = scaleOf(id);
              return (
                <View key={id} style={styles.meaning}>
                  {loaded.meanings.length > 1 && (
                    <Text variant="caption" tone="ink3">
                      {titleOf(id)}
                    </Text>
                  )}
                  {rtlOf(id) ? (
                    <Arabic style={{ fontSize: 16 * scale, lineHeight: 30 * scale }}>
                      {withNotes(text, colors.ink3)}
                    </Arabic>
                  ) : (
                    <Text
                      style={[
                        styles.english,
                        styles.ltr,
                        { color: colors.ink, fontSize: 18 * scale, lineHeight: 27 * scale },
                      ]}
                    >
                      {text}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        );
      })}
      {loaded.ayat.length > 0 && shown.length > 0 && (
        <Text variant="caption" tone="ink3" style={styles.sources}>
          {shown.map(titleOf).join(t('log.listSeparator'))}
        </Text>
      )}
    </View>
  );
}

/**
 * A tafsir's text with its editors' notes (between ¬ and ¥ in the Tafsir Center's files: a
 * chain's grading, a manuscript's reading) in a quieter colour. Nothing is added or left out.
 */
function withNotes(text: string, quiet: string): ReactNode {
  if (!text.includes('¬')) return text;
  return text.split(/(¬[^¥]*¥)/).map((part, index) =>
    part.startsWith('¬') ? (
      <Text key={index} style={{ color: quiet }}>
        {part.slice(1, -1)}
      </Text>
    ) : (
      part
    ),
  );
}

/** Latin text reads left to right in both interfaces. */
const ltrAlign = () => ({ textAlign: I18nManager.isRTL ? ('right' as const) : ('left' as const) });

const styles = StyleSheet.create({
  page: { paddingHorizontal: layout.gutter },
  ayat: { gap: space.md },
  ayah: { gap: space.sm, paddingVertical: space.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  drawn: { alignSelf: 'center', direction: 'ltr' },
  band: { position: 'absolute', borderRadius: 6 },
  gloss: { gap: space.xs, padding: space.md, borderRadius: radius.card },
  glossWord: { fontFamily: fonts.quran, fontSize: 21, lineHeight: 38, textAlign: 'center' },
  translit: { fontStyle: 'italic', fontSize: 13.5, lineHeight: 21 },
  ltr: ltrAlign(),
  meaning: { gap: 2 },
  english: { fontFamily: fonts.meaning, fontSize: 18, lineHeight: 27 },
  sources: { paddingVertical: space.md },
});
