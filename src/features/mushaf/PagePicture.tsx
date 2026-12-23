// A page of a print drawn at a width, as the Mushaf draws it, for the print cards and the pages
// preview in the Mushaf settings: the page holding a sample ayah, in the reader's look.

import { Canvas, Fill, Picture, type SkPicture } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { MushafInfo } from '@/quran/mushaf/mushafs';
import { ordinalOf } from '@/quran/reference';
import { useContent } from '@/state/contentStore';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

import { renderPage, type Look } from './renderPage';

/** The ayah a sample page opens on: at-Tin 1, a page of short surahs under their headers. */
export const SAMPLE_AYAH = ordinalOf(95, 1);
/** A page's height for its width, near a printed mushaf's. */
export const PAGE_RATIO = 1.5;

export function PagePicture({
  mushaf,
  width,
  look,
}: {
  mushaf: MushafInfo;
  width: number;
  look: Look;
}) {
  const { colors } = useTheme();
  const content = useContent();
  const store = content.status === 'ready' ? content.store : null;
  const height = Math.round(width * PAGE_RATIO);
  const [picture, setPicture] = useState<SkPicture | null>(null);

  useEffect(() => {
    if (!store) return;
    let live = true;
    (async () => {
      const place = await store.placeOf(mushaf.id, SAMPLE_AYAH);
      const { drawn } = await renderPage(
        store,
        mushaf,
        place?.page ?? mushaf.pages,
        width,
        height,
        look,
      );
      if (live) setPicture(drawn.picture);
    })().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [store, mushaf, width, height, look]);

  return (
    // Laid out left to right even in Arabic: a Skia drawing is never mirrored.
    <View style={[styles.page, { width, height, backgroundColor: colors.ground }]}>
      {picture && (
        <Canvas style={{ width, height }}>
          <Fill color={colors.ground} />
          <Picture picture={picture} />
        </Canvas>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { borderRadius: radius.card - space.sm, overflow: 'hidden', direction: 'ltr' },
});
