// Downloads the outside sources the Qur'an content database is built from into the
// git-ignored tmp/sources/, then records a SHA-256 for every file in
// tmp/sources/lock.json. The build (scripts/build-quran-content.ts) refuses inputs
// that differ from scripts/content/sources.lock.json, so a source that changes
// upstream is noticed and re-checked (docs/content.md) before it reaches the app.
//
// Usage:
//   node scripts/content/fetch-sources.mjs [--only=layouts,tajweed,tajweed-verses,words-en,pagefonts,hefz,tanzil,tafsir,fonts]
//   node scripts/content/fetch-sources.mjs --lock   (adopt tmp/sources/lock.json as the pin)

import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'tmp', 'sources');
const args = new Map(
  process.argv.slice(2).map((arg) => {
    const [key, value] = arg.replace(/^--/, '').split('=');
    return [key, value ?? 'true'];
  }),
);
const only = args.has('only') ? new Set(args.get('only').split(',')) : null;
const wanted = (name) => only === null || only.has(name);

const SURAHS = 114;
const QURAN_ASSETS =
  'https://raw.githubusercontent.com/TarteelAI/quran-assets/a5284b17034d36567e4a4bac982a17ba56837448';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchBytes(url, attempt = 1) {
  let response;
  try {
    response = await fetch(url, {
      headers: { 'User-Agent': 'quran-content-build' },
    });
  } catch (error) {
    // A dropped connection: wait and try again, a few times.
    if (attempt >= 5) throw error;
    await sleep(2000 * attempt);
    return fetchBytes(url, attempt + 1);
  }
  if (!response.ok) {
    if (attempt < 4 && response.status >= 500) {
      await sleep(1000 * attempt);
      return fetchBytes(url, attempt + 1);
    }
    throw new Error(`${response.status} ${url}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

function save(path, bytes) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
}

/** Fetches unless the file is already there (re-run with the folder deleted to refresh). */
async function fetchTo(path, url) {
  if (existsSync(path) && statSync(path).size > 0) return;
  save(path, await fetchBytes(url));
}

// quran.com's API (api.qurancdn.com/api/qdc, the one its own site reads): every word
// of every surah with its page and line in one mushaf layout, and the text that
// mushaf draws for it — a glyph code for the Madinah page fonts, Unicode for the
// others. Ids are quran.com's (types/QuranReader.ts in quran.com-frontend-next).
const MUSHAFS = [
  1, // Madinah 1421 (QCF V2 page fonts), 604 pages
  2, // Madinah 1405 (QCF V1 page fonts), 604 pages
  19, // Madinah 1441 coloured for tajweed (QCF V4 page fonts), 604 pages
  5, // KFGQPC Hafs (one Unicode font), 604 pages
  6, // IndoPak, 15 lines (one Nastaleeq font), 610 pages
  7, // IndoPak, 16 lines, 548 pages
];

async function layouts() {
  for (const mushaf of MUSHAFS) {
    // The 1421 layout also brings each word's Uthmani and simple spelling, for
    // matching, hints and screen readers.
    const extra = mushaf === 1 ? ',text_uthmani,text_imlaei_simple' : '';
    for (let surah = 1; surah <= SURAHS; surah += 1) {
      const path = join(out, 'qdc', `m${mushaf}`, `${String(surah).padStart(3, '0')}.json`);
      if (existsSync(path)) continue;
      const url =
        `https://api.qurancdn.com/api/qdc/verses/by_chapter/${surah}?words=true&per_page=all` +
        `&mushaf=${mushaf}&word_fields=verse_key,position,page_number,line_number,text${extra}` +
        '&fields=page_number,juz_number,hizb_number,rub_el_hizb_number';
      const data = JSON.parse((await fetchBytes(url)).toString('utf8'));
      if (data.pagination.total_pages > 1) throw new Error(`surah ${surah} came in pages`);
      // Keep only what the build reads, in a stable shape.
      const verses = data.verses.map((verse) => ({
        key: verse.verse_key,
        page: verse.page_number,
        juz: verse.juz_number,
        hizb: verse.hizb_number,
        rub: verse.rub_el_hizb_number,
        words: verse.words.map((word) => {
          const row = [
            word.position,
            word.char_type_name,
            word.page_number,
            word.line_number,
            word.text,
          ];
          return mushaf === 1 ? [...row, word.text_uthmani, word.text_imlaei_simple] : row;
        }),
      }));
      save(path, JSON.stringify({ mushaf, surah, verses }));
      await sleep(250);
    }
    console.log(`quran.com layouts: mushaf ${mushaf} done`);
  }
}

// quran.com's tajweed markup for every word (`<rule class=…>`), in the KFGQPC Hafs
// spelling: what Tarteel colours a page with, whatever the mushaf.
async function tajweed() {
  for (let surah = 1; surah <= SURAHS; surah += 1) {
    const path = join(out, 'qdc', 'tajweed', `${String(surah).padStart(3, '0')}.json`);
    if (existsSync(path)) continue;
    const url =
      `https://api.qurancdn.com/api/qdc/verses/by_chapter/${surah}?words=true&per_page=all` +
      '&word_fields=text_uthmani_tajweed';
    const data = JSON.parse((await fetchBytes(url)).toString('utf8'));
    if (data.pagination.total_pages > 1) throw new Error(`surah ${surah} came in pages`);
    const verses = data.verses.map((verse) => ({
      key: verse.verse_key,
      words: verse.words.map((word) =>
        word.char_type_name === 'word' ? (word.text_uthmani_tajweed ?? null) : null,
      ),
    }));
    save(path, JSON.stringify({ surah, verses }));
    await sleep(250);
  }
  console.log('quran.com tajweed: done');
}

// Use the full-verse annotation for text rendering. The word field has a
// different segmentation in 8:6 and even labels its last annotated word as the
// end marker, so its array positions cannot safely identify a mushaf's words.
async function tajweedVerses() {
  for (let surah = 1; surah <= SURAHS; surah += 1) {
    const path = join(out, 'qdc', 'tajweed-verses', `${String(surah).padStart(3, '0')}.json`);
    if (existsSync(path)) continue;
    const url =
      `https://api.qurancdn.com/api/qdc/verses/by_chapter/${surah}?per_page=all` +
      '&fields=text_uthmani_tajweed';
    const data = JSON.parse((await fetchBytes(url)).toString('utf8'));
    if (data.pagination.total_pages > 1) throw new Error(`surah ${surah} came in pages`);
    const verses = data.verses.map((verse) => {
      if (typeof verse.text_uthmani_tajweed !== 'string' || !verse.text_uthmani_tajweed)
        throw new Error(`${verse.verse_key}: missing full-verse tajweed`);
      return { key: verse.verse_key, text: verse.text_uthmani_tajweed };
    });
    save(path, JSON.stringify({ surah, verses }));
    await sleep(250);
  }
  console.log('quran.com full-verse tajweed: done');
}

// Every page font of the three Madinah prints, compressed (WOFF2): the 1405 (v1) and
// 1421 (v2) prints, and the 1441 tajweed print (v4). Only V4 carries colour layers;
// the older prints keep their original monochrome fonts.
const PAGE_FONT_URLS = {
  v1: (page) => `https://static.qurancdn.com/fonts/quran/hafs/v1/woff2/p${page}.woff2`,
  v2: (page) => `https://static.qurancdn.com/fonts/quran/hafs/v2/woff2/p${page}.woff2`,
  v4: (page) => `https://quran.com/fonts/quran/hafs/v4/colrv1/woff2/p${page}.woff2`,
};

async function pagefonts() {
  for (const [print, url] of Object.entries(PAGE_FONT_URLS)) {
    for (let page = 1; page <= 604; page += 1) {
      await fetchTo(join(out, 'pagefonts', print, `p${page}.woff2`), url(page));
      await sleep(100);
    }
    console.log(`page fonts: ${print} done`);
  }
}

// الحفظ الميسر's public data: similar ayat with their commentary, the encyclopedia
// catalogue, and the verse index.
// quran.com's English word by word: each word's gloss and its transliteration, for
// the word popover in the English interface and the translation view. The source
// of these texts is not stated by quran.com; see docs/content.md.
async function wordsEn() {
  for (let surah = 1; surah <= SURAHS; surah += 1) {
    const path = join(out, 'qdc', 'words-en', `${String(surah).padStart(3, '0')}.json`);
    if (existsSync(path)) continue;
    const url =
      `https://api.qurancdn.com/api/qdc/verses/by_chapter/${surah}?words=true&per_page=all` +
      '&word_translation_language=en&word_fields=position';
    const data = JSON.parse((await fetchBytes(url)).toString('utf8'));
    if (data.pagination.total_pages > 1) throw new Error(`surah ${surah} came in pages`);
    const verses = data.verses.map((verse) => ({
      key: verse.verse_key,
      words: verse.words
        .filter((word) => word.char_type_name === 'word')
        .map((word) => [
          word.position,
          word.transliteration?.text ?? null,
          word.translation?.text ?? null,
        ]),
    }));
    save(path, JSON.stringify({ surah, verses }));
    await sleep(250);
  }
  console.log('quran.com English words: done');
}

async function hefz() {
  await fetchTo(
    join(out, 'hefz', 'al_mws3a_link.json'),
    'https://hefzmoyaser.com/data/al_mws3a_link.json',
  );
  await fetchTo(
    join(out, 'hefz', 'verse_search.json'),
    'https://hefzmoyaser.com/data/verse_search.json',
  );
  for (let surah = 1; surah <= SURAHS; surah += 1) {
    const path = join(out, 'hefz', 'similarities', `${String(surah).padStart(3, '0')}.json`);
    try {
      await fetchTo(path, `https://hefzmoyaser.com/data/similarities_new/${surah}.json`);
    } catch (error) {
      console.log(`hefz similarities ${surah}: ${error.message}`);
    }
    await sleep(150);
  }
}

// Tanzil's Uthmani and simple texts, as pinned in quran-assets (same revision as the
// reference), and Saheeh International's English meanings as Tanzil distributes them.
async function tanzil() {
  for (const name of ['quran-uthmani.json', 'quran-simple-clean.json', 'README.md']) {
    await fetchTo(join(out, 'tanzil', name), `${QURAN_ASSETS}/text/${name}`);
  }
  await fetchTo(join(out, 'tanzil', 'en.sahih.txt'), 'https://tanzil.net/trans/en.sahih');
}

// Tafsir Center for Quranic Studies (CC BY 4.0).
async function tafsir() {
  const base = 'https://huggingface.co/datasets/tafsircenter/tafsir-mcp-data/resolve/main';
  await fetchTo(join(out, 'tafsircenter', 'README.md'), `${base}/README.md`);
  await fetchTo(join(out, 'tafsircenter', 'quran.db'), `${base}/quran.db`);
}

// The mushaf fonts as quran.com serves them, for the Mushaf spike: the KFGQPC page
// fonts (v1, v2, v4 coloured) for a few pages that test the layout (opening pages,
// a surah start, the last page), and the two single fonts (KFGQPC Hafs, IndoPak).
async function fonts() {
  for (const page of [1, 2, 3, 50, 187, 293, 562, 582, 604]) {
    for (const version of ['v1', 'v2']) {
      await fetchTo(
        join(out, 'fonts', version, `p${page}.ttf`),
        `https://static.qurancdn.com/fonts/quran/hafs/${version}/ttf/p${page}.ttf`,
      );
    }
    await fetchTo(
      join(out, 'fonts', 'v4', `p${page}.ttf`),
      `https://quran.com/fonts/quran/hafs/v4/colrv1/ttf/p${page}.ttf`,
    );
  }
  await fetchTo(
    join(out, 'fonts', 'hafs', 'UthmanicHafs1Ver18.ttf'),
    'https://static.qurancdn.com/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.ttf',
  );
  await fetchTo(
    join(out, 'fonts', 'indopak', 'indopak-nastaleeq-waqf-lazim-v4.2.1.ttf'),
    'https://quran.com/fonts/quran/hafs/nastaleeq/indopak/indopak-nastaleeq-waqf-lazim-v4.2.1.ttf',
  );
  // Each print's surah frame and basmala, from the KFGQPC mirror the app pins, and the
  // surah-header faces from Tarteel's QUL (scripts/content/mushaf_fonts.py ships them).
  const qpc =
    'https://raw.githubusercontent.com/nuqayah/qpc-fonts/8a4f39d563ea69c994416a1692827e38156c548d';
  const qul = 'https://static-cdn.tarteel.ai/qul/fonts/surah-names';
  for (const [name, url] of [
    ['QCF_BSML.ttf', `${qpc}/mushaf/QCF_BSML.TTF`],
    ['QCF2BSML.ttf', `${qpc}/mushaf-v2/QCF2BSML.ttf`],
    ['QCF_SurahHeader_COLOR-Regular.ttf', `${qul}/surah-header/QCF_SurahHeader_COLOR-Regular.ttf`],
    ['surah-name-v2.ttf', `${qul}/v2/surah-name-v2.ttf`],
    ['surah-name-v4.ttf', `${qul}/v4/surah-name-v4.ttf`],
  ]) {
    await fetchTo(join(out, 'fonts', 'headers', name), url);
  }
}

function lock() {
  const files = {};
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name !== 'lock.json') {
        files[relative(out, path).split('\\').join('/')] = createHash('sha256')
          .update(readFileSync(path))
          .digest('hex');
      }
    }
  };
  walk(out);
  writeFileSync(join(out, 'lock.json'), `${JSON.stringify(files, null, 1)}\n`);
  console.log(`lock: ${Object.keys(files).length} files`);
  return files;
}

if (args.has('lock')) {
  const files = lock();
  writeFileSync(
    join(root, 'scripts', 'content', 'sources.lock.json'),
    `${JSON.stringify({ fetched: new Date().toISOString().slice(0, 10), files }, null, 1)}\n`,
  );
  console.log('pinned scripts/content/sources.lock.json');
} else {
  if (wanted('tanzil')) await tanzil();
  if (wanted('fonts')) await fonts();
  if (wanted('tafsir')) await tafsir();
  if (wanted('hefz')) await hefz();
  if (wanted('layouts')) await layouts();
  if (wanted('tajweed')) await tajweed();
  if (wanted('tajweed') || wanted('tajweed-verses')) await tajweedVerses();
  if (wanted('words-en')) await wordsEn();
  if (wanted('pagefonts')) await pagefonts();
  lock();
}
