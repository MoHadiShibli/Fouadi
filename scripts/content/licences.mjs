// Every package the app ships, with its licence, for the in-app licences page (a release
// requirement: an "Open source and licences" screen). Read from package-lock.json: every
// package that is not for development only. Writes src/content/licences.json.
//
// Run from the repository root: node scripts/content/licences.mjs

import { readFileSync, writeFileSync } from 'node:fs';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const shipped = new Map();
for (const [path, info] of Object.entries(lock.packages)) {
  if (!path.startsWith('node_modules/') || info.dev || info.devOptional) continue;
  const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
  let licence = info.license;
  if (licence === undefined) {
    try {
      licence = JSON.parse(readFileSync(`${path}/package.json`, 'utf8')).license;
    } catch {
      licence = undefined;
    }
  }
  shipped.set(`${name}@${info.version}`, {
    name,
    version: info.version,
    licence: typeof licence === 'string' ? licence : null,
  });
}
const list = [...shipped.values()].sort(
  (a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version),
);
writeFileSync('src/content/licences.json', `${JSON.stringify(list, null, 1)}\n`);
console.log(
  `${list.length} packages, ${list.filter((item) => item.licence === null).length} without a licence field`,
);
