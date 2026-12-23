import { describe, expect, it } from 'vitest';

import { apkProblems, notesFor, pageAlignment } from './checks';

const CHANGELOG = `# Changelog

## 1.0.0-beta.2

second

## 1.0.0-beta.1 (22 Dec 2026)

first line

### English

more
`;

describe('notesFor', () => {
  it("gives a version's own section, up to the next version", () => {
    expect(notesFor(CHANGELOG, '1.0.0-beta.2')).toBe('second');
    expect(notesFor(CHANGELOG, '1.0.0-beta.1')).toBe('first line\n\n### English\n\nmore');
  });

  it('refuses a version without notes', () => {
    expect(() => notesFor(CHANGELOG, '1.0.0-beta')).toThrow('1.0.0-beta');
    expect(() => notesFor('## 1.0.0\n\n## 0.9.0\n\nold', '1.0.0')).toThrow('1.0.0');
  });
});

/** A 64-bit ELF header with one program header per [type, alignment]. */
function elf(headers: readonly (readonly [type: number, align: number])[]): Uint8Array {
  const bytes = new Uint8Array(64 + headers.length * 56);
  const view = new DataView(bytes.buffer);
  bytes.set([0x7f, 0x45, 0x4c, 0x46, 2, 1]);
  view.setBigUint64(0x20, 64n, true);
  view.setUint16(0x36, 56, true);
  view.setUint16(0x38, headers.length, true);
  headers.forEach(([type, align], index) => {
    view.setUint32(64 + index * 56, type, true);
    view.setBigUint64(64 + index * 56 + 0x30, BigInt(align), true);
  });
  return bytes;
}

describe('pageAlignment', () => {
  it('is the smallest alignment among the parts Android loads', () => {
    const LOAD = 1;
    const NOTE = 4;
    expect(
      pageAlignment(
        elf([
          [LOAD, 16384],
          [LOAD, 16384],
          [NOTE, 4],
        ]),
      ),
    ).toBe(16384);
    expect(
      pageAlignment(
        elf([
          [LOAD, 16384],
          [LOAD, 4096],
        ]),
      ),
    ).toBe(4096);
  });

  it('refuses what is not a 64-bit library', () => {
    expect(() => pageAlignment(new Uint8Array(64))).toThrow('ELF');
  });
});

/** What `aapt2 dump badging` prints of an APK, cut to the lines that are read. */
const badging = (id: string, permissions: readonly string[]) =>
  [
    `package: name='${id}' versionCode='1000001' versionName='1.0.0-beta.1' compileSdkVersion='37'`,
    "minSdkVersion:'24'",
    "targetSdkVersion:'36'",
    ...permissions.map((name) => `uses-permission: name='${name}'`),
    "application-label:'Fouadi'",
  ].join('\n');

const RELEASE = 'com.mohadishibli.fouadi';
const PERMISSIONS = [
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.INTERNET',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.VIBRATE',
  'android.permission.WAKE_LOCK',
  'com.mohadishibli.fouadi.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION',
];

describe('apkProblems', () => {
  it('passes the released app, its version and its permissions', () => {
    expect(apkProblems(badging(RELEASE, PERMISSIONS), '1.0.0-beta.1')).toEqual([]);
  });

  it('names a build without the release key, another version and a target Play refuses', () => {
    const problems = apkProblems(
      badging(`${RELEASE}.dev`, PERMISSIONS).replace("Version:'36'", "Version:'35'"),
      '1.0.0',
    ).join('\n');
    expect(problems).toContain(`${RELEASE}.dev`);
    expect(problems).toContain('1.0.0-beta.1');
    expect(problems).toContain('1000001');
    expect(problems).toContain('35');
  });

  it('names a permission a library brought in', () => {
    const extra = 'android.permission.RECORD_AUDIO';
    expect(apkProblems(badging(RELEASE, [...PERMISSIONS, extra]), '1.0.0-beta.1')).toEqual([
      expect.stringContaining(extra),
    ]);
  });
});
