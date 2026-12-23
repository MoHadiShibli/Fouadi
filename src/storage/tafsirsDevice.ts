// Tafsirs downloaded from Itqan's asset library: one SQLite file each in the app's documents, made
// on the phone from the CSV Itqan serves (features/tafsirs/tafsirCsv) and kept only when it holds
// every ayah; the list of what is on the device in key-value storage. A download is one request to
// Itqan's registry for the file's address and one for the file, carrying nothing about the reader.
// The text is kept as it comes: the licences forbid changes.

import { Directory, DownloadTask, File, Paths } from 'expo-file-system';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';

import type { TafsirDownload } from '@/content/tafsirs';
import { tafsirRows } from '@/features/tafsirs/tafsirCsv';
import { AYAH_COUNT } from '@/quran/reference';

import type { TranslatedAyah } from './translationsDevice';

const INSTALLED_KEY = 'fouadi.tafsirs.v1';
const REGISTRY = 'https://api.cms.itqan.dev';
/** Rows written between pauses, so the screen keeps moving while a large tafsir is converted. */
const BATCH = 200;
/** The share of the progress ring the download takes; converting takes the rest. */
const DOWNLOAD_SHARE = 0.8;

export interface InstalledTafsir {
  /** The book's key (TafsirDownload.key). */
  readonly key: string;
  readonly version: string;
  readonly direction: 'ltr' | 'rtl';
}

const folder = () => new Directory(Paths.document, 'tafsirs');
const fileOf = (key: string) => new File(folder(), `${key}.sqlite`);
const csvOf = (key: string) => new File(folder(), `${key}.csv`);

function sanitize(value: unknown): InstalledTafsir[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    const record = item as Record<string, unknown> | null;
    if (typeof record?.key !== 'string' || typeof record.version !== 'string') return [];
    return [
      {
        key: record.key,
        version: record.version,
        direction: record.direction === 'ltr' ? ('ltr' as const) : ('rtl' as const),
      },
    ];
  });
}

export function loadInstalledTafsirs(): InstalledTafsir[] {
  try {
    return sanitize(JSON.parse(Storage.getItemSync(INSTALLED_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

function saveInstalled(installed: readonly InstalledTafsir[]): void {
  Storage.setItemSync(INSTALLED_KEY, JSON.stringify(installed));
}

/** The newest version within each download's range, by key; what is offered as an update. */
export async function fetchTafsirVersions(): Promise<Map<string, string>> {
  const response = await fetch(`${REGISTRY}/packages/?tag=tafsir&page_size=100`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`tafsirs: ${response.status}`);
  const json = (await response.json()) as {
    results?: { slug?: string; languages?: { language?: string; latest_version?: string }[] }[];
  };
  const versions = new Map<string, string>();
  for (const item of json.results ?? []) {
    for (const rendition of item.languages ?? []) {
      if (!item.slug || !rendition.language || !rendition.latest_version) continue;
      versions.set(`${item.slug}:${rendition.language}`, rendition.latest_version);
    }
  }
  return versions;
}

/** The address of a download's file, and the version it resolved to. */
async function resolve(entry: TafsirDownload): Promise<{ url: string; version: string }> {
  const query = new URLSearchParams({ version: entry.version });
  if (entry.language) query.set('language', entry.language);
  const response = await fetch(`${REGISTRY}/packages/resolve/${entry.slug}/?${query}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`${entry.key}: ${response.status}`);
  const json = (await response.json()) as {
    result?: { download_url?: string | null; resolved_version?: string };
  };
  const url = json.result?.download_url;
  const version = json.result?.resolved_version;
  if (!url || !version || !url.startsWith('https://')) throw new Error(`${entry.key}: no file`);
  return { url, version };
}

const open = new Map<string, Promise<SQLiteDatabase>>();

function database(key: string): Promise<SQLiteDatabase> {
  let opened = open.get(key);
  if (!opened) {
    opened = openDatabaseAsync(`${key}.sqlite`, { useNewConnection: true }, folder().uri);
    opened.catch(() => open.delete(key));
    open.set(key, opened);
  }
  return opened;
}

async function close(key: string): Promise<void> {
  const opened = open.get(key);
  open.delete(key);
  if (opened) await (await opened).closeAsync().catch(() => undefined);
}

const pause = () => new Promise((done) => setTimeout(done, 0));

/**
 * Downloads a tafsir, writes it to its own database, checks it holds every ayah and records it.
 * `onShare` hears how far it has come, from 0 to 1. A failure leaves nothing behind.
 */
export async function downloadTafsir(
  entry: TafsirDownload,
  onShare?: (share: number) => void,
): Promise<InstalledTafsir[]> {
  const directory = folder();
  if (!directory.exists) directory.create({ intermediates: true });
  await close(entry.key);
  const target = fileOf(entry.key);
  const csv = csvOf(entry.key);
  if (target.exists) target.delete();
  if (csv.exists) csv.delete();
  try {
    const { url, version } = await resolve(entry);
    const task = new DownloadTask(url, csv, {
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (totalBytes > 0) onShare?.(DOWNLOAD_SHARE * Math.min(1, bytesWritten / totalBytes));
      },
    });
    if ((await task.downloadAsync()) === null) throw new Error(`${entry.key}: download paused`);

    const text = await csv.text();
    const db = await database(entry.key);
    await db.execAsync(
      'CREATE TABLE IF NOT EXISTS tafsir (ordinal INTEGER PRIMARY KEY, text TEXT NOT NULL)',
    );
    const seen = new Set<number>();
    let direction: 'ltr' | 'rtl' | null = null;
    await db.withExclusiveTransactionAsync(async (transaction) => {
      const insert = await transaction.prepareAsync(
        'INSERT OR REPLACE INTO tafsir (ordinal, text) VALUES (?, ?)',
      );
      try {
        for (const row of tafsirRows(text)) {
          await insert.executeAsync(row.ordinal, row.text);
          seen.add(row.ordinal);
          if (direction === null && row.text.trim() !== '') {
            direction = /[؀-ۿ]/.test(row.text) ? 'rtl' : 'ltr';
          }
          if (seen.size % BATCH === 0) {
            onShare?.(DOWNLOAD_SHARE + (1 - DOWNLOAD_SHARE) * (seen.size / AYAH_COUNT));
            await pause();
          }
        }
      } finally {
        await insert.finalizeAsync();
      }
    });
    if (seen.size !== AYAH_COUNT) throw new Error(`${entry.key}: ${seen.size} ayat`);
    csv.delete();
    onShare?.(1);
    const record: InstalledTafsir = { key: entry.key, version, direction: direction ?? 'rtl' };
    const installed = [...loadInstalledTafsirs().filter((item) => item.key !== entry.key), record];
    saveInstalled(installed);
    return installed;
  } catch (error) {
    await close(entry.key);
    if (target.exists) target.delete();
    if (csv.exists) csv.delete();
    throw error;
  }
}

export async function deleteTafsir(key: string): Promise<InstalledTafsir[]> {
  await close(key);
  const file = fileOf(key);
  if (file.exists) file.delete();
  const installed = loadInstalledTafsirs().filter((item) => item.key !== key);
  saveInstalled(installed);
  return installed;
}

/** A downloaded tafsir's text for ayat `from`–`to`, by ordinal; an ayah with none is left out. */
export async function readTafsir(
  key: string,
  from: number,
  to: number,
): Promise<Map<number, TranslatedAyah>> {
  const db = await database(key);
  const rows = await db.getAllAsync<{ ordinal: number; text: string }>(
    'SELECT ordinal, text FROM tafsir WHERE ordinal BETWEEN ? AND ?',
    from,
    to,
  );
  const texts = new Map<number, TranslatedAyah>();
  for (const row of rows) {
    if (row.text.trim() !== '') texts.set(row.ordinal, { text: row.text, footnotes: '' });
  }
  return texts;
}
