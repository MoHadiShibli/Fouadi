// The translations of the Qur'an's meanings the reader can download, as QuranEnc.com
// lists them (https://quranenc.com/api/v1/translations/list): one small SQLite file
// per translation, versioned. QuranEnc allows republishing a translation unchanged,
// naming QuranEnc.com and the version, and asks that updates reach readers. Pure.

export interface CatalogueEntry {
  readonly key: string;
  /** ISO 639-1 code, e.g. 'en', 'ur'. */
  readonly language: string;
  readonly direction: 'ltr' | 'rtl';
  readonly version: string;
  readonly title: string;
  readonly description: string;
  /** The SQLite file to download. */
  readonly url: string;
}

const SOURCE = 'https://quranenc.com/';

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

/** The entries of QuranEnc's list that are complete and served from QuranEnc over https. */
export function parseCatalogue(json: unknown): CatalogueEntry[] {
  const list = (json as { translations?: unknown } | null)?.translations;
  if (!Array.isArray(list)) return [];
  const entries: CatalogueEntry[] = [];
  for (const item of list as Record<string, unknown>[]) {
    const key = text(item?.key);
    const language = text(item?.language_iso_code);
    const version = text(item?.version);
    const title = text(item?.title);
    const url = text(item?.database_uncompressed_url);
    if (!key || !language || !version || !title || !url || !url.startsWith(SOURCE)) continue;
    entries.push({
      key,
      language,
      direction: item.direction === 'rtl' ? 'rtl' : 'ltr',
      version,
      title,
      description: text(item.description) ?? '',
      url,
    });
  }
  return entries;
}

export interface LanguageGroup {
  readonly language: string;
  readonly entries: readonly CatalogueEntry[];
}

/** Entries grouped by language, `first` (the reader's) leading, the rest as listed. */
export function byLanguage(entries: readonly CatalogueEntry[], first: string): LanguageGroup[] {
  const groups = new Map<string, CatalogueEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.language) ?? [];
    group.push(entry);
    groups.set(entry.language, group);
  }
  const ordered = [...groups.entries()].map(([language, list]) => ({ language, entries: list }));
  return ordered.sort((a, b) => Number(b.language === first) - Number(a.language === first));
}

/** Whether version `a` is newer than `b`, compared part by part ('1.0.21' > '1.0.4'). */
export function isNewer(a: string, b: string): boolean {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const x = left[index] ?? 0;
    const y = right[index] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/** The downloaded translations QuranEnc now has a newer version of. */
export function updatesFor(
  entries: readonly CatalogueEntry[],
  installed: readonly { readonly key: string; readonly version: string }[],
): string[] {
  const latest = new Map(entries.map((entry) => [entry.key, entry.version]));
  return installed
    .filter((item) => {
      const version = latest.get(item.key);
      return version !== undefined && isNewer(version, item.version);
    })
    .map((item) => item.key);
}

/** A translation downloaded to the device, as the app records it. */
export interface Installed {
  readonly key: string;
  readonly title: string;
  readonly language: string;
  readonly direction: 'ltr' | 'rtl';
  readonly version: string;
}

/** The readable records of a stored list of downloads; anything else is dropped. */
export function sanitizeInstalled(value: unknown): Installed[] {
  if (!Array.isArray(value)) return [];
  const installed: Installed[] = [];
  for (const item of value as Record<string, unknown>[]) {
    const key = text(item?.key);
    const title = text(item?.title);
    const language = text(item?.language);
    const version = text(item?.version);
    if (!key || !title || !language || !version) continue;
    installed.push({
      key,
      title,
      language,
      direction: item.direction === 'rtl' ? 'rtl' : 'ltr',
      version,
    });
  }
  return installed;
}

/**
 * QuranEnc's titles name the language, then the translator ("Urdu Translation -
 * Muhammad Junagarhi"), in the language the list was asked for: the app shows
 * QuranEnc's own words for both rather than naming languages itself.
 */
export function titleParts(title: string): { language: string; translator: string } {
  const split = title.indexOf(' - ');
  if (split < 0) return { language: title, translator: title };
  return { language: title.slice(0, split).trim(), translator: title.slice(split + 3).trim() };
}
