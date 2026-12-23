// The understanding test's questions: drawn only from real sources (المختصر's aim of the surah, «من
// فوائد الآيات» and explanation of each ayah, the word meanings, the ayat themselves), quoted as
// the source gives them, the same quiz for the same seed, the meaning first.

import { describe, expect, it } from 'vitest';

import { normalizeArabic } from '@/quran/normalize';
import { ordinalOf, surahOfOrdinal } from '@/quran/reference';

import {
  buildQuiz,
  definitionOf,
  explanationOf,
  formOf,
  maxContinue,
  namesWord,
  opening,
  passes,
  QUIZ_MAX,
  QUIZ_MIN,
  quizLength,
  RARE_ROOT,
  repeatsAyah,
  type QuizMaterial,
  type QuizWord,
} from './quiz';
import { mulberry32 } from './random';

const AL_IKHLAS = 112;

/** How often the roots of the well-known words here occur in the Qur'an. */
const COMMON: Record<string, number> = {
  قُلۡ: 1722,
  هُوَ: 481,
  ٱللَّهُ: 2851,
  لَمۡ: 348,
  وَلَمۡ: 348,
  يَكُن: 1390,
  لَّهُۥ: 1392,
  مِن: 3226,
  مَا: 2591,
  شَرِّ: 31,
};

/** Meanings as the source gives them, for the words whose text matters to a test. */
const MEANINGS: Record<string, { meaning: string; root: string }> = {
  // The root's origin follows the sense, and names the word.
  ٱلصَّمَدُ: {
    meaning: 'السيد الذي يُقصد في الحوائج. وأصل (صَمَد) في اللغة: المقام العالي.',
    root: 'صمد',
  },
  غَاسِقٍ: { meaning: 'الليل شديد الظَّلام. وأصل الغَسَق: الظُّلْمَة.', root: 'غسق' },
  // The sense itself names the word.
  ٱلۡعُقَدِ: { meaning: 'جمع عُقدة من الخيوط.', root: 'عقد' },
  كُفُوًا: { meaning: 'مكافئًا، ومماثلًا.', root: 'كفو' },
  // Another word's sense that names الصمد.
  أَعُوذُ: { meaning: 'ألجأ إلى الصمد.', root: 'عوذ' },
  // A doubled root, written once with a shadda.
  صِرٌّ: { meaning: 'برد شديد. والصّر: البرد الشديد المُحْرق.', root: 'صرر' },
  // A root with one strong letter.
  تَلۡوُۥنَ: { meaning: 'تلوُون: لا يلوي أحد منكم على أحد.', root: 'لوي' },
  // A name, which its meaning pairs with another.
  هَٰرُوتَ: { meaning: 'ملك من الملائكة، كان هو وماروت ملكين.', root: 'هاروت' },
  // A headword before the sense.
  وَبَرۡقٞ: { meaning: 'البرق: ضوء يلمع في السماء.', root: 'برق' },
};

/** Three strong letters no meaning here spells: a root of its own for each word. */
const LETTERS = 'تثجحخدذرزسشصضطظعغفقكلمه';
const roots = new Map<string, string>();
function rootOf(hafs: string): string {
  let root = roots.get(hafs);
  if (!root) {
    const n = roots.size;
    root = [n, n * 7 + 3, n * 11 + 5].map((i) => LETTERS[i % LETTERS.length]).join('');
    roots.set(hafs, root);
  }
  return root;
}

/** Words of an ayah, each with its own root and meaning; rare unless listed as common. */
function ayah(surah: number, number: number, words: string[]): QuizWord[] {
  const ordinal = ordinalOf(surah, number);
  return words.map((hafs, index) => ({
    ordinal,
    position: index + 1,
    hafs,
    meaning: MEANINGS[hafs]?.meaning ?? `بيان ${surah}-${number}-${index + 1}`,
    root: MEANINGS[hafs]?.root ?? rootOf(hafs),
    rootCount: COMMON[hafs] ?? 2,
  }));
}

const aims = new Map(
  Array.from({ length: 114 }, (_, index) => [index + 1, `مقصد السورة ${index + 1}`]),
);

const words: QuizWord[] = [
  // The same words as al-Ikhlas 1, elsewhere, with an explanation of its own.
  ...ayah(111, 3, ['قُلۡ', 'هُوَ', 'ٱللَّهُ', 'أَحَدٌ']),
  ...ayah(111, 4, ['صِرٌّ', 'تَلۡوُۥنَ', 'هَٰرُوتَ', 'وَبَرۡقٞ']),
  ...ayah(111, 5, ['فِي', 'جِيدِهَا', 'حَبۡلٞ', 'مِّن', 'مَّسَدِۭ']),
  ...ayah(112, 1, ['قُلۡ', 'هُوَ', 'ٱللَّهُ', 'أَحَدٌ']),
  ...ayah(112, 2, ['ٱللَّهُ', 'ٱلصَّمَدُ']),
  ...ayah(112, 3, ['لَمۡ', 'يَلِدۡ', 'وَلَمۡ', 'يُولَدۡ']),
  ...ayah(112, 4, ['وَلَمۡ', 'يَكُن', 'لَّهُۥ', 'كُفُوًا', 'أَحَدُۢ']),
  ...ayah(113, 1, ['قُلۡ', 'أَعُوذُ', 'بِرَبِّ', 'ٱلۡفَلَقِ']),
  ...ayah(113, 2, ['مِن', 'شَرِّ', 'مَا', 'خَلَقَ']),
  ...ayah(113, 3, ['وَمِن', 'شَرِّ', 'غَاسِقٍ', 'إِذَا', 'وَقَبَ']),
  ...ayah(113, 4, ['وَمِن', 'شَرِّ', 'ٱلنَّفَّٰثَٰتِ', 'فِي', 'ٱلۡعُقَدِ']),
];

/** Words an ordinary reader knows in everyday Arabic: never asked, never offered. */
const EVERYDAY = ['يَلِدۡ', 'خَلَقَ'];

/**
 * المختصر's explanations of al-Ikhlas as it prints them, its marks around the words it
 * explains and all: only the second does not repeat most of its ayah's words.
 */
const AL_IKHLAS_EXPLAINED = [
  'قل - أيها الرسول -: _هو الله المنفرد بالألوهية_، لا إله غيره.',
  'هو السيّد الذي انتهى إليه السُّؤْدَد في صفات الكمال والجمال، الذي تصمد إليه الخلائق.',
  'الذي لم يلد أحدًا، ولم يلده أحد، فلا ولد له - سبحانه - ولا والد.',
  'ولم يكن له مماثل في خلقه.',
];

const explanations = new Map<number, string>([
  [ordinalOf(111, 3), 'بيان آخر للكلمات نفسها'],
  [ordinalOf(111, 4), 'بيان ١١١-٤'],
  [ordinalOf(111, 5), 'بيان ١١١-٥'],
  ...AL_IKHLAS_EXPLAINED.map((text, index) => [ordinalOf(112, index + 1), text] as const),
  ...[1, 2, 3, 4].map((number) => [ordinalOf(113, number), `بيان ١١٣-${number}`] as const),
]);

const material: QuizMaterial = {
  surah: AL_IKHLAS,
  aims,
  fawaid: [
    { first: ordinalOf(112, 1), last: ordinalOf(112, 2), text: 'فائدة أولى' },
    { first: ordinalOf(112, 1), last: ordinalOf(112, 2), text: 'فائدة ثانية' },
    { first: ordinalOf(112, 3), last: ordinalOf(112, 4), text: 'فائدة ثالثة' },
    { first: ordinalOf(112, 3), last: ordinalOf(112, 4), text: 'فائدة رابعة' },
    { first: ordinalOf(112, 3), last: ordinalOf(112, 4), text: 'فائدة خامسة' },
    // Printed under the surahs beside it: wrong options only.
    { first: ordinalOf(111, 3), last: ordinalOf(111, 5), text: 'فائدة من المسد' },
    { first: ordinalOf(113, 1), last: ordinalOf(113, 4), text: 'فائدة من الفلق' },
    { first: ordinalOf(113, 1), last: ordinalOf(113, 4), text: 'فائدة ثانية من الفلق' },
  ],
  explanations,
  words,
  uncommon: new Set(
    words.filter((word) => !EVERYDAY.includes(word.hafs)).map((word) => formOf(word.hafs)),
  ),
};

/** The word whose meaning an option shows. */
const wordOf = (option: string) =>
  material.words.find((row) => row.meaning !== null && definitionOf(row.meaning) === option)!;

/** The meaning questions of many quizzes. */
function meaningQuestions(quizMaterial: QuizMaterial = material, seeds = 40) {
  return Array.from({ length: seeds }, (_, seed) => buildQuiz(quizMaterial, seed))
    .flat()
    .filter((question) => question.kind === 'meaning');
}

/** The length the material's own surah warrants. */
const lengthOf = (m: { surah: number; words: readonly { ordinal: number }[] }) =>
  quizLength(m.words.filter((word) => surahOfOrdinal(word.ordinal) === m.surah).length);

describe('the random source', () => {
  it('repeats for the same seed', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const draws = Array.from({ length: 5 }, () => a());
    expect(Array.from({ length: 5 }, () => b())).toEqual(draws);
    expect(draws.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});

describe('a word’s meaning, as an option shows it', () => {
  it('is the sense, without the root’s origin that follows it', () => {
    expect(definitionOf(MEANINGS['ٱلصَّمَدُ']!.meaning)).toBe('السيد الذي يُقصد في الحوائج.');
    expect(definitionOf('أعتصم وألوذ وألتجئ.')).toBe('أعتصم وألوذ وألتجئ.');
    expect(definitionOf('خلل وعدم استواء، وأصل التفاوت: الاختلاف.')).toBe('خلل وعدم استواء');
  });

  it('leaves out a headword that names the word before its sense', () => {
    expect(definitionOf('البرق: ضوء يلمع في السماء.')).toBe('ضوء يلمع في السماء.');
    expect(definitionOf('سم الخياط: ثقب الإبرة.')).toBe('ثقب الإبرة.');
  });
});

describe('a quiz', () => {
  it('is the same quiz for the same seed, and another for another', () => {
    expect(buildQuiz(material, 42)).toEqual(buildQuiz(material, 42));
    const seeds = [1, 2, 3, 4, 5].map((seed) => JSON.stringify(buildQuiz(material, seed)));
    expect(new Set(seeds).size).toBeGreaterThan(1);
  });

  it('has as many questions as its surah warrants, each with four options and one right answer', () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const quiz = buildQuiz(material, seed);
      expect(quiz).toHaveLength(lengthOf(material));
      expect(lengthOf(material)).toBe(QUIZ_MIN);
      for (const question of quiz) {
        expect(question.options).toHaveLength(4);
        expect(new Set(question.options).size).toBe(4);
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.answer).toBeLessThan(4);
      }
    }
  });

  it('asks the surah’s aim once, against other surahs’ aims', () => {
    const quiz = buildQuiz(material, 3);
    const asked = quiz.filter((question) => question.kind === 'aim');
    expect(asked).toHaveLength(1);
    expect(asked[0]!.options[asked[0]!.answer]).toBe('مقصد السورة 112');
    expect(asked[0]!.options.every((option) => option.startsWith('مقصد السورة'))).toBe(true);
  });

  it('matches a فائدة to this surah’s ayat it is printed under, against those of other ayat', () => {
    const asked = new Set<string>();
    for (let seed = 0; seed < 10; seed += 1) {
      for (const question of buildQuiz(material, seed)) {
        if (question.kind !== 'faida') continue;
        expect(surahOfOrdinal(question.first)).toBe(AL_IKHLAS);
        expect(surahOfOrdinal(question.last)).toBe(AL_IKHLAS);
        const under = material.fawaid
          .filter((row) => row.first === question.first && row.last === question.last)
          .map((row) => row.text);
        expect(under).toContain(question.options[question.answer]);
        asked.add(question.options[question.answer]!);
        // Wrong options are فوائد of other surahs: one of this surah's other pages could fit.
        const elsewhere = material.fawaid
          .filter((row) => surahOfOrdinal(row.first) !== AL_IKHLAS)
          .map((row) => row.text);
        const wrong = question.options.filter((_, index) => index !== question.answer);
        for (const text of wrong) expect(elsewhere).toContain(text);
        // The passage is named by where it begins and where it ends.
        const ayah = (ordinal: number) =>
          material.words.filter((word) => word.ordinal === ordinal).map((word) => word.hafs);
        expect(question.start).toBe(opening(ayah(question.first)));
        expect(question.end).toBe(
          question.last === question.first ? null : opening(ayah(question.last)),
        );
      }
    }
    // With the surahs beside it for wrong options, every فائدة of its own can be asked.
    expect(asked).toEqual(
      new Set(['فائدة أولى', 'فائدة ثانية', 'فائدة ثالثة', 'فائدة رابعة', 'فائدة خامسة']),
    );
  });

  it('asks the فوائد of a surah printed on one page, against those of the surahs beside it', () => {
    const onePage = {
      ...material,
      fawaid: [
        ...material.fawaid.filter(
          (row) => row.first !== ordinalOf(112, 3) || row.last !== ordinalOf(112, 4),
        ),
        { first: ordinalOf(113, 1), last: ordinalOf(113, 4), text: 'فائدة أخرى من الفلق' },
      ],
    };
    const questions = Array.from({ length: 10 }, (_, seed) => buildQuiz(onePage, seed))
      .flat()
      .filter((question) => question.kind === 'faida');
    expect(questions.length).toBeGreaterThan(0);
    for (const question of questions) {
      expect(['فائدة أولى', 'فائدة ثانية']).toContain(question.options[question.answer]);
    }
  });

  it('asks an ayah’s meaning in المختصر’s words, against the explanations of other ayat', () => {
    const questions = Array.from({ length: 20 }, (_, seed) => buildQuiz(material, seed))
      .flat()
      .filter((question) => question.kind === 'tafsir');
    expect(questions.length).toBeGreaterThan(0);
    const shown = [...explanations.values()].map(explanationOf);
    for (const question of questions) {
      expect(question.options[question.answer]).toBe(
        explanationOf(explanations.get(question.ordinal)!),
      );
      expect(question.ayah).toBe(
        material.words
          .filter((word) => word.ordinal === question.ordinal)
          .map((word) => word.hafs)
          .join(' '),
      );
      for (const option of question.options) {
        expect(shown).toContain(option);
        // The marks around the words المختصر explains are not shown.
        expect(option).not.toContain('_');
      }
    }
  });

  it('never asks an ayah whose explanation repeats most of its words, which gives it away', () => {
    const [first, second, third, fourth] = AL_IKHLAS_EXPLAINED as [string, string, string, string];
    const of = (number: number) =>
      material.words
        .filter((word) => word.ordinal === ordinalOf(112, number))
        .map((word) => word.hafs);
    expect(repeatsAyah(first, of(1))).toBe(true);
    expect(repeatsAyah(second, of(2))).toBe(false);
    expect(repeatsAyah(third, of(3))).toBe(true);
    expect(repeatsAyah(fourth, of(4))).toBe(true);
    const asked = Array.from({ length: 20 }, (_, seed) => buildQuiz(material, seed))
      .flat()
      .flatMap((question) => (question.kind === 'tafsir' ? [question.ordinal] : []));
    expect(new Set(asked)).toEqual(new Set([ordinalOf(112, 2)]));
  });

  it('never offers, as a wrong meaning, the explanation of the same words elsewhere', () => {
    const repeated = {
      ...material,
      explanations: new Map(
        [...explanations].map(
          ([o, text]) => [o, o === ordinalOf(112, 1) ? 'بيان ١١٢-١' : text] as const,
        ),
      ),
    };
    const questions = Array.from({ length: 20 }, (_, seed) => buildQuiz(repeated, seed))
      .flat()
      .filter((question) => question.kind === 'tafsir' && question.ordinal === ordinalOf(112, 1));
    expect(questions.length).toBeGreaterThan(0);
    for (const question of questions)
      expect(question.options).not.toContain('بيان آخر للكلمات نفسها');
  });

  it('asks «أكمل الآية» only where the meaning runs out, at most one question in five', () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const quiz = buildQuiz(material, seed);
      const continued = quiz.filter((question) => question.kind === 'continue').length;
      expect(continued).toBeLessThanOrEqual(maxContinue(quiz.length));
    }
    expect(maxContinue(8)).toBe(1);
    expect(maxContinue(12)).toBe(2);
    expect(maxContinue(30)).toBe(6);
  });

  it('continues an ayah with the rest of its own words', () => {
    for (let seed = 0; seed < 10; seed += 1) {
      for (const question of buildQuiz(material, seed)) {
        if (question.kind !== 'continue') continue;
        const words = material.words
          .filter((word) => word.ordinal === question.ordinal)
          .map((word) => word.hafs);
        expect(`${question.shown} ${question.options[question.answer]}`).toBe(words.join(' '));
      }
    }
  });

  it('asks a word’s meaning against the meanings of words of other roots', () => {
    for (const question of meaningQuestions()) {
      const word = material.words.find(
        (row) => row.ordinal === question.ordinal && row.position === question.position,
      )!;
      expect(question.options[question.answer]).toBe(definitionOf(word.meaning!));
      expect(question.full).toBe(word.meaning);
      expect(new Set(question.options.map((option) => wordOf(option).root)).size).toBe(4);
    }
  });

  it('never shows a meaning that names its own word, which would give the answer away', () => {
    const questions = meaningQuestions();
    for (const question of questions) {
      expect(['ٱلۡعُقَدِ', 'كُفُوًا']).not.toContain(question.word);
      for (const option of question.options) {
        const letters = normalizeArabic(option);
        for (const giveaway of ['صمد', 'عقده', 'مكافي', 'اصل', 'غسق']) {
          expect(letters).not.toContain(giveaway);
        }
      }
    }
    const samad = questions.find((question) => question.word === 'ٱلصَّمَدُ');
    expect(samad?.options[samad.answer]).toBe('السيد الذي يُقصد في الحوائج.');
    // The source's whole text is shown once the question is answered.
    expect(samad?.full).toBe(MEANINGS['ٱلصَّمَدُ']!.meaning);
  });

  it('leaves out words a check by letters cannot clear: doubled roots that show, weak roots, names', () => {
    const shown = new Set<string>();
    for (const question of meaningQuestions()) {
      shown.add(question.word);
      for (const option of question.options) shown.add(wordOf(option).hafs);
    }
    for (const word of ['صِرٌّ', 'تَلۡوُۥنَ', 'هَٰرُوتَ']) expect(shown.has(word)).toBe(false);
    // Without its headword, a meaning that began by naming the word can be asked.
    const barq = MEANINGS['وَبَرۡقٞ']!;
    expect(namesWord(definitionOf(barq.meaning), { hafs: 'وَبَرۡقٞ', root: barq.root })).toBe(
      false,
    );
    expect(namesWord(barq.meaning, { hafs: 'وَبَرۡقٞ', root: barq.root })).toBe(true);
    // A doubled root shows its two letters side by side, not apart in another word.
    expect(namesWord('والصّر: البرد الشديد.', { hafs: 'صِرٌّ', root: 'صرر' })).toBe(true);
    expect(namesWord('يدفع بغلظة وجفوة.', { hafs: 'يَدُعُّ', root: 'دعع' })).toBe(false);
  });

  it('never offers a wrong meaning that names the word asked about', () => {
    for (const question of meaningQuestions()) {
      if (question.word !== 'ٱلصَّمَدُ') continue;
      expect(question.options).not.toContain('ألجأ إلى الصمد.');
    }
  });

  it('shows a word with the words of its ayah around it: three before, two after', () => {
    const questions = meaningQuestions();
    const of = (word: string) => questions.find((question) => question.word === word);
    expect(of('ٱلصَّمَدُ')).toMatchObject({ before: 'ٱللَّهُ', after: '' });
    expect(of('يُولَدۡ')).toMatchObject({ before: 'لَمۡ يَلِدۡ وَلَمۡ', after: '' });
    expect(of('أَحَدُۢ')).toMatchObject({ before: '… يَكُن لَّهُۥ كُفُوًا', after: '' });
  });

  it('does not ask the meaning of a particle, a pronoun or an adverb', () => {
    const grammar = {
      ...material,
      words: material.words.map((word) =>
        word.hafs === 'يَلِدۡ'
          ? { ...word, meaning: 'ضمير للغائب المفرد المذكر.' }
          : word.hafs === 'يُولَدۡ'
            ? { ...word, meaning: 'لكن: حَرْف ابتداء يفيد الاستدراك.' }
            : word.hafs === 'أَحَدٌ'
              ? { ...word, meaning: 'ظرف زمان للاستفهام.' }
              : word,
      ),
    };
    for (const question of meaningQuestions(grammar, 20)) {
      expect(['يَلِدۡ', 'يُولَدۡ', 'أَحَدٌ']).not.toContain(question.word);
      expect(question.options.some((option) => /حرف|ضمير|ظرف/.test(option))).toBe(false);
    }
  });

  it('never offers, as a wrong meaning, a word from the same ayah', () => {
    for (const question of meaningQuestions()) {
      const wrong = question.options.filter((_, index) => index !== question.answer);
      const sameAyah = material.words
        .filter((word) => word.ordinal === question.ordinal)
        .map((word) => definitionOf(word.meaning!));
      expect(wrong.some((meaning) => sameAyah.includes(meaning))).toBe(false);
    }
  });

  it('asks and offers only words judged uncommon in everyday Arabic', () => {
    const shown = new Set<string>();
    for (const question of meaningQuestions()) {
      shown.add(question.word);
      for (const option of question.options) shown.add(wordOf(option).hafs);
    }
    for (const everyday of EVERYDAY) expect(shown.has(everyday)).toBe(false);
    expect(shown.has('يُولَدۡ')).toBe(true);
  });

  it('asks only words that are rare in the Qur’an, never well-known ones like قل or يكن', () => {
    const questions = meaningQuestions();
    for (const question of questions) {
      for (const option of question.options) {
        expect(wordOf(option).rootCount).toBeLessThanOrEqual(RARE_ROOT);
      }
    }
    const asked = new Set(questions.map((question) => question.word));
    for (const common of ['قُلۡ', 'هُوَ', 'ٱللَّهُ', 'يَكُن', 'وَلَمۡ']) {
      expect(asked.has(common)).toBe(false);
    }
    expect(asked.has('ٱلصَّمَدُ')).toBe(true);
  });

  it('asks what it has when a surah has little meaning to ask, not more «أكمل الآية»', () => {
    const plain = {
      ...material,
      fawaid: [],
      explanations: new Map<number, string>(),
      words: material.words.map((word) => ({ ...word, rootCount: 500 })),
    };
    const quiz = buildQuiz(plain, 4);
    expect(quiz.some((question) => question.kind === 'meaning')).toBe(false);
    expect(quiz.map((question) => question.kind).sort()).toEqual(['aim', 'continue']);
  });

  it('asks only about this surah', () => {
    const own = new Set([1, 2, 3, 4].map((number) => ordinalOf(112, number)));
    for (let seed = 0; seed < 10; seed += 1) {
      for (const question of buildQuiz(material, seed)) {
        if (
          question.kind === 'continue' ||
          question.kind === 'meaning' ||
          question.kind === 'tafsir'
        ) {
          expect(own.has(question.ordinal)).toBe(true);
        }
      }
    }
  });

  it('leaves out فوائد when the surah has none of its own', () => {
    const quiz = buildQuiz(
      {
        ...material,
        fawaid: material.fawaid.filter((row) => surahOfOrdinal(row.first) !== AL_IKHLAS),
      },
      5,
    );
    expect(quiz.some((question) => question.kind === 'faida')).toBe(false);
    expect(quiz.length).toBeGreaterThan(0);
  });
});

describe('where an ayah begins, to name a passage by it', () => {
  it('runs to its first pause, five words at most, with «…» when the ayah goes on', () => {
    // al-Baqarah 2 pauses after its fourth word; al-Mulk 13 at its fifth; al-Mulk 26 has none.
    expect(
      opening(['ذَٰلِكَ', 'ٱلۡكِتَٰبُ', 'لَا', 'رَيۡبَۛ', 'فِيهِۛ', 'هُدٗى', 'لِّلۡمُتَّقِينَ']),
    ).toBe('ذَٰلِكَ ٱلۡكِتَٰبُ لَا رَيۡبَۛ …');
    expect(
      opening([
        'وَأَسِرُّواْ',
        'قَوۡلَكُمۡ',
        'أَوِ',
        'ٱجۡهَرُواْ',
        'بِهِۦٓۖ',
        'إِنَّهُۥ',
        'عَلِيمُۢ',
        'بِذَاتِ',
        'ٱلصُّدُورِ',
      ]),
    ).toBe('وَأَسِرُّواْ قَوۡلَكُمۡ أَوِ ٱجۡهَرُواْ بِهِۦٓۖ …');
    expect(
      opening([
        'قُلۡ',
        'إِنَّمَا',
        'ٱلۡعِلۡمُ',
        'عِندَ',
        'ٱللَّهِ',
        'وَإِنَّمَآ',
        'أَنَا۠',
        'نَذِيرٞ',
        'مُّبِينٞ',
      ]),
    ).toBe('قُلۡ إِنَّمَا ٱلۡعِلۡمُ عِندَ ٱللَّهِ …');
    // A short ayah, whole.
    expect(opening(['ٱللَّهُ', 'ٱلصَّمَدُ'])).toBe('ٱللَّهُ ٱلصَّمَدُ');
  });
});

describe('passing', () => {
  it('takes 80% right, and always allows one mistake', () => {
    expect(passes(5, 6)).toBe(true);
    expect(passes(6, 6)).toBe(true);
    expect(passes(4, 6)).toBe(false);
    expect(passes(4, 5)).toBe(true);
    expect(passes(16, 20)).toBe(true);
    expect(passes(15, 20)).toBe(false);
    expect(passes(2, 3)).toBe(true);
  });
});

describe('how long a quiz is, from 8 to 30 questions', () => {
  it('grows with the surah, from the shortest to al-Baqarah', () => {
    // The surahs' words as the content database holds them.
    expect(quizLength(10)).toBe(QUIZ_MIN); // al-Kawthar
    expect(quizLength(15)).toBe(QUIZ_MIN); // al-Ikhlas
    expect(QUIZ_MIN).toBe(8);
    expect(quizLength(333)).toBe(12); // al-Mulk
    expect(quizLength(725)).toBe(15); // Ya-Sin
    expect(quizLength(1579)).toBe(19); // al-Kahf
    expect(quizLength(6116)).toBe(QUIZ_MAX); // al-Baqarah
    expect(QUIZ_MAX).toBe(30);
    expect(quizLength(100_000)).toBe(QUIZ_MAX);
  });
});
