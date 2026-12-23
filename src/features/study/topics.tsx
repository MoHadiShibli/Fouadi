// The views of the ayah sheet, one per kind of study content (the translation, the similar ayat and
// tadabbur are each their own thing). Every text is quoted from the content database and closed by
// its source; where a
// source has nothing for the ayah, the view says so.

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { appLanguage } from '@/i18n';
import { surahName } from '@/quran/names';
import { ayahOfOrdinal, surahOfOrdinal } from '@/quran/reference';
import { usePreferences } from '@/state/preferencesStore';
import {
  availableTranslations,
  bookOf,
  creditOf,
  readMeanings,
  useInstalled,
} from '@/state/translations';
import type { Asbab, ContentStore, Faidah, Similar } from '@/storage/content/contentStore';
import type { TranslatedAyah } from '@/storage/translationsDevice';
import { Arabic, arabicRow } from '@/ui/Arabic';
import { Chip } from '@/ui/Chip';
import { QuranRuns } from '@/ui/QuranText';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fonts, radius, space } from '@/ui/tokens';

import { shownTranslations } from './books';
import { footnoteParts } from './footnotes';
import { similarColour } from './similarColours';
import type { Study } from './study';

type TafsirBook = 'muyassar' | 'mukhtasar';

function Source({ children }: { children: string }) {
  return (
    <Text variant="caption" tone="ink3" style={styles.source}>
      {children}
    </Text>
  );
}

function Empty({ children }: { children: string }) {
  return (
    <Text variant="body" tone="ink3">
      {children}
    </Text>
  );
}

/** Arabic prose quoted from a source, set right to left in either language. */
function Prose({ children }: { children: string }) {
  return <Arabic>{children}</Arabic>;
}

export function TafsirTopic({ study }: { study: Study }) {
  const { t } = useTranslation();
  const [book, setBook] = useState<TafsirBook>('muyassar');
  const text = study.books.get(book);
  return (
    <View style={styles.block}>
      <View style={styles.row}>
        {(['muyassar', 'mukhtasar'] as const).map((key) => (
          <Chip
            key={key}
            label={t(`study.${key}`)}
            selected={key === book}
            onPress={() => setBook(key)}
          />
        ))}
      </View>
      {text ? <Prose>{text}</Prose> : <Empty>{t('study.noTafsir')}</Empty>}
      <Source>{t(book === 'muyassar' ? 'study.sourceMuyassar' : 'study.sourceMukhtasar')}</Source>
    </View>
  );
}

/** The ayah's meaning in English: Saheeh International, then al-Mukhtasar's. */
/**
 * The ayah's meaning in the translations the reader shows (the two bundled English
 * ones until they choose), each with the translator's notes and its source.
 */
export function TranslationTopic({ study, store }: { study: Study; store: ContentStore }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const preferences = usePreferences();
  const installed = useInstalled();
  const shown = shownTranslations(
    preferences.translations,
    appLanguage(),
    availableTranslations(installed),
  );
  const ids = shown.length > 0 ? shown : ['sahih-en', 'mukhtasar-en'];
  const key = `${study.ordinal}:${ids.join(',')}`;
  const [texts, setTexts] = useState<{ key: string; list: (TranslatedAyah | null)[] } | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all(
      ids.map((id) =>
        readMeanings(store, id, study.ordinal, study.ordinal).then(
          (map) => map.get(study.ordinal) ?? null,
          () => null,
        ),
      ),
    ).then((list) => live && setTexts({ key, list }));
    return () => {
      live = false;
    };
    // `ids` is derived from `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, study.ordinal, key]);
  if (texts?.key !== key) return null;
  return (
    <View style={styles.block}>
      {ids.map((id, index) => {
        const book = bookOf(id, t);
        const entry = texts.list[index];
        return (
          <View key={id} style={styles.translation}>
            <Text variant="label" tone="ink2">
              {book.title}
            </Text>
            {!entry ? (
              <Empty>{t('study.noTranslation')}</Empty>
            ) : book.rtl ? (
              <Arabic>{entry.text}</Arabic>
            ) : (
              <Text style={[styles.english, { color: colors.ink }]}>{entry.text}</Text>
            )}
            {entry?.footnotes ? (
              book.rtl ? (
                <Arabic size="note" tone="ink2">
                  {entry.footnotes}
                </Arabic>
              ) : (
                <Text variant="caption" tone="ink2">
                  {entry.footnotes}
                </Text>
              )
            ) : null}
            <Source>{creditOf(id, t)}</Source>
          </View>
        );
      })}
    </View>
  );
}

export function AsbabTopic({ asbab }: { asbab: Asbab | null }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (!asbab) return <Empty>{t('study.noAsbab')}</Empty>;
  return (
    <View style={styles.block}>
      <Arabic>
        {footnoteParts(asbab.body).map((part, index) =>
          'text' in part ? (
            part.text
          ) : (
            <Text key={index} variant="caption" style={{ color: colors.brass }}>
              {` (${part.note}) `}
            </Text>
          ),
        )}
      </Arabic>
      {asbab.notes.length > 0 && (
        <View style={[styles.notes, { borderColor: colors.hairline }]}>
          {asbab.notes.map((note, index) => (
            <Arabic key={index} size="note" tone="ink2">
              {`(${index + 1}) ${note}`}
            </Arabic>
          ))}
        </View>
      )}
      <Source>{t('study.sourceAsbab')}</Source>
    </View>
  );
}

export function TadabburTopic({ fawaid }: { fawaid: readonly Faidah[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (fawaid.length === 0) return <Empty>{t('study.noFawaid')}</Empty>;
  return (
    <View style={styles.block}>
      <Text variant="caption" tone="ink3">
        {t('study.fawaidNote')}
      </Text>
      {fawaid.map((faidah, index) => (
        <View key={index} style={[styles.faidah, arabicRow()]}>
          <View style={[styles.dot, { backgroundColor: colors.brass }]} />
          <View style={styles.flex}>
            <Prose>{faidah.text}</Prose>
          </View>
        </View>
      ))}
      <Source>{t('study.sourceFawaid')}</Source>
    </View>
  );
}

export function SimilarTopic({
  similar,
  onOpen,
}: {
  similar: Similar | null;
  /** Opens a similar ayah in the sheet. */
  onOpen: (ordinal: number) => void;
}) {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  if (!similar || similar.items.length === 0) return <Empty>{t('study.noSimilar')}</Empty>;
  const runs = (segments: Similar['segments']) =>
    segments.map(([name, text]) => ({
      text,
      color: similarColour(name, scheme, colors.ink, colors.ink3),
    }));
  const language = appLanguage();
  return (
    <View style={styles.block}>
      <QuranRuns runs={runs(similar.segments)} />
      {similar.items.map((item, index) => (
        <Tap
          key={index}
          feedback="wash"
          accessibilityRole="button"
          onPress={() => onOpen(item.target)}
          style={[
            styles.similar,
            { borderColor: colors.hairline, backgroundColor: colors.surface },
          ]}
        >
          <Text variant="caption" tone="ink3">
            {t('study.reference', {
              surah: surahName(surahOfOrdinal(item.target), language),
              ayah: ayahOfOrdinal(item.target),
            })}
          </Text>
          <QuranRuns runs={runs(item.segments)} />
        </Tap>
      ))}
      {similar.comment && <Prose>{similar.comment}</Prose>}
      {[...similar.opening, ...similar.spotlights].map((note, index) => (
        <Prose key={index}>{note}</Prose>
      ))}
      <Source>{t('study.sourceSimilar')}</Source>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.md },
  translation: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  source: { paddingTop: space.xs },
  english: { fontFamily: fonts.meaning, fontStyle: 'italic', fontSize: 19, lineHeight: 29 },
  notes: { gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  faidah: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 12 },
  similar: { gap: space.xs, padding: space.md, borderRadius: radius.card, borderWidth: 1 },
});
