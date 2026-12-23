// The outside sources the app draws on, as its «المصادر» page credits them. The
// working record of each source's terms, and what is still to be confirmed before a
// public release, is docs/content.md; this file is what the learner reads. Names of
// works and their makers are written here, never in the translation files.

export interface Bilingual {
  readonly ar: string;
  readonly en: string;
}

export type SourceGroup = 'mushaf' | 'meaning' | 'similar' | 'hadith' | 'design';

export interface Source {
  readonly id: string;
  readonly group: SourceGroup;
  readonly title: Bilingual;
  /** What the app takes from it. */
  readonly used: Bilingual;
  /** Its licence, where it states one. */
  readonly licence?: string;
  readonly url: string;
}

export const SOURCE_GROUPS: readonly SourceGroup[] = [
  'mushaf',
  'meaning',
  'similar',
  'hadith',
  'design',
];

export const SOURCES: readonly Source[] = [
  {
    id: 'kfgqpc',
    group: 'mushaf',
    title: {
      ar: 'مجمع الملك فهد لطباعة المصحف الشريف',
      en: 'King Fahd Glorious Qur’an Printing Complex',
    },
    used: {
      ar: 'خطوط المصحف، ورسم كلماته برواية حفص، والتفسير الميسَّر، وشرح علامات الوقف والضبط من خاتمة مصحف المدينة النبوية (١٤٤١هـ)',
      en: 'The mushaf typefaces, its words in the Hafs spelling, al-Tafsir al-Muyassar, and the stop and spelling marks as the end of the Madinah Mushaf (1441 AH) explains them',
    },
    url: 'https://qurancomplex.gov.sa',
  },
  {
    id: 'quran-com',
    group: 'mushaf',
    title: { ar: 'Quran.com', en: 'Quran.com' },
    used: {
      ar: 'موضع كل كلمة في صفحات المصاحف وسطورها، ووسوم أحكام التجويد، ومعنى كل كلمة بالإنجليزية ونطقها بالحروف اللاتينية',
      en: 'Where each word sits on each mushaf’s pages and lines, its tajweed annotations, and each word’s English gloss and transliteration',
    },
    url: 'https://quran.com',
  },
  {
    id: 'quranwbw-indopak',
    group: 'mushaf',
    title: { ar: 'خطّ IndoPak Nastaleeq (QuranWBW)', en: 'IndoPak Nastaleeq (QuranWBW)' },
    used: {
      ar: 'خطّ المصحف الهندي الباكستاني، من إعداد Ayman Siddiqui وR. Siddiqua',
      en: 'The IndoPak mushaf typeface by Ayman Siddiqui and R. Siddiqua',
    },
    url: 'https://github.com/marwan/indopak-quran-text',
  },
  {
    id: 'tanzil',
    group: 'mushaf',
    title: { ar: 'مشروع تنزيل', en: 'Tanzil Project' },
    used: {
      ar: 'نصّ القرآن بالرسم الإملائي، وعدد كلمات الآيات، وبدايات الأجزاء والأحزاب والصفحات',
      en: 'The Qur’an in plain spelling, ayah word counts, and where each juz, hizb and page begins',
    },
    licence: 'CC BY 3.0',
    url: 'https://tanzil.net',
  },
  {
    id: 'tafsir-center',
    group: 'meaning',
    title: { ar: 'مركز تفسير للدراسات القرآنية', en: 'Tafsir Center for Quranic Studies' },
    used: {
      ar: 'المختصر في تفسير القرآن الكريم بالعربية والإنجليزية، ومن فوائد الآيات، ومقاصد السور، وأسباب النزول، ومعاني الكلمات وجذورها، وأسماء السور ونزولها وإحصاءاتها، وتعليقات التجويد على الآيات',
      en: 'Al-Mukhtasar fi Tafsir al-Qur’an al-Karim in Arabic and English, its reflections on the ayat, the aim of each surah, occasions of revelation, word meanings and roots, each surah’s names, revelation and statistics, and its tajweed notes on the ayat',
    },
    licence: 'CC BY 4.0',
    url: 'https://tafsir.net',
  },
  {
    id: 'itqan-tafsirs',
    group: 'meaning',
    title: { ar: 'مكتبة إتقان (Itqan)', en: 'Itqan’s asset library' },
    used: {
      ar: 'التفاسير التي تنزّلها: تفاسير السعدي وابن كثير والبغوي والطبري بنشرة مركز تفسير (CC BY-ND)، والجامع الوجيز من موقع الدكتور أيمن فاتح العامر، والمختصر بلغاته من دار المختصر (CC BY-NC-ND)، كما ينشرها أصحابها دون تغيير',
      en: 'The tafsirs you download: al-Saʿdi, Ibn Kathir, al-Baghawi and al-Tabari as the Tafsir Center publishes them (CC BY-ND), al-Jamiʿ al-Wajeez from Dr Ayman Fatih al-ʿAmir’s site, and al-Mukhtasar in its languages from Dar al-Mukhtasar (CC BY-NC-ND), unchanged as their publishers give them',
    },
    url: 'https://cms.itqan.dev',
  },
  {
    id: 'itqan-recitations',
    group: 'mushaf',
    title: { ar: 'مكتبة إتقان: التلاوات', en: 'Itqan’s library: recitations' },
    used: {
      ar: 'التلاوات التي تنزّلها، برواية حفص عن عاصم، آيةً آية، من ناشريها في المكتبة (المركز السعودي للتلاوات القرآنية وغيره)، كلٌّ برخصته (CC BY-NC-ND)، دون تغيير',
      en: 'The recitations you download, in Hafs from ʿAsim, ayah by ayah, from their publishers in the library (the Saudi Center for Quranic Recitations and others), each under its licence (CC BY-NC-ND), unchanged',
    },
    url: 'https://cms.itqan.dev',
  },
  {
    id: 'everyayah',
    group: 'mushaf',
    title: { ar: 'EveryAyah', en: 'EveryAyah' },
    used: {
      ar: 'تلاوات علي جابر وسعود الشريم ومحمد أيوب وماهر المعيقلي وياسر الدوسري ومحمود الحصري ومحمد صديق المنشاوي (مرتّل) وعبد الباسط عبد الصمد (مرتّل) التي تنزّلها، آيةً آية، دون تغيير',
      en: 'The recitations by Ali Jaber, Saud al-Shuraim, Muhammad Ayyub, Maher al-Muaiqly, Yasser al-Dosari, Mahmoud al-Husary, Muhammad Siddiq al-Minshawi (murattal) and Abdul Basit Abdus-Samad (murattal) that you download, ayah by ayah, unchanged',
    },
    url: 'https://everyayah.com',
  },
  {
    id: 'saheeh',
    group: 'meaning',
    title: { ar: 'Saheeh International', en: 'Saheeh International' },
    used: {
      ar: 'معاني القرآن بالإنجليزية، عن موقع tanzil.net',
      en: 'The meaning of the Qur’an in English, as distributed by tanzil.net',
    },
    url: 'https://tanzil.net/trans/',
  },
  {
    id: 'hefz-moyaser',
    group: 'similar',
    title: { ar: 'الحفظ الميسَّر', en: 'Al-Hifz al-Muyassar' },
    used: {
      ar: 'الآيات المتشابهات، وما يُفرَّق به بينها',
      en: 'Similar ayat, and what tells them apart',
    },
    url: 'https://hefzmoyaser.com',
  },
  {
    id: 'quran-heart',
    group: 'design',
    title: { ar: 'The Quran Heart', en: 'The Quran Heart' },
    used: {
      ar: 'رسم القلب بسوره المئة والأربع عشرة، من عمل Maro-Medhat',
      en: 'The heart drawn from the 114 surahs, by Maro-Medhat',
    },
    url: 'https://github.com/Maro-Medhat/The-Quran-Heart',
  },
  {
    id: 'hadeethenc',
    group: 'hadith',
    title: {
      ar: 'موسوعة الأحاديث النبوية المترجمة',
      en: 'Encyclopedia of Translated Prophetic Hadiths',
    },
    used: {
      ar: 'نصوص الأحاديث والأذكار وتخريجها وأحكامها ومعانيها بالإنجليزية',
      en: 'The hadith and dhikr texts, their sources and gradings, and their English',
    },
    url: 'https://hadeethenc.com',
  },
  {
    id: 'sunnah-com',
    group: 'hadith',
    title: { ar: 'موقع Sunnah.com', en: 'Sunnah.com' },
    used: {
      ar: 'نص صحيح البخاري (٤٩٩٧) وترجمته الإنجليزية، وأرقام أحاديثه',
      en: 'The text of Sahih al-Bukhari 4997 and its English, and al-Bukhari’s numbering',
    },
    url: 'https://sunnah.com',
  },
  {
    id: 'thmanyah',
    group: 'design',
    title: { ar: 'خطوط ثمانية', en: 'Thmanyah typefaces' },
    used: { ar: 'خطّ الواجهة', en: 'The interface typeface' },
    url: 'https://thmanyah.com',
  },
  {
    id: 'cormorant',
    group: 'design',
    title: { ar: 'Cormorant Garamond', en: 'Cormorant Garamond' },
    used: {
      ar: 'خطّ معاني الآيات بالإنجليزية، من تصميم Christian Thalmann',
      en: 'The typeface of the English meanings, designed by Christian Thalmann',
    },
    licence: 'SIL OFL 1.1',
    url: 'https://github.com/CatharsisFonts/Cormorant',
  },
  {
    id: 'noto-naskh-honorifics',
    group: 'design',
    title: { ar: 'Noto Naskh Arabic', en: 'Noto Naskh Arabic' },
    used: {
      ar: 'رموز الصلاة على النبي ﷺ والترضّي في الأحاديث',
      en: 'The honorific symbols in hadith, such as ﷺ',
    },
    licence: 'SIL OFL 1.1',
    url: 'https://github.com/notofonts/arabic',
  },
];
