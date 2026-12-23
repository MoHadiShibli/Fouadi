// Counts the letters of every ayah, for the deeds estimate on the Insights screen
// («من قرأ حرفًا من كتاب الله فله به حسنة، والحسنة بعشر أمثالها», Tirmidhi 2910).
// Counting convention (one of several in the literature, so the app calls the
// result an estimate): the base letters of Tanzil's Uthmani text, alef wasla (ٱ)
// included; harakat, the dagger alef, small high letters, Qur'anic annotation
// marks and tatweel are not letters. Writes src/quran/data/letters.json (counts
// only, no Qur'an text); the input is checked against scripts/content/sources.lock.json.
//
// Usage: node scripts/build-letters.mjs (after node scripts/content/fetch-sources.mjs --only=tanzil)

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const input = join(root, 'tmp', 'sources', 'tanzil', 'quran-uthmani.json');
const lock = JSON.parse(
  readFileSync(join(root, 'scripts', 'content', 'sources.lock.json'), 'utf8'),
);
const bytes = readFileSync(input);
const sha256 = createHash('sha256').update(bytes).digest('hex');
if (lock.files['tanzil/quran-uthmani.json'] !== sha256) {
  throw new Error(`tanzil/quran-uthmani.json does not match the pinned hash (${sha256})`);
}

/** Arabic letters: hamza to ghain, feh to yeh, and alef wasla. */
const LETTER = /[\u0621-\u063A\u0641-\u064A\u0671]/gu;
const countLetters = (text) => (text.match(LETTER) ?? []).length;

const text = JSON.parse(bytes.toString('utf8'));
const surahs = Object.keys(text)
  .map(Number)
  .sort((a, b) => a - b)
  .map((surah) => {
    const ayat = text[String(surah)];
    return Object.keys(ayat)
      .map(Number)
      .sort((a, b) => a - b)
      .map((ayah) => countLetters(ayat[String(ayah)]));
  });
const total = surahs.flat().reduce((sum, count) => sum + count, 0);
if (surahs.length !== 114 || surahs.flat().length !== 6236) throw new Error('Unexpected shape');

writeFileSync(
  join(root, 'src', 'quran', 'data', 'letters.json'),
  `${JSON.stringify({
    schemaVersion: 1,
    id: 'tanzil-uthmani-letters-v1',
    source: { file: 'tanzil/quran-uthmani.json', sha256 },
    convention:
      'Base Arabic letters U+0621–U+063A, U+0641–U+064A and alef wasla U+0671; harakat, dagger alef, small high letters, annotation marks and tatweel excluded.',
    total,
    surahs,
  })}\n`,
);
console.log(`letters: ${total} in 6236 ayat`);
