import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

mkdirSync('tmp', { recursive: true });
const workspace = mkdtempSync(join('tmp', 'setup-fonts-'));
afterEach(() => rmSync(workspace, { recursive: true, force: true }));

it('never lets the stand-in replace the official fonts', () => {
  const fonts = join(workspace, 'assets/fonts/thmanyah');
  mkdirSync(fonts, { recursive: true });
  mkdirSync(join(workspace, 'scripts'));
  copyFileSync('scripts/setup-fonts.mjs', join(workspace, 'scripts/setup-fonts.mjs'));
  const official = join(fonts, 'thmanyahseriftext-Medium.otf');
  writeFileSync(official, 'official');

  const run = spawnSync(
    process.execPath,
    [join(workspace, 'scripts/setup-fonts.mjs'), '--stand-in'],
    { encoding: 'utf8' },
  );

  expect(run.status).toBe(1);
  expect(run.stderr).toContain('already set up');
  expect(readFileSync(official, 'utf8')).toBe('official');
});
