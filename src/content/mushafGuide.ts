// The quoted explanations of the Mushaf guide (دليل المصحف), written by
// scripts/content/mushaf_guide.py into mushafGuide.json: what each tajweed colour stands for,
// from Tafsir Center's tajweed notes on the ayah its example comes from, and what each of the
// Mushaf's marks means, from the closing section of the Madinah Mushaf (King Fahd Complex,
// 1441 AH). The words are the sources'; the script says how each was taken.

import type { Bilingual } from './sources';
import guide from './mushafGuide.json';

/** A quote: from the Tafsir Center's note on an ayah, or from a page of the Mushaf's key. */
export type GuideNote =
  | { readonly text: string; readonly surah: number; readonly ayah: number }
  | { readonly text: string; readonly page: string };

/** Words of an ayah as the Hafs text spells them (with its number after them), or one sign. */
export type GuideExample =
  | {
      readonly surah: number;
      readonly ayah: number;
      readonly words: readonly number[];
      readonly end?: boolean;
      /** The letter a quote names, coloured though no rule marks it (tafkhim). */
      readonly mark?: readonly (readonly [number, number])[];
    }
  | { readonly glyph: string };

export interface GuideEntry {
  readonly key: string;
  readonly examples: readonly GuideExample[];
  readonly notes: readonly GuideNote[];
}

export interface GuideSection {
  readonly key: string;
  /** Said of the whole section, before its marks. */
  readonly notes: readonly GuideNote[];
  readonly items: readonly GuideEntry[];
}

/** The marks the guide names, by section: the keys mushafGuide.json and the strings use. */
export const MARK_KEYS = {
  stops: ['lazim', 'qila', 'jaiz', 'sila', 'taanuq', 'sakt'],
  dabt: [
    'zero',
    'oval',
    'sukun',
    'bare',
    'tanween',
    'iqlab',
    'small',
    'silah',
    'madd',
    'wasl',
    'imala',
    'ishmam',
    'tashil',
    'sinSad',
  ],
  places: ['ayahEnd', 'hizb', 'sajdah'],
} as const;

export type MarkSection = keyof typeof MARK_KEYS;
export type MarkKey = (typeof MARK_KEYS)[MarkSection][number];

export const COLOUR_NOTES = guide.colours as readonly GuideEntry[];
export const MARK_SECTIONS = guide.marks as readonly GuideSection[];

/** Where each view's explanations come from, under it. */
export const GUIDE_CREDITS: Readonly<Record<'colours' | 'marks', Bilingual>> = {
  colours: {
    ar: 'ألوان واحدة في كل الطبعات: ألوان خطوط طبعة ١٤٤١ كما يشرحها تطبيق ترتيل، وبها تُلوَّن الطبعات الأخرى. والتفخيم تلوّنه طبعة ١٤٤١ وحدها. والشرح منقول من تعليقات التجويد على الآيات لمركز تفسير للدراسات القرآنية، وتحت كل نقل الآية التي علّق عليها.',
    en: 'One set of colours in every print: those of the 1441 print’s type, as Tarteel explains them, which colour the other prints too. Tafkhim is coloured in the 1441 print alone. The explanations are quoted, in Arabic, from Tafsir Center’s tajweed notes on the ayat; under each is the ayah it was written on.',
  },
  marks: {
    ar: 'الشرح منقول من «علامات الوقف» و«اصطلاحات الضبط» في خاتمة مصحف المدينة النبوية (مجمع الملك فهد لطباعة المصحف الشريف، ١٤٤١هـ)، دون تشكيله، وما تحته آية فمن تعليقات التجويد لمركز تفسير.',
    en: 'The explanations are quoted, in Arabic, from the stop and spelling marks explained at the end of the Madinah Mushaf (King Fahd Complex, 1441 AH), without its vowel marks; those with an ayah under them are from Tafsir Center’s tajweed notes.',
  },
};
