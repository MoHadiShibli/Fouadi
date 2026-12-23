// The tafsirs that can be downloaded into the app (licences that forbid selling included: Fouadi is
// never sold). Every per-ayah tafsir Itqan's asset library (cms.itqan.dev) offers as a CSV file:
// the Tafsir Center's editions of four classical tafsirs (CC BY-ND), al-Jamiʿ al-Wajeez (CC
// BY-NC-ND), and al-Mukhtasar in the languages beyond the Arabic the app already holds (CC
// BY-NC-ND). Each is resolved to its newest version within `version` when it is downloaded, and
// shown unchanged with its credit (docs/content.md).

export type TafsirLicence = 'CC BY-ND' | 'CC BY-NC-ND';

interface Names {
  readonly ar: string;
  readonly en: string;
}

export interface TafsirDownload {
  /** The book's key on the device; its id under the ayat is 'it:' and this. */
  readonly key: string;
  /** Itqan's package. */
  readonly slug: string;
  /** The rendition, for a book served in several languages; otherwise its source (Arabic). */
  readonly language: string | null;
  /** The versions to accept, as a SemVer range. */
  readonly version: string;
  readonly name: Names;
  /** The work's full title. */
  readonly work: Names;
  readonly publisher: Names;
  readonly licence: TafsirLicence;
  /** The download's size in megabytes, as served on 18 Nov 2026. */
  readonly megabytes: number;
}

const TAFSIR_CENTER: Names = { ar: 'مركز تفسير للدراسات القرآنية', en: 'Tafsir Center' };
const MUKHTASAR: Names = { ar: 'المختصر', en: 'Al-Mukhtasar' };
const MUKHTASAR_WORK: Names = {
  ar: 'المختصر في تفسير القرآن الكريم',
  en: 'Al-Mukhtasar fi Tafsir al-Qurʾan al-Karim',
};
const DAR_AL_MUKHTASAR: Names = { ar: 'دار المختصر', en: 'Dar al-Mukhtasar' };

/** The languages al-Mukhtasar is served in beyond Arabic, with its size in each. */
const MUKHTASAR_LANGUAGES: readonly (readonly [code: string, megabytes: number])[] = [
  ['en', 1.8],
  ['fr', 2.0],
  ['ur', 3.1],
  ['id', 2.2],
  ['bs', 1.7],
  ['pt', 1.9],
  ['ha', 1.8],
  ['sw', 1.6],
  ['yo', 2.1],
  ['ku', 3.5],
  ['ky', 3.0],
  ['tl', 2.4],
  ['ml', 6.0],
  ['as', 4.9],
  ['ne', 4.3],
  ['mg', 2.8],
  ['th', 5.5],
  ['km', 6.4],
  ['zh', 1.3],
  ['ja', 2.0],
  ['ko', 0.7],
];

/** The names of the languages a download comes in. */
export const TAFSIR_LANGUAGES: Readonly<Record<string, Names>> = {
  ar: { ar: 'العربية', en: 'Arabic' },
  as: { ar: 'الأسامية', en: 'Assamese' },
  bs: { ar: 'البوسنية', en: 'Bosnian' },
  en: { ar: 'الإنجليزية', en: 'English' },
  fr: { ar: 'الفرنسية', en: 'French' },
  ha: { ar: 'الهوسا', en: 'Hausa' },
  id: { ar: 'الإندونيسية', en: 'Indonesian' },
  ja: { ar: 'اليابانية', en: 'Japanese' },
  km: { ar: 'الخميرية', en: 'Khmer' },
  ko: { ar: 'الكورية', en: 'Korean' },
  ku: { ar: 'الكردية', en: 'Kurdish' },
  ky: { ar: 'القيرغيزية', en: 'Kyrgyz' },
  mg: { ar: 'الملغاشية', en: 'Malagasy' },
  ml: { ar: 'المليالمية', en: 'Malayalam' },
  ne: { ar: 'النيبالية', en: 'Nepali' },
  pt: { ar: 'البرتغالية', en: 'Portuguese' },
  sw: { ar: 'السواحيلية', en: 'Swahili' },
  th: { ar: 'التايلاندية', en: 'Thai' },
  tl: { ar: 'التاغالوغية', en: 'Tagalog' },
  ur: { ar: 'الأردية', en: 'Urdu' },
  yo: { ar: 'اليوروبا', en: 'Yoruba' },
  zh: { ar: 'الصينية', en: 'Chinese' },
};

export const TAFSIR_DOWNLOADS: readonly TafsirDownload[] = [
  {
    key: 'tafsir-alsaadi',
    slug: 'tafsir-alsaadi',
    language: null,
    version: '^1.0.0',
    name: { ar: 'السعدي', en: 'Al-Saʿdi' },
    work: { ar: 'تيسير الكريم الرحمن في تفسير كلام المنان', en: 'Taysir al-Karim al-Rahman' },
    publisher: TAFSIR_CENTER,
    licence: 'CC BY-ND',
    megabytes: 9.6,
  },
  {
    key: 'tafsir-ibn-katheer',
    slug: 'tafsir-ibn-katheer',
    language: null,
    version: '^2.1.0',
    name: { ar: 'ابن كثير', en: 'Ibn Kathir' },
    work: { ar: 'تفسير القرآن العظيم', en: 'Tafsir al-Qurʾan al-ʿAzim' },
    publisher: TAFSIR_CENTER,
    licence: 'CC BY-ND',
    megabytes: 25.1,
  },
  {
    key: 'tafsir-albaghawi',
    slug: 'tafsir-albaghawi',
    language: null,
    version: '^1.0.0',
    name: { ar: 'البغوي', en: 'Al-Baghawi' },
    work: { ar: 'معالم التنزيل', en: 'Maʿalim al-Tanzil' },
    publisher: TAFSIR_CENTER,
    licence: 'CC BY-ND',
    megabytes: 18.3,
  },
  {
    key: 'tafsir-altabari',
    slug: 'tafsir-altabari',
    language: null,
    version: '^1.0.0',
    name: { ar: 'الطبري', en: 'Al-Tabari' },
    work: { ar: 'جامع البيان عن تأويل آي القرآن', en: 'Jamiʿ al-Bayan' },
    publisher: TAFSIR_CENTER,
    licence: 'CC BY-ND',
    megabytes: 43.8,
  },
  {
    key: 'al-jami-al-wajeez-tafsir',
    slug: 'al-jami-al-wajeez-tafsir',
    language: null,
    version: '^1.0.0',
    name: { ar: 'الجامع الوجيز', en: 'Al-Jamiʿ al-Wajeez' },
    work: {
      ar: 'الجامع الوجيز في تفسير آي الكتاب العزيز',
      en: 'Al-Jamiʿ al-Wajeez fi Tafsir Ay al-Kitab al-ʿAziz',
    },
    publisher: { ar: 'موقع الدكتور أيمن فاتح العامر', en: 'Miqra (Dr Ayman Fatih al-ʿAmir)' },
    licence: 'CC BY-NC-ND',
    megabytes: 9.5,
  },
  ...MUKHTASAR_LANGUAGES.map(([code, megabytes]): TafsirDownload => ({
    key: `al-mokhtasar.${code}`,
    slug: 'al-mokhtasar',
    language: code,
    version: '^1.0.0',
    name: MUKHTASAR,
    work: MUKHTASAR_WORK,
    publisher: DAR_AL_MUKHTASAR,
    licence: 'CC BY-NC-ND',
    megabytes,
  })),
];

export const tafsirDownloadOf = (key: string): TafsirDownload | undefined =>
  TAFSIR_DOWNLOADS.find((entry) => entry.key === key);
