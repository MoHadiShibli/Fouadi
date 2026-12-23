import arabic from './data/surah-names.ar.json';
import english from './data/surah-names.en.json';
import { getSurah } from './reference';

export type NameLanguage = 'ar' | 'en';

const names: Record<NameLanguage, Record<string, string>> = { ar: arabic, en: english };

/** Display name of a surah. Display data only; identity is always the surah number. */
export function surahName(surahId: number, language: NameLanguage): string {
  getSurah(surahId);
  const name = names[language][String(surahId)];
  if (!name) throw new RangeError(`Missing ${language} name for surah ${surahId}`);
  return name;
}
