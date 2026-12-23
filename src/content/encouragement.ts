// Encouragement shown on Home and in reminders: ayat, and hadith, dhikr and one Companions' report
// (athar: on learning and memorizing only) quoted whole as hadeethenc.com gives them, with
// collection, number, grading, and where each appears (Home, reminders or both). Admitted: the
// Sunan when graded صحيح or حسن, two graded صحيح لغيره, long narrations (Home shows them folded, a
// reminder shows the record's title and opens the whole), and a Companion's «يا رسول الله» as the
// narration gives it.
//
// Generated from records fetched from hadeethenc.com's API on 16 Nov 2026
// (encouragement/hadeethenc.json, kept so a test can check every text against them).
// Numbers hadeethenc does not state were matched by text in the hadith-api copies of
// al-Bukhari and Muslim (their per-hadith records carry the standard numbers); where
// none could be confirmed, only the attribution is shown. Ayat are references, drawn
// from the content database when shown.
//
// Edit by fetching, never by typing a text: a test fails on any text that is not its
// record's, character for character.

export type Collection =
  'bukhari' | 'muslim' | 'tirmidhi' | 'abuDawud' | 'nasai' | 'nasaiKubra' | 'ibnMajah' | 'ahmad';

export interface Reference {
  readonly collection: Collection;
  /** The hadith's number in the collection, as cited (5008-5009 for two). */
  readonly number: string;
  /** Where the number was confirmed, when hadeethenc's record does not state it. */
  readonly checkedAgainst?: string;
}

/** Where an entry appears. */
export interface Placement {
  readonly home: boolean;
  readonly reminder: boolean;
}

export interface HadithEntry {
  readonly kind: 'hadith' | 'dhikr' | 'athar';
  readonly id: string;
  /** The hadeethenc.com record. */
  readonly record: number;
  /** hadeethenc's own short title for it: what a reminder shows of a long narration. */
  readonly title: string;
  readonly titleEn: string;
  /** The narration whole, with its narrator, as the record gives it. */
  readonly text: string;
  /** hadeethenc's English, shown in the English interface; empty when it has none. */
  readonly meaning: string;
  /** As the record gives it: «متفق عليه», «رواه مسلم»… */
  readonly attribution: string;
  readonly attributionEn: string;
  readonly grade: string;
  readonly gradeEn: string;
  /** The collections and numbers; empty when no number can be confirmed. */
  readonly references: readonly Reference[];
  readonly checkedAgainst: string;
  readonly checkedOn: string;
  readonly placement: Placement;
}

export interface AyahEntry {
  readonly kind: 'ayah';
  readonly id: string;
  readonly surah: number;
  readonly from: number;
  readonly to: number;
  readonly placement: Placement;
}

export type Encouragement = HadithEntry | AyahEntry;

export const ENCOURAGEMENT: readonly Encouragement[] = [
  {
    kind: 'ayah',
    id: 'ayah-54-17',
    surah: 54,
    from: 17,
    to: 17,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-29-49',
    surah: 29,
    from: 49,
    to: 49,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-20-114',
    surah: 20,
    from: 114,
    to: 114,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-73-4',
    surah: 73,
    from: 4,
    to: 4,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-38-29',
    surah: 38,
    from: 29,
    to: 29,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-17-9',
    surah: 17,
    from: 9,
    to: 9,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-35-29',
    surah: 35,
    from: 29,
    to: 29,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-39-23',
    surah: 39,
    from: 23,
    to: 23,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-13-28',
    surah: 13,
    from: 28,
    to: 28,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-2-152',
    surah: 2,
    from: 152,
    to: 152,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-75-16',
    surah: 75,
    from: 16,
    to: 17,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-87-6',
    surah: 87,
    from: 6,
    to: 6,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-10-57',
    surah: 10,
    from: 57,
    to: 57,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-59-21',
    surah: 59,
    from: 21,
    to: 21,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-17-82',
    surah: 17,
    from: 82,
    to: 82,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-29-69',
    surah: 29,
    from: 69,
    to: 69,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'ayah',
    id: 'ayah-25-32',
    surah: 25,
    from: 32,
    to: 32,
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-5907',
    record: 5907,
    title: 'تعاهدوا هذا القرآن، فوالذي نفس محمد بيده لهو أشد تفلتا من الإبل في عقلها',
    titleEn:
      "Keep on reciting this Qur'an, for by the One in Whose Hand my soul is, the Qur'an slips away from memory faster than camels escaping their tying ropes",
    text: 'عن أبي موسى الأشعري رضي الله عنه عن النبي صلى الله عليه وسلم قال: «تَعَاهَدُوا هَذَا الْقُرْآنَ، فَوَالَّذِي نَفْسُ مُحَمَّدٍ بِيَدِهِ لَهُوَ أَشَدُّ تَفَلُّتًا مِنَ الْإِبِلِ فِي عُقُلِهَا».',
    meaning:
      'Abu Mūsa al-Ash‘ari (may Allah be pleased with him) reported: The Prophet (may Allah’s peace and blessings be upon him) said: "Keep on reciting this Qur\'an, for by the One in Whose Hand my soul is, the Qur\'an slips away from memory faster than camels escaping their tying ropes."',
    attribution: 'متفق عليه',
    attributionEn: 'Agreed upon',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '791' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5907',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-10850',
    record: 10850,
    title:
      'بئس ما لأحدهم أن يقول نسيت آية كيت وكيت، بل نسي واستذكروا القرآن، فإنه أشد تفصِّيًا من صدور الرجال من النعم',
    titleEn:
      "How terrible it is for someone to say: I have forgotten such-and-such verse of the Qur'an, for indeed, he has been caused to forget it. So, you must keep on memorizing the Qur'an for it is more likely to escape from the hearts of men faster than camels",
    text: 'عن عبد الله بن مسعود رضي الله عنه قال: قال النبي صلى الله عليه وسلم : «بِئْسَ ما لأحَدِهم أنْ يقول نَسِيتُ آيةَ كَيْتَ وكَيْتَ، بل نُسِّيَ، واستذكِروا القرآن، فإنه أشدُّ تَفَصِّيًا مِن صدور الرِّجال من النَّعَم».',
    meaning:
      "‘Abdullāh ibn Mas‘ūd (may Allah be pleased with him) reported that the Prophet (may Allah's peace and blessings be upon him) said: \"How terrible it is for someone to say: ‘I have forgotten such-and-such verse of the Qur’an', for indeed, he has been caused to forget it. So, you must keep on memorizing the Qur'an for it is more likely to escape from the hearts of men faster than camels.”",
    attribution: 'متفق عليه',
    attributionEn: 'Narrated by Bukhari & Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [
      {
        collection: 'bukhari',
        number: '5032',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari/5032.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=10850',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-5658',
    record: 5658,
    title: 'إنما مثل صاحب القرآن كمثل صاحب الإبل المعقلة، إن عاهد عليها أمسكها، وإن أطلقها ذهبت',
    titleEn:
      'The example of the companion of the Qur’an is like the owner of tied camels. If he keeps them tied, he will hold them; but if he releases them, they will run away',
    text: 'عَنِ ابْنِ عُمَرَ رَضِيَ اللَّهُ عَنْهُمَا أَنَّ رَسُولَ اللَّهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ قَالَ: «إِنَّمَا مَثَلُ صَاحِبِ القُرْآنِ كَمَثَلِ صَاحِبِ الإِبِلِ المُعَقَّلَةِ، إِنْ عَاهَدَ عَلَيْهَا أَمْسَكَهَا، وَإِنْ أَطْلَقَهَا ذَهَبَتْ».',
    meaning:
      'Ibn ‘Umar (may Allah be pleased with him and his father) reported that the Messenger of Allah (may Allah\'s peace and blessings be upon him) said: "The example of the companion of the Qur’an is like the owner of tied camels. If he keeps them tied, he will hold them; but if he releases them, they will run away."',
    attribution: 'متفق عليه',
    attributionEn: 'Agreed upon',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [
      { collection: 'bukhari', number: '5031' },
      { collection: 'muslim', number: '789' },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5658',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-5913',
    record: 5913,
    title: 'خيركم من تعلم القرآن وعلمه',
    titleEn: 'The best of you are those who learn the Qur’an and teach it',
    text: 'عن عثمان رضي الله عنه عن النبي صلى الله عليه وسلم قال: «خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ».',
    meaning:
      '‘Uthmān ibn ‘Affān (may Allah be pleased with him) reported: The Prophet (may Allah’s peace and blessings be upon him) said: "The best of you are those who learn the Qur’an and teach it."',
    attribution: 'رواه البخاري',
    attributionEn: 'Narrated by Al-Bukhāri',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'bukhari', number: '5027' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5913',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-10113',
    record: 10113,
    title:
      'الماهر بالقرآن مع السفرة الكرام البررة، والذي يقرأ القرآن ويتتعتع فيه، وهو عليه شاق، له أجران',
    titleEn:
      'The proficient reciter of the Qur’an will be with the noble and obedient angel-scribes, and the one who recites the Qur’an stutteringly and finds it difficult will have two rewards',
    text: 'عَنْ عَائِشَةَ رضي الله عنها قَالَتْ: قَالَ رَسُولُ اللهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ: «الْمَاهِرُ بِالْقُرْآنِ مَعَ السَّفَرَةِ الْكِرَامِ الْبَرَرَةِ، وَالَّذِي يَقْرَأُ الْقُرْآنَ وَيَتَتَعْتَعُ فِيهِ، وَهُوَ عَلَيْهِ شَاقٌّ، لَهُ أَجْرَانِ».',
    meaning:
      '‘Ā’ishah (may Allah be pleased with her) reported: The Messenger of Allah (may Allah\'s peace and blessings be upon him) said: "The proficient reciter of the Qur’an will be with the noble and obedient angel-scribes, and the one who recites the Qur’an stutteringly and finds it difficult will have two rewards."',
    attribution: 'متفق عليه',
    attributionEn: 'Agreed upon',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [
      { collection: 'bukhari', number: '4937' },
      { collection: 'muslim', number: '798' },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=10113',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6275',
    record: 6275,
    title: 'من قرأ حرفا من كتاب الله فله به حسنة، والحسنة بعشر أمثالها',
    titleEn:
      'Whoever recites a letter from the Book of Allah will be credited with a good deed for it, and a good deed is multiplied tenfold',
    text: 'عن عبد الله بن مسعود رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم: «مَنْ قَرَأَ حَرْفًا مِنْ كِتَابِ اللهِ فَلَهُ بِهِ حَسَنَةٌ، وَالْحَسَنَةُ بِعَشْرِ أَمْثَالِهَا، لَا أَقُولُ {الم} حَرْفٌ، وَلَكِنْ {أَلِفٌ} حَرْفٌ، وَ{لَامٌ} حَرْفٌ، وَ{مِيمٌ} حَرْفٌ».',
    meaning:
      '‘Abdullāh ibn Mas‘ūd (may Allah be pleased with him) reported: The Messenger of Allah (may Allah’s peace and blessings be upon him) said: "Whoever recites a letter from the Book of Allah will be credited with a good deed for it, and a good deed is multiplied tenfold. I am not saying that \'Alif-Lām-Mīm\' is one letter, but Alif is a letter, Lām is a letter, and Mīm is a letter."',
    attribution: 'رواه الترمذي',
    attributionEn: 'Narrated by At-Tirmidhi',
    grade: 'حسن',
    gradeEn: 'Hasan',
    references: [{ collection: 'tirmidhi', number: '2910' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6275',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-65054',
    record: 65054,
    title:
      'يقال لصاحب القرآن: اقرأ وارتق، ورتل كما كنت ترتل في الدنيا، فإن منزلك عند آخر آية تقرؤها',
    titleEn:
      'It will be said to the one devoted to the Qur’an: Read, ascend, and recite with deliberation as you used to recite in the world. Your rank will be at the last verse you recite',
    text: 'عن عبد الله بن عمرو رضي الله عنهما قال: قال رسول الله صلى الله عليه وسلم: «يقالُ لصاحبِ القرآن: اقرَأ وارتَقِ، ورتِّل كما كُنْتَ ترتِّل في الدُنيا، فإن منزِلَكَ عندَ آخرِ آية تقرؤها».',
    meaning:
      '‘Abdullāh ibn ‘Amr (may Allah be pleased with him) reported: The Messenger of Allah (may Allah’s peace and blessings be upon him) said: "It will be said to the one devoted to the Qur’an: Read, ascend, and recite with deliberation as you used to recite in the world. Your rank will be at the last verse you recite."',
    attribution: 'رواه أبو داود والترمذي والنسائي في الكبرى وأحمد',
    attributionEn: 'Narrated by Abu Dāwūd, At-Tirmidhi, and An-Nasā’i in Al-Kubra and by Ahmad',
    grade: 'حسن',
    gradeEn: 'Hasan',
    references: [
      { collection: 'abuDawud', number: '1464' },
      { collection: 'tirmidhi', number: '2914' },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=65054',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-65053',
    record: 65053,
    title: 'أيحب أحدكم إذا رجع إلى أهله أن يجد فيه ثلاث خلفات عظام سمان؟',
    titleEn:
      'Would any one of you like to find three large, fat, pregnant she-camels when he returns to his family?',
    text: 'عَنْ أَبِي هُرَيْرَةَ رضي الله عنه قَالَ: قَالَ رَسُولُ اللهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ: «أَيُحِبُّ أَحَدُكُمْ إِذَا رَجَعَ إِلَى أَهْلِهِ أَنْ يَجِدَ فِيهِ ثَلَاثَ خَلِفَاتٍ عِظَامٍ سِمَانٍ؟» قُلْنَا: نَعَمْ. قَالَ: «فَثَلَاثُ آيَاتٍ يَقْرَأُ بِهِنَّ أَحَدُكُمْ فِي صَلَاتِهِ خَيْرٌ لَهُ مِنْ ثَلَاثِ خَلِفَاتٍ عِظَامٍ سِمَانٍ».',
    meaning:
      'Abu Hurayrah (may Allah be pleased with him) reported: The Messenger of Allah (may Allah\'s peace and blessings be upon him) said: "Would any one of you like to find three large, fat, pregnant she-camels when he returns to his family?" We said: \'Yes.\' He said: "Three verses that one of you recites in his prayer are better for him than three large, fat, pregnant she-camels."',
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '802' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=65053',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-10119',
    record: 10119,
    title: 'إن الله يرفع بهذا الكتاب أقوامًا ويضع به آخرين',
    titleEn: 'Indeed, Allah elevates some people with this Book and degrades others',
    text: 'عن عمر بن الخطاب رضي الله عنه : أن النبي صلى الله عليه وسلم قال: «إن اللهَ يَرفعُ بهذا الكِتابِ أقْواماً ويَضَعُ به آخَرِينَ».',
    meaning:
      "‘Umar ibn al-Khattāb (may Allah be pleased with him) reported that the Prophet (may Allah's peace and blessings be upon him) said: “Indeed, Allah elevates some people with this Book and degrades others.”",
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [
      {
        collection: 'muslim',
        number: '817',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim/1897.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=10119',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6258',
    record: 6258,
    title:
      'مثل المؤمن الذي يقرأ القرآن كمثل الأترجة، ريحها طيب وطعمها طيب، ومثل المؤمن الذي لا يقرأ القرآن كمثل التمرة، لا ريح لها وطعمها حلو',
    titleEn:
      "The example of a believer who recites the Qur'an is like that of a citron; it smells and tastes good. And the example of a believer who does not recite the Qur'an is like that of a date; it has no smell and tastes good",
    text: 'عَن أَبي مُوْسى الأَشْعريِّ رضي الله عنه قال: قال رسولُ اللهِ صلى اللهُ عليه وسلم: «مَثَلُ الْمُؤْمِنِ الَّذِي يَقْرَأُ الْقُرْآنَ كَمَثَلِ الْأُتْرُجَّةِ، رِيحُهَا طَيِّبٌ وَطَعْمُهَا طَيِّبٌ، وَمَثَلُ الْمُؤْمِنِ الَّذِي لَا يَقْرَأُ الْقُرْآنَ كَمَثَلِ التَّمْرَةِ، لَا رِيحَ لَهَا وَطَعْمُهَا حُلْوٌ، وَمَثَلُ الْمُنَافِقِ الَّذِي يَقْرَأُ الْقُرْآنَ مَثَلُ الرَّيْحَانَةِ، رِيحُهَا طَيِّبٌ وَطَعْمُهَا مُرٌّ، وَمَثَلُ الْمُنَافِقِ الَّذِي لَا يَقْرَأُ الْقُرْآنَ كَمَثَلِ الْحَنْظَلَةِ، لَيْسَ لَهَا رِيحٌ وَطَعْمُهَا مُرٌّ».',
    meaning:
      "Abu Mūsa al-Ash‘ari (may Allah be pleased with him) reported that the Messenger of Allah (may Allah's peace and blessings be upon him) said: \"The example of a believer who recites the Qur'an is like that of a citron; it smells and tastes good. And the example of a believer who does not recite the Qur'an is like that of a date; it has no smell and tastes good. And the example of a hypocrite who recites the Qur'an is like that of a basil; it smells good but tastes bitter. And the example of a hypocrite who does not recite the Qur'an is like that of a colocynth; it has no smell and tastes bitter.\"",
    attribution: 'متفق عليه',
    attributionEn: 'Agreed upon',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [
      { collection: 'bukhari', number: '5427' },
      {
        collection: 'muslim',
        number: '797',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim/1860.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6258',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6828',
    record: 6828,
    title: 'يؤتى يوم القيامة بالقرآن وأهله الذين كانوا يعملون به في الدنيا',
    titleEn:
      "On the Day of Resurrection, the Qur'an and its people who acted upon it in the life of this world will be brought forth",
    text: 'عن النواس بن سمعان رضي الله عنه قال: سمعتُ رسولَ اللهِ صلى الله عليه وسلم يقولُ: «يُؤتى يوم القيامة بالقرآن وأهلِه الذين كانوا يعملون به في الدنيا، تَقْدُمُه سورةُ البقرة وآلِ عمران، تُحاجَّانِ عن صاحِبِهِما».',
    meaning:
      "An-Nawwās ibn Sam‘an reported: I heard the Messenger of Allah (may Allah's peace and blessings be upon him) saying: “On the Day of Resurrection, the Qur'an and its people who acted upon it in the life of this world will be brought forth, preceded by Sūrat al-Baqarah and Sūrat Āl-‘Imrān, arguing on behalf of those who were committed to them.”",
    attribution:
      'رواه مسلم، ولفظة: "في الدنيا" لا توجد في مسلم، ولعل النووي أخذها من ابن الأثير، انظر: جامع الأصول (8/472 رقم6242)',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [
      {
        collection: 'muslim',
        number: '805',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim/1876.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6828',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6218',
    record: 6218,
    title: 'ما أذن الله لشيء ما أذن لنبي حسن الصوت',
    titleEn:
      'Allah does not listen as attentively to anything as He listens to a prophet with a melodious voice',
    text: 'عن أبي هريرة رضي الله عنه عن النبي صلى الله عليه وسلم قال: «ما أذنَ الله لشيء ما أَذِنَ لنبي حسن الصوت يَتَغَنَّى بالقرآن يجهر به».',
    meaning:
      'Abu Hurayrah (may Allah be pleased with him) reported that the Prophet (may Allah\'s peace and blessings be upon him) said: "Allah does not listen as attentively to anything as He listens to a prophet with a melodious voice chanting the Qur’an audibly."',
    attribution: 'متفق عليه',
    attributionEn: 'Narrated by Bukhari & Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [
      {
        collection: 'muslim',
        number: '792',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim/1847.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6218',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'dhikr',
    id: 'hadeethenc-3719',
    record: 3719,
    title: 'سبق المفردون',
    titleEn: 'Al-Mufarridūn have gone far ahead',
    text: 'عَنْ أَبِي هُرَيْرَةَ رضي الله عنه قَالَ: كَانَ رَسُولُ اللهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ يَسِيرُ فِي طَرِيقِ مَكَّةَ، فَمَرَّ عَلَى جَبَلٍ يُقَالُ لَهُ جُمْدَانُ، فَقَالَ: «سِيرُوا هَذَا جُمْدَانُ، سَبَقَ الْمُفَرِّدُونَ» قَالُوا: وَمَا الْمُفَرِّدُونَ يَا رَسُولَ اللهِ؟ قَالَ: «الذَّاكِرُونَ اللهَ كَثِيرًا وَالذَّاكِرَاتُ».',
    meaning:
      'Abu Hurayrah (may Allah be pleased with him) reported: The Messenger of Allah (may Allah\'s peace and blessings be upon him) was walking on the path of Makkah, and he passed by a mountain called Jumdān, so he said: "Proceed, this is Jumdān. Al-Mufarridūn have gone far ahead." They said: O Messenger of Allah, what is Al-Mufarridūn? He said: "Those men and women who remember Allah frequently."',
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '2676' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=3719',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'dhikr',
    id: 'hadeethenc-3575',
    record: 3575,
    title: 'ألا أنبئكم بخير أعمالكم، وأزكاها عند مليككم، وأرفعها في درجاتكم',
    titleEn:
      'Shall I not inform you of the best of your deeds and the purest in the sight of your Sovereign and the highest in your ranks',
    text: 'عَنْ أَبِي الدَّرْدَاءِ رضي الله عنه قَالَ: قَالَ النَّبِيُّ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ: «أَلاَ أُنَبِّئُكُمْ بِخَيْرِ أَعْمَالِكُمْ، وَأَزْكَاهَا عِنْدَ مَلِيكِكُمْ، وَأَرْفَعِهَا فِي دَرَجَاتِكُمْ وَخَيْرٌ لَكُمْ مِنْ إِنْفَاقِ الذَّهَبِ وَالوَرِقِ، وَخَيْرٌ لَكُمْ مِنْ أَنْ تَلْقَوْا عَدُوَّكُمْ فَتَضْرِبُوا أَعْنَاقَهُمْ وَيَضْرِبُوا أَعْنَاقَكُمْ؟» قَالُوا: بَلَى. قَالَ: «ذِكْرُ اللهِ تَعَالَى».',
    meaning:
      'Abu ad-Dardā’ (may Allah be pleased with him) reported: The Prophet (may Allah\'s peace and blessings be upon him) said: "Shall I not inform you of the best of your deeds and the purest in the sight of your Sovereign and the highest in your ranks and better for you than spending gold and silver, and better for you than encountering your enemy so you strike their necks and they strike your necks?" They said: Yes. He said: "Dhikr (remembrance) of Allah Almighty."',
    attribution: 'رواه الترمذي وابن ماجه وأحمد',
    attributionEn: 'Narrated by At-Tirmidhi, Ibn Mājah, and Ahmad',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'tirmidhi', number: '3377' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=3575',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'dhikr',
    id: 'hadeethenc-66541',
    record: 66541,
    title: 'لا يزال لسانك رطبا من ذكر الله',
    titleEn: 'Keep your tongue moist with the remembrance of Allah',
    text: 'عَنْ عَبْدِ اللَّهِ بْنِ بُسْرٍ رَضِيَ اللَّهِ عَنْهُ قَالَ: أَتَى النَّبِيَّ رَجُلٌ، فَقَالَ: يَا رَسُولَ اللَّهِ! إِنَّ شَرَائِعَ الإِسْلَامِ قَدْ كَثُرَتْ عَلَيْنَا، فَبَابٌ نَتَمَسَّكُ بِهِ جَامِعٌ؟ قَالَ: «لاَ يَزَالُ لِسَانُكَ رَطْبًا مِنْ ذِكْرِ اللَّهِ». \nوفي رواية: مِنْ حَدِيثِ مُعَاذِ بْنِ جَبَلٍ رَضِيَ اللَّهُ عَنْهُ: آخِرُ مَا فَارَقْتُ عَلَيْهِ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ أَنْ قُلْتُ: أَيُّ الأَعْمَالِ خَيْرٌ وَأَقْرَبُ إِلَى اللَّهِ؟ قَالَ: «أَنْ تَمُوتَ وَلِسَانُكَ رَطْبٌ مِنْ ذِكْرِ اللَّهِ عَزَّ وَجَلَّ».',
    meaning:
      '‘Abdullah ibn Busr (may Allah be pleased with him) reported: A man came to the Prophet (ﷺ) and said: O Messenger of Allah, indeed, the laws of Islam are too many for us, so give us something comprehensive that we can hold on to. He said: "Keep your tongue moist with the remembrance of Allah." Another version reads: From the Hadīth of Mu‘ādh ibn Jabal (may Allah be pleased with him): The last thing upon which I parted from the Messenger of Allah (ﷺ) was that I asked: Which deeds are best and closest to Allah? He said: "That you die while your tongue is moist with the remembrance of Allah, the Exalted and Majestic."',
    attribution: 'رواه أحمد والترمذي وابن ماجه وابن حبان',
    attributionEn: 'Narrated by Ahmad, At-Tirmidhi, Ibn Mājah, and Ibn Ḥibbān',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [
      { collection: 'tirmidhi', number: '3375' },
      { collection: 'ibnMajah', number: '3793' },
      { collection: 'ahmad', number: '17680' },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=66541',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'dhikr',
    id: 'hadeethenc-5510',
    record: 5510,
    title: 'مَا عَمِلَ ابْنُ آدَمَ عَمَلًا أَنْجَى لَهُ مِنْ عَذَابِ اللَّهِ مِنْ ذِكْرِ اللَّهِ',
    titleEn:
      "Never does the son of Adam do any deed that can save him from Allah's punishment more than remembering Allah",
    text: 'عن معاذ بن جبل رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم : «مَا عَمِلَ ابْنُ آدَمَ عَمَلًا أَنْجَى لَهُ مِنْ عَذَابِ اللَّهِ مِنْ ذِكْرِ اللَّهِ».',
    meaning:
      "Mu‘ādh ibn Jabal (may Allah be pleased with him) reported that the Messenger (may Allah's peace and blessings be upon him) said: “Never does the son of Adam do any deed that can save him from Allah's punishment more than remembering Allah.”",
    attribution: 'رواه أحمد وابن أبي شيبة والطبراني ومالك',
    attributionEn: 'Ibn Abi Shaybah - At-Tabaraani - Narrated by Ahmad - Maalik',
    grade: 'صحيح لغيره',
    gradeEn: 'Authentic by Another chain of narrators',
    references: [],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5510',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'dhikr',
    id: 'hadeethenc-5522',
    record: 5522,
    title: 'يَقُولُ اللَّهُ تَعَالَى: أَنَا مَعَ عَبْدِي مَا ذَكَرَنِي وَتَحَرَّكَتْ بِي شَفَتَاهُ',
    titleEn:
      'Allah, the Almighty, says: I am with My slave as long as he remembers Me and his lips move saying My Name',
    text: 'عن أبي هريرة رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم : «يقول الله تعالى: أَنَا مَعَ عَبْدِي مَا ذَكَرَنِي وَتَحَرَّكَتْ بِي شَفَتَاهُ».',
    meaning:
      "Abu Hurayrah (may Allah be pleased with him) reported that the Prophet (may Allah's peace and blessings be upon him) said: \"Allah, the Almighty, says: 'I am with My slave as long as he remembers Me and his lips move saying My Name.'\"",
    attribution: 'رواه ابن ماجه وأحمد، ورواه البخاري تعليقاً',
    attributionEn:
      'Narrated by Ibn Majah - Al-Bukhari as Mu‘allaq/hanging, with a decisive form - Narrated by Ahmad',
    grade: 'صحيح لغيره',
    gradeEn: 'Authentic by Another chain of narrators',
    references: [],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5522',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6461',
    record: 6461,
    title:
      'إذا تَقَرَّب العبدُ إليَّ شِبْرا تَقَرَّبْتُ إليه ذِرَاعًا، وإذا تَقَرّبَ إليَّ ذِرَاعًا تَقَرّبْتُ مِنْهُ بَاعًا، وإذا أتاني يَمْشِي أَتَيْتُه هَرْوَلَةً',
    titleEn:
      'If the slave draws closer to Me by a hand-span, I shall draw closer to him by a cubit; and if he draws closer to Me by a cubit, I shall draw closer to him by the span of two outstretched arms. If he comes to Me walking, I shall come to him running',
    text: 'عن أنس بن مالك وأبي هريرة رضي الله عنهما عن النبي صلى الله عليه وسلم فيما يرويه عن ربه عز وجل قال: «إذا تَقَرَّبَ العبدُ إليَّ شِبْرًا تَقَرَّبْتُ إليه ذِرَاعًا، وإذا تَقَرَّبَ إليَّ ذِرَاعًا تَقَرَّبْتُ مِنْهُ بَاعًا، وإذا أتاني يمشي أَتَيْتُهُ هَرْوَلَةً».',
    meaning:
      'Anas ibn Mālik and Abu Hurayrah (may Allah be pleased with both of them) reported that the Prophet (may Allah\'s peace and blessings be upon him) said that Allah, the Almighty, said: "If the slave draws closer to Me by a hand-span, I shall draw closer to him by a cubit; and if he draws closer to Me by a cubit, I shall draw closer to him by the span of two outstretched arms. If he comes to Me walking, I shall come to him running."',
    attribution: 'حديث أنس -رضي الله عنه- رواه البخاري .\nحديث أبي هريرة -رضي الله عنه-  متفق عليه',
    attributionEn: 'Narrated by Bukhari - Narrated by Bukhari & Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [
      {
        collection: 'bukhari',
        number: '7405',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari/7405.json',
      },
      {
        collection: 'bukhari',
        number: '7536',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari/7536.json',
      },
      {
        collection: 'muslim',
        number: '2675',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim/6952.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6461',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'athar',
    id: 'hadeethenc-65058',
    record: 65058,
    title:
      'كانوا يقترئون من رسول الله صلى الله عليه وسلم عشر آيات، فلا يأخذون في العشر الأخرى حتى يعلموا ما في هذه من العلم والعمل',
    titleEn:
      'they would listen to ten verses from the Prophet (may Allah’s peace and blessings be upon him) and not move to the next ten verses until they learned the knowledge and application contained therein',
    text: 'عَنْ أَبِي عَبْدِ الرَّحْمَنِ السُّلَمي رحمه الله قَالَ: حَدَّثَنَا مَنْ كَانَ يُقْرِئُنَا مِنْ أَصْحَابِ النَّبِيِّ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ أَنَّهُمْ كَانُوا يَقْتَرِئُونَ مِنْ رَسُولِ اللهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ عَشْرَ آيَاتٍ، فَلَا يَأْخُذُونَ فِي الْعَشْرِ الْأُخْرَى حَتَّى يَعْلَمُوا مَا فِي هَذِهِ مِنَ الْعِلْمِ وَالْعَمَلِ، قَالُوا: فَعَلِمْنَا الْعِلْمَ وَالْعَمَلَ.',
    meaning:
      "‘Abdur-Rahmān as-Sulami (may Allah have mercy upon him) reported: Those who used to recite the Qur’an to us from among the Prophet's Companions related to us that they would listen to ten verses from the Prophet (may Allah’s peace and blessings be upon him) and not move to the next ten verses until they learned the knowledge and application contained therein. They said: So, we learned knowledge and application.",
    attribution: 'رواه أحمد',
    attributionEn: 'Narrated by Ahmad',
    grade: 'حسن',
    gradeEn: 'Hasan',
    references: [{ collection: 'ahmad', number: '23482' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=65058',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-10851',
    record: 10851,
    title: 'اقرؤوا القرآن فإنه يأتي يوم القيامة شفيعا لأصحابه',
    titleEn:
      'Recite the Qur’an, for on the Day of Judgment it will come as an intercessor for those who recite it',
    text: 'عن أبي أمامة الباهلي رضي الله عنه قال: سمعتُ رسول الله صلى الله عليه وسلم يقول: «اقرؤوا القرآنَ فإنَّه يأتي يوم القيامة شَفِيعًا لأصحابه، اقرؤوا الزَّهرَاوَين البقرةَ وسورةَ آل عِمران، فإنهما تأتِيان يوم القيامة كأنهما غَمَامَتان، أو كأنهما غَيَايَتانِ، أو كأنهما فِرْقانِ من طَيْر صَوافٍّ، تُحاجَّان عن أصحابهما، اقرؤوا سورة البقرة، فإن أخذها بَرَكة، وتركها حَسْرة، ولا تستطيعها البَطَلَة».',
    meaning:
      'Abu ’Umāmah al-Bāhili (may Allah be pleased with him) reported: I heard the Messenger of Allah (may Allah\'s peace and blessings be upon him) say: "Recite the Qur’an, for on the Day of Judgment it will come as an intercessor for those who recite it. Recite Az-Zahrāwayn (the two bright ones), Al-Baqarah, and Āl ‘Imrān, for on the Day of Judgment, they will come as two clouds or two shades, or two flocks of birds in ranks, pleading for those who recite them. Recite Surat al-Baqarah, for taking recourse to it is a blessing and abandoning it is a cause of grief, and magicians cannot confront it."',
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '804' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=10851',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6274',
    record: 6274,
    title: 'من قرأ بالآيتين من آخر سورة البقرة في ليلة كفتاه',
    titleEn:
      'Whoever recites the last two verses of Sūrat al-Baqarah at a night, they will suffice him',
    text: 'عن أبي مسعود رضي الله عنه قال: قال النبي صلى الله عليه وسلم: «مَنْ قَرَأَ بِالْآيَتَيْنِ مِنْ آخِرِ سُورَةِ الْبَقَرَةِ فِي لَيْلَةٍ كَفَتَاهُ».',
    meaning:
      'Abu Mas‘ūd (may Allah be pleased with him) reported: The Prophet (may Allah’s peace and blessings be upon him) said: "Whoever recites the last two verses of Sūrat al-Baqarah at a night, they will suffice him."',
    attribution: 'متفق عليه',
    attributionEn: 'Agreed upon',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [
      { collection: 'bukhari', number: '5008-5009' },
      { collection: 'muslim', number: '807' },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6274',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-5775',
    record: 5775,
    title:
      'أبشر بنورين أوتيتهما لم يؤتهما نبي قبلك: فاتحة الكتاب، وخواتيم سورة البقرة، لن تقرأ بحرف منهما إلا أعطيته',
    titleEn:
      'Have glad tidings with two lights that have been given to you, which no prophet before you has been given: Surat al-Fātihah and the concluding verses of Surat al-Baqarah. You will not read one letter of them except that you will be given it',
    text: 'عَنِ ابْنِ عَبَّاسٍ رضي الله عنهما قَالَ: «بَيْنَمَا جِبْرِيلُ قَاعِدٌ عِنْدَ النَّبِيِّ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ سَمِعَ نَقِيضًا مِنْ فَوْقِهِ، فَرَفَعَ رَأْسَهُ، فَقَالَ: هَذَا بَابٌ مِنَ السَّمَاءِ فُتِحَ الْيَوْمَ لَمْ يُفْتَحْ قَطُّ إِلَّا الْيَوْمَ، فَنَزَلَ مِنْهُ مَلَكٌ، فَقَالَ: هَذَا مَلَكٌ نَزَلَ إِلَى الْأَرْضِ لَمْ يَنْزِلْ قَطُّ إِلَّا الْيَوْمَ، فَسَلَّمَ، وَقَالَ: أَبْشِرْ بِنُورَيْنِ أُوتِيتَهُمَا لَمْ يُؤْتَهُمَا نَبِيٌّ قَبْلَكَ: فَاتِحَةُ الْكِتَابِ، وَخَوَاتِيمُ سُورَةِ الْبَقَرَةِ، لَنْ تَقْرَأَ بِحَرْفٍ مِنْهُمَا إِلَّا أُعْطِيتَهُ».',
    meaning:
      'Ibn ‘Abbās (may Allah be pleased with him and his father) reported: "As Gabriel (Jibrīl) was sitting with the Prophet (may Allah\'s peace and blessings be upon him), he heard a creak from above. So, he raised his head and said: That is a gate in the heavens that was opened today; it has never been opened except today. An angel descended from it. He said: That is an angel that descended to earth; he has never descended except today. He gave the greeting of peace and said: Have glad tidings with two lights that have been given to you, which no prophet before you has been given: Surat al-Fātihah and the concluding verses of Surat al-Baqarah. You will not read one letter of them except that you will be given it."',
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '806' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5775',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-65262',
    record: 65262,
    title: 'أيعجز أحدكم أن يقرأ في ليلة ثلث القرآن؟',
    titleEn: '',
    text: 'عن أبي الدرداء عن النبي صلى الله عليه وسلم قال: «أيعجز أحدكم أن يقرأ في ليلة ثلث القرآن؟» قالوا: وكيف يقرأ ثلث القرآن؟ قال: «قل هو الله أحد تعدل ثلث القرآن».',
    meaning: '',
    attribution: 'رواه مسلم',
    attributionEn: '',
    grade: 'صحيح',
    gradeEn: '',
    references: [{ collection: 'muslim', number: '811' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=65262',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6178',
    record: 6178,
    title: 'كان رجل يقرأ سورة الكهف، وعنده فرس مربوط بشطنين',
    titleEn:
      'While a man was reciting Sūrat al-Kahf, with his horse tied with two ropes beside him',
    text: 'عن البراء بن عازب –رضي الله عنهما- قال: كانَ رجلٌ يَقرَأُ سُورةَ الكهفِ، وعندَه فَرَسٌ مَربُوطٌ بِشَطَنَيْنِ، فَتَغَشَّتْهُ سَحَابَةٌ فَجَعَلَتْ تَدْنُو، وجَعلَ فَرَسُه يَنفِرُ منها، فلمّا أصبحَ أتَى النبيَّ صلى الله عليه وسلم فَذَكرَ ذلك له، فقالَ: «تِلكَ السَّكِينةُ تَنَزَّلَتْ للقُرآنِ».',
    meaning:
      'Al-Barā\' ibn ‘Āzib (may Allah be pleased with him) reported: While a man was reciting Sūrat al-Kahf, with his horse tied with two ropes beside him, a cloud overshadowed him. As it began to come nearer and nearer, the horse began to trample violently. In the morning, the man came to the Prophet (may Allah\'s peace and blessings be upon him) and narrated the incident to him. He said: "That was tranquility which descended by virtue of the Qur’an’s recitation."',
    attribution: 'متفق عليه',
    attributionEn: 'Narrated by Bukhari & Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [
      {
        collection: 'bukhari',
        number: '5011',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari/5011.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6178',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  // Round 2 of the review.
  {
    kind: 'hadith',
    id: 'hadeethenc-66227',
    record: 66227,
    title: 'اكْلَفُوا من الأعمال ما تطيقون',
    titleEn: '',
    text: 'عَنْ عَائِشَةَ رَضِيَ اللَّهُ عَنْهَا أَنَّهَا قَالَتْ: سُئِلَ النَّبِيُّ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ: أَيُّ الأَعْمَالِ أَحَبُّ إِلَى اللَّهِ؟ قَالَ: «أَدْوَمُهَا وَإِنْ قَلَّ» وَقَالَ: «اكْلَفُوا مِنَ الأَعْمَالِ مَا تُطِيقُونَ».',
    meaning: '',
    attribution: 'متفق عليه',
    attributionEn: '',
    grade: 'صحيح',
    gradeEn: '',
    references: [
      { collection: 'bukhari', number: '6465' },
      { collection: 'muslim', number: '783' },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=66227',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-5845',
    record: 5845,
    title:
      'مه، عليكم بما تطيقون، فوالله لا يمل الله حتى تملوا، وكان أحب الدين إليه ما داوم صاحبه عليه',
    titleEn:
      'Do (good) deeds according to your capacity, for by Allah, Allah never grows weary (of giving rewards) unless you grow weary (of doing good deeds), and the best deed in His sight is that which is done regularly',
    text: 'عن عائشة رضي الله عنها : أن النبي صلى الله عليه وسلم دخل عليها وعندها امرأة، قال: «من هذه؟» قالت: هذه فلانة تذكر من صلاتها. قال: «مَهْ، عليكم بما تطيقون، فوالله لا يَمَلُّ الله حتى تَمَلُّوا» وكان أحب الدين إليه ما داوم صاحبه عليه.',
    meaning:
      '‘Ā\'ishah (may Allah be pleased with her) reported that the Prophet (may Allah\'s peace and blessings be upon him) came in while a woman was sitting with her. He said: "Who is she?" ‘Ā\'ishah replied: "She is so-and-so," and told him about her (excessive) praying. He said disapprovingly: "Do (good) deeds according to your capacity, for by Allah, Allah never grows weary (of giving rewards) unless you grow weary (of doing good deeds), and the best deed in His sight is that which is done regularly.”',
    attribution: 'متفق عليه',
    attributionEn: 'Narrated by Bukhari & Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [
      {
        collection: 'bukhari',
        number: '43',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari/43.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5845',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-5795',
    record: 5795,
    title: 'إن الدين يسر، ولن يشاد الدين أحد إلا غلبه، فسددوا وقاربوا',
    titleEn:
      'Indeed, the religion is easy. No one overburdens himself in the religion except that he will be overwhelmed by it. So, seek uprightness (be moderate) and try to be close to it',
    text: 'عَنْ أَبِي هُرَيْرَةَ رضي الله عنه عَنِ النَّبِيِّ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ قَالَ: «إِنَّ الدِّينَ يُسْرٌ، وَلَنْ يُشَادَّ الدِّينَ أَحَدٌ إِلَّا غَلَبَهُ، فَسَدِّدُوا وَقَارِبُوا، وَأَبْشِرُوا، وَاسْتَعِينُوا بِالْغَدْوَةِ وَالرَّوْحَةِ وَشَيْءٍ مِنَ الدُّلْجَةِ».',
    meaning:
      'Abu Hurayrah (may Allah be pleased with him) reported: The Prophet (may Allah\'s peace and blessings be upon him) said: "Indeed, the religion is easy. No one overburdens himself in the religion except that he will be overwhelmed by it. So, seek uprightness (be moderate) and try to be close to it and receive the glad tidings. Seek help by worship in the Ghadwah (early morning), Rawhah (afternoon), and part of the Duljah (night)."',
    attribution: 'رواه البخاري',
    attributionEn: 'Narrated by Al-Bukhāri',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'bukhari', number: '39' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5795',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-11270',
    record: 11270,
    title: 'يا عبد الله، لا تكن مثل فلان كان يقوم الليل، فترك قيام الليل',
    titleEn:
      'O ‘Abdullāh, do not be like so-and-so. He used to offer Qiyām al-Layl and then abandoned it',
    text: 'عن عبد الله بن عمرو بن العاص رضي الله عنهما قال: قال لي رسول الله صلى الله عليه وسلم : «يا عبد الله، لا تكن مثل فلان كان يقوم الليل، فترك قيام الليل».',
    meaning:
      '‘Abdullāh ibn ‘Amr ibn al-‘Ās (may Allah be pleased with him) reported: The Messenger of Allah (may Allah’s peace and blessings be upon him) said to me: "O ‘Abdullāh, do not be like so-and-so. He used to offer Qiyām al-Layl and then abandoned it."',
    attribution: 'متفق عليه',
    attributionEn: 'Narrated by Bukhari & Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [
      {
        collection: 'bukhari',
        number: '1152',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari/1152.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=11270',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-5846',
    record: 5846,
    title:
      'والذي نفسي بيده، لو تدومون على ما تكونون عندي، وفي الذكر، لصافحتكم الملائكة على فرشكم وفي طرقكم، لكن يا حنظلة ساعة وساعة',
    titleEn:
      'By Him in Whose hand is my soul, if your state of mind remains the same as it is in my presence and you are always busy in Dhikr, the angels will shake hands with you in your beds and in your paths but, Hanzhalah, time and time',
    text: 'عن أبي ربعي حنظلة بن الربيع الأسيدي الكاتب- رضي الله عنه- أحد كتاب رسول الله صلى الله عليه وسلم قال: لقيني أبو بكر رضي الله عنه فقال: كيف أنت يا حنظلة؟ قلت: نافق حنظلة! قال: سبحان الله ما تقول؟! قلت: نكون عند رسول الله صلى الله عليه وسلم يُذَكِّرُنَا بالجنة والنار كأنا رَأْىَ عَيْنٍ فإذا خرجنا من عند رسول الله صلى الله عليه وسلم عَافَسْنَا الأزواج والأولاد وَالضَّيْعَاتِ نسينا كثيرا، قال أبو بكر رضي الله عنه : فوالله إنا لنلقى مثل هذا، فانطلقت أنا وأبو بكر حتى دخلنا على رسول الله صلى الله عليه وسلم . فقلت: نافق حنظلة يا رسول الله! فقال رسول الله صلى الله عليه وسلم : «وما ذاك؟» قلت: يا رسول الله، نكون عندك تذكرنا بالنار والجنة كأنا رأي العين فإذا خرجنا من عندك عافسنا الأزواج والأولاد والضيعات نسينًا كثيرًا. فقال رسول الله صلى الله عليه وسلم : «والذي نفسي بيده، لو تدومون على ما تكونون عندي، وفي الذِّكْر، لصافحتكم الملائكة على فرشكم وفي طُرُقِكُمْ، لكن يا حنظلة ساعة وساعة» ثلاث مرات.',
    meaning:
      "Abu Rib‘i Hanzhalah ibn Ar-Rabī‘ al-Usaydi, one of the scribes of the Messenger of Allah (may Allah’s peace and blessings be upon him) reported: I met Abu Bakr (may Allah be pleased with him) and he said: 'How are you?' I said: 'Hanzhalah has turned into a hypocrite.' He said: 'Glory be to Allah, what are you saying?' I said: 'When we are in the company of the Messenger of Allah (may Allah's peace and blessings be upon him), he reminds us of Paradise and Hellfire as if we are seeing them with our very eyes, and when we depart from his company, we attend to our wives, children, and business, and we forget much of that.' Abu Bakr said: 'By Allah, we do experience the same.' So I and Abu Bakr went to the Messenger of Allah (may Allah's peace and blessings be upon him) and I said: 'O Messenger of Allah, Hanzhalah has turned into a hypocrite.' Thereupon the Messenger of Allah (may Allah's peace and blessings be upon him) said: 'And how is that?' I said: 'O Messenger of Allah, when we are in your company, you remind us of Hellfire and Paradise as if we are seeing them with our own eyes, then when we depart from you we attend to our wives, children, and business, and we forget much of that.' Thereupon the Messenger of Allah (may Allah's peace and blessings be upon him) said: 'By Him in Whose hand is my soul, if your state of mind remains the same as it is in my presence and you are always busy in remembrance (of Allah), the angels will shake hands with you in your beds and in your paths but, Hanzhalah, time (should be devoted to prayer and meditation) and time (should be devoted to worldly affairs).' He said this thrice.\"",
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [
      {
        collection: 'muslim',
        number: '2750',
        checkedAgainst:
          'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim/6966.json',
      },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=5846',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6265',
    record: 6265,
    title: 'من حفظ عشر آيات من أول سورة الكهف، عصم من الدجال. وفي رواية: من آخر سورة الكهف',
    titleEn:
      'Whoever memorizes the first ten verses of Surat al-Kahf will be protected from the Antichrist." Another version reads: "the last ten verses of Surat al-Kahf',
    text: 'عن أبي الدرداء رضي الله عنه أن النبي صلى الله عليه وسلم قال: «مَنْ حَفِظَ عَشْرَ آيَاتٍ مِنْ أَوَّلِ سُورَةِ الكَهْفِ، عُصِمَ مِنَ الدَّجَّالِ». وفي رواية: «مِنْ آخِرِ سُورَةِ الكَهْف».',
    meaning:
      'Abu Ad-Dardā’ (may Allah be pleased with him) reported that the Prophet (may Allah\'s peace and blessings be upon him) said: "Whoever memorizes the first ten verses of Surat al-Kahf will be protected from the Antichrist." Another version reads: "the last ten verses of Surat al-Kahf."',
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '809' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6265',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-10967',
    record: 10967,
    title: 'قام النبي صلى الله عليه وسلم بآية من القرآن ليلة',
    titleEn:
      "One night, the Prophet (may Allah's peace and blessings be upon him) performed Qiyām while reciting a single verse from the Qur'an",
    text: 'عن عائشة رضي الله عنها ، قالت: «قامَ النبي صلى الله عليه وسلم بآيةٍ مِنَ القرآن ليلةً».',
    meaning:
      "‘Ā'ishah (may Allah be pleased with her) reported: One night, the Prophet (may Allah's peace and blessings be upon him) performed Qiyām while reciting a single verse from the Qur'an (over and over again).",
    attribution: 'رواه الترمذي',
    attributionEn: 'Narrated by At-Termedhy',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=10967',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-10847',
    record: 10847,
    title: 'زينوا القرآن بأصواتكم',
    titleEn: "Adorn the Qur'an with your voices",
    text: 'عن البراء بن عازب رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم : «زَيِّنُوا القرآنَ بأصواتِكم».',
    meaning:
      "Al-Barā' ibn ‘Āzib (may Allah be pleased with him) reported that the Messenger of Allah (may Allah's peace and blessings be upon him) said: \"Adorn the Qur'an with your voices.\"",
    attribution: 'رواه أبو داود والنسائي وابن ماجه وأحمد',
    attributionEn: 'Narrated by Ibn Majah - An-Nasaa’i - Narrated by Abu Daoud - Narrated by Ahmad',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=10847',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6276',
    record: 6276,
    title: 'من لم يتغن بالقرآن فليس منا',
    titleEn: 'Whoever does not recite the Qur’an with a melodious voice is not one of us',
    text: 'عن أبي لبابة بشير بن عبد المنذر رضي الله عنه : أن النبي صلى الله عليه وسلم قال: «مَن لَم يَتَغنَّ بِالقُرآنِ فَليسَ مِنَّا».',
    meaning:
      'Abu Lubābah Bashīr ibn ‘Abd al-Mundhir (may Allah be pleased with him) reported that the Prophet (may Allah\'s peace and blessings be upon him) said: "Whoever does not recite the Qur’an with a melodious voice is not one of us."',
    attribution: 'رواه أبو داود',
    attributionEn: 'Narrated by Abu Daoud',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6276',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-65256',
    record: 65256,
    title: 'من قام بعشر آيات لم يكتب من الغافلين',
    titleEn: '',
    text: 'عن عبد الله بن عمرو بن العاص قال: قال رسول الله صلى الله عليه وسلم : "من قام بعشر آيات لم يكتب من الغافلين، ومن قام بمائة آية كتب من القانتين، ومن قام بألف آية كتب من المُقَنْطِرين".',
    meaning: '',
    attribution: 'رواه أبو داود',
    attributionEn: '',
    grade: 'حسن',
    gradeEn: '',
    references: [{ collection: 'abuDawud', number: '1398' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=65256',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6260',
    record: 6260,
    title: 'من القرآن سورة ثلاثون آية شفعت لرجل حتى غفر له',
    titleEn:
      'There is a Sūrah in the Qur’an consisting of thirty verses. It interceded for a man until he was forgiven',
    text: 'عن أبي هريرة رضي الله عنه عن النبي صلى الله عليه وسلم قال: «مِنَ القُرْآنِ سُورَةٌ ثَلاثُونَ آيَةً شَفَعَتْ لِرَجُلٍ حَتَّى غُفِرَ لَهُ، وَهِي: تبارك الذي بيده الملك». وفي رواية أبي داود: «تشفع».',
    meaning:
      'Abu Hurayrah (may Allah be pleased with him) reported: The Prophet (may Allah\'s peace and blessings be upon him) said: "There is a Sūrah in the Qur’an consisting of thirty verses. It interceded for a man until he was forgiven. It is: {Blessed is He in Whose hand is the dominion.} [Sūrat al-Mulk].”\n\nIn another narration by Abu Dawūd: “It intercedes.”',
    attribution: 'رواه أبو داود والترمذي وابن ماجه وأحمد',
    attributionEn:
      'Narrated by Ibn Majah - Narrated by At-Termedhy - Narrated by Abu Daoud - Narrated by Ahmad',
    grade: 'حسن',
    gradeEn: 'Good hadith',
    references: [],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6260',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6208',
    record: 6208,
    title: 'لا تجعلوا بيوتكم مقابر، إن الشيطان ينفر من البيت الذي تقرأ فيه سورة البقرة',
    titleEn:
      'Do not turn your houses into graves. Indeed, Satan runs away from the house in which Surat al-Baqarah is recited',
    text: 'عن أبي هريرة رضي الله عنه: أن رسول الله صلى الله عليه وسلم قال: «لَا تَجْعَلُوا بُيُوتَكُمْ مَقَابِرَ، إِنَّ الشَّيْطَانَ يَنْفِرُ مِنَ الْبَيْتِ الَّذِي تُقْرَأُ فِيهِ سُورَةُ الْبَقَرَةِ».',
    meaning:
      'Abu Hurayrah (may Allah be pleased with him) reported: The Messenger of Allah (may Allah’s peace and blessings be upon him) said: "Do not turn your houses into graves. Indeed, Satan runs away from the house in which Surat al-Baqarah is recited."',
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '780' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6208',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-10950',
    record: 10950,
    title: 'من قرأ آية الكرسي في دبر كل صلاة مكتوبة لم يمنعه من دخول الجنة إلا أن يموت',
    titleEn:
      'Whoever recites the Verse of the Kursi right after each obligatory prayer will have nothing preventing him from entering Paradise except that he dies',
    text: 'عَنْ أَبِي أُمَامَةَ رضي الله عنه قَالَ: قَالَ رَسُولُ اللهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ: «مَنْ قَرَأَ آيَةَ الْكُرْسِيِّ فِي دُبُرِ كُلِّ صَلَاةٍ مَكْتُوبَةٍ لَمْ يَمْنَعْهُ مِنْ دُخُولِ الْجَنَّةِ إِلَّا أَنْ يَمُوتَ».',
    meaning:
      'Abu ’Umāmah (may Allah be pleased with him) reported: The Messenger of Allah (may Allah\'s peace and blessings be upon him) said: "Whoever recites the Verse of the Kursi right after each obligatory prayer will have nothing preventing him from entering Paradise except that he dies."',
    attribution: 'رواه النسائي في الكبرى',
    attributionEn: 'Narrated by An-Nasā’i in Al-Kubra',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'nasaiKubra', number: '9848' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=10950',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-6082',
    record: 6082,
    title: 'قل هو الله أحد والمعوذتين حين تمسي وتصبح ثلاث مرات، تكفيك من كل شيء',
    titleEn:
      '{Say: "He is Allah, the One"} and Al-Mu\'awwidhatān (Surat al-Falaq and Surat an-Nās) thrice in the evening and the morning, they will grant you protection from everything',
    text: 'عَن عبدِ اللهِ بن خُبَيب رضي الله عنه أنه قال: خَرَجْنَا فِي لَيْلَةٍ مَطِيرَةٍ وَظُلْمَةٍ شَدِيدَةٍ، نَطْلُبُ رَسُولَ اللهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ؛ يُصَلِّي لَنَا، قَالَ: فَأَدْرَكْتُهُ، فَقَالَ: «قُلْ»، فَلَمْ أَقُلْ شَيْئًا، ثُمَّ قَالَ: «قُلْ»، فَلَمْ أَقُلْ شَيْئًا، قَالَ: «قُلْ»، فَقُلْتُ: مَا أَقُولُ؟ قَالَ: «{قُلْ هُوَ اللهُ أَحَدٌ} وَالْمُعَوِّذَتَيْنِ حِينَ تُمْسِي وَتُصْبِحُ ثَلَاثَ مَرَّاتٍ، تَكْفِيكَ مِنْ كُلِّ شَيْءٍ».',
    meaning:
      '‘Abdullah ibn Khubayb (may Allah be pleased with him) reported: We went out on a rainy and extremely dark night looking for the Messenger of Allah (may Allah\'s peace and blessings be upon him) to lead us in prayer. He said: I caught up with him, and he said: "Say," but I did not say anything. Then, he said: "Say," and again, I said nothing. He said: "Say." I replied: What should I say? He said:  "{Say: "He is Allah, the One"} and Al-Mu\'awwidhatān (Surat al-Falaq and Surat an-Nās) thrice in the evening and the morning, they will grant you protection from everything."',
    attribution: 'رواه أبو داود والترمذي والنسائي',
    attributionEn: 'Narrated by Abu Dāwūd, At-Tirmidhi, and An-Nasā’i',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [
      { collection: 'abuDawud', number: '5082' },
      { collection: 'tirmidhi', number: '3575' },
      { collection: 'nasai', number: '5428' },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=6082',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-11271',
    record: 11271,
    title: 'يا أهل القرآن، أوتروا؛ فإن الله وتر، يحب الوتر',
    titleEn:
      "O people of the Qur'an, perform the Witr Prayer for, verily, Allah is Witr (single) and loves what is Witr (single, odd)",
    text: 'عن علي بن أبي طالب رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم : «يا أهل القرآن، أوتروا؛ فإن الله وتر، يحب الوتر».',
    meaning:
      '‘Ali (may Allah be pleased with him) reported: The Messenger of Allah (may Allah\'s peace and blessings be upon him) said: "O people of the Qur\'an, perform the Witr Prayer for, verily, Allah is Witr (single) and loves what is Witr (single, odd)."',
    attribution: 'رواه أبو داود والترمذي والنسائي وابن ماجه وأحمد',
    attributionEn:
      'Narrated by Ibn Majah - Narrated by At-Termedhy - An-Nasaa’i - Narrated by Abu Daoud - Narrated by Ahmad',
    grade: 'صحيح',
    gradeEn: 'Authentic hadith',
    references: [],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=11271',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-65004',
    record: 65004,
    title:
      'الطهور شطر الإيمان، والحمد لله تملأ الميزان، وسبحان الله والحمد لله تملآن أو تملأ ما بين السماوات والأرض',
    titleEn:
      'Purity is half of faith, al-hamdulillāh (praise be to Allah) fills the Scale, and subhān Allah wa al-hamdulillāh (glory and praise be to Allah) fills what is between the heavens and the earth',
    text: 'عن أبي مالكٍ الأشعريِّ رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم: «الطُّهُورُ شَطْرُ الْإِيمَانِ، وَالْحَمْدُ لِلهِ تَمْلَأُ الْمِيزَانَ، وَسُبْحَانَ اللهِ وَالْحَمْدُ لِلهِ تَمْلَآنِ -أَوْ تَمْلَأُ- مَا بَيْنَ السَّمَاوَاتِ وَالْأَرْضِ، وَالصَّلَاةُ نُورٌ، وَالصَّدَقَةُ بُرْهَانٌ، وَالصَّبْرُ ضِيَاءٌ، وَالْقُرْآنُ حُجَّةٌ لَكَ أَوْ عَلَيْكَ، كُلُّ النَّاسِ يَغْدُو، فَبَايِعٌ نَفْسَهُ فَمُعْتِقُهَا أَوْ مُوبِقُهَا».',
    meaning:
      'Abu Mālik al-Ash‘ari (may Allah be pleased with him) reported: The Messenger of Allah (may Allah\'s peace and blessings be upon him) said: "Purity is half of faith, al-hamdulillāh (praise be to Allah) fills the Scale, and subhān Allah wa al-hamdulillāh (glory and praise be to Allah) fills what is between the heavens and the earth. Prayer is light, charity is proof, patience is radiance, and the Qur’an is an argument either for you or against you. Every person goes out in the morning and sells his soul; he either saves it from doom or throws it into destruction."',
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '223' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=65004',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'hadith',
    id: 'hadeethenc-4801',
    record: 4801,
    title: 'من نفس عن مؤمن كربة من كرب الدنيا نفس الله عنه كربة من كرب يوم القيامة',
    titleEn:
      'Whoever relieves a believer from one of the hardships of this world, Allah will relieve him from one of the hardships of the Day of Judgment',
    text: 'عَنْ أَبِي هُرَيْرَةَ رضي الله عنه قَالَ: قَالَ رَسُولُ اللهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ: «مَنْ نَفَّسَ عَنْ مُؤْمِنٍ كُرْبَةً مِنْ كُرَبِ الدُّنْيَا نَفَّسَ اللهُ عَنْهُ كُرْبَةً مِنْ كُرَبِ يَوْمِ الْقِيَامَةِ، وَمَنْ يَسَّرَ عَلَى مُعْسِرٍ يَسَّرَ اللهُ عَلَيْهِ فِي الدُّنْيَا وَالْآخِرَةِ، وَمَنْ سَتَرَ مُسْلِمًا سَتَرَهُ اللهُ فِي الدُّنْيَا وَالْآخِرَةِ، وَاللهُ فِي عَوْنِ الْعَبْدِ مَا كَانَ الْعَبْدُ فِي عَوْنِ أَخِيهِ، وَمَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ، وَمَا اجْتَمَعَ قَوْمٌ فِي بَيْتٍ مِنْ بُيُوتِ اللهِ يَتْلُونَ كِتَابَ اللهِ وَيَتَدَارَسُونَهُ بَيْنَهُمْ إِلَّا نَزَلَتْ عَلَيْهِمِ السَّكِينَةُ، وَغَشِيَتْهُمُ الرَّحْمَةُ، وَحَفَّتْهُمُ الْمَلَائِكَةُ، وَذَكَرَهُمُ اللهُ فِيمَنْ عِنْدَهُ، وَمَنْ بَطَّأَ بِهِ عَمَلُهُ لَمْ يُسْرِعْ بِهِ نَسَبُهُ».',
    meaning:
      'Abu Hurayrah (may Allah be pleased with him) reported: The Messenger of Allah (may Allah\'s peace and blessings be upon him) said: "Whoever relieves a believer from one of the hardships of this world, Allah will relieve him from one of the hardships of the Day of Judgment. Whoever makes things easy for someone in difficulty, Allah will make things easy for him in this world and the Hereafter. Whoever covers a Muslim, Allah will cover him in this world and the Hereafter. Allah is in the aid of the slave as long as the slave is in the aid of his brother. Whoever treads a path seeking knowledge, Allah will make easy for him a path to Paradise. No group of people gather in one of the houses of Allah, reciting the Book of Allah and studying it among themselves, except that tranquility descends upon them, mercy envelops them, the angels surround them, and Allah mentions them to those near Him. And whoever is slowed down by his deeds will not be hastened forward by his lineage."',
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '2699' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=4801',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
  {
    kind: 'dhikr',
    id: 'hadeethenc-3636',
    record: 3636,
    title: 'أنا عند ظن عبدي، وأنا معه حين يذكرني',
    titleEn: 'I am as My slave thinks of Me and I am with him when he remembers Me',
    text: 'عَنْ أَبِي هُرَيْرَةَ رضي الله عنه قَالَ: قَالَ رَسُولُ اللهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ: «يَقُولُ اللهُ عَزَّ وَجَلَّ: أَنَا عِنْدَ ظَنِّ عَبْدِي، وَأَنَا مَعَهُ حِينَ يَذْكُرُنِي، فَإِنْ ذَكَرَنِي فِي نَفْسِهِ ذَكَرْتُهُ فِي نَفْسِي، وَإِنْ ذَكَرَنِي فِي مَلَإٍ ذَكَرْتُهُ فِي مَلَإٍ خَيْرٍ مِنْهُ، وَإِنِ اقْتَرَبَ إِلَيَّ شِبْرًا، تَقَرَّبْتُ إِلَيْهِ ذِرَاعًا، وَإِنِ اقْتَرَبَ إِلَيَّ ذِرَاعًا، اقْتَرَبْتُ إِلَيْهِ بَاعًا، وَإِنْ أَتَانِي يَمْشِي أَتَيْتُهُ هَرْوَلَةً».',
    meaning:
      'Abu Hurayrah (may Allah be pleased with him) reported: The Messenger of Allah (may Allah\'s peace and blessings be upon him) said: "Allah, the Exalted and Majestic, says: I am as My slave thinks of Me and I am with him when he remembers Me. If he remembers Me within himself, I remember him within Myself; and if he remembers me in an assembly, I remember him in a better assembly. If he draws near to Me by a handspan, I draw near to him by a cubit; and if he draws near to Me by a cubit, I draw near to him by a fathom, and if he comes to Me walking, I come to him jogging."',
    attribution: 'متفق عليه',
    attributionEn: 'Agreed upon',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [
      { collection: 'bukhari', number: '7405' },
      { collection: 'muslim', number: '2675' },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=3636',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'dhikr',
    id: 'hadeethenc-4177',
    record: 4177,
    title: 'مثل الذي يذكر ربه والذي لا يذكر ربه، مثل الحي والميت',
    titleEn:
      'The example of the one who remembers his Lord and the one who does not remember His Lord is like the example of the living and the dead person',
    text: 'عَنْ أَبِي مُوسَى رَضِيَ اللَّهُ عَنْهُ قَالَ: قَالَ النَّبِيُّ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ: «مَثَلُ الَّذِي يَذْكُرُ رَبَّهُ وَالَّذِي لاَ يَذْكُرُ رَبَّهُ، مَثَلُ الحَيِّ وَالمَيِّتِ»، ولفظ مسلم: «مَثَلُ الْبَيْتِ الَّذِي يُذْكَرُ اللهُ فِيهِ، وَالْبَيْتِ الَّذِي لَا يُذْكَرُ اللهُ فِيهِ، مَثَلُ الْحَيِّ وَالْمَيِّتِ».',
    meaning:
      'Abu Mūsa (may Allah be pleased with him) reported: The Prophet (may Allah\'s peace and blessings be upon him) said: "The example of the one who remembers his Lord and the one who does not remember His Lord is like the example of the living and the dead person." The wording of Muslim reads: "The example of the house in which Allah is remembered and the house in which Allah is not remembered is like the example of the living and the dead person."',
    attribution: 'متفق عليه',
    attributionEn: 'Agreed upon',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [
      { collection: 'bukhari', number: '6407' },
      { collection: 'muslim', number: '779' },
    ],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=4177',
    checkedOn: '2026-11-16',
    placement: { home: true, reminder: true },
  },
  {
    kind: 'dhikr',
    id: 'hadeethenc-8402',
    record: 8402,
    title: 'كان النبي صلى الله عليه وسلم يذكر الله على كل أحيانه',
    titleEn:
      "The Prophet (may Allah's peace and blessings be upon him) used to remember Allah at all times",
    text: 'عن عائشة رضي الله عنها قالت: كَانَ النَّبِيُّ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ يَذْكُرُ اللهَ عَلَى كُلِّ أَحْيَانِهِ.',
    meaning:
      "‘Ā’ishah (may Allah be pleased with her) reported: The Prophet (may Allah's peace and blessings be upon him) used to remember Allah at all times.",
    attribution: 'رواه مسلم',
    attributionEn: 'Narrated by Muslim',
    grade: 'صحيح',
    gradeEn: 'Authentic',
    references: [{ collection: 'muslim', number: '373' }],
    checkedAgainst: 'https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=8402',
    checkedOn: '2026-11-16',
    placement: { home: false, reminder: true },
  },
];
