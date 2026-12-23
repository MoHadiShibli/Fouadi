// The translations on the device (two bundled, any downloaded from QuranEnc.com)
// as live state, and the one way the app reads the text of a book written under the
// ayat, whichever kind it is: a translation, or a tafsir (bundled, or downloaded from
// Itqan's asset library).

import { useMemo } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { TAFSIR_LANGUAGES, tafsirDownloadOf } from '@/content/tafsirs';
import {
  BUNDLED_TAFSIRS,
  BUNDLED_TRANSLATIONS,
  DOWNLOAD_PREFIX,
  TAFSIR_PREFIX,
  isDownload,
  isTafsirDownload,
} from '@/features/study/books';
import type { CatalogueEntry, Installed } from '@/features/translations/catalogue';
import { appLanguage } from '@/i18n';
import type { ContentStore } from '@/storage/content/contentStore';
import { readTafsir } from '@/storage/tafsirsDevice';
import {
  deleteTranslation,
  downloadTranslation,
  loadInstalled,
  readTranslation,
  type TranslatedAyah,
} from '@/storage/translationsDevice';

import { installedTafsirOf, useInstalledTafsirs } from './tafsirs';

interface TranslationsState {
  readonly installed: readonly Installed[];
  /** Keys being downloaded right now. */
  readonly busy: readonly string[];
  /** How much of each download has come, 0 to 1, once its size is known. */
  readonly shares: Readonly<Record<string, number>>;
}

const translations = createStore<TranslationsState>()(() => ({
  installed: loadInstalled(),
  busy: [],
  shares: {},
}));

export function useInstalled(): readonly Installed[] {
  return useStore(translations, (state) => state.installed);
}

export function useBusy(): readonly string[] {
  return useStore(translations, (state) => state.busy);
}

/** How much of a download has come, or null while its size is unknown. */
export function useShare(key: string): number | null {
  return useStore(translations, (state) => state.shares[key] ?? null);
}

/** Every translation id the reader can choose from now. */
export function availableTranslations(installed: readonly Installed[]): Set<string> {
  return new Set([
    ...BUNDLED_TRANSLATIONS,
    ...installed.map((item) => `${DOWNLOAD_PREFIX}${item.key}`),
  ]);
}

/** Every book that can be written under the ayat now: translations and tafsirs. */
export function useAvailableBooks(): Set<string> {
  const translations = useInstalled();
  const tafsirs = useInstalledTafsirs();
  return useMemo(
    () =>
      new Set([
        ...availableTranslations(translations),
        ...BUNDLED_TAFSIRS,
        ...tafsirs.map((item) => `${TAFSIR_PREFIX}${item.key}`),
      ]),
    [translations, tafsirs],
  );
}

export async function download(entry: CatalogueEntry): Promise<void> {
  translations.setState((state) => ({ busy: [...state.busy, entry.key] }));
  try {
    const installed = await downloadTranslation(entry, (share) =>
      translations.setState((state) => ({ shares: { ...state.shares, [entry.key]: share } })),
    );
    translations.setState({ installed });
  } finally {
    translations.setState((state) => {
      const { [entry.key]: _done, ...shares } = state.shares;
      return { busy: state.busy.filter((key) => key !== entry.key), shares };
    });
  }
}

export async function remove(key: string): Promise<void> {
  const installed = await deleteTranslation(key);
  translations.setState({ installed });
}

/** A translation's text for ayat `from`–`to`, by ordinal, bundled or downloaded. */
export async function readMeanings(
  store: ContentStore,
  id: string,
  from: number,
  to: number,
): Promise<Map<number, TranslatedAyah>> {
  if (isDownload(id)) return readTranslation(id.slice(DOWNLOAD_PREFIX.length), from, to);
  if (isTafsirDownload(id)) return readTafsir(id.slice(TAFSIR_PREFIX.length), from, to);
  const rows = await store.bookText(id, from, to);
  return new Map(rows.map((row) => [row.ordinal, { text: row.text, footnotes: '' }]));
}

/** A downloaded translation's record, for its title and direction. */
export function installedOf(id: string): Installed | null {
  if (!isDownload(id)) return null;
  const key = id.slice(DOWNLOAD_PREFIX.length);
  return translations.getState().installed.find((item) => item.key === key) ?? null;
}

/** What a book is called and credited as, and which way its text runs. */
export function bookOf(
  id: string,
  t: (key: 'study.muyassar' | 'study.mukhtasar' | 'study.saheeh' | 'study.mukhtasarEn') => string,
): { title: string; rtl: boolean } {
  switch (id) {
    case 'muyassar':
      return { title: t('study.muyassar'), rtl: true };
    case 'mukhtasar':
      return { title: t('study.mukhtasar'), rtl: true };
    case 'sahih-en':
      return { title: t('study.saheeh'), rtl: false };
    case 'mukhtasar-en':
      return { title: t('study.mukhtasarEn'), rtl: false };
    default: {
      if (isTafsirDownload(id)) {
        const key = id.slice(TAFSIR_PREFIX.length);
        const entry = tafsirDownloadOf(key);
        const language = appLanguage();
        const name = entry?.name[language] ?? key;
        const tongue = entry?.language ? TAFSIR_LANGUAGES[entry.language]?.[language] : null;
        return {
          // A book in several languages is named with the one it is in: «المختصر (الإنجليزية)».
          title: tongue ? `${name} (${tongue})` : name,
          rtl: installedTafsirOf(key)?.direction !== 'ltr',
        };
      }
      const installed = installedOf(id);
      return { title: installed?.title ?? id, rtl: installed?.direction === 'rtl' };
    }
  }
}

/** Who a book's text is from, for the line under it. */
export function creditOf(
  id: string,
  t: (
    key:
      | 'study.sourceMuyassar'
      | 'study.sourceMukhtasar'
      | 'study.sourceSaheeh'
      | 'translations.creditShort'
      | 'tafsirs.creditShort',
    options?: { title: string; version: string; publisher?: string; licence?: string },
  ) => string,
): string {
  if (id === 'muyassar') return t('study.sourceMuyassar');
  if (id === 'mukhtasar' || id === 'mukhtasar-en') return t('study.sourceMukhtasar');
  if (id === 'sahih-en') return t('study.sourceSaheeh');
  if (isTafsirDownload(id)) {
    const key = id.slice(TAFSIR_PREFIX.length);
    const entry = tafsirDownloadOf(key);
    const language = appLanguage();
    return t('tafsirs.creditShort', {
      title: entry?.work[language] ?? key,
      version: installedTafsirOf(key)?.version ?? '',
      publisher: entry?.publisher[language] ?? '',
      licence: entry?.licence ?? '',
    });
  }
  const installed = installedOf(id);
  return t('translations.creditShort', {
    title: installed?.title ?? id,
    version: installed?.version ?? '',
  });
}
