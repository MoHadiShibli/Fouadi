// Checks every sourced tajweed word against the original font's shaped glyphs.
// --paragraphs checks all 6,236 ayat per font, wrapped at 400 points / size 32.
// Also checks literal annotation boundaries wherever source and Hafs text match.
// Requires built content, Mushaf fonts and pinned full-verse sources. No network.
// Usage: node --import tsx scripts/check-tajweed-colors.cjs [--paragraphs]

const { readFileSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const initialize = require('canvaskit-wasm/full');

const { glyphColors } = require('../src/quran/mushaf/glyphColors.ts');
const { TAJWEED_RULES } = require('../src/quran/mushaf/tajweed.ts');
const { AYAH_COUNT, ordinalOf } = require('../src/quran/reference.ts');
const { mapRules, parseVerseRules } = require('./content/tajweed.ts');

const root = dirname(dirname(resolve(process.argv[1])));
const paragraphs = process.argv.includes('--paragraphs');
const examples = [];

function versesOf(database, mushaf) {
  const verses = new Map();
  for (const row of database
    .prepare('SELECT units, ordinal, position FROM mushaf_line WHERE mushaf = ? AND kind = 0')
    .all(mushaf)) {
    let ordinal = row.ordinal;
    let position = row.position;
    let start = 0;
    const add = (text) => {
      const words = verses.get(ordinal) ?? new Map();
      words.set(position, text);
      verses.set(ordinal, words);
    };
    for (let index = 0; index < row.units.length; index += 1) {
      const separator = row.units[index];
      if (separator !== '\t' && separator !== '\n') continue;
      add(row.units.slice(start, index));
      start = index + 1;
      if (separator === '\n') {
        ordinal += 1;
        position = 1;
      } else position += 1;
    }
    if (start < row.units.length) add(row.units.slice(start));
  }
  if (verses.size !== AYAH_COUNT) throw new Error(`Mushaf ${mushaf}: missing ayat`);
  return verses;
}

function spansOf(json) {
  return JSON.parse(json).map(([start, end, index]) => {
    const rule = TAJWEED_RULES[index];
    if (!rule) throw new Error(`Unknown tajweed rule index ${index}`);
    return [start, end, rule];
  });
}

function literalSourceBoundaries(verses, annotation) {
  const counts = { identicalWords: 0, ruledWords: 0, differences: 0 };
  const colors = (length, spans) => {
    const result = new Array(length);
    for (const [start, end, rule] of [...spans].sort((a, b) => b[1] - b[0] - (a[1] - a[0])))
      for (let index = start; index < end; index += 1) result[index] = rule;
    return result;
  };
  for (let surah = 1; surah <= 114; surah += 1) {
    const path = `tmp/sources/qdc/tajweed-verses/${String(surah).padStart(3, '0')}.json`;
    const source = JSON.parse(readFileSync(join(root, path), 'utf8'));
    for (const verse of source.verses) {
      const [chapter, ayah] = verse.key.split(':').map(Number);
      const ordinal = ordinalOf(chapter, ayah);
      const parsed = parseVerseRules(verse.text);
      const words = [...parsed.text.matchAll(/\S+/g)].filter((word) =>
        /[\p{L}\p{N}]/u.test(word[0]),
      );
      // The final target unit is the ayah number. A few verses combine written
      // words differently; their placement is covered by mapping regressions.
      const target = [...verses.get(ordinal)].sort((a, b) => a[0] - b[0]).slice(0, -1);
      if (words.length !== target.length) continue;
      for (const [wordIndex, [position, text]] of target.entries()) {
        const word = words[wordIndex];
        if (word[0] !== text) continue;
        const start = word.index;
        const end = start + text.length;
        const spans = parsed.spans
          .filter(([from, to]) => from < end && to > start)
          .map(([from, to, rule]) => [
            Math.max(from, start) - start,
            Math.min(to, end) - start,
            rule,
          ]);
        counts.identicalWords += 1;
        if (spans.length > 0) counts.ruledWords += 1;
        const expected = colors(text.length, spans);
        const mapped = colors(text.length, mapRules({ text, spans }, text) ?? []);
        const stored = colors(text.length, annotation.get(`${ordinal}:${position}`) ?? []);
        for (let index = 0; index < text.length; index += 1) {
          if (expected[index] === mapped[index] && expected[index] === stored[index]) continue;
          counts.differences += 1;
          if (examples.length < 8)
            examples.push({
              script: 'hafs',
              ordinal,
              position,
              reason: 'literal source boundary changed',
              text,
              index,
              expected: expected[index] ?? null,
              mapped: mapped[index] ?? null,
              stored: stored[index] ?? null,
            });
        }
      }
    }
  }
  console.log(`hafs literal source: ${JSON.stringify(counts)}`);
  return counts.differences;
}

async function main() {
  const skia = await initialize();
  const database = new DatabaseSync(join(root, 'assets/quran/content.db'), { readOnly: true });
  let failures = 0;
  try {
    for (const [script, mushaf, file] of [
      ['hafs', 5, 'assets/fonts/kfgqpc/kfgqpc-hafs-v18.ttf'],
      ['indopak', 6, 'assets/mushaf/fonts/indopak.ttf'],
    ]) {
      const layers = JSON.parse(
        readFileSync(join(root, `src/content/mushaf/${script}GlyphLayers.json`), 'utf8'),
      );
      const verses = versesOf(database, mushaf);
      const rows = database
        .prepare('SELECT ordinal, position, spans FROM tajweed WHERE script = ?')
        .all(script);
      const annotation = new Map(
        rows.map((row) => [`${row.ordinal}:${row.position}`, spansOf(row.spans)]),
      );
      if (script === 'hafs') failures += literalSourceBoundaries(verses, annotation);
      const provider = skia.TypefaceFontProvider.Make();
      provider.registerFont(readFileSync(join(root, file)), 'Quran');
      const counts = { passages: 0, lines: 0, glyphs: 0, unmatched: 0, mixedParts: 0 };
      const check = (text, spans, ordinal, position) => {
        const builder = skia.ParagraphBuilder.MakeFromFontProvider(
          new skia.ParagraphStyle({
            textStyle: {
              fontFamilies: ['Quran'],
              fontSize: paragraphs ? 32 : 100,
              color: skia.BLACK,
              ...(paragraphs ? { heightMultiplier: 1.9 } : {}),
            },
            textDirection: skia.TextDirection.RTL,
            textAlign: paragraphs ? skia.TextAlign.Justify : skia.TextAlign.Left,
            ...(paragraphs ? {} : { maxLines: 1 }),
          }),
          provider,
        );
        builder.addText(text);
        const paragraph = builder.build();
        builder.delete();
        try {
          paragraph.layout(paragraphs ? 400 : 100000);
          const lines = paragraph.getShapedLines();
          const glyphs = lines.flatMap((line) =>
            line.runs.flatMap((run) =>
              Array.from(run.glyphs, (glyph, index) => ({ glyph, cluster: run.offsets[index] })),
            ),
          );
          const selected = glyphColors(text, spans, glyphs, layers);
          counts.passages += 1;
          counts.lines += lines.length;
          counts.glyphs += glyphs.length;
          selected.forEach((color, index) => {
            if (!color.unresolved) return;
            const glyph = glyphs[index];
            const metadata = layers.glyphs[glyph.glyph];
            const unmatched =
              !metadata?.text || !color.source.some((source) => source !== undefined);
            if (unmatched) counts.unmatched += 1;
            else counts.mixedParts += 1;
            if (examples.length < 8)
              examples.push({
                script,
                ordinal,
                position,
                glyph: glyph.glyph,
                cluster: glyph.cluster,
                reason: unmatched ? 'unmatched glyph inputs' : 'part crosses different rules',
                text: text.slice(0, 80),
              });
          });
        } finally {
          paragraph.delete();
        }
      };
      try {
        if (paragraphs) {
          for (const [ordinal, words] of [...verses].sort((a, b) => a[0] - b[0])) {
            let text = '';
            const spans = [];
            for (const [position, word] of [...words].sort((a, b) => a[0] - b[0])) {
              const offset = text.length;
              for (const [start, end, rule] of annotation.get(`${ordinal}:${position}`) ?? [])
                spans.push([offset + start, offset + end, rule]);
              text += `${word} `;
            }
            check(text.trimEnd(), spans, ordinal, null);
          }
        } else {
          for (const row of rows) {
            const text = verses.get(row.ordinal)?.get(row.position);
            if (typeof text !== 'string')
              throw new Error(`Missing word ${row.ordinal}:${row.position}`);
            check(
              text,
              annotation.get(`${row.ordinal}:${row.position}`),
              row.ordinal,
              row.position,
            );
          }
        }
      } finally {
        provider.delete();
      }
      failures += counts.unmatched + counts.mixedParts;
      console.log(`${script} ${paragraphs ? 'ayat' : 'words'}: ${JSON.stringify(counts)}`);
    }
  } finally {
    database.close();
  }
  if (examples.length > 0) console.error(JSON.stringify(examples, null, 2));
  if (failures > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
