// What the فهرس's search box understands: a surah by name or number, an ayah as «٢:٢٥٥» or «البقرة
// ٢٥٥», a page as «ص ٥٠» or
// "pg 50", a juz or a hizb. A query that can mean several places returns each, most
// likely first; the screen lists them to choose from. Pages are the chosen
// mushaf's, so their count is a parameter. Pure.

import { HIZB_COUNT, JUZ_COUNT } from './divisions';
import { surahName } from './names';
import { getSurah, ordinalOf, SURAH_COUNT } from './reference';
import { normalizeQuery, searchSurahs } from './search';

export type Target =
  | { readonly kind: 'surah'; readonly surah: number }
  | { readonly kind: 'ayah'; readonly ordinal: number }
  | { readonly kind: 'page'; readonly page: number }
  | { readonly kind: 'juz'; readonly juz: number }
  | { readonly kind: 'hizb'; readonly hizb: number };

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

/** Western digits, single spaces, no diacritics or tatweel, lower case. */
function tidy(query: string): string {
  return query
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_INDIC.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN.indexOf(digit)))
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/ة/g, 'ه')
    .replace(/[أإآٱ]/g, 'ا')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const PAGE_WORDS = /^(?:ص|صفحه|الصفحه|page|pg|p)\.?\s*(\d+)$/;
const JUZ_WORDS = /^(?:جزء|الجزء|juz|juz'|j)\s*(\d+)$/;
const HIZB_WORDS = /^(?:حزب|الحزب|hizb|h)\s*(\d+)$/;

/** The surahs a name can mean: only those it names exactly, when there are any. */
function surahsNamed(name: string): number[] {
  const matches = searchSurahs(name);
  const wanted = normalizeQuery(name);
  const exact = matches.filter((surah) =>
    (['ar', 'en'] as const).some(
      (language) => normalizeQuery(surahName(surah, language)) === wanted,
    ),
  );
  return exact.length > 0 ? exact : matches;
}

function ayah(surah: number, number: number): Target | null {
  if (surah < 1 || surah > SURAH_COUNT) return null;
  if (number < 1 || number > getSurah(surah).ayahCount) return null;
  return { kind: 'ayah', ordinal: ordinalOf(surah, number) };
}

export function parseNavigation(query: string, pages: number): Target[] {
  const text = tidy(query);
  if (text === '') return [];
  const targets: Target[] = [];
  const add = (target: Target | null) => {
    if (target) targets.push(target);
  };

  const reference = /^(\d+)\s*[:/.٫-]\s*(\d+)$/.exec(text);
  if (reference) {
    add(ayah(Number(reference[1]), Number(reference[2])));
    return targets;
  }

  const page = PAGE_WORDS.exec(text);
  if (page) {
    const number = Number(page[1]);
    if (number >= 1 && number <= pages) add({ kind: 'page', page: number });
  }
  const juz = JUZ_WORDS.exec(text);
  if (juz) {
    const number = Number(juz[1]);
    if (number >= 1 && number <= JUZ_COUNT) add({ kind: 'juz', juz: number });
    return targets;
  }
  const hizb = HIZB_WORDS.exec(text);
  if (hizb) {
    const number = Number(hizb[1]);
    if (number >= 1 && number <= HIZB_COUNT) add({ kind: 'hizb', hizb: number });
    return targets;
  }

  if (/^\d+$/.test(text)) {
    const number = Number(text);
    if (number <= SURAH_COUNT) add({ kind: 'surah', surah: number });
    if (number <= JUZ_COUNT) add({ kind: 'juz', juz: number });
    if (number <= pages) add({ kind: 'page', page: number });
    return targets.filter((target) => target.kind !== 'surah' || target.surah >= 1);
  }

  // A surah's name, alone or followed by an ayah number.
  const named = /^(.+?)\s*(\d+)$/.exec(text);
  if (named) {
    for (const surah of surahsNamed(named[1]!)) add(ayah(surah, Number(named[2])));
    return targets;
  }
  for (const surah of surahsNamed(text)) add({ kind: 'surah', surah });
  return targets;
}
