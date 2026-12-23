// Writes a content database from plain data. The build feeds it the real sources;
// tests feed it a few ayat, so the reader is tested against the same writer.

import type { DatabaseSync } from 'node:sqlite';

import type { MushafInfo } from '../../src/quran/mushaf/mushafs';
import {
  TAJWEED_RULES,
  type TajweedScript,
  type TajweedSpan,
} from '../../src/quran/mushaf/tajweed';
import {
  CONTENT_SCHEMA,
  CONTENT_SCHEMA_VERSION,
  LINE_BASMALA,
  LINE_SURAH,
  LINE_TEXT,
  type GlyphRegion,
} from '../../src/storage/content/schema';
import type { Layout, LineKind } from './layout';
import type { Segment } from './similar';

export interface ContentInput {
  /** Identifies the build's inputs; the app re-copies the database when it changes. */
  readonly contentVersion: string;
  /** By ordinal. */
  readonly ayat: readonly { hafs: string; simple: string; units: number }[];
  readonly words: readonly {
    ordinal: number;
    position: number;
    hafs: string;
    simple: string;
    meaning: string | null;
    root: string | null;
    rootCount: number | null;
    translit: string | null;
    gloss: string | null;
  }[];
  readonly mushafs: readonly { info: MushafInfo; layout: Layout; unitsPerEm?: number }[];
  /** Tajweed regions for the words of the page-font prints, by mushaf. */
  readonly tajweedGlyphs: readonly {
    mushaf: number;
    ordinal: number;
    position: number;
    regions: readonly GlyphRegion[];
  }[];
  /** Tajweed rules over each word's text in each spelling; words without any are left out. */
  readonly tajweed: readonly {
    script: TajweedScript;
    ordinal: number;
    position: number;
    spans: readonly TajweedSpan[];
  }[];
  /** Each book's text by ordinal; null where it has none. */
  readonly books: readonly { id: string; texts: readonly (string | null)[] }[];
  /** The ayah each quarter of the hizb opens on, quarter 1 first (240 of them). */
  readonly quarters: readonly number[];
  readonly asbab: readonly { ordinal: number; body: string; notes: readonly string[] }[];
  readonly fawaid: readonly {
    page: number;
    seq: number;
    first: number;
    last: number;
    text: string;
  }[];
  readonly surahs: readonly {
    surah: number;
    aim: string;
    revelation: 'makki' | 'madani';
    order: number;
    names: { body: string; notes: readonly string[]; cut: boolean };
    nuzool: { body: string; notes: readonly string[]; cut: boolean };
    kind: string;
    sajdah: readonly number[];
    words: number;
    letters: number;
  }[];
  readonly similar: readonly {
    ordinal: number;
    segments: readonly Segment[];
    marks: readonly (readonly [number, number])[] | null;
    comment: string | null;
    opening: readonly string[];
    spotlights: readonly string[];
    items: readonly {
      target: number;
      segments: readonly Segment[];
      marks: readonly (readonly [number, number])[] | null;
    }[];
  }[];
}

const KIND: Record<LineKind, number> = {
  text: LINE_TEXT,
  surah: LINE_SURAH,
  basmala: LINE_BASMALA,
};

/** JSON for a list, or NULL when it is empty. */
const list = (values: readonly unknown[] | null): string | null =>
  values === null || values.length === 0 ? null : JSON.stringify(values);

export function writeContent(connection: DatabaseSync, input: ContentInput): void {
  connection.exec('BEGIN');
  connection.exec(CONTENT_SCHEMA);

  const meta = connection.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
  meta.run('schemaVersion', String(CONTENT_SCHEMA_VERSION));
  meta.run('contentVersion', input.contentVersion);

  const ayah = connection.prepare(
    'INSERT INTO ayah (ordinal, hafs, simple, units) VALUES (?, ?, ?, ?)',
  );
  for (const [ordinal, row] of input.ayat.entries()) {
    ayah.run(ordinal, row.hafs, row.simple, row.units);
  }

  const word = connection.prepare(
    'INSERT INTO word (ordinal, position, hafs, simple, meaning, root, root_count, translit, gloss) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  );
  for (const row of input.words) {
    word.run(
      row.ordinal,
      row.position,
      row.hafs,
      row.simple,
      row.meaning,
      row.root,
      row.rootCount,
      row.translit,
      row.gloss,
    );
  }

  const tajweed = connection.prepare(
    'INSERT INTO tajweed (script, ordinal, position, spans) VALUES (?, ?, ?, ?)',
  );
  for (const row of input.tajweed) {
    const spans = row.spans.map(([start, end, rule]) => [start, end, TAJWEED_RULES.indexOf(rule)]);
    tajweed.run(row.script, row.ordinal, row.position, JSON.stringify(spans));
  }

  const mushaf = connection.prepare(
    'INSERT INTO mushaf (id, slug, pages, lines, font, units_per_em) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const line = connection.prepare(
    'INSERT INTO mushaf_line (mushaf, page, line, kind, surah, ordinal, position, units) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  const start = connection.prepare(
    'INSERT INTO mushaf_ayah (mushaf, ordinal, page, line) VALUES (?, ?, ?, ?)',
  );
  for (const { info, layout, unitsPerEm } of input.mushafs) {
    mushaf.run(info.id, info.slug, layout.pages, info.lines, info.font, unitsPerEm ?? null);
    for (const row of layout.lines) {
      line.run(
        info.id,
        row.page,
        row.line,
        KIND[row.kind],
        row.surah,
        row.ordinal,
        row.position,
        row.units,
      );
    }
    for (const [ordinal, place] of layout.starts.entries()) {
      start.run(info.id, ordinal, place.page, place.line);
    }
  }

  const glyphs = connection.prepare(
    'INSERT INTO tajweed_glyph (mushaf, ordinal, position, regions) VALUES (?, ?, ?, ?)',
  );
  for (const row of input.tajweedGlyphs) {
    glyphs.run(row.mushaf, row.ordinal, row.position, JSON.stringify(row.regions));
  }

  const text = connection.prepare('INSERT INTO book_text (book, ordinal, text) VALUES (?, ?, ?)');
  for (const book of input.books) {
    for (const [ordinal, value] of book.texts.entries()) {
      if (value !== null && value !== '') text.run(book.id, ordinal, value);
    }
  }

  const asbab = connection.prepare('INSERT INTO asbab (ordinal, body, notes) VALUES (?, ?, ?)');
  for (const row of input.asbab) asbab.run(row.ordinal, row.body, JSON.stringify(row.notes));

  const fawaid = connection.prepare(
    'INSERT INTO fawaid (page, seq, first, last, text) VALUES (?, ?, ?, ?, ?)',
  );
  for (const row of input.fawaid) fawaid.run(row.page, row.seq, row.first, row.last, row.text);

  const quarter = connection.prepare('INSERT INTO quarter (number, ordinal) VALUES (?, ?)');
  for (const [index, ordinal] of input.quarters.entries()) quarter.run(index + 1, ordinal);

  const surah = connection.prepare(
    'INSERT INTO surah_info (surah, aim, revelation, revelation_order, names, nuzool, kind, sajdah, words, letters) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  );
  for (const row of input.surahs) {
    surah.run(
      row.surah,
      row.aim,
      row.revelation,
      row.order,
      JSON.stringify(row.names),
      JSON.stringify(row.nuzool),
      row.kind,
      JSON.stringify(row.sajdah),
      row.words,
      row.letters,
    );
  }

  const similar = connection.prepare(
    'INSERT INTO similar (ordinal, segments, marks, comment, opening, spotlights) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const item = connection.prepare(
    'INSERT INTO similar_item (ordinal, seq, target, segments, marks) VALUES (?, ?, ?, ?, ?)',
  );
  for (const row of input.similar) {
    similar.run(
      row.ordinal,
      list(row.segments),
      list(row.marks),
      row.comment,
      list(row.opening),
      list(row.spotlights),
    );
    for (const [seq, similarAyah] of row.items.entries()) {
      item.run(
        row.ordinal,
        seq,
        similarAyah.target,
        JSON.stringify(similarAyah.segments),
        list(similarAyah.marks),
      );
    }
  }

  connection.exec('COMMIT');
}
