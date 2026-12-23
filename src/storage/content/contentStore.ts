// Reads the Qur'an content database (schema.ts). Typed queries over the same small
// SQL interface as the event store, so tests run them against Node's SQLite.

import type { MushafFont } from '@/quran/mushaf/mushafs';
import { TAJWEED_RULES, type TajweedScript, type TajweedSpan } from '@/quran/mushaf/tajweed';
import { placeUnits, type PlacedUnit } from '@/quran/mushaf/units';

import { StorageError, type SqlExecutor } from '../sql';
import { rootsOf, type RootCount } from './roots';
import {
  CONTENT_SCHEMA_VERSION,
  LINE_BASMALA,
  LINE_SURAH,
  type GlyphRegion,
  type Segment,
} from './schema';

export interface ContentMeta {
  readonly schemaVersion: number;
  readonly contentVersion: string;
}

export interface MushafRow {
  readonly id: number;
  readonly slug: string;
  readonly pages: number;
  readonly lines: number;
  readonly font: MushafFont;
  /** A page-font print's font units; null for a text font. */
  readonly unitsPerEm: number | null;
}

export interface PageLine {
  readonly line: number;
  readonly kind: 'text' | 'surah' | 'basmala';
  /** The surah a header or basmala line opens. */
  readonly surah: number | null;
  /** A text line's units, each with its ayah and position; empty otherwise. */
  readonly units: PlacedUnit[];
}

export interface AyahText {
  readonly ordinal: number;
  readonly hafs: string;
  readonly simple: string;
  readonly units: number;
}

export interface WordRow {
  readonly position: number;
  /** As the KFGQPC Hafs font draws it. */
  readonly hafs: string;
  readonly simple: string;
  readonly meaning: string | null;
  readonly root: string | null;
  /** How often the root occurs in the Qur'an; null for a word of two roots (see `roots`). */
  readonly rootCount: number | null;
  /** Each root with its count: one, or two for a word such as وَمِمَّا (مِن and ما). */
  readonly roots: readonly RootCount[];
  /** quran.com's English transliteration and gloss of the word. */
  readonly translit: string | null;
  readonly gloss: string | null;
}

export interface PlacedWord extends WordRow {
  readonly ordinal: number;
}

/** A source's text with its footnotes moved out; ⟦n⟧ marks footnote n (from 1). */
export interface Noted {
  readonly body: string;
  readonly notes: string[];
  /** The source's text stops here, cut off at its length limit. */
  readonly cut: boolean;
}

export interface Asbab {
  /** The source's text; ⟦n⟧ marks footnote n (counted from 1). */
  readonly body: string;
  readonly notes: string[];
}

export interface Faidah {
  readonly page: number;
  readonly text: string;
}

export interface SurahInfo {
  readonly surah: number;
  readonly aim: string;
  readonly revelation: 'makki' | 'madani';
  readonly revelationOrder: number;
  readonly names: Noted;
  readonly nuzool: Noted;
  /** Its class: الطوال، المئين، المثاني، طوال المفصل… (Arabic, as the source names it). */
  readonly kind: string;
  /** Its ayat of prostration. */
  readonly sajdah: number[];
  readonly words: number;
  readonly letters: number;
}

export interface Quarter {
  /** 1–240; quarters 1, 5, 9… open a hizb, and every eighth a juz. */
  readonly number: number;
  readonly ordinal: number;
  /** The opening ayah, as the KFGQPC Hafs font writes it (with its number). */
  readonly hafs: string;
}

export type Marks = [from: number, to: number][];

export interface SimilarItem {
  /** The similar ayah's ordinal. */
  readonly target: number;
  readonly segments: Segment[];
  readonly marks: Marks | null;
}

export interface Similar {
  readonly segments: Segment[];
  /** The ayah's highlighted words as unit positions; null when they could not be placed. */
  readonly marks: Marks | null;
  readonly comment: string | null;
  readonly opening: string[];
  readonly spotlights: string[];
  readonly items: SimilarItem[];
}

export interface ContentStore {
  readonly meta: ContentMeta;
  mushafs(): Promise<MushafRow[]>;
  /** A page's drawn lines, top to bottom. Blank lines are absent. */
  page(mushaf: number, page: number): Promise<PageLine[]>;
  /** Where an ayah opens in a mushaf. */
  placeOf(mushaf: number, ordinal: number): Promise<{ page: number; line: number } | null>;
  /** The page each of `ordinals` opens on in a mushaf; ayat it lacks are left out. */
  pagesOf(mushaf: number, ordinals: readonly number[]): Promise<Map<number, number>>;
  /** Ayat by ordinal, both ends inclusive. */
  ayat(from: number, to: number): Promise<AyahText[]>;
  words(ordinal: number): Promise<WordRow[]>;
  /** The words of ayat `from`–`to`, in order. */
  wordsBetween(from: number, to: number): Promise<PlacedWord[]>;
  /** The ids of the books this database holds. */
  books(): Promise<string[]>;
  bookText(book: string, from: number, to: number): Promise<{ ordinal: number; text: string }[]>;
  asbab(ordinal: number): Promise<Asbab | null>;
  /** «من فوائد الآيات» for the page the ayah is printed on. */
  fawaid(ordinal: number): Promise<Faidah[]>;
  surahInfo(surah: number): Promise<SurahInfo | null>;
  /** Where each surah was revealed, for the surahs the database describes. */
  revelations(): Promise<Map<number, SurahInfo['revelation']>>;
  /** Each surah's aim (مقصد السورة), by surah. */
  aims(): Promise<Map<number, string>>;
  /** «من فوائد الآيات» printed under ayat wholly within `from`–`to`, in order. */
  fawaidWithin(from: number, to: number): Promise<{ first: number; last: number; text: string }[]>;
  /** The quarters of the hizb in order, each with the ayah it opens on and that ayah's text. */
  quarters(): Promise<Quarter[]>;
  similar(ordinal: number): Promise<Similar | null>;
  /** Every ayah in everyday spelling, with its words in the Mushaf's, for search. */
  searchRows(): Promise<{ ordinal: number; simple: string; words: string[] }[]>;
  /**
   * The ayat of `from`–`to` that have similar ayat, each with its highlighted words
   * (unit positions), or null when they could not be placed.
   */
  similarMarks(from: number, to: number): Promise<Map<number, Marks | null>>;
  /** Tajweed regions of a page-font print's words, for ayat `from`–`to`. */
  tajweedGlyphs(mushaf: number, from: number, to: number): Promise<WordRegions[]>;
  /** Tajweed rules on the words of ayat `from`–`to`, over their text in one spelling. */
  tajweed(script: TajweedScript, from: number, to: number): Promise<WordTajweed[]>;
}

export interface WordRegions {
  readonly ordinal: number;
  readonly position: number;
  readonly regions: GlyphRegion[];
}

export interface WordTajweed {
  readonly ordinal: number;
  readonly position: number;
  readonly spans: TajweedSpan[];
}

const WORD_COLUMNS =
  'position, hafs, simple, meaning, root, root_count AS rootCount, translit, gloss';

/** A word as the database gives it: a word of two roots keeps its counts as text. */
type RawWord<T> = Omit<T, 'rootCount' | 'roots'> & { rootCount: unknown };

function wordOf<T extends WordRow>(row: RawWord<T>): T {
  return {
    ...row,
    rootCount: typeof row.rootCount === 'number' ? row.rootCount : null,
    roots: rootsOf(row.root, row.rootCount),
  } as unknown as T;
}

function parse<T>(json: string | null, fallback: T): T {
  return json === null ? fallback : (JSON.parse(json) as T);
}

async function readMeta(database: SqlExecutor): Promise<ContentMeta> {
  let rows: { key: string; value: string }[];
  try {
    rows = await database.getAllAsync('SELECT key, value FROM meta');
  } catch (error) {
    throw new StorageError('corrupt', `content: ${String(error)}`);
  }
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const schemaVersion = Number(values.get('schemaVersion'));
  const contentVersion = values.get('contentVersion');
  if (!Number.isInteger(schemaVersion) || !contentVersion) {
    throw new StorageError('corrupt', 'content: no version');
  }
  if (schemaVersion > CONTENT_SCHEMA_VERSION) throw new StorageError('newer-schema', 'content');
  if (schemaVersion < CONTENT_SCHEMA_VERSION)
    throw new StorageError('corrupt', 'content: old schema');
  return { schemaVersion, contentVersion };
}

export async function openContentStore(database: SqlExecutor): Promise<ContentStore> {
  const meta = await readMeta(database);

  return {
    meta,

    mushafs: () =>
      database.getAllAsync<MushafRow>(
        'SELECT id, slug, pages, lines, font, units_per_em AS unitsPerEm FROM mushaf ORDER BY id',
      ),

    async tajweedGlyphs(mushaf, from, to) {
      const rows = await database.getAllAsync<{
        ordinal: number;
        position: number;
        regions: string;
      }>(
        'SELECT ordinal, position, regions FROM tajweed_glyph WHERE mushaf = ? AND ordinal BETWEEN ? AND ? ORDER BY ordinal, position',
        mushaf,
        from,
        to,
      );
      return rows.map((row) => ({
        ordinal: row.ordinal,
        position: row.position,
        regions: parse<GlyphRegion[]>(row.regions, []),
      }));
    },

    async page(mushaf, page) {
      const rows = await database.getAllAsync<{
        line: number;
        kind: number;
        surah: number | null;
        ordinal: number | null;
        position: number | null;
        units: string | null;
      }>(
        'SELECT line, kind, surah, ordinal, position, units FROM mushaf_line WHERE mushaf = ? AND page = ? ORDER BY line',
        mushaf,
        page,
      );
      return rows.map((row) => ({
        line: row.line,
        kind: row.kind === LINE_SURAH ? 'surah' : row.kind === LINE_BASMALA ? 'basmala' : 'text',
        surah: row.surah,
        units:
          row.units === null || row.ordinal === null || row.position === null
            ? []
            : placeUnits(row.units, row.ordinal, row.position),
      }));
    },

    async placeOf(mushaf, ordinal) {
      const rows = await database.getAllAsync<{ page: number; line: number }>(
        'SELECT page, line FROM mushaf_ayah WHERE mushaf = ? AND ordinal = ?',
        mushaf,
        ordinal,
      );
      return rows[0] ?? null;
    },

    async pagesOf(mushaf, ordinals) {
      if (ordinals.length === 0) return new Map();
      const rows = await database.getAllAsync<{ ordinal: number; page: number }>(
        `SELECT ordinal, page FROM mushaf_ayah WHERE mushaf = ? AND ordinal IN (${ordinals
          .map(() => '?')
          .join(', ')})`,
        mushaf,
        ...ordinals,
      );
      return new Map(rows.map((row) => [row.ordinal, row.page]));
    },

    ayat: (from, to) =>
      database.getAllAsync<AyahText>(
        'SELECT ordinal, hafs, simple, units FROM ayah WHERE ordinal BETWEEN ? AND ? ORDER BY ordinal',
        from,
        to,
      ),

    words: (ordinal) =>
      database
        .getAllAsync<RawWord<WordRow>>(
          `SELECT ${WORD_COLUMNS} FROM word WHERE ordinal = ? ORDER BY position`,
          ordinal,
        )
        .then((rows) => rows.map((row) => wordOf<WordRow>(row))),

    wordsBetween: (from, to) =>
      database
        .getAllAsync<RawWord<PlacedWord>>(
          `SELECT ordinal, ${WORD_COLUMNS} FROM word WHERE ordinal BETWEEN ? AND ? ORDER BY ordinal, position`,
          from,
          to,
        )
        .then((rows) => rows.map((row) => wordOf<PlacedWord>(row))),

    async books() {
      const rows = await database.getAllAsync<{ book: string }>(
        'SELECT DISTINCT book FROM book_text ORDER BY book',
      );
      return rows.map((row) => row.book);
    },

    bookText: (book, from, to) =>
      database.getAllAsync<{ ordinal: number; text: string }>(
        'SELECT ordinal, text FROM book_text WHERE book = ? AND ordinal BETWEEN ? AND ? ORDER BY ordinal',
        book,
        from,
        to,
      ),

    async asbab(ordinal) {
      const rows = await database.getAllAsync<{ body: string; notes: string }>(
        'SELECT body, notes FROM asbab WHERE ordinal = ?',
        ordinal,
      );
      const row = rows[0];
      return row ? { body: row.body, notes: parse<string[]>(row.notes, []) } : null;
    },

    fawaid: (ordinal) =>
      database.getAllAsync<Faidah>(
        'SELECT page, text FROM fawaid WHERE first <= ? AND last >= ? ORDER BY page, seq',
        ordinal,
        ordinal,
      ),

    async revelations() {
      const rows = await database.getAllAsync<{
        surah: number;
        revelation: SurahInfo['revelation'];
      }>('SELECT surah, revelation FROM surah_info');
      return new Map(rows.map((row) => [row.surah, row.revelation]));
    },

    async aims() {
      const rows = await database.getAllAsync<{ surah: number; aim: string }>(
        'SELECT surah, aim FROM surah_info ORDER BY surah',
      );
      return new Map(rows.map((row) => [row.surah, row.aim]));
    },

    fawaidWithin: (from, to) =>
      database.getAllAsync<{ first: number; last: number; text: string }>(
        'SELECT first, last, text FROM fawaid WHERE first >= ? AND last <= ? ORDER BY page, seq',
        from,
        to,
      ),

    quarters: () =>
      database.getAllAsync<Quarter>(
        'SELECT quarter.number AS number, quarter.ordinal AS ordinal, ayah.hafs AS hafs FROM quarter JOIN ayah ON ayah.ordinal = quarter.ordinal ORDER BY quarter.number',
      ),

    async surahInfo(surah) {
      const rows = await database.getAllAsync<{
        surah: number;
        aim: string;
        revelation: 'makki' | 'madani';
        revelation_order: number;
        names: string;
        nuzool: string;
        kind: string;
        sajdah: string;
        words: number;
        letters: number;
      }>('SELECT * FROM surah_info WHERE surah = ?', surah);
      const row = rows[0];
      return row
        ? {
            surah: row.surah,
            aim: row.aim,
            revelation: row.revelation,
            revelationOrder: row.revelation_order,
            names: parse<Noted>(row.names, { body: '', notes: [], cut: false }),
            nuzool: parse<Noted>(row.nuzool, { body: '', notes: [], cut: false }),
            kind: row.kind,
            sajdah: parse<number[]>(row.sajdah, []),
            words: row.words,
            letters: row.letters,
          }
        : null;
    },

    async tajweed(script, from, to) {
      const rows = await database.getAllAsync<{ ordinal: number; position: number; spans: string }>(
        'SELECT ordinal, position, spans FROM tajweed WHERE script = ? AND ordinal BETWEEN ? AND ? ORDER BY ordinal, position',
        script,
        from,
        to,
      );
      return rows.map((row) => ({
        ordinal: row.ordinal,
        position: row.position,
        spans: parse<[number, number, number][]>(row.spans, []).flatMap(([start, end, rule]) => {
          const name = TAJWEED_RULES[rule];
          return name === undefined ? [] : [[start, end, name] as const];
        }),
      }));
    },

    async searchRows() {
      const [ayat, words] = await Promise.all([
        database.getAllAsync<{ ordinal: number; simple: string }>(
          'SELECT ordinal, simple FROM ayah ORDER BY ordinal',
        ),
        database.getAllAsync<{ ordinal: number; simple: string }>(
          'SELECT ordinal, simple FROM word ORDER BY ordinal, position',
        ),
      ]);
      const byAyah = new Map<number, string[]>();
      for (const word of words) {
        const list = byAyah.get(word.ordinal);
        if (list) list.push(word.simple);
        else byAyah.set(word.ordinal, [word.simple]);
      }
      return ayat.map((ayah) => ({ ...ayah, words: byAyah.get(ayah.ordinal) ?? [] }));
    },

    async similarMarks(from, to) {
      const rows = await database.getAllAsync<{ ordinal: number; marks: string | null }>(
        'SELECT ordinal, marks FROM similar WHERE ordinal BETWEEN ? AND ? ORDER BY ordinal',
        from,
        to,
      );
      return new Map(rows.map((row) => [row.ordinal, parse<Marks | null>(row.marks, null)]));
    },

    async similar(ordinal) {
      const rows = await database.getAllAsync<{
        segments: string | null;
        marks: string | null;
        comment: string | null;
        opening: string | null;
        spotlights: string | null;
      }>(
        'SELECT segments, marks, comment, opening, spotlights FROM similar WHERE ordinal = ?',
        ordinal,
      );
      const row = rows[0];
      if (!row) return null;
      const items = await database.getAllAsync<{
        target: number;
        segments: string;
        marks: string | null;
      }>(
        'SELECT target, segments, marks FROM similar_item WHERE ordinal = ? ORDER BY seq',
        ordinal,
      );
      return {
        segments: parse<Segment[]>(row.segments, []),
        marks: parse<Marks | null>(row.marks, null),
        comment: row.comment,
        opening: parse<string[]>(row.opening, []),
        spotlights: parse<string[]>(row.spotlights, []),
        items: items.map((item) => ({
          target: item.target,
          segments: parse<Segment[]>(item.segments, []),
          marks: parse<Marks | null>(item.marks, null),
        })),
      };
    },
  };
}
