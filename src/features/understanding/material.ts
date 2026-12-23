// What the understanding test of a surah is drawn from, read from the content
// database: every surah's aim, the words judged uncommon, and for this surah, the
// surahs beside it and the juz it is in, the «من فوائد الآيات», المختصر's explanation
// of each ayah and the words: a short surah has little of its own, so wrong options
// come from around it. Only the فوائد printed under this surah's ayat alone are asked
// (in juz 30 a page's فوائد span several surahs and cannot be told apart).

import { juzOfOrdinal, juzSpan } from '@/quran/divisions';
import { surahSpan } from '@/quran/ranges';
import { SURAH_COUNT } from '@/quran/reference';
import type { QuizMaterial } from '@/quran/quiz/quiz';
import { UNCOMMON } from '@/quran/quiz/uncommon';
import type { ContentStore } from '@/storage/content/contentStore';

export async function loadQuizMaterial(store: ContentStore, surah: number): Promise<QuizMaterial> {
  const span = surahSpan(surah);
  const from = Math.min(
    surahSpan(Math.max(1, surah - 1)).from,
    juzSpan(juzOfOrdinal(span.from)).from,
  );
  const to = Math.max(
    surahSpan(Math.min(SURAH_COUNT, surah + 1)).to,
    juzSpan(juzOfOrdinal(span.to)).to,
  );
  const [aims, fawaid, explanations, words] = await Promise.all([
    store.aims(),
    store.fawaidWithin(from, to),
    store.bookText('mukhtasar', from, to),
    store.wordsBetween(from, to),
  ]);
  return {
    surah,
    aims,
    fawaid,
    explanations: new Map(explanations.map(({ ordinal, text }) => [ordinal, text])),
    words: words.map(({ ordinal, position, hafs, meaning, root, rootCount }) => ({
      ordinal,
      position,
      hafs,
      meaning,
      root,
      // A word of two roots (يا قوم) stores both counts as text: not one number.
      rootCount: typeof rootCount === 'number' ? rootCount : null,
    })),
    uncommon: UNCOMMON,
  };
}
