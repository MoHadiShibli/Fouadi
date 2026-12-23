// The reciters offered first, in this order, all from one library, EveryAyah, which serves each
// ayah of a recitation in Hafs from ʿAsim as its own file. Bandar Baleela and Ahmad Talib are only
// on MP3Quran, whose timings for Ahmad Talib came from another recording, so both are left out.
// Then come more of EveryAyah's in Hafs, every surah's first and last ayah checked present. Itqan's
// library has al-Husary, al-Minshawi and
// Abdul Basit only as whole surahs without ayah timings (checked 19 Nov 2026). Every file is
// downloaded, nothing ships with the app. EveryAyah publishes no terms of use (docs/content.md).

import type { ReciterSource } from '@/features/recitation/catalogue';

export interface MainReciter {
  readonly name: { readonly ar: string; readonly en: string };
  readonly source: ReciterSource;
  /** The Itqan recitation it stands in for, so a reciter chosen there before still plays. */
  readonly itqan?: number;
  /**
   * Bytes a word of the recitation takes, measured over 228 of its files (the first and last
   * ayah of every surah; scripts/check-reciters, 19 Nov 2026). A surah's size is judged from it
   * before it is downloaded.
   */
  readonly bytesPerWord: number;
}

export const MAIN_RECITERS: readonly MainReciter[] = [
  {
    name: { ar: 'علي جابر', en: 'Ali Jaber' },
    source: { kind: 'everyayah', folder: 'Ali_Jaber_64kbps' },
    bytesPerWord: 10077,
  },
  {
    name: { ar: 'سعود الشريم', en: 'Saud al-Shuraim' },
    source: { kind: 'everyayah', folder: 'Saood_ash-Shuraym_128kbps' },
    bytesPerWord: 14958,
  },
  {
    name: { ar: 'محمد أيوب', en: 'Muhammad Ayyub' },
    source: { kind: 'everyayah', folder: 'Muhammad_Ayyoub_128kbps' },
    bytesPerWord: 24477,
  },
  {
    name: { ar: 'ماهر المعيقلي', en: 'Maher al-Muaiqly' },
    source: { kind: 'everyayah', folder: 'MaherAlMuaiqly128kbps' },
    bytesPerWord: 17149,
  },
  {
    name: { ar: 'ياسر الدوسري', en: 'Yasser al-Dosari' },
    source: { kind: 'everyayah', folder: 'Yasser_Ad-Dussary_128kbps' },
    bytesPerWord: 22564,
  },
  {
    name: { ar: 'محمود الحصري', en: 'Mahmoud al-Husary' },
    source: { kind: 'everyayah', folder: 'Husary_128kbps' },
    bytesPerWord: 32194,
    itqan: 132,
  },
  {
    name: { ar: 'محمد المنشاوي - مرتل', en: 'Muhammad al-Minshawi, murattal' },
    source: { kind: 'everyayah', folder: 'Minshawy_Murattal_128kbps' },
    bytesPerWord: 21810,
    itqan: 131,
  },
  {
    name: { ar: 'عبد الباسط عبد الصمد', en: 'Abdul Basit Abdus-Samad' },
    source: { kind: 'everyayah', folder: 'Abdul_Basit_Murattal_192kbps' },
    bytesPerWord: 34302,
    itqan: 135,
  },
  {
    name: { ar: 'مشاري العفاسي', en: 'Mishary Alafasy' },
    source: { kind: 'everyayah', folder: 'Alafasy_128kbps' },
    bytesPerWord: 24108,
  },
  {
    name: { ar: 'عبد الرحمن السديس', en: 'Abdul Rahman al-Sudais' },
    source: { kind: 'everyayah', folder: 'Abdurrahmaan_As-Sudais_192kbps' },
    bytesPerWord: 28121,
  },
  {
    name: { ar: 'أبو بكر الشاطري', en: 'Abu Bakr al-Shatri' },
    source: { kind: 'everyayah', folder: 'Abu_Bakr_Ash-Shaatree_128kbps' },
    bytesPerWord: 19958,
  },
  {
    name: { ar: 'علي الحذيفي', en: 'Ali al-Hudhaifi' },
    source: { kind: 'everyayah', folder: 'Hudhaify_128kbps' },
    bytesPerWord: 23422,
  },
  {
    name: { ar: 'سعد الغامدي', en: 'Saad al-Ghamdi' },
    source: { kind: 'everyayah', folder: 'Ghamadi_40kbps' },
    bytesPerWord: 6266,
  },
  {
    name: { ar: 'صلاح البدير', en: 'Salah al-Budair' },
    source: { kind: 'everyayah', folder: 'Salah_Al_Budair_128kbps' },
    bytesPerWord: 19031,
  },
  {
    name: { ar: 'ناصر القطامي', en: 'Nasser al-Qatami' },
    source: { kind: 'everyayah', folder: 'Nasser_Alqatami_128kbps' },
    bytesPerWord: 18208,
  },
  {
    name: { ar: 'عبد الله بصفر', en: 'Abdullah Basfar' },
    source: { kind: 'everyayah', folder: 'Abdullah_Basfar_192kbps' },
    itqan: 136,
    bytesPerWord: 33429,
  },
  {
    name: { ar: 'أحمد بن علي العجمي', en: 'Ahmad al-Ajmi' },
    source: { kind: 'everyayah', folder: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net' },
    bytesPerWord: 22886,
  },
  {
    name: { ar: 'هاني الرفاعي', en: 'Hani al-Rifai' },
    source: { kind: 'everyayah', folder: 'Hani_Rifai_192kbps' },
    bytesPerWord: 30036,
  },
  {
    name: { ar: 'محمد جبريل', en: 'Muhammad Jibreel' },
    source: { kind: 'everyayah', folder: 'Muhammad_Jibreel_128kbps' },
    bytesPerWord: 20321,
  },
  {
    name: { ar: 'عبد الله الجهني', en: 'Abdullah al-Juhani' },
    source: { kind: 'everyayah', folder: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps' },
    bytesPerWord: 16687,
  },
  {
    name: { ar: 'خالد القحطاني', en: 'Khalid al-Qahtani' },
    source: { kind: 'everyayah', folder: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps' },
    bytesPerWord: 32500,
  },
  {
    name: { ar: 'محسن القاسم', en: 'Muhsin al-Qasim' },
    source: { kind: 'everyayah', folder: 'Muhsin_Al_Qasim_192kbps' },
    bytesPerWord: 25507,
  },
  {
    name: { ar: 'عبد الله المطرود', en: 'Abdullah al-Matrood' },
    source: { kind: 'everyayah', folder: 'Abdullah_Matroud_128kbps' },
    bytesPerWord: 22398,
  },
  {
    name: { ar: 'صلاح بو خاطر', en: 'Salah Bukhatir' },
    source: { kind: 'everyayah', folder: 'Salaah_AbdulRahman_Bukhatir_128kbps' },
    bytesPerWord: 19974,
  },
  {
    name: { ar: 'فارس عباد', en: 'Fares Abbad' },
    source: { kind: 'everyayah', folder: 'Fares_Abbad_64kbps' },
    bytesPerWord: 8782,
  },
  {
    name: { ar: 'أكرم العلاقمي', en: 'Akram al-Alaqimi' },
    source: { kind: 'everyayah', folder: 'Akram_AlAlaqimy_128kbps' },
    bytesPerWord: 21673,
  },
  {
    name: { ar: 'محمد الطبلاوي', en: 'Muhammad al-Tablawi' },
    source: { kind: 'everyayah', folder: 'Mohammad_al_Tablaway_128kbps' },
    bytesPerWord: 23212,
  },
  {
    name: { ar: 'محمود الحصري - مجوّد', en: 'Mahmoud al-Husary, mujawwad' },
    source: { kind: 'everyayah', folder: 'Husary_128kbps_Mujawwad' },
    bytesPerWord: 43777,
  },
  {
    name: { ar: 'محمد المنشاوي - مجوّد', en: 'Muhammad al-Minshawi, mujawwad' },
    source: { kind: 'everyayah', folder: 'Minshawy_Mujawwad_192kbps' },
    bytesPerWord: 58769,
  },
  {
    name: { ar: 'عبد الباسط عبد الصمد - مجوّد', en: 'Abdul Basit Abdus-Samad, mujawwad' },
    source: { kind: 'everyayah', folder: 'Abdul_Basit_Mujawwad_128kbps' },
    bytesPerWord: 44694,
  },
];
