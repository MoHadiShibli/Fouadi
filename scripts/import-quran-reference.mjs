// Builds the offline Qur'an reference used by the app from pinned
// TarteelAI/quran-assets files (Tanzil metadata, CC BY 3.0):
//   src/quran/data/reference.json  surah names + per-ayah word counts
//   src/quran/data/pages.json      604 page ranges (navigation only)
//   src/quran/data/divisions.json  30 juz + 60 hizb start keys
//   src/quran/data/quarters.json   240 quarters of the hizb, start keys
//   src/quran/data/manifest.json   checksums and totals
//   assets/licenses/tanzil-metadata-upstream.txt  upstream notice, verbatim
//
// Downloads data only; no upstream code is executed. Every source file is
// verified against a pinned SHA-256. No Qur'an text is written.
//
// Usage: node scripts/import-quran-reference.mjs [--check]

import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const revision = 'a5284b17034d36567e4a4bac982a17ba56837448';
const base = `https://raw.githubusercontent.com/TarteelAI/quran-assets/${revision}/`;
const SOURCES = {
  surahInfo: [
    'metadata/surah-info.json',
    '14907dccb22e6c87b10dc410809366dc33a35d4074374d7d1cfb8cc112ab41dd',
  ],
  ayahCounts: [
    'metadata/ayah-count-per-surah-map.json',
    '9efa28c8418237695ab42158bc2548e2c17a4d41950a86e291bfc25bb93f5169',
  ],
  notice: [
    'metadata/README.md',
    '9bae7b5154ef4d14531be85fe3371946ac2fab26b3d35b5bc080d2700b04fee1',
  ],
  text: [
    'text/quran-simple-clean.json',
    '33359ae2a38062429a423f2ac61532213f3b36d2cb7d7c51fd7c6c0df80e2670',
  ],
  pages: [
    'metadata/page-indices-lookup.json',
    'a0a98c20a4baa67782c77d231b5e520dcc8ab1c9d7f071e8449771f00de9734d',
  ],
  juz: [
    'metadata/juz-info.json',
    'ca5cfe329db9c72968fe79e19b790dc4af079a296a64b15761fae4e720835600',
  ],
  hizb: [
    'metadata/hizb-info.json',
    'd432f2733afc3af29915270b0ed7823952f85a09d0ed54f67c45955b4b37182f',
  ],
  quarters: [
    'metadata/quran-data.js',
    '4e6ef95731235bc5fbc5ab24090f0cf4c0c7910c380de337fc3678108d1c2af1',
  ],
  marks: [
    'text/quran-uthmani.json',
    'f3733d584d128c5e2851cc043ed9a4e720a9e4fefbbca3a3bc8042c4b0d7d6e6',
  ],
};

const REFERENCE_ID = 'tarteel-quran-assets-a5284b17-wordcounts-v1';
const PAGES_ID = 'tarteel-quran-assets-a5284b17-pages-v1';
const DIVISIONS_ID = 'tarteel-quran-assets-a5284b17-divisions-v1';
const QUARTERS_ID = 'tarteel-quran-assets-a5284b17-quarters-v1';
const ATTRIBUTION =
  'Quran Metadata (ver 1.0), Copyright (C) 2008-2009 Tanzil.info, CC BY 3.0, via TarteelAI/quran-assets';

const out = {
  reference: resolve(root, 'src/quran/data/reference.json'),
  pages: resolve(root, 'src/quran/data/pages.json'),
  divisions: resolve(root, 'src/quran/data/divisions.json'),
  quarters: resolve(root, 'src/quran/data/quarters.json'),
  manifest: resolve(root, 'src/quran/data/manifest.json'),
  notice: resolve(root, 'assets/licenses/tanzil-metadata-upstream.txt'),
};

const checkOnly = process.argv.includes('--check');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const invariant = (condition, message) => {
  if (!condition) throw new Error(message);
};

const downloaded = Object.fromEntries(
  await Promise.all(
    Object.entries(SOURCES).map(async ([name, [path, expected]]) => {
      const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(30_000) });
      invariant(response.ok, `Download failed: ${path} (${response.status})`);
      const bytes = Buffer.from(await response.arrayBuffer());
      invariant(sha256(bytes) === expected, `Checksum mismatch: ${path}`);
      return [name, bytes];
    }),
  ),
);
const json = (name) => JSON.parse(downloaded[name].toString('utf8'));

// --- Word-count reference -------------------------------------------------
const metadata = json('surahInfo');
const ayahCounts = json('ayahCounts');
const text = json('text');
const notice = downloaded.notice.toString('utf8');
invariant(notice.includes('Copyright (C) 2008-2009 Tanzil.info'), 'Missing upstream copyright');
invariant(notice.includes('Creative Commons Attribution 3.0'), 'Unexpected licence notice');

const ids = (length) => Array.from({ length }, (_, index) => String(index + 1));
const sameKeys = (record, keys) => JSON.stringify(Object.keys(record)) === JSON.stringify(keys);
invariant(sameKeys(metadata, ids(114)), 'Surah IDs must be exactly 1 through 114');
invariant(sameKeys(ayahCounts, ids(114)), 'Ayah-count map has unexpected IDs');
invariant(sameKeys(text, ids(114)), 'Validation text has unexpected surah IDs');

let totalAyahs = 0;
let totalWords = 0;
const surahs = ids(114).map((surahKey) => {
  const item = metadata[surahKey];
  const count = item.numAyahs;
  invariant(Number.isSafeInteger(count) && count > 0, `Invalid ayah count: ${surahKey}`);
  invariant(count === ayahCounts[surahKey], `Ayah-count map disagrees: ${surahKey}`);
  invariant(/[؀-ۿ]/u.test(item.nameAr ?? ''), `Missing Arabic name: ${surahKey}`);
  invariant(sameKeys(item.ayahs, ids(count)), `Ayah IDs missing or duplicated: ${surahKey}`);
  invariant(sameKeys(text[surahKey], ids(count)), `Validation text ayahs disagree: ${surahKey}`);
  const wordCounts = ids(count).map((ayahKey) => {
    const words = item.ayahs[ayahKey].wordCount;
    invariant(
      Number.isSafeInteger(words) && words > 0,
      `Invalid word count: ${surahKey}:${ayahKey}`,
    );
    const tokens = text[surahKey][ayahKey].trim().split(/\s+/u).length;
    invariant(tokens === words, `Word convention differs: ${surahKey}:${ayahKey}`);
    totalWords += words;
    return words;
  });
  totalAyahs += count;
  return { surahId: Number(surahKey), nameAr: item.nameAr, wordCounts };
});
invariant(totalAyahs === 6_236, `Expected 6,236 ayahs; got ${totalAyahs}`);
invariant(totalWords === 77_800, `Expected 77,800 reference words; got ${totalWords}`);

const ayahCountOf = (surahId) => surahs[surahId - 1].wordCounts.length;
const ordinal = (surahId, ayah) => {
  invariant(
    surahId >= 1 && surahId <= 114 && ayah >= 1 && ayah <= ayahCountOf(surahId),
    `Bad ayah ${surahId}:${ayah}`,
  );
  let index = 0;
  for (let s = 1; s < surahId; s += 1) index += ayahCountOf(s);
  return index + ayah - 1;
};

let existing;
try {
  existing = JSON.parse(await readFile(out.reference, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const reference = {
  schemaVersion: 1,
  id: REFERENCE_ID,
  provenance: {
    provider: 'Tanzil.info metadata via TarteelAI/quran-assets',
    sourceUrl: `https://github.com/TarteelAI/quran-assets/tree/${revision}/metadata`,
    revision,
    retrievedAt: existing?.provenance?.retrievedAt ?? new Date().toISOString(),
    edition:
      'Pinned quran-assets 114-surah / 6,236-ayah numbered reference. No printed Mushaf edition or riwayah is declared by the source; no page edition is implied.',
    wordCountingConvention:
      'Unchanged per-ayah wordCount from metadata/surah-info.json; all 6,236 values checked against whitespace-delimited tokens in text/quran-simple-clean.json at the same revision (77,800 total). 1:1 includes the basmalah; separate opening basmalahs are not counted. A source-specific token convention, not a universal linguistic word count.',
    sourceFiles: ['surahInfo', 'ayahCounts', 'notice', 'text'].map((name) => ({
      path: SOURCES[name][0],
      sha256: SOURCES[name][1],
    })),
    attributions: [ATTRIBUTION],
  },
  surahs,
};

// --- Pages ------------------------------------------------------------------
const pageSource = json('pages');
invariant(Array.isArray(pageSource) && pageSource.length === 604, 'Expected 604 pages');
let expectedStart = 0;
const pageList = pageSource.map((page, index) => {
  const start = ordinal(page.start.surah, page.start.ayah);
  const end = ordinal(page.end.surah, page.end.ayah);
  invariant(start === expectedStart, `Page ${index + 1} does not continue the previous page`);
  invariant(end >= start, `Page ${index + 1} ends before it starts`);
  expectedStart = end + 1;
  return [`${page.start.surah}:${page.start.ayah}`, `${page.end.surah}:${page.end.ayah}`];
});
invariant(expectedStart === totalAyahs, 'Pages do not cover every ayah exactly once');

const pages = {
  schemaVersion: 1,
  id: PAGES_ID,
  referenceBundleId: REFERENCE_ID,
  provenance: {
    revision,
    sourceFile: { path: SOURCES.pages[0], sha256: SOURCES.pages[1] },
    attribution: ATTRIBUTION,
    edition:
      'Source 604-page numbering. Edition-specific navigation metadata, never ayah identity.',
  },
  pages: pageList,
};

// --- Juz and hizb -------------------------------------------------------------
const startKeys = (source, count, label) => {
  invariant(sameKeys(source, ids(count)), `${label}: expected ${count} entries`);
  let previous = -1;
  return ids(count).map((id) => {
    const { surahNum, ayahNum } = source[id];
    const index = ordinal(surahNum, ayahNum);
    invariant(index > previous, `${label} ${id} is not after the previous start`);
    previous = index;
    return `${surahNum}:${ayahNum}`;
  });
};
const juz = startKeys(json('juz'), 30, 'Juz');
const hizb = startKeys(json('hizb'), 60, 'Hizb');
invariant(juz[0] === '1:1' && hizb[0] === '1:1', 'Divisions must start at 1:1');
juz.forEach((key, index) =>
  invariant(hizb[index * 2] === key, `Juz ${index + 1} must start a hizb`),
);

const divisions = {
  schemaVersion: 1,
  id: DIVISIONS_ID,
  referenceBundleId: REFERENCE_ID,
  provenance: {
    revision,
    sourceFiles: ['juz', 'hizb'].map((name) => ({
      path: SOURCES[name][0],
      sha256: SOURCES[name][1],
    })),
    attribution: ATTRIBUTION,
  },
  juz,
  hizb,
};

// --- Quarters of the hizb ----------------------------------------------------
// The list is written as JavaScript. Its [surah, ayah] pairs are read as text, never run; the last
// one is the end of the Qur'an.
const quarterList = /QuranData\.HizbQaurter = \[([^;]*)\];/.exec(
  downloaded.quarters.toString('utf8'),
);
invariant(quarterList, 'The list of quarters is missing');
const listed = [...quarterList[1].matchAll(/\[(\d+), (\d+)\]/g)].map(([, s, a]) => `${s}:${a}`);
invariant(listed.pop() === '115:1', 'The list of quarters has an unexpected end');
// The list opens a quarter at 15:50 where the text itself has the mark ۞ at 15:49: the text's mark
// is followed.
invariant(listed.includes('15:50'), 'The list of quarters has changed at 15:50');
const rub = listed.map((key) => (key === '15:50' ? '15:49' : key));
invariant(rub.length === 240 && new Set(rub).size === 240, `Expected 240 quarters: ${rub.length}`);
rub.reduce((previous, key) => {
  const index = ordinal(...key.split(':').map(Number));
  invariant(index > previous, `Quarter ${key} is not after the previous start`);
  return index;
}, -1);
hizb.forEach((key, index) =>
  invariant(rub[index * 4] === key, `Hizb ${index + 1} must start a quarter`),
);
// The text marks a quarter with ۞, except where it opens a surah.
const marked = new Set(
  Object.entries(json('marks')).flatMap(([s, ayat]) =>
    Object.entries(ayat).flatMap(([a, words]) => (words.startsWith('\u06DE') ? [`${s}:${a}`] : [])),
  ),
);
for (const key of marked) invariant(rub.includes(key), `The text marks a quarter at ${key}`);
for (const key of rub)
  invariant(marked.has(key) || key.endsWith(':1'), `The text has no mark at quarter ${key}`);

const quarters = {
  schemaVersion: 1,
  id: QUARTERS_ID,
  referenceBundleId: REFERENCE_ID,
  provenance: {
    revision,
    sourceFiles: ['quarters', 'marks'].map((name) => ({
      path: SOURCES[name][0],
      sha256: SOURCES[name][1],
    })),
    attribution: ATTRIBUTION,
    edition:
      'The list of metadata/quran-data.js, checked against the marks (U+06DE) of text/quran-uthmani.json at the same revision. They differ once: the list has 15:50 and the text marks 15:49, which is followed.',
  },
  rub,
};

const manifest = {
  schemaVersion: 1,
  referenceBundleId: REFERENCE_ID,
  checksums: {
    'reference.json': sha256(JSON.stringify(reference)),
    'pages.json': sha256(JSON.stringify(pages)),
    'divisions.json': sha256(JSON.stringify(divisions)),
    'quarters.json': sha256(JSON.stringify(quarters)),
  },
  checksumConvention: 'SHA-256 of UTF-8 JSON.stringify(parsed file) without indentation.',
  totals: {
    surahs: 114,
    ayahs: totalAyahs,
    words: totalWords,
    pages: 604,
    juz: 30,
    hizb: 60,
    quarters: 240,
  },
  license: {
    id: 'CC-BY-3.0',
    url: 'https://creativecommons.org/licenses/by/3.0/',
    notice: 'assets/licenses/tanzil-metadata-upstream.txt',
  },
  quranTextIncluded: false,
};

const outputs = [
  [out.reference, `${JSON.stringify(reference, null, 2)}\n`],
  [out.pages, `${JSON.stringify(pages, null, 2)}\n`],
  [out.divisions, `${JSON.stringify(divisions, null, 2)}\n`],
  [out.quarters, `${JSON.stringify(quarters, null, 2)}\n`],
  [out.manifest, `${JSON.stringify(manifest, null, 2)}\n`],
  [out.notice, downloaded.notice],
];

if (checkOnly) {
  for (const [path, content] of outputs) {
    const saved = await readFile(path);
    invariant(
      saved.equals(Buffer.from(content)),
      `Committed file differs from regenerated source: ${path}`,
    );
  }
} else {
  for (const [path, content] of outputs) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content);
  }
}

console.log(
  `${checkOnly ? 'Verified' : 'Imported'} ${REFERENCE_ID}: 114 surahs, ${totalAyahs} ayahs, ${totalWords} words, 604 pages, 30 juz, 60 hizb, 240 quarters.`,
);
