// The prints other than the 1441, downloaded when chosen: each print's 604 page fonts as quran.com
// serves them, in TrueType (Skia here reads TrueType; it cannot read WOFF2), into the app's
// documents. A page at a time, each written whole before it counts, so a broken download carries on
// where it stopped. The prints kept whole are listed in key-value storage. The requests carry
// nothing about the reader.

import { Directory, File, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

/** The prints whose page fonts are downloaded: the 1405 (V1) and the 1421 (V2). */
export type DownloadedPrint = 'qcf-v1' | 'qcf-v2';
export const DOWNLOADED_PRINTS: readonly DownloadedPrint[] = ['qcf-v1', 'qcf-v2'];

const FOLDERS: Record<DownloadedPrint, string> = { 'qcf-v1': 'v1', 'qcf-v2': 'v2' };
/** Each print's page fonts as served, in megabytes, for the list. */
export const PRINT_MEGABYTES: Record<DownloadedPrint, number> = { 'qcf-v1': 90, 'qcf-v2': 152 };

const PAGES = 604;
const INSTALLED_KEY = 'fouadi.prints.v1';
/** Pages fetched side by side. */
const AT_ONCE = 4;

export function isDownloadedPrint(font: string): font is DownloadedPrint {
  return (DOWNLOADED_PRINTS as readonly string[]).includes(font);
}

/** Where quran.com serves a page's font. */
export function pageFontUrl(print: DownloadedPrint, page: number): string {
  return `https://static.qurancdn.com/fonts/quran/hafs/${FOLDERS[print]}/ttf/p${page}.ttf`;
}

/** A TrueType or OpenType font by its first four bytes (WOFF and WOFF2 are not). */
export function looksLikeFont(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  const tag = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
  return tag === '\u0000\u0001\u0000\u0000' || tag === 'true' || tag === 'OTTO';
}

const folderOf = (print: DownloadedPrint) =>
  new Directory(Paths.document, 'mushaf', 'fonts', FOLDERS[print]);

/** A downloaded page font's file. */
export function pageFontFile(print: DownloadedPrint, page: number): File {
  return new File(folderOf(print), `p${page}.ttf`);
}

export function loadInstalledPrints(): DownloadedPrint[] {
  try {
    const value: unknown = JSON.parse(Storage.getItemSync(INSTALLED_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(isDownloadedPrint) : [];
  } catch {
    return [];
  }
}

function saveInstalled(installed: readonly DownloadedPrint[]): void {
  Storage.setItemSync(INSTALLED_KEY, JSON.stringify(installed));
}

/**
 * Downloads a print's page fonts, the ones not already here, and records the print once all 604
 * are. `onShare` hears how far it has come, from 0 to 1. A failed download keeps the pages it
 * finished, so trying again carries on.
 */
export async function downloadPrint(
  print: DownloadedPrint,
  onShare?: (share: number) => void,
): Promise<DownloadedPrint[]> {
  const folder = folderOf(print);
  if (!folder.exists) folder.create({ intermediates: true });
  const missing = Array.from({ length: PAGES }, (_, index) => index + 1).filter(
    (page) => !pageFontFile(print, page).exists,
  );
  let done = PAGES - missing.length;
  onShare?.(done / PAGES);
  let next = 0;
  const fetchPages = async () => {
    while (next < missing.length) {
      const page = missing[next]!;
      next += 1;
      const response = await fetch(pageFontUrl(print, page));
      if (!response.ok) throw new Error(`${print} page ${page}: ${response.status}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (!looksLikeFont(bytes)) throw new Error(`${print} page ${page}: not a font`);
      // Written under another name, then renamed: a page counts only once it is whole.
      const part = new File(folder, `p${page}.part`);
      if (part.exists) part.delete();
      part.create();
      part.write(bytes);
      part.move(pageFontFile(print, page));
      done += 1;
      onShare?.(done / PAGES);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, fetchPages));
  const installed = loadInstalledPrints().filter((item) => item !== print);
  installed.push(print);
  saveInstalled(installed);
  return installed;
}

/** Removes a downloaded print, all of its pages. */
export function deletePrint(print: DownloadedPrint): DownloadedPrint[] {
  const folder = folderOf(print);
  if (folder.exists) folder.delete();
  const installed = loadInstalledPrints().filter((item) => item !== print);
  saveInstalled(installed);
  return installed;
}
