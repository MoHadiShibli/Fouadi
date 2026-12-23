// Hadith quoted in the interface. Kept here, never in translation files: translators
// must not be able to alter it. Each text is checked against its source before it
// ships, and shown distinct from Qur'an text: «» in the interface's serif, never in a
// Qur'an font or the ornate brackets.

export interface HadithQuote {
  /** The words quoted, exactly as the collection gives them, with full diacritics. */
  readonly text: string;
  /**
   * Who is quoted, when not the Prophet ﷺ himself: a Companion's report of him
   * opens with its narrator («عن ابن عباس رضي الله عنهما قال:»).
   */
  readonly narrator?: 'ibnAbbas';
  readonly collection: 'muslim' | 'bukhari';
  readonly number: number;
  /** English rendering of the meaning, shown in the English interface. */
  readonly meaning: string;
}

/**
 * Sahih Muslim 791, from Abu Musa al-Ash'ari; agreed upon (al-Bukhari 5033 has a
 * different wording). Checked against hadeethenc.com/ar/browse/hadith/5907 and
 * dorar.net on 20 Oct 2026. Quoted by الحفظ الميسر under its rule «المتابعة الدائمة».
 */
export const KEEP_RETURNING: HadithQuote = {
  text: 'تَعَاهَدُوا هَذَا الْقُرْآنَ، فَوَالَّذِي نَفْسُ مُحَمَّدٍ بِيَدِهِ لَهُوَ أَشَدُّ تَفَلُّتًا مِنَ الْإِبِلِ فِي عُقُلِهَا',
  collection: 'muslim',
  number: 791,
  meaning:
    'Keep returning to this Qur’an: by the One in whose hand is the soul of Muhammad, it slips away faster than camels from their tethers.',
};

/**
 * Sahih al-Bukhari 4997 (كتاب فضائل القرآن), from Ibn Abbas: Jibril met the Prophet ﷺ
 * every night of Ramadan and he recited the Qur'an to him. Quoted up to «القرآن»; the
 * rest of the report is on generosity. The Arabic and the English (Muhsin Khan's, as
 * sunnah.com gives it) were taken from sunnah.com's text of al-Bukhari as the hadith-api
 * data set mirrors it (cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/
 * ara-bukhari/4997.json), 16 Nov 2026; sunnah.com/bukhari:4997 for a reader to check.
 * Not 4998, Abu Hurayrah's report of the yearly review, which does not mention Ramadan.
 * Shown before Ramadan, inviting the understanding test's renewal.
 */
export const RAMADAN_REVIEW: HadithQuote = {
  text: 'كَانَ النَّبِيُّ صلى الله عليه وسلم أَجْوَدَ النَّاسِ بِالْخَيْرِ، وَأَجْوَدُ مَا يَكُونُ فِي شَهْرِ رَمَضَانَ لأَنَّ جِبْرِيلَ كَانَ يَلْقَاهُ فِي كُلِّ لَيْلَةٍ فِي شَهْرِ رَمَضَانَ حَتَّى يَنْسَلِخَ يَعْرِضُ عَلَيْهِ رَسُولُ اللَّهِ صلى الله عليه وسلم الْقُرْآنَ',
  narrator: 'ibnAbbas',
  collection: 'bukhari',
  number: 4997,
  meaning:
    "The Prophet (ﷺ) was the most generous person, and he used to become more so (generous) particularly in the month of Ramadan because Gabriel used to meet him every night of the month of Ramadan till it elapsed. Allah's Messenger (ﷺ) used to recite the Qur'an for him.",
};
