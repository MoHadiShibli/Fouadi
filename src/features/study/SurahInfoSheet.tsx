// About a surah (from holding the surah's title): where it was revealed, its place in the mushaf
// and in revelation, its class, its size, its aim, and the Tafsir Center's texts on its names and
// its revelation, quoted whole with their footnotes. Its virtues are left out: the source mixes
// weak narrations with sound ones (docs/content.md). Redesign (docs/decisions.md#screens): the
// facts as one compact block, the aim in full, names and revelation folded to a few lines with
// their sources, one button to the Mushaf.

import { Canvas, Picture, type SkPicture } from '@shopify/react-native-skia';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { renderSurahHeader } from '@/features/mushaf/renderPage';
import { formatAppNumber, appLanguage } from '@/i18n';
import { juzOfOrdinal } from '@/quran/divisions';
import { mushafBySlug } from '@/quran/mushaf/mushafs';
import { surahName } from '@/quran/names';
import { SURAH_COUNT, getSurah } from '@/quran/reference';
import { useContent } from '@/state/contentStore';
import { openMushafAt } from '@/state/mushafPlace';
import { usePreferences } from '@/state/preferencesStore';
import type { Noted, SurahInfo } from '@/storage/content/contentStore';
import { SheetLines } from '@/ui/Ornament';
import { Arabic } from '@/ui/Arabic';
import { Button } from '@/ui/Button';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, radius, space } from '@/ui/tokens';
import { useEdgeFade } from '@/ui/EdgeFade';
import { SheetGrabber, useSheetMaxHeight, useSheetWidth } from '@/ui/SheetFrame';

import { footnoteParts } from './footnotes';

interface About {
  readonly info: SurahInfo;
  /** Its first and last page in the chosen mushaf. */
  readonly pages: [number, number] | null;
}

export function SurahInfoSheet() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const edge = useEdgeFade(colors.surface);
  const insets = useSafeAreaInsets();
  const width = useSheetWidth();
  const sheetMaxHeight = useSheetMaxHeight();
  const { id } = useLocalSearchParams<{ id: string }>();
  const surahId = Number(id);
  const valid = Number.isInteger(surahId) && surahId >= 1 && surahId <= SURAH_COUNT;
  const content = useContent();
  const store = content.status === 'ready' ? content.store : null;
  const { mushaf: slug } = usePreferences();
  const [about, setAbout] = useState<About | null>(null);
  const frameWidth = Math.round(width - 2 * layout.gutter);
  const [frame, setFrame] = useState<{ picture: SkPicture; height: number } | null>(null);

  // The surah named in the Mushaf's own header frame.
  useEffect(() => {
    if (!valid) return;
    let live = true;
    renderSurahHeader(surahId, frameWidth, {
      scheme,
      ink: colors.ink,
      accent: colors.brass,
      tajweed: false,
      header: 'outline',
    })
      .then((made) => live && setFrame(made))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [surahId, valid, frameWidth, scheme, colors]);

  useEffect(() => {
    if (!store || !valid) return;
    let live = true;
    const surah = getSurah(surahId);
    const mushaf = mushafBySlug(slug);
    void Promise.all([
      store.surahInfo(surahId),
      store.placeOf(mushaf.id, surah.firstOrdinal),
      store.placeOf(mushaf.id, surah.firstOrdinal + surah.ayahCount - 1),
    ]).then(([info, first, last]) => {
      if (!live || !info) return;
      setAbout({ info, pages: first && last ? [first.page, last.page] : null });
    });
    return () => {
      live = false;
    };
  }, [store, surahId, valid, slug]);

  if (!valid) return null;
  const surah = getSurah(surahId);
  const language = appLanguage();
  const range = (from: number, to: number) =>
    from === to ? formatAppNumber(from) : `${formatAppNumber(from)}–${formatAppNumber(to)}`;
  const lastOrdinal = surah.firstOrdinal + surah.ayahCount - 1;

  return (
    <View>
      <ScrollView
        onScroll={edge.onScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        style={{ maxHeight: sheetMaxHeight }}
        contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}
      >
        <SheetLines />
        <SheetGrabber />
        <View style={styles.padded}>
          {frame ? (
            // Laid out left to right even in Arabic: a Skia drawing is never mirrored.
            <View
              accessible
              accessibilityRole="header"
              accessibilityLabel={surahName(surahId, language)}
              style={[styles.frame, { width: frameWidth, height: frame.height }]}
            >
              <Canvas style={{ width: frameWidth, height: frame.height }}>
                <Picture picture={frame.picture} />
              </Canvas>
            </View>
          ) : (
            <Text variant="sheetTitle">{surahName(surahId, language)}</Text>
          )}
          {frame && language === 'en' && (
            <Text variant="sheetTitle">{surahName(surahId, language)}</Text>
          )}
          {about && (
            <Text variant="caption" tone="ink3">
              {[
                t(`fihris.${about.info.revelation}`),
                t('surahInfo.order', { order: surahId }),
                t('surahInfo.revealed', { order: about.info.revelationOrder }),
              ].join(t('log.listSeparator'))}
            </Text>
          )}
        </View>

        {about && (
          <>
            {/* The facts as one compact block (docs/decisions.md#screens), not a tile each. */}
            <View
              style={[
                styles.facts,
                { backgroundColor: colors.surface, borderColor: colors.hairline },
              ]}
            >
              <Fact label={t('surahInfo.ayat')} value={formatAppNumber(surah.ayahCount)} />
              <Fact label={t('surahInfo.words')} value={formatAppNumber(about.info.words)} />
              <Fact label={t('surahInfo.letters')} value={formatAppNumber(about.info.letters)} />
              {about.pages && <Fact label={t('surahInfo.pages')} value={range(...about.pages)} />}
              <Fact
                label={t('surahInfo.juz')}
                value={range(juzOfOrdinal(surah.firstOrdinal), juzOfOrdinal(lastOrdinal))}
              />
              <Fact label={t('surahInfo.kind')} value={about.info.kind} arabic />
              {about.info.sajdah.length > 0 && (
                <Fact
                  label={t('surahInfo.sajdah')}
                  value={about.info.sajdah
                    .map((ayah) => formatAppNumber(ayah))
                    .join(t('log.listSeparator'))}
                />
              )}
            </View>

            <View style={[styles.section, styles.padded]}>
              <Text variant="label" tone="ink2">
                {t('surahInfo.aim')}
              </Text>
              <Arabic>{about.info.aim}</Arabic>
              <Text variant="caption" tone="ink3">
                {t('study.sourceMukhtasar')}
              </Text>
            </View>

            <Folded title={t('surahInfo.names')} text={about.info.names} />
            <Folded title={t('surahInfo.nuzool')} text={about.info.nuzool} />

            <View style={styles.padded}>
              <Button
                label={t('surah.openMushaf')}
                onPress={() => openMushafAt(surah.firstOrdinal)}
              />
            </View>
          </>
        )}
      </ScrollView>
      {edge.fade}
    </View>
  );
}

function Fact({
  label,
  value,
  arabic = false,
}: {
  label: string;
  value: string;
  arabic?: boolean;
}) {
  return (
    <View style={styles.fact}>
      <Text variant="caption" tone="ink3">
        {label}
      </Text>
      {arabic ? <Arabic size="note">{value}</Arabic> : <Text variant="surah">{value}</Text>}
    </View>
  );
}

/** A long source text, opened to a few lines; its footnotes follow when it is read whole. */
function Folded({ title, text }: { title: string; text: Noted }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  if (text.body === '') return null;
  return (
    <View style={[styles.section, styles.padded]}>
      <Text variant="label" tone="ink2">
        {title}
      </Text>
      <View style={open ? undefined : styles.folded}>
        <Arabic>
          {footnoteParts(text.body).map((part, index) =>
            'text' in part ? (
              part.text
            ) : (
              <Text key={index} variant="caption" style={{ color: colors.brass }}>
                {` (${part.note}) `}
              </Text>
            ),
          )}
        </Arabic>
      </View>
      {open && text.cut && (
        <Text variant="caption" tone="ink3">
          {t('surahInfo.cut')}
        </Text>
      )}
      {open && text.notes.length > 0 && (
        <View style={[styles.notes, { borderColor: colors.hairline }]}>
          {text.notes.map((note, index) => (
            <Arabic key={index} size="note" tone="ink2">
              {`(${index + 1}) ${note}`}
            </Arabic>
          ))}
        </View>
      )}
      <Tap accessibilityRole="button" hitSlop={8} onPress={() => setOpen(!open)}>
        <Text variant="label" tone="brass">
          {open ? t('surahInfo.less') : t('surahInfo.more')}
        </Text>
      </Tap>
      <Text variant="caption" tone="ink3">
        {t('study.sourceWords')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', direction: 'ltr' },
  sheet: { paddingTop: space.sm, gap: space.xl },
  padded: { paddingHorizontal: layout.gutter },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: space.md,
    marginHorizontal: layout.gutter,
    paddingVertical: space.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  // Three to a line.
  fact: { width: '33.3%', alignItems: 'center', gap: 2, paddingHorizontal: space.xs },
  section: { gap: space.sm },
  folded: { maxHeight: 150, overflow: 'hidden' },
  notes: { gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
