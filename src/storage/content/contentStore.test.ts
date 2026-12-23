import { describe, expect, it } from 'vitest';

import { buildLayout } from '../../../scripts/content/layout';
import { writeContent, type ContentInput } from '../../../scripts/content/write';
import { NodeSqliteDatabase } from '../nodeSqlite';
import { StorageError } from '../sql';
import { openContentStore } from './contentStore';
import { CONTENT_SCHEMA_VERSION } from './schema';

/** Three ayat of a five-line mushaf: a header, then text. */
const layout = buildLayout(
  [
    {
      key: '1:1',
      words: [
        [1, 'word', 1, 2, 'a1'],
        [2, 'word', 1, 2, 'a2'],
        [3, 'end', 1, 2, '١'],
      ],
    },
    {
      key: '1:2',
      words: [
        [1, 'word', 1, 2, 'b1'],
        [2, 'word', 1, 3, 'b2'],
        [3, 'end', 1, 3, '٢'],
      ],
    },
    {
      key: '2:1',
      words: [
        [1, 'word', 2, 3, 'c1'],
        [2, 'end', 2, 3, '١'],
      ],
    },
  ],
  5,
);

const input: ContentInput = {
  contentVersion: 'test-1',
  ayat: [
    { hafs: 'a1 a2 ١', simple: 'a1 a2', units: 3 },
    { hafs: 'b1 b2 ٢', simple: 'b1 b2', units: 3 },
    { hafs: 'c1 ١', simple: 'c1', units: 2 },
  ],
  words: [
    {
      ordinal: 0,
      position: 1,
      hafs: 'a1',
      simple: 'a1',
      meaning: 'معنى',
      root: 'جذر',
      rootCount: 12,
      translit: 'qul',
      gloss: 'Say',
    },
    {
      ordinal: 0,
      position: 2,
      hafs: 'a2',
      simple: 'a2',
      meaning: null,
      root: null,
      rootCount: null,
      translit: null,
      gloss: null,
    },
    {
      ordinal: 1,
      position: 1,
      hafs: 'b1',
      simple: 'b1',
      meaning: null,
      root: null,
      rootCount: null,
      translit: 'huwa',
      gloss: 'He',
    },
  ],
  mushafs: [
    {
      info: { id: 1, slug: 'madinah-1421', pages: 2, lines: 5, font: 'qcf-v2' },
      layout,
      unitsPerEm: 2048,
    },
  ],
  tajweedGlyphs: [
    { mushaf: 1, ordinal: 0, position: 2, regions: [[7, 10, -50, 400, 900]] },
    { mushaf: 1, ordinal: 2, position: 1, regions: [[3, 0, 0, 10, 10]] },
  ],
  books: [
    { id: 'muyassar', texts: ['تفسير ١', 'تفسير ٢', null] },
    { id: 'sahih-en', texts: ['one', 'two', 'three'] },
  ],
  asbab: [{ ordinal: 1, body: 'رواية ⟦1⟧', notes: ['أخرجه البخاري'] }],
  fawaid: [
    { page: 1, seq: 0, first: 0, last: 1, text: 'فائدة أولى' },
    { page: 1, seq: 1, first: 0, last: 1, text: 'فائدة ثانية' },
    { page: 2, seq: 0, first: 2, last: 2, text: 'فائدة الصفحة الثانية' },
  ],
  surahs: [
    {
      surah: 1,
      aim: 'مقصد السورة',
      revelation: 'makki',
      order: 5,
      names: { body: 'أسماؤها ⟦1⟧', notes: ['انظر'], cut: false },
      nuzool: { body: 'نزولها', notes: [], cut: true },
      kind: 'المثاني',
      sajdah: [],
      words: 29,
      letters: 139,
    },
  ],
  quarters: [0, 2],
  tajweed: [
    { script: 'hafs', ordinal: 0, position: 1, spans: [[0, 1, 'ham_wasl']] },
    {
      script: 'hafs',
      ordinal: 1,
      position: 2,
      spans: [
        [0, 2, 'ghunnah'],
        [3, 4, 'madda_normal'],
      ],
    },
    { script: 'indopak', ordinal: 0, position: 1, spans: [[0, 2, 'ham_wasl']] },
  ],
  similar: [
    {
      ordinal: 0,
      segments: [
        ['black', 'a1'],
        ['red', 'a2'],
      ],
      marks: [[2, 2]],
      comment: 'الوحيدة في القرآن.',
      opening: [],
      spotlights: ['لطيفة'],
      items: [{ target: 2, segments: [['red', 'c1']], marks: null }],
    },
  ],
};

async function open(change?: (database: NodeSqliteDatabase) => void) {
  const database = new NodeSqliteDatabase();
  writeContent(database.connection, input);
  change?.(database);
  return openContentStore(database);
}

describe('the content database', () => {
  it('opens with its versions, and refuses another schema', async () => {
    const store = await open();
    expect(store.meta).toEqual({ schemaVersion: CONTENT_SCHEMA_VERSION, contentVersion: 'test-1' });

    await expect(
      open((database) =>
        database.connection.exec("UPDATE meta SET value = '999' WHERE key = 'schemaVersion'"),
      ),
    ).rejects.toMatchObject({ code: 'newer-schema' });
    await expect(
      open((database) => database.connection.exec("DELETE FROM meta WHERE key = 'contentVersion'")),
    ).rejects.toBeInstanceOf(StorageError);
    await expect(openContentStore(new NodeSqliteDatabase())).rejects.toMatchObject({
      code: 'corrupt',
    });
  });

  it('lists its mushafs and reads a page as lines of placed units', async () => {
    const store = await open();
    expect(await store.mushafs()).toEqual([
      { id: 1, slug: 'madinah-1421', pages: 2, lines: 5, font: 'qcf-v2', unitsPerEm: 2048 },
    ]);
    expect(await store.page(1, 1)).toEqual([
      { line: 1, kind: 'surah', surah: 1, units: [] },
      {
        line: 2,
        kind: 'text',
        surah: null,
        units: [
          { text: 'a1', end: false, ordinal: 0, position: 1 },
          { text: 'a2', end: false, ordinal: 0, position: 2 },
          { text: '١', end: true, ordinal: 0, position: 3 },
          { text: 'b1', end: false, ordinal: 1, position: 1 },
        ],
      },
      {
        line: 3,
        kind: 'text',
        surah: null,
        units: [
          { text: 'b2', end: false, ordinal: 1, position: 2 },
          { text: '٢', end: true, ordinal: 1, position: 3 },
        ],
      },
    ]);
    expect((await store.page(1, 2)).map((line) => `${line.line}:${line.kind}`)).toEqual([
      '1:surah',
      '2:basmala',
      '3:text',
    ]);
    expect(await store.page(1, 9)).toEqual([]);
  });

  it('knows where an ayah opens in a mushaf', async () => {
    const store = await open();
    expect(await store.placeOf(1, 1)).toEqual({ page: 1, line: 2 });
    expect(await store.placeOf(1, 2)).toEqual({ page: 2, line: 3 });
    expect(await store.placeOf(1, 99)).toBeNull();
    expect(await store.placeOf(7, 0)).toBeNull();
  });

  it('finds the pages many ayat open on, at once', async () => {
    const store = await open();
    expect(await store.pagesOf(1, [1, 2, 99])).toEqual(
      new Map([
        [1, 1],
        [2, 2],
      ]),
    );
    expect(await store.pagesOf(1, [])).toEqual(new Map());
  });

  it('lists the quarters of the hizb with the ayah each opens on', async () => {
    const store = await open();
    expect(await store.quarters()).toEqual([
      { number: 1, ordinal: 0, hafs: 'a1 a2 ١' },
      { number: 2, ordinal: 2, hafs: 'c1 ١' },
    ]);
  });

  it('knows which surahs were revealed in Makkah and which in Madinah', async () => {
    const store = await open();
    expect(await store.revelations()).toEqual(new Map([[1, 'makki']]));
  });

  it('reads every surah’s aim, for the understanding test', async () => {
    const store = await open();
    expect(await store.aims()).toEqual(new Map([[1, 'مقصد السورة']]));
  });

  it('reads the reflections printed wholly within a span of ayat', async () => {
    const store = await open();
    expect(await store.fawaidWithin(0, 1)).toEqual([
      { first: 0, last: 1, text: 'فائدة أولى' },
      { first: 0, last: 1, text: 'فائدة ثانية' },
    ]);
    expect(await store.fawaidWithin(1, 2)).toEqual([
      { first: 2, last: 2, text: 'فائدة الصفحة الثانية' },
    ]);
  });

  it('reads ayat and their words', async () => {
    const store = await open();
    expect(await store.ayat(1, 2)).toEqual([
      { ordinal: 1, hafs: 'b1 b2 ٢', simple: 'b1 b2', units: 3 },
      { ordinal: 2, hafs: 'c1 ١', simple: 'c1', units: 2 },
    ]);
    expect(await store.words(0)).toEqual([
      {
        position: 1,
        hafs: 'a1',
        simple: 'a1',
        meaning: 'معنى',
        root: 'جذر',
        rootCount: 12,
        roots: [{ root: 'جذر', count: 12 }],
        translit: 'qul',
        gloss: 'Say',
      },
      {
        position: 2,
        hafs: 'a2',
        simple: 'a2',
        meaning: null,
        root: null,
        rootCount: null,
        roots: [],
        translit: null,
        gloss: null,
      },
    ]);
  });

  it('reads the words of a span of ayat, each with its ayah', async () => {
    const store = await open();
    const words = await store.wordsBetween(0, 1);
    expect(words.map((word) => [word.ordinal, word.position, word.translit])).toEqual([
      [0, 1, 'qul'],
      [0, 2, null],
      [1, 1, 'huwa'],
    ]);
  });

  it('reads a book over a span, skipping ayat it has no text for', async () => {
    const store = await open();
    expect(await store.books()).toEqual(['muyassar', 'sahih-en']);
    expect(await store.bookText('muyassar', 0, 2)).toEqual([
      { ordinal: 0, text: 'تفسير ١' },
      { ordinal: 1, text: 'تفسير ٢' },
    ]);
    expect(await store.bookText('tabari', 0, 2)).toEqual([]);
  });

  it('reads an ayah’s occasion of revelation with its footnotes', async () => {
    const store = await open();
    expect(await store.asbab(1)).toEqual({ body: 'رواية ⟦1⟧', notes: ['أخرجه البخاري'] });
    expect(await store.asbab(0)).toBeNull();
  });

  it('reads the reflections printed under an ayah’s page, in order', async () => {
    const store = await open();
    expect(await store.fawaid(1)).toEqual([
      { page: 1, text: 'فائدة أولى' },
      { page: 1, text: 'فائدة ثانية' },
    ]);
    expect(await store.fawaid(2)).toEqual([{ page: 2, text: 'فائدة الصفحة الثانية' }]);
  });

  it('reads a surah’s aim', async () => {
    const store = await open();
    expect(await store.surahInfo(1)).toEqual({
      surah: 1,
      aim: 'مقصد السورة',
      revelation: 'makki',
      revelationOrder: 5,
      names: { body: 'أسماؤها ⟦1⟧', notes: ['انظر'], cut: false },
      nuzool: { body: 'نزولها', notes: [], cut: true },
      kind: 'المثاني',
      sajdah: [],
      words: 29,
      letters: 139,
    });
    expect(await store.surahInfo(2)).toBeNull();
  });

  it('reads the tajweed rules of the words in a span of ayat, for one spelling', async () => {
    const store = await open();
    expect(await store.tajweed('indopak', 0, 1)).toEqual([
      { ordinal: 0, position: 1, spans: [[0, 2, 'ham_wasl']] },
    ]);
    expect(await store.tajweed('hafs', 0, 1)).toEqual([
      { ordinal: 0, position: 1, spans: [[0, 1, 'ham_wasl']] },
      {
        ordinal: 1,
        position: 2,
        spans: [
          [0, 2, 'ghunnah'],
          [3, 4, 'madda_normal'],
        ],
      },
    ]);
    expect(await store.tajweed('hafs', 2, 2)).toEqual([]);
  });

  it('reads the coloured regions of a page-font print’s words, for its tajweed', async () => {
    const store = await open();
    expect(await store.tajweedGlyphs(1, 0, 1)).toEqual([
      { ordinal: 0, position: 2, regions: [[7, 10, -50, 400, 900]] },
    ]);
    expect(await store.tajweedGlyphs(2, 0, 2)).toEqual([]);
  });

  it('reads an ayah’s similar ayat', async () => {
    const store = await open();
    expect(await store.similar(0)).toEqual({
      segments: [
        ['black', 'a1'],
        ['red', 'a2'],
      ],
      marks: [[2, 2]],
      comment: 'الوحيدة في القرآن.',
      opening: [],
      spotlights: ['لطيفة'],
      items: [{ target: 2, segments: [['red', 'c1']], marks: null }],
    });
    expect(await store.similar(1)).toBeNull();
  });

  it('reads every ayah’s two spellings for search', async () => {
    const store = await open();
    const rows = await store.searchRows();
    expect(rows.slice(0, 2)).toEqual([
      { ordinal: 0, simple: 'a1 a2', words: ['a1', 'a2'] },
      { ordinal: 1, simple: 'b1 b2', words: ['b1'] },
    ]);
  });

  it('reads which ayat of a range have similar ayat, and their marked words', async () => {
    const store = await open();
    expect(await store.similarMarks(0, 2)).toEqual(new Map([[0, [[2, 2]]]]));
    expect(await store.similarMarks(1, 2)).toEqual(new Map());
  });
});
