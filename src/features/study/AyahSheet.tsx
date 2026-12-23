// What holding an ayah opens: a sheet with copy, share and bookmark, then a list where each kind of
// study content is its own entry, saying before it is opened what its source has for this ayah. An
// entry turns the sheet into its own view, with the ayah, the content and its source; back returns
// to the list. Previous and next walk the ayat without leaving the view. In a view the ayah folds
// to two lines, a tap showing it whole; previous and next are two buttons; the way to the Mushaf
// sits in the header (docs/decisions.md#screens).

import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { appLanguage } from '@/i18n';
import { surahName } from '@/quran/names';
import { AYAH_COUNT, ayahOfOrdinal, isOrdinal, surahOfOrdinal } from '@/quran/reference';
import { setBookmark, useBookmarks } from '@/state/bookmarks';
import { useContent } from '@/state/contentStore';
import { openMushafAt } from '@/state/mushafPlace';
import { listenFrom, recitationState } from '@/state/recitation';
import { SheetLines } from '@/ui/Ornament';
import { Arabic } from '@/ui/Arabic';
import { Button } from '@/ui/Button';
import { Chevron } from '@/ui/Chevron';
import { Chip } from '@/ui/Chip';
import { haptic } from '@/ui/haptics';
import { Icon, type IconName } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { relayout } from '@/ui/motion';
import { QuranText } from '@/ui/QuranText';
import { Segmented } from '@/ui/Segmented';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, radius, space } from '@/ui/tokens';
import { useEdgeFade } from '@/ui/EdgeFade';
import { SheetGrabber, useSheetMaxHeight } from '@/ui/SheetFrame';

import { renderShareCards } from './shareCard';
import { ayahWithNumber } from './shareCardLayout';
import { shareImages } from './shareImages';
import { shareText, type ShareChoice } from './shareText';
import { cachedStudy, loadStudy, type Study } from './study';
import { AsbabTopic, SimilarTopic, TadabburTopic, TafsirTopic, TranslationTopic } from './topics';

export type Topic = 'list' | 'tafsir' | 'translation' | 'similar' | 'tadabbur' | 'asbab' | 'share';
const TOPICS: readonly Topic[] = [
  'list',
  'tafsir',
  'translation',
  'similar',
  'tadabbur',
  'asbab',
  'share',
];

export function AyahSheet() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const edge = useEdgeFade(colors.surface);
  const insets = useSafeAreaInsets();
  const sheetMaxHeight = useSheetMaxHeight();
  const params = useLocalSearchParams<{ ordinal: string; topic?: string }>();
  const ordinal = Number(params.ordinal);
  const valid = isOrdinal(ordinal);
  const content = useContent();
  const store = content.status === 'ready' ? content.store : null;
  const [topic, setTopic] = useState<Topic>(
    TOPICS.includes(params.topic as Topic) ? (params.topic as Topic) : 'list',
  );
  const [loaded, setLoaded] = useState<Study | null>(null);
  const study = cachedStudy(ordinal) ?? (loaded?.ordinal === ordinal ? loaded : null);

  useEffect(() => {
    if (!store || !valid || cachedStudy(ordinal)) return;
    let live = true;
    void loadStudy(store, ordinal).then((value) => {
      if (live) setLoaded(value);
    });
    return () => {
      live = false;
    };
  }, [store, ordinal, valid]);

  // Android's back returns from a view to the list before it closes the sheet.
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (topic === 'list') return false;
      setTopic('list');
      return true;
    });
    return () => listener.remove();
  }, [topic]);

  if (!valid) return null;
  const language = appLanguage();
  const reference = t('study.title', {
    surah: surahName(surahOfOrdinal(ordinal), language),
    ayah: ayahOfOrdinal(ordinal),
  });
  // What copy and share write after the ayah: «البقرة، آية ٣».
  const quoted = t('quran.reference', {
    surah: surahName(surahOfOrdinal(ordinal), language),
    ayah: ayahOfOrdinal(ordinal),
  });
  const go = (next: number) => router.setParams({ ordinal: String(next) });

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
        <View style={styles.head}>
          {topic !== 'list' && (
            <Tap
              accessibilityRole="button"
              accessibilityLabel={t('history.back')}
              hitSlop={12}
              onPress={() => setTopic('list')}
            >
              <Chevron color={colors.brass} size={16} reverse />
            </Tap>
          )}
          <View style={styles.flex}>
            <Text variant="sheetTitle">
              {topic === 'list' ? reference : t(`study.tabs.${topic}`)}
            </Text>
            {topic !== 'list' && (
              <Text variant="caption" tone="ink3">
                {reference}
              </Text>
            )}
          </View>
          <Tap
            accessibilityRole="button"
            accessibilityLabel={t('surah.openMushaf')}
            hitSlop={12}
            onPress={() => {
              router.back();
              openMushafAt(ordinal);
            }}
          >
            <Icon name="mushaf" color={colors.brass} size={26} />
          </Tap>
        </View>

        {study && (
          <View style={styles.ayah}>
            <Fold key={`${ordinal}:${topic === 'list'}`} folds={topic !== 'list'}>
              <QuranText
                ayat={[
                  {
                    surah: surahOfOrdinal(ordinal),
                    ayah: ayahOfOrdinal(ordinal),
                    text: study.text,
                  },
                ]}
                showReference={false}
              />
            </Fold>
          </View>
        )}

        {study && topic === 'list' && (
          <TopicList study={study} reference={quoted} onTopic={setTopic} />
        )}
        {study && topic !== 'list' && (
          <View style={styles.body}>
            {topic === 'tafsir' && <TafsirTopic study={study} />}
            {topic === 'translation' && store && <TranslationTopic study={study} store={store} />}
            {topic === 'similar' && <SimilarTopic similar={study.similar} onOpen={go} />}
            {topic === 'tadabbur' && <TadabburTopic fawaid={study.fawaid} />}
            {topic === 'asbab' && <AsbabTopic asbab={study.asbab} />}
            {topic === 'share' && <ShareTopic study={study} reference={quoted} />}
            {topic !== 'share' && (
              <View style={styles.walk}>
                <Button
                  variant="secondary"
                  label={t('study.previous')}
                  disabled={ordinal <= 0}
                  onPress={() => go(ordinal - 1)}
                  style={styles.flex}
                />
                <Button
                  variant="secondary"
                  label={t('study.next')}
                  disabled={ordinal >= AYAH_COUNT - 1}
                  onPress={() => go(ordinal + 1)}
                  style={styles.flex}
                />
              </View>
            )}
          </View>
        )}
      </ScrollView>
      {edge.fade}
    </View>
  );
}

/** Two lines of the ayah show while it folds. */
const FOLDED = 2 * 46;

/**
 * The ayah in a view, folded to two lines with a fade when it is longer; a tap shows it
 * whole, or folds it again. The list shows it whole.
 */
function Fold({ folds, children }: { folds: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [whole, setWhole] = useState(false);
  const [height, setHeight] = useState(0);
  const long = folds && height > FOLDED + 4;
  const folded = long && !whole;
  const body = (
    <Animated.View layout={relayout} style={folded && styles.folded}>
      {/* Folded, the text measures as tall as the fold: the tallest measure is the ayah's. */}
      <View
        onLayout={(event) => {
          const measured = event.nativeEvent.layout.height;
          setHeight((tallest) => Math.max(tallest, measured));
        }}
      >
        {children}
      </View>
      {folded && (
        <View
          pointerEvents="none"
          style={[
            styles.fade,
            {
              backgroundImage: `linear-gradient(180deg, ${colors.surface}00 0%, ${colors.surface} 100%)`,
            },
          ]}
        />
      )}
    </Animated.View>
  );
  if (!long) return body;
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={whole ? t('study.foldAyah') : t('study.wholeAyah')}
      onPress={() => setWhole((shown) => !shown)}
    >
      {body}
    </Tap>
  );
}

function TopicList({
  study,
  reference,
  onTopic,
}: {
  study: Study;
  reference: string;
  onTopic: (topic: Topic) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [copied, setCopied] = useState(false);
  const marked = useBookmarks().some((bookmark) => bookmark.ordinal === study.ordinal);

  const copy = async () => {
    await Clipboard.setStringAsync(shareText('ayah', { text: study.text, reference }, null));
    haptic.success();
    setCopied(true);
  };
  const similar = study.similar?.items.length ?? 0;
  const action = (icon: IconName, label: string, onPress: () => void, filled = false) => (
    <Tap
      feedback="sink"
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.action, { backgroundColor: colors.control, borderColor: colors.hairline }]}
    >
      <Icon name={icon} color={colors.brass} size={22} filled={filled} />
      <Text variant="label" numberOfLines={1} adjustsFontSizeToFit style={styles.actionLabel}>
        {label}
      </Text>
    </Tap>
  );
  // A row whose source has nothing for this ayah stays in its place and says so.
  const row = (topic: Exclude<Topic, 'list' | 'share'>, value: string | null, empty: string) =>
    value === null ? (
      <ListRow key={topic} title={t(`study.tabs.${topic}`)} subtitle={empty} />
    ) : (
      <ListRow
        key={topic}
        title={t(`study.tabs.${topic}`)}
        value={value}
        chevron
        onPress={() => onTopic(topic)}
      />
    );

  return (
    <View style={styles.list}>
      <View style={styles.actions}>
        {/* A recitation starts from an ayah, here. */}
        {action('play', t('recitation.listen'), () => {
          router.back();
          if (!recitationState().reciter) {
            router.push('/settings/recitations');
            return;
          }
          listenFrom(study.ordinal);
        })}
        {action('copy', copied ? t('mushaf.copied') : t('mushaf.copy'), () => void copy())}
        {action('share', t('mushaf.share'), () => onTopic('share'))}
        {action(
          'bookmark',
          marked ? t('mushaf.unmark') : t('mushaf.mark'),
          () => {
            haptic.tick();
            void setBookmark(study.ordinal, !marked);
          },
          marked,
        )}
      </View>
      <Group>
        {row(
          'tafsir',
          study.books.has('muyassar') ? t('study.muyassar') : null,
          t('study.noTafsir'),
        )}
        {row(
          'translation',
          study.books.has('sahih-en') ? t('study.saheeh') : null,
          t('study.noTranslation'),
        )}
        {row(
          'similar',
          similar > 0 ? t('study.count', { count: similar }) : null,
          t('study.noSimilar'),
        )}
        {row(
          'tadabbur',
          study.fawaid.length > 0 ? t('study.count', { count: study.fawaid.length }) : null,
          t('study.noFawaid'),
        )}
        {row('asbab', study.asbab ? t('study.hasAsbab') : null, t('study.noAsbab'))}
      </Group>
    </View>
  );
}

/** The meanings a shared ayah can carry, with who they are from. */
const SHARE_BOOKS = [
  { id: 'muyassar', label: 'study.muyassar', credit: 'study.sourceMuyassar' },
  { id: 'mukhtasar', label: 'study.mukhtasar', credit: 'study.sourceMukhtasar' },
  { id: 'sahih-en', label: 'study.saheeh', credit: 'study.sourceSaheeh' },
  { id: 'mukhtasar-en', label: 'study.mukhtasarEn', credit: 'study.sourceMukhtasar' },
] as const;

/** An ayah shares as text or as picture cards (docs/decisions.md#mushaf). */
type ShareAs = 'text' | 'picture';

function ShareTopic({ study, reference }: { study: Study; reference: string }) {
  const { t } = useTranslation();
  const { colors, ornament, name: look } = useTheme();
  const [as, setAs] = useState<ShareAs>('text');
  /** The picture cards' files, and what they show. */
  const [drawn, setDrawn] = useState<{ key: string; uris: string[] } | null>(null);
  const [previewWidth, setPreviewWidth] = useState(0);
  const [choice, setChoice] = useState<ShareChoice>('ayah');
  const [book, setBook] = useState<(typeof SHARE_BOOKS)[number]['id']>(
    appLanguage() === 'en' ? 'sahih-en' : 'muyassar',
  );
  const [copied, setCopied] = useState(false);
  const chosen = SHARE_BOOKS.find((entry) => entry.id === book)!;
  const meaningText = study.books.get(book);
  const message = shareText(
    choice,
    { text: study.text, reference },
    meaningText ? { text: meaningText, credit: t(chosen.credit) } : null,
  );
  const arabicMeaning = book === 'muyassar' || book === 'mukhtasar';
  const credit = t(chosen.credit);

  // The cards are drawn again whenever what they show changes; until then (and for a drawing a
  // newer one replaced) there are none to show.
  const cardKey = as === 'picture' ? `${choice}|${book}|${look}` : null;
  const cards = drawn !== null && drawn.key === cardKey ? drawn.uris : null;
  useEffect(() => {
    if (cardKey === null) return;
    let current = true;
    const withMeaning = choice !== 'ayah' && meaningText;
    renderShareCards({
      look,
      colors,
      ornament,
      ayahText:
        choice === 'meaning' && meaningText
          ? null
          : ayahWithNumber(study.text, ayahOfOrdinal(study.ordinal)),
      reference,
      meaning: withMeaning ? { text: meaningText, credit, english: !arabicMeaning } : null,
      count: (n, total) => t('study.cardCount', { n, total }),
      brand: t('app.name'),
    })
      .then((uris) => current && setDrawn({ key: cardKey, uris }))
      .catch(() => current && setDrawn({ key: cardKey, uris: [] }));
    return () => {
      current = false;
    };
  }, [
    cardKey,
    choice,
    meaningText,
    credit,
    arabicMeaning,
    look,
    colors,
    ornament,
    study,
    reference,
    t,
  ]);

  return (
    <View style={styles.block}>
      <Segmented<ShareAs>
        value={as}
        onChange={(next) => {
          setCopied(false);
          setAs(next);
        }}
        options={[
          { key: 'text', label: t('study.shareAsText') },
          { key: 'picture', label: t('study.shareAsPicture') },
        ]}
      />
      <Segmented<ShareChoice>
        value={choice}
        onChange={(next) => {
          setCopied(false);
          setChoice(next);
        }}
        options={[
          { key: 'ayah', label: t('study.shareAyah') },
          { key: 'meaning', label: t('study.shareMeaning') },
          { key: 'both', label: t('study.shareBoth') },
        ]}
      />
      {choice !== 'ayah' && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {SHARE_BOOKS.map((entry) => (
            <Chip
              key={entry.id}
              label={t(entry.label)}
              selected={entry.id === book}
              onPress={() => {
                setCopied(false);
                setBook(entry.id);
              }}
            />
          ))}
        </ScrollView>
      )}
      {as === 'picture' ? (
        <View onLayout={(event) => setPreviewWidth(event.nativeEvent.layout.width)}>
          {cards === null || previewWidth === 0 ? (
            <View style={[styles.cardSpace, { width: previewWidth || undefined }]}>
              {cards === null && <ActivityIndicator color={colors.brass} />}
            </View>
          ) : (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
              {cards.map((uri) => (
                <Image
                  key={uri}
                  source={{ uri }}
                  style={[styles.card, { width: previewWidth, borderColor: colors.hairline }]}
                />
              ))}
            </ScrollView>
          )}
        </View>
      ) : (
        <View
          style={[styles.preview, { backgroundColor: colors.sunken, borderColor: colors.hairline }]}
        >
          {choice === 'ayah' || arabicMeaning ? (
            <Arabic>{message}</Arabic>
          ) : (
            <Text variant="body">{message}</Text>
          )}
        </View>
      )}
      <View style={styles.actions}>
        <Tap
          feedback="sink"
          accessibilityRole="button"
          disabled={as === 'picture' && !cards?.length}
          onPress={() => {
            if (as === 'text') void Share.share({ message });
            else if (cards?.length) shareImages(cards);
          }}
          style={[styles.send, { backgroundColor: colors.brass }]}
        >
          <Text variant="action" style={{ color: colors.ground }}>
            {t('mushaf.share')}
          </Text>
        </Tap>
        {as === 'text' && (
          <Tap
            feedback="sink"
            accessibilityRole="button"
            onPress={() => {
              void Clipboard.setStringAsync(message).then(() => {
                haptic.success();
                setCopied(true);
              });
            }}
            style={[styles.send, { borderColor: colors.hairline, borderWidth: 1 }]}
          >
            <Text variant="action">{copied ? t('mushaf.copied') : t('mushaf.copy')}</Text>
          </Tap>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheet: { paddingTop: space.sm, gap: space.lg },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: layout.gutter,
  },
  ayah: { paddingHorizontal: layout.gutter },
  body: { paddingHorizontal: layout.gutter, gap: space.xl },
  list: { gap: space.lg },
  block: { gap: space.md },
  actions: { flexDirection: 'row', gap: space.sm, paddingHorizontal: layout.gutter },
  action: {
    flex: 1,
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.xs,
    paddingVertical: space.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionLabel: { alignSelf: 'stretch', textAlign: 'center' },
  walk: { flexDirection: 'row', gap: space.sm },
  folded: { maxHeight: FOLDED, overflow: 'hidden' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 34 },
  chips: { gap: space.sm },
  preview: { padding: space.md, borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth },
  // A picture card as it is sent: 1080 × 1350.
  card: {
    aspectRatio: 1080 / 1350,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardSpace: { aspectRatio: 1080 / 1350, alignItems: 'center', justifyContent: 'center' },
  send: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: space.md,
    borderRadius: radius.button,
  },
});
