// What a release is checked for before it goes out (scripts/release.ts), apart from the tools it
// runs. Pure.

import { versionCodeOf } from './version.mjs';

/** A version's own section of CHANGELOG.md: the release's notes. */
export function notesFor(changelog: string, version: string): string {
  const section = changelog
    .split(/^## /m)
    .slice(1)
    .find((text) => text.split(/\s/, 1)[0] === version);
  const notes = section?.slice(section.indexOf('\n')).trim();
  if (!notes) throw new Error(`CHANGELOG.md has no notes for ${version}`);
  return notes;
}

const LOAD = 1;

/**
 * The page size a 64-bit Android library is built for: the smallest alignment among the parts it
 * loads. Phones with 16 KB pages refuse anything under 16384.
 */
export function pageAlignment(library: Uint8Array): number {
  const view = new DataView(library.buffer, library.byteOffset, library.byteLength);
  if (view.getUint32(0) !== 0x7f454c46 || library[4] !== 2)
    throw new Error('Not a 64-bit ELF file');
  const first = Number(view.getBigUint64(0x20, true));
  const size = view.getUint16(0x36, true);
  const alignments = Array.from(
    { length: view.getUint16(0x38, true) },
    (_, index) => first + index * size,
  )
    .filter((header) => view.getUint32(header, true) === LOAD)
    .map((header) => Number(view.getBigUint64(header + 0x30, true)));
  return Math.min(...alignments);
}

const APP_ID = 'com.mohadishibli.fouadi';
/** What Google Play asks of new apps, and what the app is tested against. */
const TARGET_SDK = '36';

/** Every permission a release may ask for; one that a library brings in is blocked in app.config. */
const PERMISSIONS = new Set([
  // Prayer times from the learner's town, once allowed.
  'android.permission.ACCESS_COARSE_LOCATION',
  // Downloads, and recitations that play on with the screen off.
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.WAKE_LOCK',
  // The daily reminder, kept after a restart, and touch feedback.
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.VIBRATE',
  // Android's own, for messages inside the app.
  `${APP_ID}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`,
]);

/** What is wrong with an APK, from what `aapt2 dump badging` prints of it; empty when it may go out. */
export function apkProblems(badging: string, version: string): string[] {
  const read = (pattern: RegExp) => pattern.exec(badging)?.[1] ?? 'nothing';
  const expected: readonly (readonly [what: string, found: string, wanted: string])[] = [
    ['App ID', read(/^package: name='([^']*)'/m), APP_ID],
    ['Version', read(/ versionName='([^']*)'/), version],
    ['Version code', read(/ versionCode='([^']*)'/), String(versionCodeOf(version))],
    ['Target SDK', read(/^targetSdkVersion:'([^']*)'/m), TARGET_SDK],
  ];
  const permissions = [...badging.matchAll(/^uses-permission: name='([^']*)'/gm)].map((m) => m[1]!);
  return [
    ...expected
      .filter(([, found, wanted]) => found !== wanted)
      .map(([what, found, wanted]) => `${what} is ${found}, not ${wanted}`),
    ...permissions
      .filter((name) => !PERMISSIONS.has(name))
      .map((name) => `Asks for a permission it should not: ${name}`),
  ];
}
