// The crowns' pictures, decoded once and kept. Skia decodes a picture the first time it is drawn,
// on the thread that draws, so every heart opened anew stalled its first frames on a crown's atlas
// (about 3072 by 2048) just as the crown began to grow in. Here each is decoded on the JavaScript
// thread instead, once, and the same image serves every heart; only the style worn is kept, in the
// theme's own atlas (the light theme's has softer shadows).

import { loadData, Skia, type DataSourceParam, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { useTheme } from '@/ui/theme';

import type { FlowerStyle } from './flowerData';
import { FLOWERS } from './flowers';

function decoded(source: DataSourceParam): Promise<SkImage | null> {
  return loadData(source, (data) => {
    const lazy = Skia.Image.MakeImageFromEncoded(data);
    try {
      // Decoded now, into memory, rather than when first drawn.
      return lazy?.makeNonTextureImage() ?? lazy;
    } catch {
      return lazy;
    }
  });
}

let atlas: { readonly key: string; readonly image: Promise<SkImage | null> } | null = null;

function atlasOf(style: FlowerStyle, light: boolean): Promise<SkImage | null> {
  const key = `${style}${light ? '-light' : ''}`;
  if (atlas?.key !== key) {
    const source = light ? FLOWERS[style].lightImage : FLOWERS[style].image;
    atlas = { key, image: decoded(source) };
  }
  return atlas.image;
}

// The small atlases for the crown cards and the welcome: all six of the theme's at once, kept while
// a page that shows them is open (each about 6 MB in memory), so a card's crown grows the moment it
// comes to the middle.
const cards = new Map<string, Promise<SkImage | null>>();

/** The small atlas of the crown `style` for the theme, decoded once (kept until a crown page closes). */
export function cardOf(style: FlowerStyle, light: boolean): Promise<SkImage | null> {
  const key = `${style}${light ? '-light' : ''}`;
  let image = cards.get(key);
  if (!image) {
    image = decoded(light ? FLOWERS[style].cardLight : FLOWERS[style].card);
    cards.set(key, image);
  }
  return image;
}

/**
 * Decodes every crown's small atlas for the theme ahead, until the page that asked unmounts: `first`
 * (the one worn) before the rest, which held it up for about 4 s after a change of theme.
 */
export function usePreloadedCards(first: FlowerStyle | null): void {
  const light = useTheme().scheme === 'light';
  useEffect(() => {
    let live = true;
    void (first ? cardOf(first, light) : Promise.resolve(null)).then(() => {
      if (!live) return;
      for (const style of Object.keys(FLOWERS) as FlowerStyle[]) void cardOf(style, light);
    });
    return () => {
      live = false;
      cards.clear();
    };
    // Only a change of theme starts again; the one worn is read as it is then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [light]);
}

/**
 * The small atlas of the crown `style`, for a card or the welcome, once it is ready. While the other
 * theme's is decoded, the one already shown stays, so a crown does not vanish at a change of theme.
 */
export function useCardImage(style: FlowerStyle | null): SkImage | null {
  const light = useTheme().scheme === 'light';
  const key = style ? `${style}${light ? '-light' : ''}` : null;
  const [loaded, setLoaded] = useState<{
    key: string;
    style: FlowerStyle;
    image: SkImage | null;
  } | null>(null);
  useEffect(() => {
    if (!style || !key) return;
    let live = true;
    void cardOf(style, light).then((image) => {
      if (live) setLoaded({ key, style, image });
    });
    return () => {
      live = false;
    };
  }, [style, light, key]);
  return loaded?.key === key || loaded?.style === style ? (loaded?.image ?? null) : null;
}

/** The atlas of the crown `style` wears, once it is ready; null before then, or for no crown. */
export function useCrownImage(style: FlowerStyle | null): SkImage | null {
  const light = useTheme().scheme === 'light';
  const key = style ? `${style}${light ? '-light' : ''}` : null;
  const [loaded, setLoaded] = useState<{ key: string; image: SkImage | null } | null>(null);
  useEffect(() => {
    if (!style || !key) return;
    let live = true;
    void atlasOf(style, light).then((image) => {
      if (live) setLoaded({ key, image });
    });
    return () => {
      live = false;
    };
  }, [style, light, key]);
  return loaded?.key === key ? loaded.image : null;
}
