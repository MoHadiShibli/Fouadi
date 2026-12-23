import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

const scripts = dirname(fileURLToPath(import.meta.url));
const fixture = join(scripts, 'fixtures/skia-paragraph/JsiSkParagraph.h.txt');
const testRoot = resolve(scripts, '../tmp/skia-paragraph-tests');
const workspaces: string[] = [];

function workspace() {
  mkdirSync(testRoot, { recursive: true });
  const directory = mkdtempSync(join(testRoot, 'case-'));
  workspaces.push(directory);
  const localScripts = join(directory, 'scripts');
  const dependency = join(directory, 'node_modules/@shopify/react-native-skia');
  mkdirSync(localScripts, { recursive: true });
  mkdirSync(join(dependency, 'cpp/api'), { recursive: true });
  mkdirSync(join(dependency, 'cpp/skia/include/core'), { recursive: true });
  const patch = join(localScripts, 'patch-skia-paragraph.cjs');
  const header = join(dependency, 'cpp/api/JsiSkParagraph.h');
  const packageJson = join(dependency, 'package.json');
  const milestone = join(dependency, 'cpp/skia/include/core/SkMilestone.h');
  copyFileSync(join(scripts, 'patch-skia-paragraph.cjs'), patch);
  copyFileSync(fixture, header);
  writeFileSync(packageJson, JSON.stringify({ version: '2.14.0' }));
  writeFileSync(milestone, '#define SK_MILESTONE 154\n');
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [patch, ...args], { encoding: 'utf8' });
  return { header, packageJson, milestone, run };
}

afterEach(() => {
  for (const directory of workspaces.splice(0)) {
    const target = realpathSync(directory);
    // Verify the final absolute path before any recursive Windows deletion.
    if (dirname(target) !== realpathSync(testRoot) || !basename(target).startsWith('case-'))
      throw new Error(`Refusing cleanup outside the patch fixture directory: ${target}`);
    rmSync(target, { recursive: true, force: true });
  }
});

describe('the pinned native painted-glyph bridge', () => {
  it('patches the actual wrapper once, checks it and leaves repeat applications byte-identical', () => {
    const { header, run } = workspace();
    const original = readFileSync(header);
    expect(createHash('sha256').update(original).digest('hex')).toBe(
      '6edf33ee4ae322320dbff3f9b607e53cbf57be4949f00143315c3c7a2da80c5d',
    );
    const missing = run('--check');
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('patch is missing');
    expect(readFileSync(header)).toEqual(original);

    const applied = run();
    expect(applied.status, applied.stderr).toBe(0);
    const patched = readFileSync(header);
    expect(patched.equals(original)).toBe(false);
    expect(run('--check').status).toBe(0);
    expect(run().status).toBe(0);
    expect(readFileSync(header)).toEqual(patched);
  });

  it.each(['package', 'milestone', 'original header', 'patched header'] as const)(
    'rejects unknown %s drift without overwriting the fixture',
    (changed) => {
      const { header, packageJson, milestone, run } = workspace();
      if (changed === 'package') writeFileSync(packageJson, JSON.stringify({ version: '2.14.1' }));
      if (changed === 'milestone') writeFileSync(milestone, '#define SK_MILESTONE 155\n');
      if (changed === 'patched header') expect(run().status).toBe(0);
      if (changed.endsWith('header'))
        writeFileSync(header, `${readFileSync(header, 'utf8')}\n// unknown upstream edit\n`);
      const before = readFileSync(header);
      const result = run();
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        changed.endsWith('header')
          ? 'Unknown RN-Skia paragraph wrapper'
          : 'Review the paragraph visitor patch',
      );
      expect(readFileSync(header)).toEqual(before);
    },
  );
});
