// دليل المصحف (docs/decisions.md#screens): a page with two views. «ألوان التجويد»: what each
// tajweed colour stands for, drawn from the same table the pages are coloured with
// (quran/mushaf/tajweed.ts), so the guide cannot drift from the page; rules sharing a colour are
// one row. «علامات المصحف»: the stop marks and the other signs of the Madinah Mushaf. Each row
// shows its example in the Hafs text and explains it in quotes, word for word, from
// content/mushafGuide.ts. The 1441 print colours from its own fonts and has no named key yet.

import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text as NativeText, StyleSheet, View } from 'react-native';

import {
  COLOUR_NOTES,
  GUIDE_CREDITS,
  MARK_SECTIONS,
  type GuideExample,
  type GuideNote,
  type MarkKey,
  type MarkSection,
} from '@/content/mushafGuide';
import { appLanguage, appNumberStyle } from '@/i18n';
import { formatNumber, localizeDigits } from '@/i18n/format';
import {
  TAFKHIM_ENTRY,
  shownSpans,
  tajweedColor,
  type TajweedRule,
  type TajweedSpan,
} from '@/quran/mushaf/tajweed';
import { glyphTajweedColor } from '@/quran/mushaf/tajweedPalette';
import { surahName } from '@/quran/names';
import { ordinalOf } from '@/quran/reference';
import { useContent } from '@/state/contentStore';

import { colourParts } from './colourParts';
import { Arabic, arabicAlign } from '@/ui/Arabic';
import { Header } from '@/ui/Header';
import { Group } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

/**
 * One row per colour of the one scheme every print shares (quran/mushaf/tajweed.ts); the first rule
 * gives the colour. Green stands for every nasal letter and grey for every silent one, so their
 * rows quote each rule they stand for. Tafkhim has no rule in the annotations: the 1441 print alone
 * colours it.
 */
const GROUPS = [
  { key: 'maddNecessary', rules: ['madda_necessary'] },
  {
    key: 'maddObligatory',
    rules: ['madda_obligatory', 'madda_obligatory_mottasel', 'madda_obligatory_monfasel'],
  },
  { key: 'maddPermissible', rules: ['madda_permissible'] },
  { key: 'maddNormal', rules: ['madda_normal'] },
  {
    key: 'ghunnah',
    rules: ['ghunnah', 'ikhafa', 'ikhafa_shafawi', 'iqlab', 'idgham_ghunnah', 'idgham_shafawi'],
  },
  { key: 'qalqalah', rules: ['qalaqah'] },
  { key: 'tafkhim', rules: [] },
  {
    key: 'silent',
    rules: [
      'ham_wasl',
      'laam_shamsiyah',
      'slnt',
      'idgham_wo_ghunnah',
      'idgham_mutajanisayn',
      'idgham_mutaqaribayn',
    ],
  },
] as const satisfies readonly { key: string; rules: readonly TajweedRule[] }[];

type GuideView = 'colours' | 'marks';

/** A word as the Hafs text spells it, with the tajweed rules on it. */
interface ExampleWord {
  readonly text: string;
  readonly spans: readonly TajweedSpan[];
}

const exampleId = (example: GuideExample) =>
  'glyph' in example ? example.glyph : `${example.surah}:${example.ayah}:${example.words.join()}`;

/** Every example's words, loaded once for the page. */
function useExampleWords(): ReadonlyMap<string, readonly ExampleWord[]> {
  const content = useContent();
  const store = content.status === 'ready' ? content.store : null;
  const [loaded, setLoaded] = useState<ReadonlyMap<string, readonly ExampleWord[]>>(new Map());
  useEffect(() => {
    if (!store) return;
    let live = true;
    const examples = [
      ...COLOUR_NOTES.flatMap((entry) => entry.examples),
      ...MARK_SECTIONS.flatMap((section) => section.items.flatMap((entry) => entry.examples)),
    ];
    void (async () => {
      const result = new Map<string, readonly ExampleWord[]>();
      for (const example of examples) {
        if ('glyph' in example) continue;
        const ordinal = ordinalOf(example.surah, example.ayah);
        const [words, tajweed] = await Promise.all([
          store.words(ordinal),
          store.tajweed('hafs', ordinal, ordinal),
        ]);
        result.set(
          exampleId(example),
          example.words.map((position) => ({
            text: words.find((word) => word.position === position)?.hafs ?? '',
            spans: tajweed.find((word) => word.position === position)?.spans ?? [],
          })),
        );
      }
      if (live) setLoaded(result);
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [store]);
  return loaded;
}

export function MushafGuide() {
  const { t } = useTranslation();
  const { view: opened } = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<GuideView>(opened === 'marks' ? 'marks' : 'colours');
  const words = useExampleWords();
  const header = (
    <>
      <Header title={t('guide.title')} backLabel={t('history.back')} />
      <View style={styles.views}>
        <Segmented<GuideView>
          value={view}
          onChange={setView}
          options={[
            { key: 'colours', label: t('guide.colours') },
            { key: 'marks', label: t('guide.marks') },
          ]}
        />
      </View>
    </>
  );
  return (
    <Screen header={header} scrollKey={view}>
      {view === 'colours' ? <Colours words={words} /> : <Marks words={words} />}
      <Text variant="caption" tone="ink3" style={styles.padded}>
        {localizeDigits(GUIDE_CREDITS[view][appLanguage()], appNumberStyle())}
      </Text>
    </Screen>
  );
}

function Colours({ words }: { words: ReadonlyMap<string, readonly ExampleWord[]> }) {
  const { t } = useTranslation();
  const { scheme } = useTheme();
  return (
    <Group>
      {GROUPS.map((group) => {
        const first = group.rules[0];
        const color = first
          ? tajweedColor(first, scheme)
          : glyphTajweedColor(TAFKHIM_ENTRY, scheme)!;
        const entry = COLOUR_NOTES.find((candidate) => candidate.key === group.key);
        return (
          <Entry
            key={group.key}
            title={t(`guide.groups.${group.key}`)}
            lead={<View style={[styles.dot, { backgroundColor: color }]} />}
            examples={entry?.examples ?? []}
            notes={entry?.notes ?? []}
            words={words}
            coloured={{ rules: group.rules, color }}
          />
        );
      })}
    </Group>
  );
}

function Marks({ words }: { words: ReadonlyMap<string, readonly ExampleWord[]> }) {
  const { t } = useTranslation();
  return (
    <>
      {MARK_SECTIONS.map((section) => (
        <View key={section.key} style={styles.section}>
          <Group label={t(`guide.sections.${section.key as MarkSection}`)}>
            {[
              ...section.notes.map((note, index) => (
                <View key={`note${index}`} style={styles.entry}>
                  <Note note={note} />
                </View>
              )),
              ...section.items.map((entry) => (
                <Entry
                  key={entry.key}
                  title={t(`guide.names.${entry.key as MarkKey}`)}
                  examples={entry.examples}
                  notes={entry.notes}
                  words={words}
                />
              )),
            ]}
          </Group>
        </View>
      ))}
    </>
  );
}

/** A colour or a mark: its name, its example in the Hafs text, and its explanation. */
function Entry({
  title,
  lead,
  examples,
  notes,
  words,
  coloured,
}: {
  title: string;
  lead?: React.ReactNode;
  examples: readonly GuideExample[];
  notes: readonly GuideNote[];
  words: ReadonlyMap<string, readonly ExampleWord[]>;
  coloured?: { rules: readonly TajweedRule[]; color: string };
}) {
  return (
    <View style={styles.entry}>
      <View style={styles.head}>
        {lead}
        <Text variant="row" style={styles.flex}>
          {title}
        </Text>
      </View>
      {examples.map((example) => (
        <Example
          key={exampleId(example)}
          example={example}
          words={words.get(exampleId(example))}
          coloured={coloured}
        />
      ))}
      {notes.map((note, index) => (
        <Note key={index} note={note} />
      ))}
    </View>
  );
}

/** A quoted explanation; a Tafsir Center note names the ayah it was written on. */
function Note({ note }: { note: GuideNote }) {
  const { t } = useTranslation();
  return (
    <View style={styles.note}>
      <Arabic>{note.text}</Arabic>
      {'surah' in note && (
        <Text variant="caption" tone="ink3" style={arabicAlign()}>
          {t('quran.reference', { surah: surahName(note.surah, appLanguage()), ayah: note.ayah })}
        </Text>
      )}
    </View>
  );
}

/**
 * An example in the Hafs text. In the colours view its rule's letters take the rule's colour;
 * an ayah's last word is followed by its number, drawn by the font as the ayah's end.
 */
function Example({
  example,
  words,
  coloured,
}: {
  example: GuideExample;
  words: readonly ExampleWord[] | undefined;
  coloured?: { rules: readonly TajweedRule[]; color: string };
}) {
  if ('glyph' in example) {
    return (
      <Text variant="ayahBody" style={styles.glyph}>
        {example.glyph}
      </Text>
    );
  }
  if (!words) return <View style={styles.placeholder} />;
  // The row's rule on the letters the page colours; or the letter a quote names.
  const spansOf = (word: ExampleWord) => {
    if (!coloured) return [];
    if (example.mark) return example.mark;
    return shownSpans(word.spans, word.text, 'hafs').filter(([, , rule]) =>
      coloured.rules.includes(rule),
    );
  };
  const parts = words.flatMap((word, index) => [
    ...(index > 0 ? [{ text: ' ', coloured: false }] : []),
    ...colourParts(word.text, spansOf(word)),
  ]);
  const end = example.end
    ? ` ${formatNumber(example.ayah, { language: 'ar', numerals: 'arab' })}`
    : '';
  return (
    <Text
      variant="ayahBody"
      style={styles.example}
      accessibilityLabel={words.map((word) => word.text).join(' ')}
    >
      {parts.map((part, index) =>
        part.coloured && coloured ? (
          // Colour alone, so the word keeps one font.
          <NativeText key={index} style={{ color: coloured.color }}>
            {part.text}
          </NativeText>
        ) : (
          part.text
        ),
      )}
      {end}
    </Text>
  );
}

const styles = StyleSheet.create({
  views: { paddingHorizontal: layout.gutter, paddingBottom: space.md },
  padded: { paddingHorizontal: layout.gutter, paddingTop: space.lg },
  section: { paddingBottom: space.md },
  entry: { gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  note: { gap: 2 },
  dot: { width: 18, height: 18, borderRadius: 9 },
  example: { fontSize: 26, lineHeight: 48, textAlign: 'center' },
  // A sign alone: the font draws it at a letter's size, too small to read by itself.
  glyph: { fontSize: 44, lineHeight: 64, textAlign: 'center' },
  placeholder: { height: 48 },
  flex: { flex: 1 },
});
