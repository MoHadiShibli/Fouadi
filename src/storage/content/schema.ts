// The Qur'an content database: built once by scripts/build-quran-content.ts from
// the sources in docs/content.md, shipped with the app, and only ever read. The
// build and the app share this file, so they cannot disagree about its shape.
//
// Ayat are keyed by ordinal (0 = 1:1), as everywhere in the app. Word units are
// display-only: they come from the mushaf layouts' source and never feed the
// memory engine, which keeps its own reference word counts.

/** Bump when a table changes shape; the app refuses a database it cannot read. */
export const CONTENT_SCHEMA_VERSION = 6;

/** Legacy approximate regions; retained for schema compatibility, no longer rendered. */
export type GlyphRegion = readonly [colour: number, x0: number, y0: number, x1: number, y1: number];

/** A run of a quoted ayah and the colour the source gives it (similar.segments). */
export type Segment = readonly [colour: string, text: string];

/** mushaf_line.kind */
export const LINE_TEXT = 0;
export const LINE_SURAH = 1;
export const LINE_BASMALA = 2;

export const CONTENT_SCHEMA = `
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;

-- hafs: the ayah in KFGQPC Hafs spelling, drawn with that font, its number last.
-- simple: Tanzil's plain text, for search and where the Qur'an fonts cannot go.
-- units: word units in the ayah, its end marker included.
CREATE TABLE ayah (
  ordinal INTEGER PRIMARY KEY,
  hafs TEXT NOT NULL,
  simple TEXT NOT NULL,
  units INTEGER NOT NULL
);

-- A word unit that is not an end marker. hafs: as the KFGQPC Hafs font draws it.
-- simple: plain spelling, for matching. meaning, root, root_count (how often the
-- root occurs in the Qur'an): from Tafsir Center. translit, gloss: quran.com's
-- English word by word.
CREATE TABLE word (
  ordinal INTEGER NOT NULL,
  position INTEGER NOT NULL,
  hafs TEXT NOT NULL,
  simple TEXT NOT NULL,
  meaning TEXT,
  root TEXT,
  root_count INTEGER,
  translit TEXT,
  gloss TEXT,
  PRIMARY KEY (ordinal, position)
) WITHOUT ROWID;

-- Tajweed rules on a word, for drawing it in colour: JSON [[start, end, rule], …]
-- over the word's unit text in one spelling (script: 'hafs' as the Hafs mushaf
-- writes it, 'indopak' as the IndoPak mushafs do), rule an index into
-- TAJWEED_RULES (src/quran/mushaf/tajweed.ts). Only words with a rule have a row.
CREATE TABLE tajweed (
  script TEXT NOT NULL,
  ordinal INTEGER NOT NULL,
  position INTEGER NOT NULL,
  spans TEXT NOT NULL,
  PRIMARY KEY (script, ordinal, position)
) WITHOUT ROWID;

-- units_per_em: legacy page-font region scale; unused by current rendering.
CREATE TABLE mushaf (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  pages INTEGER NOT NULL,
  lines INTEGER NOT NULL,
  font TEXT NOT NULL,
  units_per_em INTEGER
);

-- Legacy approximate rectangular regions. Kept for schema compatibility;
-- current builds leave it empty and current renderers never use it.
CREATE TABLE tajweed_glyph (
  mushaf INTEGER NOT NULL,
  ordinal INTEGER NOT NULL,
  position INTEGER NOT NULL,
  regions TEXT NOT NULL,
  PRIMARY KEY (mushaf, ordinal, position)
) WITHOUT ROWID;

-- One row per drawn line; a blank line has none. A text line names its first unit
-- (ordinal, position) and packs its units (src/quran/mushaf/units.ts); a surah
-- header or basmala line names its surah.
CREATE TABLE mushaf_line (
  mushaf INTEGER NOT NULL,
  page INTEGER NOT NULL,
  line INTEGER NOT NULL,
  kind INTEGER NOT NULL,
  surah INTEGER,
  ordinal INTEGER,
  position INTEGER,
  units TEXT,
  PRIMARY KEY (mushaf, page, line)
) WITHOUT ROWID;

-- Where each ayah opens in each mushaf.
CREATE TABLE mushaf_ayah (
  mushaf INTEGER NOT NULL,
  ordinal INTEGER NOT NULL,
  page INTEGER NOT NULL,
  line INTEGER NOT NULL,
  PRIMARY KEY (mushaf, ordinal)
) WITHOUT ROWID;

-- A tafsir or a translation, one text per ayah (src/content/books.ts).
CREATE TABLE book_text (
  book TEXT NOT NULL,
  ordinal INTEGER NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY (book, ordinal)
) WITHOUT ROWID;

-- Occasions of revelation: the source's text for the ayah, whole, with each of its
-- footnotes (its references and grading) moved to notes (a JSON array) and marked
-- in the body as ⟦n⟧.
CREATE TABLE asbab (
  ordinal INTEGER PRIMARY KEY,
  body TEXT NOT NULL,
  notes TEXT NOT NULL
);

-- «من فوائد الآيات» from المختصر في التفسير, by the Madinah page they are printed
-- under; first and last are that page's ayat.
CREATE TABLE fawaid (
  id INTEGER PRIMARY KEY,
  page INTEGER NOT NULL,
  seq INTEGER NOT NULL,
  first INTEGER NOT NULL,
  last INTEGER NOT NULL,
  text TEXT NOT NULL
);
CREATE INDEX fawaid_span ON fawaid (first, last);

-- The 240 quarters of the hizb (أرباع الأحزاب): the ayah each one opens on.
CREATE TABLE quarter (
  number INTEGER PRIMARY KEY,
  ordinal INTEGER NOT NULL
);

-- names, nuzool: the Tafsir Center's texts on the surah's names and its revelation,
-- JSON {body, notes} with footnotes moved out as in asbab. kind: its class (الطوال،
-- المئين، المثاني، المفصل…). sajdah: JSON array of its ayat of prostration.
CREATE TABLE surah_info (
  surah INTEGER PRIMARY KEY,
  aim TEXT NOT NULL,
  revelation TEXT NOT NULL,
  revelation_order INTEGER NOT NULL,
  names TEXT NOT NULL,
  nuzool TEXT NOT NULL,
  kind TEXT NOT NULL,
  sajdah TEXT NOT NULL,
  words INTEGER NOT NULL,
  letters INTEGER NOT NULL
);

-- Similar ayat (المتشابهات) for an ayah. segments: JSON [[colour, text], …], the
-- ayah as the source quotes it, colour marking what is alike or differs. marks:
-- JSON [[from, to], …], the highlighted words as unit positions, or NULL when they
-- could not be placed. opening, spotlights: JSON arrays of notes.
CREATE TABLE similar (
  ordinal INTEGER PRIMARY KEY,
  segments TEXT,
  marks TEXT,
  comment TEXT,
  opening TEXT,
  spotlights TEXT
);

CREATE TABLE similar_item (
  ordinal INTEGER NOT NULL,
  seq INTEGER NOT NULL,
  target INTEGER NOT NULL,
  segments TEXT NOT NULL,
  marks TEXT,
  PRIMARY KEY (ordinal, seq)
) WITHOUT ROWID;
`;
