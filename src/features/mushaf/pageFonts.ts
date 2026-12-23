// The typefaces a mushaf page is drawn with, loaded into Skia's own font managers
// (the app's native font registration does not reach Skia).
//
// The Hafs and Uthman Taha faces are Metro assets; the 1441 print's page fonts, the IndoPak face,
// the ornaments and the header faces are the app's native assets (plugins/withMushafFonts.js), read
// straight from the package. The 1405 and 1421 prints' page fonts are downloaded when chosen
// (storage/printsDevice) and read from the app's documents. A page font stays loaded only while its
// page is near the one open: each page has its own font manager, let go with it.

import { Skia, type SkTypeface, type SkTypefaceFontProvider } from '@shopify/react-native-skia';
import { File } from 'expo-file-system';
import { Image } from 'react-native';

import { rgbOf, withPalette } from '@/quran/mushaf/fontPalette';
import { isDownloadedPrint, pageFontFile } from '@/storage/printsDevice';
import type { MushafFont } from '@/quran/mushaf/mushafs';
import { TAJWEED_PALETTE, ruleColours } from '@/quran/mushaf/tajweedPalette';

import type { HeaderStyleId } from './headerStyles';

export const HAFS_FAMILY = 'MushafHafs';
/** KFGQPC Uthman Taha Naskh: plain naskh digits, for the numbers in a surah header. */
export const NASKH_FAMILY = 'MushafNaskh';
const INDOPAK_FAMILY = 'MushafIndoPak';

/** In a print's ornament font: the empty surah frame, and the basmala. */
export const FRAME = String.fromCharCode(0xfc20);
export const BASMALA = String.fromCharCode(0xfc21);

type PageFont = Exclude<MushafFont, 'hafs' | 'indopak'>;

/** Where each print's page fonts sit among the shipped fonts. */
const PAGE_FOLDERS: Record<PageFont, string> = { 'qcf-v1': 'v1', 'qcf-v2': 'v2', 'qcf-v4': 'v4' };

/** A font shipped with the app, by its path under mushaf/fonts/ (scripts/content/mushaf_fonts.py). */
function shippedBytes(path: string): Promise<Uint8Array> {
  return new File(`asset:///mushaf/fonts/${path}`).bytes();
}

/**
 * Page fonts kept loaded: the open page, the pages either side that the pager
 * keeps drawn, and a few behind for a reader who turns back.
 */
const PAGE_FACES = 9;

/** A font manager, and the family in it that draws the text. */
export interface Faces {
  readonly fonts: SkTypefaceFontProvider;
  readonly family: string;
}

export async function loadTypeface(uri: string): Promise<SkTypeface> {
  const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(await Skia.Data.fromURI(uri));
  if (!typeface) throw new Error(`Not a font Skia can read: ${uri}`);
  return typeface;
}

function typefaceOf(bytes: Uint8Array, name: string): SkTypeface {
  const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(bytes));
  if (!typeface) throw new Error(`Not a font Skia can read: ${name}`);
  return typeface;
}

/** `make()`'s promise, kept under `key` unless it fails. */
function once<T>(map: Map<string, Promise<T>>, key: string, make: () => Promise<T>): Promise<T> {
  let value = map.get(key);
  if (!value) {
    const made = make();
    map.set(key, made);
    made.catch(() => {
      if (map.get(key) === made) map.delete(key);
    });
    value = made;
  }
  return value;
}

/** Faces kept while the app runs: the app's own, IndoPak, the ornaments and headers. */
const kept = new Map<string, Promise<SkTypeface>>();

function bundled(family: string, source: number): Promise<SkTypeface> {
  return once(kept, family, async () => {
    const asset = Image.resolveAssetSource(source);
    if (!asset) throw new Error(`Missing the font asset for ${family}`);
    return loadTypeface(asset.uri);
  });
}

function shipped(name: string, path: string): Promise<SkTypeface> {
  return once(kept, name, async () => typefaceOf(await shippedBytes(path), name));
}

const hafs = () =>
  bundled(HAFS_FAMILY, require('../../../assets/fonts/kfgqpc/kfgqpc-hafs-v18.ttf'));
const naskh = () =>
  bundled(NASKH_FAMILY, require('../../../assets/fonts/kfgqpc/uthman-taha-naskh-regular.otf'));

/** A font manager with the header numbers' face and `family`. */
async function managerWith(family: string, typeface: SkTypeface): Promise<SkTypefaceFontProvider> {
  const fonts = Skia.TypefaceFontProvider.Make();
  fonts.registerFont(await naskh(), NASKH_FAMILY);
  fonts.registerFont(typeface, family);
  return fonts;
}

const textManagers = new Map<string, Promise<Faces>>();

/**
 * A colour font's palette with the scheme's rule colours written in: a tajweed palette takes
 * them, a plain one draws its rules in ink. `entries` maps the font's palette entries to the
 * 1441 print's (the IndoPak face has its own three).
 */
function coloured(bytes: Uint8Array, colours: FontColours, entries?: Record<number, number>) {
  const scheme =
    colours.palette === TAJWEED_PALETTE.light
      ? 'light'
      : colours.palette === TAJWEED_PALETTE.dark
        ? 'dark'
        : null;
  return withPalette(
    bytes,
    colours.palette,
    rgbOf(colours.ink),
    scheme ? ruleColours(scheme, entries) : {},
  );
}

/** The IndoPak face's palette: its ikhfa nasal letters (ghunnah) and its obligatory madd. */
const INDOPAK_ENTRIES = { 1: 6, 2: 9 };

/** The faces for the text fonts, which draw every page: the Hafs typeface or IndoPak. */
export function textFaces(
  font: 'hafs' | 'indopak',
  colours: FontColours | null = null,
): Promise<Faces> {
  const coloredIndopak = font === 'indopak' && colours !== null;
  const key = coloredIndopak ? `${font}-${colours.palette}-${colours.ink}` : font;
  return once(textManagers, key, async () => {
    const family = font === 'hafs' ? HAFS_FAMILY : `${INDOPAK_FAMILY}-${key}`;
    const typeface = coloredIndopak
      ? typefaceOf(
          coloured(await shippedBytes('indopak-tajweed.ttf'), colours, INDOPAK_ENTRIES),
          family,
        )
      : font === 'hafs'
        ? await hafs()
        : await shipped('indopak', 'indopak.ttf');
    return { fonts: await managerWith(family, typeface), family };
  });
}

/** The most recently used page fonts, oldest first. */
const pageManagers = new Map<string, Promise<Faces>>();

function recent(key: string, make: () => Promise<Faces>): Promise<Faces> {
  const hit = pageManagers.get(key);
  if (hit) {
    pageManagers.delete(key);
    pageManagers.set(key, hit);
    return hit;
  }
  const made = once(pageManagers, key, make);
  for (const oldest of pageManagers.keys()) {
    if (pageManagers.size <= PAGE_FACES) break;
    pageManagers.delete(oldest);
  }
  return made;
}

/** How the 1441 print's colour fonts are drawn: which palette, and the text's ink. */
export interface FontColours {
  readonly palette: number;
  readonly ink: string;
}

/**
 * The faces that draw one page of a mushaf. The 1441 print's fonts carry their
 * own colours, so they take `colours`: plain or tajweed, and the ink.
 */
export function pageFaces(
  font: MushafFont,
  page: number,
  colours: FontColours | null,
): Promise<Faces> {
  if (font === 'hafs' || font === 'indopak') return textFaces(font, colours);
  if (font === 'qcf-v4' && !colours) {
    return Promise.reject(new Error('The 1441 print needs its colours'));
  }
  const family =
    font === 'qcf-v4' && colours
      ? `Mushaf-${font}-${page}-${colours.palette}-${colours.ink}`
      : `Mushaf-${font}-${page}`;
  return recent(family, async () => {
    // The 1441 print ships in the app; the others are downloaded (storage/printsDevice).
    let bytes = isDownloadedPrint(font)
      ? await pageFontFile(font, page).bytes()
      : await shippedBytes(`${PAGE_FOLDERS[font]}/p${page}.ttf`);
    if (font === 'qcf-v4' && colours) bytes = coloured(bytes, colours);
    return { fonts: await managerWith(family, typefaceOf(bytes, family)), family };
  });
}

/** The typeface holding the surah frame and the basmala for a mushaf. */
export function ornaments(font: MushafFont): Promise<SkTypeface> {
  const print = font === 'qcf-v1' ? 'v1' : 'v2';
  return shipped(`ornaments-${print}`, `ornaments-${print}.ttf`);
}

/** The face of a surah header style. */
export function headerFace(style: HeaderStyleId): Promise<SkTypeface> {
  return shipped(`header-${style}`, `header-${style}.ttf`);
}
