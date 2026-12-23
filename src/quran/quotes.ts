// Qur'an text quoted in the interface. Kept here, keyed by surah and ayah,
// never in translation files: translators must not be able to alter it.
// Shown only through ui/QuranText.

export interface AyahQuote {
  readonly surah: number;
  readonly ayah: number;
  /** The ayah text, or a quoted fragment of it, exactly as written. */
  readonly text: string;
  /** English rendering of the meaning, shown in the English interface. */
  readonly meaning?: { readonly en: string; readonly source: string };
}

const SAHEEH = 'Saheeh International';

/** Al-Furqan 25:32 (fragment): the source of the app's name. */
export const NAME_AYAH: AyahQuote = {
  surah: 25,
  ayah: 32,
  text: 'كَذَٰلِكَ لِنُثَبِّتَ بِهِ فُؤَادَكَ',
  meaning: { en: 'Thus [it is] that We may strengthen thereby your heart.', source: SAHEEH },
};

/** Al-Qamar 54:17 (fragment): title-scale specimen. */
export const EASED_FOR_REMEMBRANCE: AyahQuote = {
  surah: 54,
  ayah: 17,
  text: 'وَلَقَدْ يَسَّرْنَا ٱلْقُرْءَانَ لِلذِّكْرِ',
};

/** Al-Ikhlas 112:1–4: a whole surah, to show verse boundaries. */
export const AL_IKHLAS: readonly AyahQuote[] = [
  { surah: 112, ayah: 1, text: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ' },
  { surah: 112, ayah: 2, text: 'ٱللَّهُ ٱلصَّمَدُ' },
  { surah: 112, ayah: 3, text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ' },
  { surah: 112, ayah: 4, text: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ' },
];
