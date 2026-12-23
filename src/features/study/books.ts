// Which translations the Mushaf shows: the learner's choice, in their order, of the
// books on the device (the two bundled English ones, and translations downloaded
// from QuranEnc.com as 'qe:<key>'); until they choose, the interface's language
// decides. The tafsirs likewise: the two in the app, and those downloaded from Itqan's
// asset library as 'it:<slug>'. And what the Mushaf's text writes under each ayah, which
// decides whether the text flows as one or goes ayah by ayah. Pure.

import type { MushafView } from '@/storage/preferences';

export const BUNDLED_TRANSLATIONS = ['sahih-en', 'mukhtasar-en'] as const;
/** The tafsirs in the app (chosen like the translations, more downloaded). */
export const BUNDLED_TAFSIRS = ['muyassar', 'mukhtasar'] as const;

/** The prefix of a translation downloaded from QuranEnc.com. */
export const DOWNLOAD_PREFIX = 'qe:';
/** The prefix of a tafsir downloaded from Itqan's asset library. */
export const TAFSIR_PREFIX = 'it:';

export const isDownload = (id: string): boolean => id.startsWith(DOWNLOAD_PREFIX);
export const isTafsirDownload = (id: string): boolean => id.startsWith(TAFSIR_PREFIX);
export const isTafsir = (id: string): boolean =>
  (BUNDLED_TAFSIRS as readonly string[]).includes(id) || isTafsirDownload(id);

export function shownTranslations(
  chosen: readonly string[] | null,
  language: 'ar' | 'en',
  available: ReadonlySet<string>,
): string[] {
  const wanted = chosen ?? (language === 'en' ? ['sahih-en'] : []);
  return wanted.filter((id) => available.has(id));
}

export function showsTransliteration(chosen: boolean | null, language: 'ar' | 'en'): boolean {
  return chosen ?? language === 'en';
}

/** Translations under each ayah in the Mushaf's text: until the learner sets it, on in English. */
export function showsTranslation(chosen: boolean | null, language: 'ar' | 'en'): boolean {
  return chosen ?? language === 'en';
}

/** What the learner chose to write under each ayah in the Mushaf's text. */
export interface UnderAyah {
  readonly translation: boolean | null;
  readonly translations: readonly string[] | null;
  readonly tafsir: boolean;
  readonly tafsirs: readonly string[];
  readonly transliteration: boolean | null;
}

/** The chosen tafsirs still on the device, in the learner's order. */
export function shownTafsirs(chosen: readonly string[], available: ReadonlySet<string>): string[] {
  return chosen.filter((id) => available.has(id));
}

/**
 * The books written under each ayah, in order: the chosen translations, then the chosen
 * tafsirs. `available` holds every book on the device, translations and tafsirs.
 */
export function booksUnderAyah(
  under: UnderAyah,
  language: 'ar' | 'en',
  available: ReadonlySet<string>,
): string[] {
  return [
    ...(showsTranslation(under.translation, language)
      ? shownTranslations(under.translations, language, available)
      : []),
    ...(under.tafsir ? shownTafsirs(under.tafsirs, available) : []),
  ];
}

/** How the Mushaf tab shows the Qur'an: a mushaf's pages, its text flowing as one, or ayah by ayah. */
export type Reading = 'page' | 'flow' | 'ayat';

/**
 * The text flows as one until something is written under each ayah, then goes ayah by ayah.
 */
export function readingOf(
  choice: UnderAyah & { readonly mushafView: MushafView },
  language: 'ar' | 'en',
  available: ReadonlySet<string>,
): Reading {
  if (choice.mushafView === 'page') return 'page';
  const under =
    booksUnderAyah(choice, language, available).length > 0 ||
    showsTransliteration(choice.transliteration, language);
  return under ? 'ayat' : 'flow';
}
