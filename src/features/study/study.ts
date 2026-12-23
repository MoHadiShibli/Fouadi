// Everything the ayah sheet shows about an ayah, read once from the content database.
// The Mushaf starts reading it the moment an ayah is held, so the sheet opens with
// its list already knowing what each source has.

import type { Asbab, ContentStore, Faidah, Similar } from '@/storage/content/contentStore';

export interface Study {
  readonly ordinal: number;
  /** The ayah as the KFGQPC Hafs font writes it, without its number. */
  readonly text: string;
  /** Tafsir and translations by book id (src/content/books.ts). */
  readonly books: ReadonlyMap<string, string>;
  readonly asbab: Asbab | null;
  readonly fawaid: readonly Faidah[];
  readonly similar: Similar | null;
}

export const STUDY_BOOKS = ['muyassar', 'mukhtasar', 'sahih-en', 'mukhtasar-en'] as const;

/** The ayah's text without the number that closes it (QuranText adds its own mark). */
export const withoutNumber = (hafs: string) => hafs.replace(/\s*[٠-٩]+\s*$/, '');

const KEPT = 24;
const loading = new Map<number, Promise<Study>>();
const loaded = new Map<number, Study>();

async function read(store: ContentStore, ordinal: number): Promise<Study> {
  const [ayat, texts, asbab, fawaid, similar] = await Promise.all([
    store.ayat(ordinal, ordinal),
    Promise.all(STUDY_BOOKS.map((id) => store.bookText(id, ordinal, ordinal))),
    store.asbab(ordinal),
    store.fawaid(ordinal),
    store.similar(ordinal),
  ]);
  const books = new Map<string, string>();
  STUDY_BOOKS.forEach((id, index) => {
    const row = texts[index]?.[0];
    if (row) books.set(id, row.text);
  });
  return { ordinal, text: withoutNumber(ayat[0]?.hafs ?? ''), books, asbab, fawaid, similar };
}

export function loadStudy(store: ContentStore, ordinal: number): Promise<Study> {
  let study = loading.get(ordinal);
  if (!study) {
    study = read(store, ordinal).then((value) => {
      loaded.set(ordinal, value);
      if (loaded.size > KEPT) loaded.delete(loaded.keys().next().value!);
      return value;
    });
    study.catch(() => loading.delete(ordinal));
    loading.set(ordinal, study);
    if (loading.size > KEPT) loading.delete(loading.keys().next().value!);
  }
  return study;
}

/** A study already read, to draw without waiting. */
export function cachedStudy(ordinal: number): Study | null {
  return loaded.get(ordinal) ?? null;
}
