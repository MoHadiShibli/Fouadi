// The ayah card (one family with the word card: GlanceSheet): an ayah's number tapped in the Mushaf
// rises a card at the foot of the page, the ayah lit on it. It holds the ayah's meaning in the book
// chosen (al-Muyassar, al-Mukhtasar, then the translations the reader shows), quoted from the
// content database with its source, and «المزيد» for the full study sheet. The next ayah lies to
// the left, as in the text; in the page view the card moves only among the page's ayat.

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { shownTranslations } from '@/features/study/books';
import { appLanguage } from '@/i18n';
import { surahName } from '@/quran/names';
import { AYAH_COUNT, ayahOfOrdinal, surahOfOrdinal } from '@/quran/reference';
import { usePreferences } from '@/state/preferencesStore';
import {
  availableTranslations,
  bookOf,
  creditOf,
  readMeanings,
  useInstalled,
} from '@/state/translations';
import type { ContentStore } from '@/storage/content/contentStore';
import { Arabic } from '@/ui/Arabic';
import { Chip } from '@/ui/Chip';
import { Icon } from '@/ui/icons';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fonts, radius, space } from '@/ui/tokens';

import { GlanceSheet, GlanceText } from './GlanceSheet';

/** The book the card was last read in, for this run of the app. */
let lastBook: string | null = null;

export interface AyahCardProps {
  readonly store: ContentStore;
  readonly ordinal: number;
  /** Whether an ayah may be moved to (in the page view, only the page's own ayat). */
  readonly reachable: (ordinal: number) => boolean;
  readonly onAyah: (ordinal: number) => void;
  /** Plays from the ayah to its surah's end. */
  readonly onListen: (ordinal: number) => void;
  /** Opens the recitation's panel on the ayah alone, to repeat it. */
  readonly onRepeat: (ordinal: number) => void;
  readonly onMore: () => void;
  readonly onClose: () => void;
}

export function AyahCard({
  store,
  ordinal,
  reachable,
  onAyah,
  onListen,
  onRepeat,
  onMore,
  onClose,
}: AyahCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  const preferences = usePreferences();
  const installed = useInstalled();
  // Al-Muyassar and al-Mukhtasar, then the translations the reader shows.
  const shown = shownTranslations(
    preferences.translations,
    language,
    availableTranslations(installed),
  );
  const books = ['muyassar', 'mukhtasar', ...(shown.length > 0 ? shown : ['sahih-en'])];
  const [picked, setBook] = useState<string>(
    lastBook ?? (language === 'en' ? (shown[0] ?? 'sahih-en') : 'muyassar'),
  );
  const book = books.includes(picked) ? picked : books[0]!;
  // The text shown stays until the next one is read, so the card never empties as it moves.
  const [text, setText] = useState<{
    key: string;
    ordinal: number;
    book: string;
    value: string | null;
  } | null>(null);
  const key = `${book}:${ordinal}`;

  useEffect(() => {
    let live = true;
    void readMeanings(store, book, ordinal, ordinal).then(
      (texts) => live && setText({ key, ordinal, book, value: texts.get(ordinal)?.text ?? null }),
      () => live && setText({ key, ordinal, book, value: null }),
    );
    return () => {
      live = false;
    };
  }, [store, book, ordinal, key]);

  if (!text) return null;
  const chosen = bookOf(text.book, t);
  const next = ordinal + 1 < AYAH_COUNT && reachable(ordinal + 1) ? ordinal + 1 : null;
  const previous = ordinal - 1 >= 0 && reachable(ordinal - 1) ? ordinal - 1 : null;

  return (
    <GlanceSheet
      shownKey={String(text.ordinal)}
      subject={
        <Text variant="sheetTitle" style={styles.center}>
          {t('study.title', {
            surah: surahName(surahOfOrdinal(text.ordinal), language),
            ayah: ayahOfOrdinal(text.ordinal),
          })}
        </Text>
      }
      hasNext={next !== null}
      hasPrevious={previous !== null}
      nextLabel={t('mushaf.nextAyah')}
      previousLabel={t('mushaf.previousAyah')}
      onStep={(step) => {
        const target = step === 1 ? next : previous;
        if (target !== null) onAyah(target);
      }}
      onClose={onClose}
      foot={
        <View style={styles.footStack}>
          <View style={styles.listen}>
            <Tap
              accessibilityRole="button"
              hitSlop={2}
              onPress={() => onListen(text.ordinal)}
              style={[styles.action, { backgroundColor: colors.control }]}
            >
              <Icon name="play" color={colors.brass} size={18} />
              <View style={styles.actionGap} />
              <ActionLabel label={t('recitation.listen')} />
            </Tap>
            <Tap
              accessibilityRole="button"
              hitSlop={2}
              onPress={() => onRepeat(text.ordinal)}
              style={[styles.action, { backgroundColor: colors.control }]}
            >
              <Icon name="cycle" color={colors.brass} size={18} />
              <View style={styles.actionGap} />
              <ActionLabel label={t('recitation.repeatAyah')} />
            </Tap>
          </View>
          <View style={styles.foot}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
              style={styles.flex}
            >
              {books.map((id) => (
                <Chip
                  key={id}
                  label={bookOf(id, t).title}
                  selected={id === book}
                  onPress={() => {
                    lastBook = id;
                    setBook(id);
                  }}
                />
              ))}
            </ScrollView>
            <Tap accessibilityRole="button" hitSlop={10} onPress={onMore} style={styles.more}>
              <Text variant="label" tone="brass">
                {t('mushaf.more')}
              </Text>
            </Tap>
          </View>
        </View>
      }
    >
      <GlanceText key={text.key}>
        {text.value === null ? (
          <Text variant="body" tone="ink3">
            {t('study.noTafsir')}
          </Text>
        ) : chosen.rtl ? (
          <Arabic>{text.value}</Arabic>
        ) : (
          <Text style={[styles.english, { color: colors.ink }]}>{text.value}</Text>
        )}
        <Text variant="caption" tone="ink3" style={styles.source}>
          {creditOf(text.book, t)}
        </Text>
      </GlanceText>
    </GlanceSheet>
  );
}

/**
 * An action's label, kept on one line. Android drew «كرر الآية» a few points wider than it measured
 * it and broke it onto a second line, so the label's box takes its measured width and a little more
 * once it is known.
 */
function ActionLabel({ label }: { label: string }) {
  const [width, setWidth] = useState<number | null>(null);
  return (
    <Text
      variant="label"
      tone="brass"
      onTextLayout={(event) => {
        const measured = event.nativeEvent.lines.reduce((sum, line) => sum + line.width, 0);
        const next = Math.ceil(measured) + 6;
        if (width === null || next > width) setWidth(next);
      }}
      style={width === null ? undefined : { minWidth: width, textAlign: 'center' }}
    >
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  footStack: { gap: space.sm },
  listen: { flexDirection: 'row', gap: space.sm },
  actionGap: { width: space.xs },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: radius.button,
  },
  chips: { gap: space.sm },
  more: { minHeight: 40, justifyContent: 'center', paddingHorizontal: space.xs },
  english: { fontFamily: fonts.meaning, fontStyle: 'italic', fontSize: 19, lineHeight: 29 },
  source: { paddingTop: space.sm },
});
