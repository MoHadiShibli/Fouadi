// Checks the built content database's Qur'an text against the pinned Tanzil text, surah by surah,
// and the database itself against the manifest written when it was built
// (src/content/contentManifest.json). Run by the test suite where both are on the machine.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import manifest from '../../src/content/contentManifest.json';
import { AYAH_COUNT, SURAH_COUNT, getSurah } from '../../src/quran/reference';
import lock from './sources.lock.json';

const TANZIL = 'tanzil/quran-simple-clean.json';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

/** What is wrong with the database at `databasePath`, against the sources in `sourcesRoot`. */
export function checkContent(databasePath: string, sourcesRoot: string): string[] {
  const problems: string[] = [];

  const bytes = readFileSync(databasePath);
  if (sha256(bytes) !== manifest.sha256 || bytes.length !== manifest.bytes) {
    problems.push('the database is not the one the manifest describes');
  }

  const source = readFileSync(join(sourcesRoot, TANZIL));
  if (sha256(source) !== (lock.files as Record<string, string>)[TANZIL]) {
    problems.push(`${TANZIL} differs from its pin`);
  }
  const tanzil = JSON.parse(source.toString('utf8')) as Record<string, Record<string, string>>;

  const connection = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const version = connection
      .prepare("SELECT value FROM meta WHERE key = 'contentVersion'")
      .get() as { value: string } | undefined;
    if (version?.value !== manifest.contentVersion) {
      problems.push('the database content version differs from the manifest');
    }

    const rows = connection.prepare('SELECT simple FROM ayah ORDER BY ordinal').all() as {
      simple: string;
    }[];
    if (rows.length !== AYAH_COUNT) problems.push(`${rows.length} ayat, not ${AYAH_COUNT}`);

    for (let id = 1; id <= SURAH_COUNT; id += 1) {
      const surah = getSurah(id);
      const ours = rows.slice(surah.firstOrdinal, surah.lastOrdinal + 1).map((row) => row.simple);
      const theirs = Array.from(
        { length: surah.ayahCount },
        (_, index) => tanzil[id]?.[index + 1] ?? '',
      );
      if (ours.length !== surah.ayahCount) {
        problems.push(`surah ${id}: ${ours.length} ayat, not ${surah.ayahCount}`);
      } else if (sha256(ours.join('\n')) !== sha256(theirs.join('\n'))) {
        problems.push(`surah ${id}: the text differs from Tanzil`);
      }
    }
  } finally {
    connection.close();
  }
  return problems;
}
