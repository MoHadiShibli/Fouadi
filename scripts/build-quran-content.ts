// Builds the Qur'an content database the app ships with (src/storage/content/schema.ts)
// from the sources fetched into tmp/sources/ (scripts/content/fetch-sources.mjs,
// docs/content.md). Every input must match its SHA-256 in
// scripts/content/sources.lock.json, so a source that changed upstream stops the
// build until it has been looked at again.
//
// Writes assets/quran/content.db (git-ignored) and src/content/contentManifest.json
// (committed: what the bundled database is, so the app knows when to replace its copy).
//
// Usage: npm run quran:content

import type { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import { HIZB_COUNT, hizbSpan } from '../src/quran/divisions';
import { MUSHAFS } from '../src/quran/mushaf/mushafs';
import { AYAH_COUNT, SURAH_COUNT, keyOf, ordinalOf } from '../src/quran/reference';
import { CONTENT_SCHEMA_VERSION } from '../src/storage/content/schema';
import { buildLayout, type Layout, type SourceVerse } from './content/layout';
import { isTajweedRule, type TajweedScript, type TajweedSpan } from '../src/quran/mushaf/tajweed';
import { locateMarks, segmentsOf } from './content/similar';
import { mapVerseRules, parseVerseRules } from './content/tajweed';
import { alignWords, splitFootnotes, splitLongFootnotes } from './content/text';
import { writeContent, type ContentInput } from './content/write';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sources = join(root, 'tmp', 'sources');
const output = join(root, 'assets', 'quran', 'content.db');
const manifestPath = join(root, 'src', 'content', 'contentManifest.json');

const sha256 = (bytes: Uint8Array | string): string =>
  createHash('sha256').update(bytes).digest('hex');
const invariant: (condition: unknown, message: string) => asserts condition = (
  condition,
  message,
) => {
  if (!condition) throw new Error(message);
};

const lock = JSON.parse(
  readFileSync(join(root, 'scripts', 'content', 'sources.lock.json'), 'utf8'),
) as { fetched: string; files: Record<string, string> };

/** A source file's bytes, once they match the pin. */
function pinned(path: string): Buffer {
  const expected = lock.files[path];
  invariant(expected, `${path} is not pinned in sources.lock.json`);
  const file = join(sources, path);
  invariant(existsSync(file), `Missing ${path}. Run: node scripts/content/fetch-sources.mjs`);
  const bytes = readFileSync(file);
  invariant(sha256(bytes) === expected, `${path} differs from its pin: check it, then re-pin`);
  return bytes;
}
const json = <T>(path: string): T => JSON.parse(pinned(path).toString('utf8')) as T;
const pad = (value: number): string => String(value).padStart(3, '0');

// ── Mushaf layouts and words (quran.com) ────────────────────────────────────

function readVerses(mushaf: number): SourceVerse[] {
  const verses: SourceVerse[] = [];
  for (let surah = 1; surah <= SURAH_COUNT; surah += 1) {
    verses.push(...json<{ verses: SourceVerse[] }>(`qdc/m${mushaf}/${pad(surah)}.json`).verses);
  }
  invariant(verses.length === AYAH_COUNT, `mushaf ${mushaf}: ${verses.length} ayat`);
  for (const [ordinal, verse] of verses.entries()) {
    invariant(verse.key === keyOf(ordinal), `mushaf ${mushaf}: ${verse.key} is out of order`);
  }
  return verses;
}

const verses = new Map(MUSHAFS.map((info) => [info.id, readVerses(info.id)]));
const layouts = new Map<number, Layout>();
for (const info of MUSHAFS) {
  const layout = buildLayout(verses.get(info.id)!, info.lines);
  const count = (kind: string) => layout.lines.filter((line) => line.kind === kind).length;
  invariant(layout.pages === info.pages, `${info.slug}: ${layout.pages} pages`);
  invariant(count('surah') === SURAH_COUNT, `${info.slug}: ${count('surah')} surah headers`);
  if (info.font !== 'indopak') {
    // The Madinah prints give every surah its header and basmala lines, and leave
    // no line blank but the padding above the two opening pages.
    invariant(count('basmala') === SURAH_COUNT - 2, `${info.slug}: ${count('basmala')} basmalas`);
    invariant(
      layout.pages * info.lines - layout.lines.length === 14,
      `${info.slug}: unexpected blank lines`,
    );
  }
  layouts.set(info.id, layout);
  const repairs = layout.notes.filter((note) => note.includes('moved'));
  const single = layout.notes.filter((note) => note.includes('header lines')).length;
  console.log(
    `${info.slug}: ${layout.pages} pages, ${count('text')} text lines, ${count('basmala')} basmala lines` +
      (single ? `, ${single} surahs with a one-line header` : '') +
      (repairs.length ? `\n  repaired: ${repairs.join('; ')}` : ''),
  );
}

// ── Quarters of the hizb (أرباع الأحزاب) ─────────────────────────────────────

/** The ayah each of the 240 quarters opens on: where quran.com's quarter number changes. */
const quarters: number[] = [];
for (const [ordinal, verse] of verses.get(1)!.entries()) {
  const quarter = (verse as SourceVerse & { rub?: number }).rub;
  invariant(typeof quarter === 'number', `${verse.key} has no quarter number`);
  if (quarter === quarters.length + 1) quarters.push(ordinal);
  else invariant(quarter === quarters.length, `${verse.key}: quarter ${quarter} is out of order`);
}
invariant(quarters.length === HIZB_COUNT * 4, `${quarters.length} quarters, not 240`);
for (let hizb = 1; hizb <= HIZB_COUNT; hizb += 1) {
  // Every fourth quarter opens a hizb: it must agree with the pinned hizb boundaries.
  invariant(
    quarters[(hizb - 1) * 4] === hizbSpan(hizb).from,
    `hizb ${hizb} opens on a different ayah in the quarters`,
  );
}
console.log(`quarters: ${quarters.length}, agreeing with the 60 hizb boundaries`);

/** quran.com's 1421 words: [position, type, page, line, glyph, uthmani, simple]. */
const base = verses.get(1)!;
for (const info of MUSHAFS) {
  for (const [ordinal, verse] of verses.get(info.id)!.entries()) {
    invariant(
      verse.words.length === base[ordinal]!.words.length,
      `${info.slug}: ${verse.key} has a different number of units`,
    );
  }
}
/** A unit as the KFGQPC Hafs font draws it, without the quarter-hizb sign some carry. */
const hafsVerses = verses.get(5)!;
const hafsOf = (ordinal: number): string[] =>
  hafsVerses[ordinal]!.words.map((word) => word[4].replace(/^\u06DE\s*/, ''));
const uthmaniOf = (ordinal: number): string[] =>
  base[ordinal]!.words.slice(0, -1).map((word) => word[5]!);
const simpleOf = (ordinal: number): string[] =>
  base[ordinal]!.words.slice(0, -1).map((word) => word[6]!);

// ── Tanzil: the plain text, and Saheeh International ────────────────────────

const simpleText = json<Record<string, Record<string, string>>>('tanzil/quran-simple-clean.json');
const ayat: ContentInput['ayat'][number][] = [];
for (let ordinal = 0; ordinal < AYAH_COUNT; ordinal += 1) {
  const [surah, ayah] = keyOf(ordinal).split(':') as [string, string];
  const simple = simpleText[surah]?.[ayah];
  invariant(simple, `Tanzil has no text for ${surah}:${ayah}`);
  ayat.push({
    hafs: hafsOf(ordinal).join(' '),
    simple,
    units: base[ordinal]!.words.length,
  });
}
invariant(!ayat[ordinalOf(2, 1)]!.simple.startsWith('بسم'), 'Tanzil text carries the basmala');

const sahih: (string | null)[] = new Array<string | null>(AYAH_COUNT).fill(null);
for (const line of pinned('tanzil/en.sahih.txt').toString('utf8').split(/\r?\n/)) {
  const match = /^(\d+)\|(\d+)\|(.+)$/.exec(line);
  if (match) sahih[ordinalOf(Number(match[1]), Number(match[2]))] = match[3]!.trim();
}
invariant(!sahih.includes(null), 'Saheeh International is missing ayat');

// ── Tafsir Center ───────────────────────────────────────────────────────────

pinned('tafsircenter/quran.db');
const center = new DatabaseSync(join(sources, 'tafsircenter', 'quran.db'), { readOnly: true });
const rows = <T>(sql: string): T[] => center.prepare(sql).all() as T[];

function perAyah(sql: string): (string | null)[] {
  const texts: (string | null)[] = new Array<string | null>(AYAH_COUNT).fill(null);
  for (const row of rows<{ s: number; a: number; t: string | null }>(sql)) {
    const text = row.t?.replace(/\r\n?/g, '\n').trim();
    if (text) texts[ordinalOf(row.s, row.a)] = text;
  }
  return texts;
}
const muyassar = perAyah('SELECT sura s, aya a, tafsir t FROM tafsir_moyassar');
const mukhtasar = perAyah('SELECT surahNo s, ayahNo a, Mukhtasarar t FROM QuranTafseer');
const mukhtasarEn = perAyah('SELECT surahNo s, ayahNo a, Mukhtasaren t FROM QuranTafseer');
for (const [name, book] of Object.entries({ muyassar, mukhtasar, mukhtasarEn })) {
  invariant(!book.includes(null), `${name} is missing ayat`);
}

const asbab = rows<{ s: number; a: number; t: string }>(
  'SELECT surahNo s, ayahNo a, nozoolInfo t FROM ayah_content_nozool ORDER BY surahNo, ayahNo',
).map((row) => ({ ordinal: ordinalOf(row.s, row.a), ...splitFootnotes(row.t) }));

// «من فوائد الآيات» is printed under each page of the Madinah mushaf المختصر is set
// on; a page there holds whole ayat.
const madinah = layouts.get(1)!;
const pageSpan = new Map<number, { first: number; last: number }>();
for (const [ordinal, place] of madinah.starts.entries()) {
  const span = pageSpan.get(place.page);
  if (span) span.last = ordinal;
  else pageSpan.set(place.page, { first: ordinal, last: ordinal });
}
const fawaid: ContentInput['fawaid'][number][] = [];
for (const row of rows<{ page: number; content: string }>(
  'SELECT page, content FROM mokhtasar_fawaed ORDER BY page, rowid',
)) {
  const span = pageSpan.get(row.page);
  invariant(span, `No Madinah page ${row.page} for a faidah`);
  const text = row.content.replace(/^[\s•]+/, '').trim();
  if (text === '') continue;
  const seq = fawaid.filter((entry) => entry.page === row.page).length;
  fawaid.push({ page: row.page, seq, ...span, text });
}

const REVELATION: Record<string, 'makki' | 'madani'> = { مكية: 'makki', مدنية: 'madani' };
// The surah's texts are quoted whole, with their footnotes moved out (as asbab's).
// Its virtues (surahFadael) are not taken: they discuss weak narrations beside
// sound ones and need a scholar's selection first (docs/content.md).
const surahs = rows<{
  surah: number;
  aim: string | null;
  place: string;
  seq: number;
  names: string | null;
  nuzool: string | null;
  kind: string | null;
  sajdah: string | null;
  words: number;
  letters: number;
}>(
  `SELECT c.surahNo surah, c.surahGoals aim, s.makkiMadani place, s.revelationSeq seq,
          c.surahNameInfo names, c.surahNujoolInfo nuzool, s.surahClass kind, s.sujud sajdah,
          s.wordCount words, s.charCount letters
     FROM surah_content c JOIN surah_stats s ON s.surahNo = c.surahNo ORDER BY c.surahNo`,
).map((row) => {
  const revelation = REVELATION[row.place.trim()];
  const aim = row.aim?.trim();
  invariant(revelation && aim, `Surah ${row.surah} lacks its aim or place of revelation`);
  invariant(row.names?.trim(), `Surah ${row.surah} lacks the text on its names`);
  invariant(row.nuzool?.trim(), `Surah ${row.surah} lacks the text on its revelation`);
  invariant(row.kind?.trim(), `Surah ${row.surah} lacks its class`);
  const sajdah = row.sajdah?.trim().startsWith('نعم')
    ? [...row.sajdah.matchAll(/\d+/g)].map((match) => Number(match[0]))
    : [];
  invariant(
    row.sajdah?.trim() === 'لا' || sajdah.length > 0,
    `Surah ${row.surah}: unreadable sajdah «${row.sajdah}»`,
  );
  return {
    surah: row.surah,
    aim,
    revelation,
    order: row.seq,
    names: splitLongFootnotes(row.names!.trim()),
    nuzool: splitLongFootnotes(row.nuzool!.trim()),
    kind: row.kind!.trim(),
    sajdah,
    words: row.words,
    letters: row.letters,
  };
});
invariant(surahs.length === SURAH_COUNT, 'Tafsir Center is missing surahs');

// Word meanings and roots are numbered by the Center's own word list, which splits
// a handful of ayat differently from quran.com's units.
interface CenterWord {
  text: string;
  root: string | null;
  rootCount: number | null;
  meaning: string | null;
}
const centerWords = new Map<number, CenterWord[]>();
for (const row of rows<{
  s: number;
  a: number;
  text: string;
  root: string | null;
  rootCount: number | null;
  meaning: string | null;
}>(
  `SELECT w.surahNo s, w.ayahNo a, w.wordText text, w.root root,
          w.rootRepeatitionCount rootCount, m.meaning meaning
     FROM word_statistics w
     LEFT JOIN word_content_meaning m
       ON m.surahNo = w.surahNo AND m.ayahNo = w.ayahNo AND m.wordNo = w.wordNo
    ORDER BY w.surahNo, w.ayahNo, w.wordNo`,
)) {
  const ordinal = ordinalOf(row.s, row.a);
  let list = centerWords.get(ordinal);
  if (!list) centerWords.set(ordinal, (list = []));
  list.push({
    text: row.text,
    root: row.root?.trim() || null,
    rootCount: row.root?.trim() && row.rootCount ? row.rootCount : null,
    meaning: row.meaning?.trim() || null,
  });
}
center.close();

// quran.com's English word by word: a gloss and a transliteration for each word,
// by its position in the ayah (the same units as the layouts').
const english = new Map<
  number,
  [position: number, translit: string | null, gloss: string | null][]
>();
for (let surah = 1; surah <= SURAH_COUNT; surah += 1) {
  const source = json<{
    verses: { key: string; words: [number, string | null, string | null][] }[];
  }>(`qdc/words-en/${pad(surah)}.json`);
  for (const verse of source.verses) {
    english.set(ordinalOf(...(verse.key.split(':').map(Number) as [number, number])), verse.words);
  }
}

const words: ContentInput['words'][number][] = [];
let realigned = 0;
for (let ordinal = 0; ordinal < AYAH_COUNT; ordinal += 1) {
  const uthmani = uthmaniOf(ordinal);
  const simple = simpleOf(ordinal);
  const hafs = hafsOf(ordinal);
  const theirs = centerWords.get(ordinal) ?? [];
  let pairs: number[][];
  if (theirs.length === uthmani.length) {
    pairs = uthmani.map((_, index) => [index]);
  } else {
    pairs = alignWords(
      uthmani,
      theirs.map((word) => word.text),
    );
    realigned += 1;
  }
  // 2:181 arrives with its end marker labelled as a word, as in the layouts: an
  // entry without a transliteration whose gloss is the ayah's number in brackets.
  const glosses = (english.get(ordinal) ?? []).filter(
    ([, translit, gloss]) => translit?.trim() || !/^\(\d+\)$/.test(gloss?.trim() ?? ''),
  );
  invariant(
    glosses.length === uthmani.length,
    `${keyOf(ordinal)}: ${glosses.length} English words for ${uthmani.length} words`,
  );
  for (const index of uthmani.keys()) {
    const matches = pairs[index]!.map((their) => theirs[their]!);
    const meanings = [...new Set(matches.flatMap((word) => word.meaning ?? []))];
    const [position, translit, gloss] = glosses[index]!;
    invariant(position === index + 1, `${keyOf(ordinal)}: English word ${position} out of place`);
    invariant(translit?.trim() && gloss?.trim(), `${keyOf(ordinal)}:${position} lacks English`);
    words.push({
      ordinal,
      position: index + 1,
      hafs: hafs[index]!,
      simple: simple[index]!,
      meaning: meanings.length ? meanings.join('؛ ') : null,
      root: matches.find((word) => word.root)?.root ?? null,
      rootCount: matches.find((word) => word.root)?.rootCount ?? null,
      translit: translit!.trim(),
      gloss: gloss!.trim(),
    });
  }
}

// ── الحفظ الميسر: similar ayat ───────────────────────────────────────────────

interface HefzElement {
  chapter_id?: number;
  verse_number?: number;
  sim_chapter_id?: number;
  sim_verse_number?: number;
  content?: Record<string, string>[];
  comment?: string;
}
interface HefzGroup {
  verse_id: number;
  elements: HefzElement[];
  spotlights?: string[];
  opening?: string[];
}
const clean = (notes: string[] | undefined): string[] =>
  (notes ?? []).map((note) => note.trim()).filter((note) => note !== '');

const similar: ContentInput['similar'][number][] = [];
let placed = 0;
let unplaced = 0;
for (let surah = 1; surah <= SURAH_COUNT; surah += 1) {
  for (const group of json<HefzGroup[]>(`hefz/similarities/${pad(surah)}.json`)) {
    const [head, ...others] = group.elements;
    const ordinal = group.verse_id - 1;
    invariant(
      head && ordinalOf(head.chapter_id!, head.verse_number!) === ordinal,
      `الحفظ الميسر: group ${group.verse_id} is not the ayah it names`,
    );
    const place = (target: number, content: HefzElement['content']) => {
      const segments = segmentsOf(content);
      const marks = locateMarks(simpleOf(target), segments);
      if (segments.length > 0) {
        if (marks === null) unplaced += 1;
        else placed += 1;
      }
      return { segments, marks: marks === null || marks.length === 0 ? null : marks };
    };
    const items = others.map((element) => {
      const target = ordinalOf(element.sim_chapter_id!, element.sim_verse_number!);
      return { target, ...place(target, element.content) };
    });
    const comment = head.comment?.trim() || null;
    const opening = clean(group.opening);
    const spotlights = clean(group.spotlights);
    if (items.length === 0 && !comment && opening.length === 0 && spotlights.length === 0) continue;
    similar.push({ ordinal, ...place(ordinal, head.content), comment, opening, spotlights, items });
  }
}

// ── quran.com: tajweed, carried over to each spelling a text font draws ─────

const tajweed: ContentInput['tajweed'][number][] = [];
const tajweedMissed: Record<TajweedScript, number> = { hafs: 0, indopak: 0 };
const spellings: [TajweedScript, SourceVerse[]][] = [
  ['hafs', hafsVerses],
  // Both IndoPak layouts write every word alike (checked when the layouts were added).
  ['indopak', verses.get(6)!],
];
for (let surah = 1; surah <= SURAH_COUNT; surah += 1) {
  const source = json<{ verses: { key: string; text: string }[] }>(
    `qdc/tajweed-verses/${pad(surah)}.json`,
  );
  for (const verse of source.verses) {
    const ordinal = ordinalOf(...(verse.key.split(':').map(Number) as [number, number]));
    const ruled = parseVerseRules(verse.text);
    for (const [script, drawn] of spellings) {
      const units = drawn[ordinal]!.words.filter((word) => word[1] === 'word');
      const mappedWords = mapVerseRules(
        ruled,
        units.map((word) => word[4]),
      );
      for (const [index, mapped] of mappedWords.entries()) {
        if (mapped === null) {
          tajweedMissed[script] += 1;
          continue;
        }
        if (mapped.length === 0) continue;
        const spans: TajweedSpan[] = mapped.map(([start, end, rule]) => {
          invariant(isTajweedRule(rule), `Unknown tajweed rule: ${rule}`);
          return [start, end, rule];
        });
        tajweed.push({ script, ordinal, position: units[index]![0], spans });
      }
    }
  }
}

// V1/V2 have no sourced colour layers. A rectangular transfer from V4 was not
// faithful to their different letterforms; keep the legacy table empty. These
// prints retain their exact monochrome fonts until print-specific data exists.

// ── Write ───────────────────────────────────────────────────────────────────

const content: Omit<ContentInput, 'contentVersion'> = {
  ayat,
  words,
  mushafs: MUSHAFS.map((info) => ({
    info,
    layout: layouts.get(info.id)!,
  })),
  tajweed,
  tajweedGlyphs: [],
  quarters,
  books: [
    { id: 'muyassar', texts: muyassar },
    { id: 'mukhtasar', texts: mukhtasar },
    { id: 'mukhtasar-en', texts: mukhtasarEn },
    { id: 'sahih-en', texts: sahih },
  ],
  asbab,
  fawaid,
  surahs,
  similar,
};
// The version is the content's own fingerprint: any change to what is written
// changes it, and the app then replaces the copy it has.
const contentVersion = sha256(JSON.stringify({ schema: CONTENT_SCHEMA_VERSION, content })).slice(
  0,
  16,
);
const input: ContentInput = { contentVersion, ...content };

mkdirSync(dirname(output), { recursive: true });
const temporary = `${output}.tmp`;
rmSync(temporary, { force: true });
const database = new DatabaseSync(temporary);
writeContent(database, input);
database.exec('VACUUM');
database.close();
rmSync(output, { force: true });
renameSync(temporary, output);

const bytes = readFileSync(output);
const manifest = {
  schemaVersion: CONTENT_SCHEMA_VERSION,
  contentVersion,
  sha256: sha256(bytes),
  bytes: bytes.length,
  sourcesFetched: lock.fetched,
  counts: {
    ayat: ayat.length,
    words: words.length,
    wordsWithMeaning: words.filter((word) => word.meaning !== null).length,
    asbab: asbab.length,
    fawaid: fawaid.length,
    similar: similar.length,
    similarItems: similar.reduce((sum, group) => sum + group.items.length, 0),
  },
  mushafs: MUSHAFS.map((info) => ({ id: info.id, slug: info.slug, pages: info.pages })),
};
mkdirSync(dirname(manifestPath), { recursive: true });
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(
  `words: ${words.length} (${manifest.counts.wordsWithMeaning} with a meaning; ${realigned} ayat realigned)`,
);
console.log(
  `similar: ${similar.length} ayat, ${manifest.counts.similarItems} similar ayat; highlights placed in ${placed} quotes, not in ${unplaced}`,
);
console.log(`asbab: ${asbab.length} ayat; fawaid: ${fawaid.length}`);
console.log(
  `tajweed: ${tajweed.length} words coloured; spellings that could not be matched: ` +
    `${tajweedMissed.hafs} Hafs, ${tajweedMissed.indopak} IndoPak`,
);
console.log(
  `content ${contentVersion}: ${(bytes.length / 1024 / 1024).toFixed(1)} MB → assets/quran/content.db`,
);
