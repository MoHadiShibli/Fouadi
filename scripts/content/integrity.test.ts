import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it } from 'vitest';

import { ordinalOf } from '../../src/quran/reference';
import { checkContent } from './integrity';

const root = fileURLToPath(new URL('../..', import.meta.url));
const database = join(root, 'assets', 'quran', 'content.db');
const sources = join(root, 'tmp', 'sources');
// Both are built or fetched on a developer's machine (docs/development.md), not committed.
const ready =
  existsSync(database) && existsSync(join(sources, 'tanzil', 'quran-simple-clean.json'));

describe.skipIf(!ready)("the content database's Qur'an text", () => {
  const scratch = mkdtempSync(join(tmpdir(), 'fouadi-integrity-'));
  afterAll(() => rmSync(scratch, { recursive: true, force: true }));

  it("matches the pinned Tanzil text surah by surah, and the manifest's fingerprint", () => {
    expect(checkContent(database, sources)).toEqual([]);
  });

  it('names the surah whose text changed', () => {
    const copy = join(scratch, 'content.db');
    copyFileSync(database, copy);
    const connection = new DatabaseSync(copy);
    connection
      .prepare('UPDATE ayah SET simple = simple || ? WHERE ordinal = ?')
      .run('ـ', ordinalOf(112, 1));
    connection.close();
    expect(checkContent(copy, sources)).toContain('surah 112: the text differs from Tanzil');
  });
});
