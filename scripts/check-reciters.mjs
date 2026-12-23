// Checks the main reciters' files on EveryAyah, before a release and whenever a reciter is added.
// For the first and last ayah of every surah: the file is there, and its length (its size over the
// bitrate in its folder's name) follows a reference recitation's timing for the same ayah (Itqan's
// Badr al-Turki, which times every ayah). A missing file, or one far longer or shorter than the
// reciter's usual pace against the reference, is reported: a misnumbered or swapped file stands out
// that way. It also gives each reciter's bytes a word over the files it checked: the figure
// content/reciters keeps as `bytesPerWord`, from which the app judges a surah's size before
// downloading it. Read-only: it only asks for file sizes and a public catalogue, carrying nothing
// about anyone.
//
//   node scripts/check-reciters.mjs            every main reciter
//   node scripts/check-reciters.mjs Husary Ali only folders containing "Husary" or "Ali"

import { readFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const reference = JSON.parse(readFileSync(new URL('src/quran/data/reference.json', root), 'utf8'));
const counts = reference.surahs.map((surah) => surah.wordCounts.length);
const wordsOf = (surah, ayah) => reference.surahs[surah - 1].wordCounts[ayah - 1];
const reciters = readFileSync(new URL('src/content/reciters.ts', root), 'utf8');
const only = process.argv.slice(2);
const folders = [...reciters.matchAll(/folder: '([^']+)'/g)]
  .map((match) => match[1])
  .filter((folder) => only.length === 0 || only.some((part) => folder.includes(part)));

const AT_ONCE = 6;
/** Against the reference, a file this many times the reciter's usual ratio, or less, is odd. */
const ODD = 2.2;

const three = (n) => String(n).padStart(3, '0');

async function size(url) {
  for (let tried = 1; tried <= 3; tried += 1) {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      if (response.status === 404) return null;
      if (response.ok) return Number(response.headers.get('content-length') ?? 0);
    } catch {
      // Tried again below.
    }
    await new Promise((resolve) => setTimeout(resolve, 800 * tried));
  }
  throw new Error(`no answer: ${url}`);
}

/** Badr al-Turki's length of every ayah, in seconds, by "surah:ayah". */
async function referenceLengths() {
  const response = await fetch('https://api.cms.itqan.dev/recitations/11/?page_size=114', {
    headers: { Accept: 'application/json' },
  });
  const lengths = new Map();
  for (const track of (await response.json()).results ?? []) {
    for (const timing of track.ayahs_timings ?? []) {
      lengths.set(timing.ayah_key, (timing.end_ms - timing.start_ms) / 1000);
    }
  }
  return lengths;
}

async function pool(items, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await work(items[index]);
      }
    }),
  );
  return results;
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

const lengths = await referenceLengths();
let problems = 0;
for (const folder of folders) {
  const kbps = Number(/(\d+)kbps/.exec(folder)?.[1] ?? 0);
  const ayat = counts.flatMap((count, i) => {
    const surah = i + 1;
    return count === 1
      ? [[surah, 1]]
      : [
          [surah, 1],
          [surah, count],
        ];
  });
  const found = await pool(ayat, async ([surah, ayah]) => ({
    surah,
    ayah,
    bytes: await size(`https://everyayah.com/data/${folder}/${three(surah)}${three(ayah)}.mp3`),
  }));
  const missing = found.filter((item) => item.bytes === null);
  const ratios = found
    .filter((item) => item.bytes && lengths.get(`${item.surah}:${item.ayah}`))
    .map((item) => ({
      ...item,
      ratio: (item.bytes * 8) / (kbps * 1000) / lengths.get(`${item.surah}:${item.ayah}`),
    }));
  const usual = median(ratios.map((item) => item.ratio));
  const present = found.filter((item) => item.bytes);
  const bytesPerWord = Math.round(
    present.reduce((sum, item) => sum + item.bytes, 0) /
      present.reduce((sum, item) => sum + wordsOf(item.surah, item.ayah), 0),
  );
  const odd = ratios.filter((item) => item.ratio > usual * ODD || item.ratio < usual / ODD);
  problems += missing.length + odd.length;
  console.log(
    `${folder}: ${found.length - missing.length}/${found.length} files, usual pace ×${usual.toFixed(2)} of the reference, ${bytesPerWord} bytes a word`,
  );
  for (const item of missing) console.log(`  missing ${item.surah}:${item.ayah}`);
  for (const item of odd) {
    console.log(
      `  odd length ${item.surah}:${item.ayah} (×${(item.ratio / usual).toFixed(2)} of usual)`,
    );
  }
}
console.log(problems === 0 ? 'All files present, none odd.' : `${problems} to look at.`);
process.exitCode = problems === 0 ? 0 : 1;
