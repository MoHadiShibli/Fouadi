// Translations of the Qur'an's meanings downloaded from QuranEnc.com: one SQLite
// file each in the app's documents, opened read-only, and the list of what is on
// the device in key-value storage. A download is one request from the phone to
// QuranEnc.com, carrying nothing about the reader; its file must hold all 6,236
// ayat before it is kept. The text is shown unchanged, as QuranEnc's terms ask.

import { Directory, DownloadTask, File, Paths } from 'expo-file-system';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';

import {
  parseCatalogue,
  sanitizeInstalled,
  type CatalogueEntry,
  type Installed,
} from '@/features/translations/catalogue';
import { AYAH_COUNT, ordinalOf } from '@/quran/reference';

const INSTALLED_KEY = 'fouadi.translations.v1';
const CATALOGUE_URL = 'https://quranenc.com/api/v1/translations/list';

const folder = () => new Directory(Paths.document, 'translations');
const fileOf = (key: string) => new File(folder(), `${key}.sqlite`);

export function loadInstalled(): Installed[] {
  try {
    return sanitizeInstalled(JSON.parse(Storage.getItemSync(INSTALLED_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

function saveInstalled(installed: readonly Installed[]): void {
  Storage.setItemSync(INSTALLED_KEY, JSON.stringify(installed));
}

/** QuranEnc's current list of translations, its titles in `language`. */
export async function fetchCatalogue(language: 'ar' | 'en'): Promise<CatalogueEntry[]> {
  const response = await fetch(`${CATALOGUE_URL}/?localization=${language}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'quran-reader' },
  });
  if (!response.ok) throw new Error(`catalogue: ${response.status}`);
  return parseCatalogue(await response.json());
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

/**
 * Downloads a translation, checks it holds every ayah, and records it. `onShare` hears how
 * much has come, from 0 to 1, when the server says how large the file is.
 */
export async function downloadTranslation(
  entry: CatalogueEntry,
  onShare?: (share: number) => void,
): Promise<Installed[]> {
  const directory = folder();
  if (!directory.exists) directory.create({ intermediates: true });
  await close(entry.key);
  const target = fileOf(entry.key);
  if (target.exists) target.delete();
  const task = new DownloadTask(entry.url, target, {
    onProgress: ({ bytesWritten, totalBytes }) => {
      if (totalBytes > 0) onShare?.(Math.min(1, bytesWritten / totalBytes));
    },
  });
  if ((await task.downloadAsync()) === null) throw new Error(`${entry.key}: download paused`);
  try {
    const db = await database(entry.key);
    const row = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(DISTINCT sura * 1000 + aya) AS n FROM translations WHERE translation IS NOT NULL',
    );
    if (row?.n !== AYAH_COUNT) throw new Error(`${entry.key}: ${row?.n ?? 0} ayat`);
  } catch (error) {
    await close(entry.key);
    if (target.exists) target.delete();
    throw error;
  }
  const record: Installed = {
    key: entry.key,
    title: entry.title,
    language: entry.language,
    direction: entry.direction,
    version: entry.version,
  };
  const installed = [...loadInstalled().filter((item) => item.key !== entry.key), record];
  saveInstalled(installed);
  return installed;
}

export async function deleteTranslation(key: string): Promise<Installed[]> {
  await close(key);
  const file = fileOf(key);
  if (file.exists) file.delete();
  const installed = loadInstalled().filter((item) => item.key !== key);
  saveInstalled(installed);
  return installed;
}

export interface TranslatedAyah {
  readonly text: string;
  /** The translator's notes, as the file gives them ("[1]- …"), or ''. */
  readonly footnotes: string;
}

/** A downloaded translation's text for ayat `from`–`to`, by ordinal. */
export async function readTranslation(
  key: string,
  from: number,
  to: number,
): Promise<Map<number, TranslatedAyah>> {
  const db = await database(key);
  const rows = await db.getAllAsync<{
    sura: number;
    aya: number;
    translation: string | null;
    footnotes: string | null;
  }>(
    'SELECT sura, aya, translation, footnotes FROM translations WHERE id BETWEEN ? AND ?',
    from + 1,
    to + 1,
  );
  const texts = new Map<number, TranslatedAyah>();
  for (const row of rows) {
    if (!row.translation) continue;
    texts.set(ordinalOf(row.sura, row.aya), {
      text: row.translation,
      footnotes: row.footnotes ?? '',
    });
  }
  return texts;
}
