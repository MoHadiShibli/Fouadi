// Downloads the KFGQPC (King Fahd Glorious Qur'an Printing Complex) fonts the
// design specifies for Qur'an text into assets/fonts/kfgqpc/ (git-ignored):
//   KFGQPC Uthman Taha Naskh Regular/Bold (Ver10)  ayat at title scale
//   KFGQPC Uthmanic Script Hafs (v18)              ayah body
//
// Sources are public mirrors pinned to exact commits, verified by SHA-256.
// The Complex's usage terms still need written confirmation before a public
// release (docs/content.md).
//
// Usage: npm run fonts:quran

import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'assets', 'fonts', 'kfgqpc');

const QPC =
  'https://raw.githubusercontent.com/nuqayah/qpc-fonts/8a4f39d563ea69c994416a1692827e38156c548d';
const HAFS =
  'https://raw.githubusercontent.com/thetruetruth/quran-data-kfgqpc/281dbbe8eed1370daa5a023b6cd81655cbfd6473';

const FONTS = [
  {
    file: 'uthman-taha-naskh-regular.otf',
    url: `${QPC}/various/UthmanTN1%20Ver10.otf`,
    sha256: 'db229c0b427bd24bbc2aee0b6bd5629c019cbd1b1e1540672d2bc62bff3e53cd',
  },
  {
    file: 'uthman-taha-naskh-bold.otf',
    url: `${QPC}/various/UthmanTN1B%20Ver10.otf`,
    sha256: '33c36b85103d7ffc9191e13244971a0c6b790f559135cd460b464121a564a959',
  },
  {
    file: 'kfgqpc-hafs-v18.ttf',
    url: `${HAFS}/hafs/font/hafs.18.ttf`,
    sha256: 'a0636e68e375af9552470d67773936f54d536e6586ce2608311b2fe7f9cbec3a',
  },
];

await mkdir(outDir, { recursive: true });
for (const font of FONTS) {
  const response = await fetch(font.url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${font.url}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (hash !== font.sha256) throw new Error(`Checksum mismatch for ${font.file}`);
  await writeFile(join(outDir, font.file), bytes);
  console.log(`assets/fonts/kfgqpc/${font.file}`);
}
