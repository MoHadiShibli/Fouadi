// Puts the interface's fonts into assets/fonts/thmanyah/.
//
// The Thmanyah licence allows embedding the fonts in a compiled app but forbids
// uploading, hosting or redistributing the font files themselves. The folder is
// therefore git-ignored: every developer downloads the package from
// https://thmanyah.com and runs this script once.
//
// Without the package (a contributor's machine, or CI), --stand-in downloads IBM Plex
// Sans Arabic (SIL OFL 1.1) under the names the build looks for: the app builds and runs
// in another face. STAND-IN.txt marks the folder, and scripts/release.ts refuses it.
//
// Usage: npm run fonts:setup [-- path/to/Thmanyah-Font-Family.zip]
//        npm run fonts:setup -- --stand-in

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'assets', 'fonts', 'thmanyah');
const marker = join(outDir, 'STAND-IN.txt');

const FAMILIES = ['thmanyahseriftext', 'thmanyahserifdisplay'];
const WEIGHTS = ['Regular', 'Medium', 'Bold'];

const PLEX =
  'https://raw.githubusercontent.com/google/fonts/702964cf46bd1bf33d0745d24bbaac33edf8b8af/ofl/ibmplexsansarabic';
const PLEX_SHA256 = {
  Regular: '6f611412270a132bbac838da9259d4c68569b4175f3b3b8fa3fa36a30b56dab9',
  Medium: 'b8363ab9f733dfa4f8e96b8b2102c24b5cf4110fb96d1d3d9a9412f6fb49cf74',
  Bold: '691e0c891a38637ae6bbdb69700f8042cb0724a137bee615068ffdb92244f61f',
};

function fail(...lines) {
  console.error(lines.join('\n'));
  process.exit(1);
}

async function standIn() {
  if (existsSync(outDir) && !existsSync(marker)) {
    fail(`The Thmanyah fonts are already set up in ${outDir}`);
  }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    marker,
    'These files are IBM Plex Sans Arabic (SIL OFL 1.1), standing in for the Thmanyah fonts.\n',
  );
  for (const weight of WEIGHTS) {
    const url = `${PLEX}/IBMPlexSansArabic-${weight}.ttf`;
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const hash = createHash('sha256').update(bytes).digest('hex');
    if (hash !== PLEX_SHA256[weight]) throw new Error(`Checksum mismatch for ${url}`);
    for (const family of FAMILIES) writeFileSync(join(outDir, `${family}-${weight}.otf`), bytes);
  }
  console.log(`IBM Plex Sans Arabic stands in for the Thmanyah fonts in ${outDir}`);
}

function official(zipPath) {
  const wanted = new Map(
    FAMILIES.flatMap((family) =>
      WEIGHTS.map((weight) => {
        const file = `${family}-${weight}.otf`;
        return [`thmanyah typeface/${family}/otf/${file}`, file];
      }),
    ),
  );
  wanted.set('LICENSE.pdf', 'LICENSE.pdf');

  if (!existsSync(zipPath)) {
    fail(
      `Thmanyah package not found at ${zipPath}`,
      'Download it from https://thmanyah.com and pass its path as an argument.',
      'Without it, build with an open font instead: npm run fonts:setup -- --stand-in',
    );
  }

  const entries = unzipSync(readFileSync(zipPath), { filter: (entry) => wanted.has(entry.name) });

  const missing = [...wanted.keys()].filter((name) => !entries[name]);
  if (missing.length > 0) {
    fail(`The package is missing expected files:\n  ${missing.join('\n  ')}`);
  }

  mkdirSync(outDir, { recursive: true });
  for (const [name, file] of wanted) {
    writeFileSync(join(outDir, file), entries[name]);
  }
  rmSync(marker, { force: true });

  console.log(`Extracted ${wanted.size} files to ${outDir}`);
  console.log([...wanted.values()].map((file) => `  ${basename(file)}`).join('\n'));
}

const [argument] = process.argv.slice(2);
if (argument === '--stand-in') await standIn();
else official(argument ?? join(homedir(), 'Downloads', 'Thmanyah-Font-Family.zip'));
