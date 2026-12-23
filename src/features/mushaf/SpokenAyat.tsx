// The Mushaf for a screen reader. A page is one drawing, in which TalkBack finds nothing to read. So
// while it is on, each ayah has an unseen button over its lines, which says the ayah's place and
// then its words, and opens the ayah's card as a tap on its number does. The words are in their
// everyday spelling (Tanzil): the phone's voice does not know the Mushaf's own signs.

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { appLanguage } from '@/i18n';
import { surahName } from '@/quran/names';
import { ayahOfOrdinal, surahOfOrdinal } from '@/quran/reference';
import type { ContentStore } from '@/storage/content/contentStore';

import { ayahBoxes, type Target } from './targets';

/** What is said of an ayah: its place, then its words once they are read. */
export function useSpokenAyah(): (ordinal: number, words: string | undefined) => string {
  const { t } = useTranslation();
  return (ordinal, words) => {
    const place = t('study.title', {
      surah: surahName(surahOfOrdinal(ordinal), appLanguage()),
      ayah: ayahOfOrdinal(ordinal),
    });
    return words ? `${place}. ${words}` : place;
  };
}

export function SpokenAyat({
  store,
  targets,
  width,
  isHidden,
  onAyah,
}: {
  store: ContentStore;
  targets: readonly Target[];
  /** The drawing's width, in which the targets are placed. */
  width: number;
  /** Whether an ayah is hidden to be recited: then only its place is said. */
  isHidden: (ordinal: number) => boolean;
  onAyah: (ordinal: number) => void;
}) {
  const spoken = useSpokenAyah();
  const boxes = ayahBoxes(targets);
  const from = boxes[0]?.ordinal ?? null;
  const to = boxes.at(-1)?.ordinal ?? null;
  const [words, setWords] = useState<ReadonlyMap<number, string>>(new Map());
  useEffect(() => {
    if (from === null || to === null) return;
    let live = true;
    void store.ayat(from, to).then((ayat) => {
      if (live) setWords(new Map(ayat.map((ayah) => [ayah.ordinal, ayah.simple])));
    });
    return () => {
      live = false;
    };
  }, [store, from, to]);
  return (
    // Never merged into the page behind it (collapsable), whose direction Android would sort by.
    <View collapsable={false} pointerEvents="box-none" style={styles.page}>
      {boxes.map(({ ordinal, rect }) => (
        <Pressable
          key={ordinal}
          accessibilityLabel={spoken(ordinal, isHidden(ordinal) ? undefined : words.get(ordinal))}
          onPress={() => onAyah(ordinal)}
          style={[
            styles.ayah,
            {
              top: rect.y,
              start: width - rect.x - rect.width,
              width: rect.width,
              height: rect.height,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Right to left in both languages, so ayat that share a line are read in the Mushaf's order.
  page: { ...StyleSheet.absoluteFill, direction: 'rtl' },
  ayah: { position: 'absolute' },
});
