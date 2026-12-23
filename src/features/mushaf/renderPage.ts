// A page of a mushaf drawn from the content database, or its ayat as continuous
// text: the one path everything that shows a page draws through. Tajweed
// uses sourced text rules or the 1441 print's embedded colour layers. The 1405
// and 1421 page fonts retain their exact lettering, without guessed colour cuts.

import { Skia, type SkPicture } from '@shopify/react-native-skia';

import { getMushaf, type MushafInfo } from '@/quran/mushaf/mushafs';
import { shownSpans, tafkhimSpans, tajweedColor, type TajweedSpan } from '@/quran/mushaf/tajweed';
import { PLAIN_PALETTE, TAJWEED_PALETTE } from '@/quran/mushaf/tajweedPalette';
import type { PlacedUnit } from '@/quran/mushaf/units';
import { surahSpan } from '@/quran/ranges';
import { ayahOfOrdinal, getSurah, surahOfOrdinal } from '@/quran/reference';
import type { ContentStore, PageLine } from '@/storage/content/contentStore';
import type { TextScript } from '@/storage/preferences';

import {
  drawHeader,
  fullLineOf,
  pagePainter,
  type Basmala,
  type DrawnPage,
  type HeaderInput,
  type PageFaces,
  type Tajweed,
} from './drawPage';
import { drawText, lineStarts, textBlocks, type DrawnText, type TextBlock } from './drawText';
import { linesOfPage, partUnits } from './flowLayout';
import { MEDALLION_LABELS, nameGlyphs, printHeaderGlyph, type HeaderStyleId } from './headerStyles';
import { NASKH_FAMILY, headerFace, ornaments, pageFaces, textFaces } from './pageFonts';
import { textGlyphLayers } from './glyphLayers';

/** How a page looks: the theme's colours, tajweed, and the surah headers' style. */
export interface Look {
  readonly scheme: 'light' | 'dark';
  readonly ink: string;
  readonly accent: string;
  readonly tajweed: boolean;
  /** The Mushaf draws the outlined name. */
  readonly header: HeaderStyleId;
}

/** A page of full lines in every mushaf, to size the text by. */
const FULL_PAGE = 3;
/** Each text script's own layout, whose words the text views borrow. */
const TEXT_MUSHAF: Readonly<Record<TextScript, number>> = { hafs: 5, indopak: 6 };
/** The 1441 print, whose opening page font draws the basmala in colour. */
const V4_MUSHAF = 19;

interface Words {
  readonly faces: PageFaces;
  readonly tajweed: Tajweed | null;
}

const keyOfUnit = (unit: { ordinal: number; position: number }) =>
  `${unit.ordinal}:${unit.position}`;

function ordinalRange(units: readonly PlacedUnit[]): [number, number] | null {
  if (units.length === 0) return null;
  let first = Infinity;
  let last = -Infinity;
  for (const unit of units) {
    first = Math.min(first, unit.ordinal);
    last = Math.max(last, unit.ordinal);
  }
  return [first, last];
}

/** Tajweed spans for the words of a text font, between two ayat. */
/** A unit of marks alone: an IndoPak stop mark, written after its word. */
const MARKS_ONLY = /^[ؐ-ًؚ-ٰٟۖ-ۭ]+$/;

async function spansOf(
  store: ContentStore,
  font: 'hafs' | 'indopak',
  units: readonly PlacedUnit[],
  scheme: Look['scheme'],
): Promise<Tajweed | null> {
  const range = ordinalRange(units);
  if (!range) return null;
  const rows = await store.tajweed(font, range[0], range[1]);
  const stored = new Map(rows.map((row) => [keyOfUnit(row), row.spans]));
  // Each rule on the letter the 1441 print colours, and the heavy letters it colours, so every
  // print reads in one scheme. A word is stopped on before its ayah's end or a stop mark (the
  // IndoPak text writes stop marks as their own units).
  const byWord = new Map<string, TajweedSpan[]>();
  units.forEach((unit, index) => {
    if (unit.end || MARKS_ONLY.test(unit.text)) return;
    const previous = units[index - 1];
    const next = units[index + 1];
    const spans = stored.get(keyOfUnit(unit)) ?? [];
    // shortcut: the first word of a page reads without the word before it (on the page before).
    const place = {
      before: previous && !previous.end && previous.ordinal === unit.ordinal ? previous.text : '',
      stop: next !== undefined && (next.end || MARKS_ONLY.test(next.text)),
    };
    byWord.set(keyOfUnit(unit), [
      ...shownSpans(spans, unit.text, font),
      ...tafkhimSpans(unit.text, spans, font, place),
    ]);
  });
  return {
    layers: textGlyphLayers(font),
    spans: (ordinal, position) => byWord.get(keyOfUnit({ ordinal, position })),
    color: (rule) => tajweedColor(rule, scheme),
  };
}

async function wordsOf(
  store: ContentStore,
  mushaf: MushafInfo,
  page: number,
  lines: readonly PageLine[],
  look: Look,
): Promise<Words> {
  const packed = mushaf.font.startsWith('qcf');
  const colours =
    mushaf.font === 'qcf-v4' || (mushaf.font === 'indopak' && look.tajweed)
      ? { palette: (look.tajweed ? TAJWEED_PALETTE : PLAIN_PALETTE)[look.scheme], ink: look.ink }
      : null;
  const faces = await pageFaces(mushaf.font, page, colours);
  const plain: Words = { faces: { ...faces, packed }, tajweed: null };
  if (!look.tajweed || mushaf.font === 'qcf-v4') return plain;
  const units = lines.flatMap((line) => line.units);
  if (mushaf.font === 'hafs' || mushaf.font === 'indopak') {
    return { ...plain, tajweed: await spansOf(store, mushaf.font, units, look.scheme) };
  }
  return plain;
}

const fullLines = new Map<number, Promise<number>>();

/** The width of a full line of a mushaf, as drawn, measured once on one of its full pages. */
function fullLine(store: ContentStore, mushaf: MushafInfo, look: Look): Promise<number> {
  let width = fullLines.get(mushaf.id);
  if (!width) {
    const measured = (async () => {
      const lines = await store.page(mushaf.id, FULL_PAGE);
      const { faces } = await wordsOf(store, mushaf, FULL_PAGE, lines, { ...look, tajweed: false });
      return fullLineOf(faces, lines);
    })();
    fullLines.set(mushaf.id, measured);
    measured.catch(() => fullLines.delete(mushaf.id));
    width = measured;
  }
  return width;
}

async function headerOf(style: HeaderStyleId): Promise<HeaderInput> {
  const typeface = await headerFace(style);
  if (style === 'print') return { kind: 'print', typeface, glyph: printHeaderGlyph };
  return {
    kind: 'name',
    typeface,
    glyphs: (surah) => nameGlyphs(style, surah),
    numbers: {
      family: NASKH_FAMILY,
      ayat: (surah) => getSurah(surah).ayahCount,
      labels: MEDALLION_LABELS,
    },
  };
}

/** al-Fatihah's first ayah on a mushaf's opening page, its number last. */
async function openingAyah(store: ContentStore, mushaf: number): Promise<PlacedUnit[]> {
  const lines = await store.page(mushaf, 1);
  return lines.flatMap((line) => line.units).filter((unit) => unit.ordinal === 0);
}

/**
 * The basmala over each surah, coloured as the page is: al-Fatihah's first ayah in the words the
 * page is drawn in. A text font's words take their rules as the ayah reads, stopped on at its end;
 * the 1441 print's take the colours its opening page's font gives them. The 1405 and 1421 prints
 * keep their own basmala glyph.
 */
async function basmalaOf(
  store: ContentStore,
  font: MushafInfo['font'],
  look: Look,
  faces: PageFaces,
): Promise<Basmala | null> {
  if (font === 'qcf-v1' || font === 'qcf-v2') return null;
  if (font === 'qcf-v4') {
    const [units, opening] = await Promise.all([
      openingAyah(store, V4_MUSHAF),
      pageFaces('qcf-v4', 1, {
        palette: (look.tajweed ? TAJWEED_PALETTE : PLAIN_PALETTE)[look.scheme],
        ink: look.ink,
      }),
    ]);
    return { ...opening, packed: true, units: units.filter((unit) => !unit.end), tajweed: null };
  }
  const units = await openingAyah(store, TEXT_MUSHAF[font]);
  return {
    ...faces,
    packed: false,
    units: units.filter((unit) => !unit.end),
    tajweed: look.tajweed ? await spansOf(store, font, units, look.scheme) : null,
  };
}

export interface RenderedPage {
  readonly drawn: DrawnPage;
  /** The page again with some words left out (hidden to recite them), laid out as `drawn`. */
  readonly repaint: (hidden: (unit: PlacedUnit) => boolean) => SkPicture;
  /** Time spent loading the page and its fonts, and drawing it, in ms. */
  readonly fontMs: number;
  readonly drawMs: number;
}

/** One page of a mushaf, drawn to fill `width` × `height`. */
export async function renderPage(
  store: ContentStore,
  mushaf: MushafInfo,
  page: number,
  width: number,
  height: number,
  look: Look,
): Promise<RenderedPage> {
  const started = Date.now();
  const lines = await store.page(mushaf.id, page);
  const [words, full, frame, header] = await Promise.all([
    wordsOf(store, mushaf, page, lines, look),
    fullLine(store, mushaf, look),
    ornaments(mushaf.font),
    headerOf(look.header),
  ]);
  const basmala = lines.some((line) => line.kind === 'basmala')
    ? await basmalaOf(store, mushaf.font, look, words.faces)
    : null;
  const loaded = Date.now();
  const { page: drawn, paint: repaint } = pagePainter({
    ...words.faces,
    lines,
    rows: mushaf.lines,
    width,
    height,
    fullLine: full,
    ornaments: frame,
    header,
    basmala,
    tajweed: words.tajweed,
    ink: look.ink,
    accent: look.accent,
  });
  return { drawn, repaint, fontMs: loaded - started, drawMs: Date.now() - loaded };
}

/** The words of ayat `first` to `last` (ordinals) as a text script writes them, in order. */
async function scriptUnits(
  store: ContentStore,
  script: TextScript,
  first: number,
  last: number,
): Promise<PlacedUnit[]> {
  const source = TEXT_MUSHAF[script];
  const from = (await store.placeOf(source, first))?.page ?? 1;
  const to = (await store.placeOf(source, last))?.page ?? from;
  const units: PlacedUnit[] = [];
  // The last ayah may run on to the page after the one it starts on.
  for (let page = from; page <= Math.min(to + 1, getMushaf(source).pages); page += 1) {
    for (const line of await store.page(source, page)) {
      units.push(...line.units.filter((unit) => unit.ordinal >= first && unit.ordinal <= last));
    }
  }
  return units;
}

export interface RenderedText extends DrawnText {
  /** The text again with some words left out (hidden to recite them), laid out the same. */
  readonly repaint?: (hidden: (unit: PlacedUnit) => boolean) => SkPicture;
}

/** A surah set as one paragraph: its units, where each line begins, and each ayah's page. */
interface SurahFlow {
  readonly units: readonly PlacedUnit[];
  readonly starts: readonly number[];
  readonly pages: ReadonlyMap<number, number>;
}

/** The surahs set most recently (Al-Baqarah takes a moment), kept while the reader moves on. */
const flows = new Map<string, Promise<SurahFlow>>();
const KEPT_FLOWS = 6;

function surahFlow(
  store: ContentStore,
  mushaf: MushafInfo,
  script: TextScript,
  surah: number,
  width: number,
  size: number,
  look: Look,
): Promise<SurahFlow> {
  const key = [mushaf.id, script, surah, width, size, look.tajweed ? 'tajweed' : ''].join(':');
  let flow = flows.get(key);
  if (!flow) {
    flow = (async () => {
      const span = surahSpan(surah);
      const units = await scriptUnits(store, script, span.from, span.to);
      const input = await textInput(store, script, [], look);
      const starts = lineStarts({ ...input, tajweed: null, width, size }, units);
      const pages = await store.pagesOf(mushaf.id, [...new Set(units.map((unit) => unit.ordinal))]);
      return { units, starts, pages };
    })();
    flow.catch(() => flows.delete(key));
    flows.set(key, flow);
    for (const oldest of flows.keys()) {
      if (flows.size <= KEPT_FLOWS) break;
      flows.delete(oldest);
    }
  }
  return flow;
}

/**
 * One part of the continuous text in `script`, for a page of the mushaf: its run of each surah's
 * lines, every surah set as one paragraph, so the parts of the pages meet line to line, with no gap
 * and no short line where a page ended. A line goes to the page its first word's ayah begins on.
 * Wrapped to `width` at `size` points, with each surah's header and basmala.
 */
export async function renderText(
  store: ContentStore,
  mushaf: MushafInfo,
  page: number,
  width: number,
  size: number,
  look: Look,
  script: TextScript,
): Promise<RenderedText> {
  const lines = await store.page(mushaf.id, page);
  const begun = lines
    .flatMap((line) => line.units)
    .filter((unit) => unit.position === 1)
    .map((unit) => unit.ordinal);
  const blocks: TextBlock[] = [];
  const units: PlacedUnit[] = [];
  for (const surah of [...new Set(begun.map(surahOfOrdinal))]) {
    const flow = await surahFlow(store, mushaf, script, surah, width, size, look);
    const mine = linesOfPage(flow.starts, flow.units, (ordinal) => flow.pages.get(ordinal), page);
    if (!mine) continue;
    const part = partUnits(flow.starts, flow.units.length, mine.first, mine.last);
    if (mine.first === 0) {
      blocks.push({ kind: 'surah', surah });
      if (surah !== 1 && surah !== 9) blocks.push({ kind: 'basmala' });
    }
    const set = flow.units.slice(part.from, part.through);
    blocks.push({ kind: 'ayat', units: set, keep: part.keep });
    units.push(...set);
  }
  const input = await textInput(store, script, units, look);
  return {
    ...drawText({ ...input, blocks, width, size }),
    repaint: (hidden) => drawText({ ...input, blocks, width, size, hidden }).picture,
  };
}

/** Ayat `first` to `last` (ordinals) as continuous text in `script`, as `renderText` draws them. */
export async function renderAyat(
  store: ContentStore,
  script: TextScript,
  first: number,
  last: number,
  width: number,
  size: number,
  look: Look,
): Promise<RenderedText> {
  return drawAyat(store, script, await scriptUnits(store, script, first, last), width, size, look);
}

/**
 * Each of ayat `first` to `last` (ordinals) as its own picture in `script`, the first ayah of a
 * surah under its header and basmala: the translation view's ayat, each followed by its meaning.
 */
export async function renderEachAyah(
  store: ContentStore,
  script: TextScript,
  first: number,
  last: number,
  width: number,
  size: number,
  look: Look,
): Promise<{ ordinal: number; drawn: RenderedText }[]> {
  const units = await scriptUnits(store, script, first, last);
  const input = await textInput(store, script, units, look);
  const ordinals = [...new Set(units.map((unit) => unit.ordinal))];
  return ordinals.map((ordinal) => {
    const ayah = units.filter((unit) => unit.ordinal === ordinal);
    return { ordinal, drawn: drawText({ ...input, blocks: blocksOf(ayah), width, size }) };
  });
}

const blocksOf = (units: readonly PlacedUnit[]) =>
  textBlocks(units, surahOfOrdinal, (ordinal) => ayahOfOrdinal(ordinal) === 1);

async function drawAyat(
  store: ContentStore,
  script: TextScript,
  units: PlacedUnit[],
  width: number,
  size: number,
  look: Look,
): Promise<RenderedText> {
  const input = await textInput(store, script, units, look);
  const blocks = blocksOf(units);
  return {
    ...drawText({ ...input, blocks, width, size }),
    repaint: (hidden) => drawText({ ...input, blocks, width, size, hidden }).picture,
  };
}

/** What the text views draw ayat with: the script's faces, ornaments, header and colours. */
async function textInput(
  store: ContentStore,
  script: TextScript,
  units: readonly PlacedUnit[],
  look: Look,
) {
  const [faces, frame, header, tajweed] = await Promise.all([
    textFaces(
      script,
      look.tajweed ? { palette: TAJWEED_PALETTE[look.scheme], ink: look.ink } : null,
    ),
    ornaments(script),
    headerOf(look.header),
    look.tajweed ? spansOf(store, script, units, look.scheme) : null,
  ]);
  const basmala = blocksOf(units).some((block) => block.kind === 'basmala')
    ? await basmalaOf(store, script, look, { ...faces, packed: false })
    : null;
  return {
    ...faces,
    ornaments: frame,
    header,
    basmala,
    ink: look.ink,
    accent: look.accent,
    tajweed,
  };
}

/** A surah header's height for its width: the print's frame, with a little room round it. */
const HEADER_ASPECT = 0.17;

/**
 * A surah's header as the Mushaf draws it, alone: the print's frame in the accent with the name
 * inside (docs/decisions.md#screens: «about the surah» names the surah in the Mushaf's own frame).
 */
export async function renderSurahHeader(
  surah: number,
  width: number,
  look: Look,
): Promise<{ picture: SkPicture; height: number }> {
  const [faces, frame, header] = await Promise.all([
    textFaces('hafs'),
    ornaments('qcf-v2'),
    headerOf(look.header),
  ]);
  const height = Math.round(width * HEADER_ASPECT);
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
  drawHeader(
    canvas,
    { ...faces, ornaments: frame, header, basmala: null, ink: look.ink, accent: look.accent },
    surah,
    { x: 0, y: 0, width, height },
  );
  return { picture: recorder.finishRecordingAsPicture(), height };
}
