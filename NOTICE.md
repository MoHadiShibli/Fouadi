# Notice

Required Notice: Copyright 2026 MoHadiShibli (https://github.com/MoHadiShibli/Fouadi)

## What the licence covers

The code, the documents and the artwork made for فؤادي (Fouadi) are under the
[PolyForm Noncommercial License 1.0.0](LICENSE.md). Anyone may read, use, change and share them for
any noncommercial purpose; selling them is not one. Whoever gets a copy from you must also get the
licence, or its address, and the line above that begins with "Required Notice".

If you give others a changed version, please give it a name, an icon and an app ID of its own, so
that nobody takes it for this one.

## What others made

The licence does not cover the material below. Each keeps its own terms, which you need to follow
if you reuse it. **Open** means that written permission is still to come: ask the owner before you
reuse it. [docs/content.md](docs/content.md) has the full list, with everything the app downloads or
is built from.

| In this repository                                                                                                                                                                                       | Whose                                                                                              | Terms                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| The heart's 114 regions and outline: `assets/heart/geometry.json`, and what is drawn from it (`labels.json`, `seams.*`, `src/ui/heartOutline.ts`, the icon, the widgets' pictures, the heart in `site/`) | [The Quran Heart](https://github.com/Maro-Medhat/The-Quran-Heart)                                  | No licence stated: **open**                               |
| The lines inside the app icon's heart: `assets/brand/`                                                                                                                                                   | Traced from a chart marked «Alw3.ad»                                                               | **Open**                                                  |
| Surahs, ayah word counts, pages, juz, hizb and quarters: `src/quran/data/`                                                                                                                               | [Tanzil](https://tanzil.net)                                                                       | CC BY 3.0, `assets/licenses/tanzil-metadata-upstream.txt` |
| Outlines of letters of two Qur'an fonts: `src/content/mushaf/`                                                                                                                                           | The [King Fahd Complex](https://qurancomplex.gov.sa), and the makers of the IndoPak Nastaleeq font | **Open**                                                  |
| The Mushaf guide's explanations: `src/content/mushafGuide.json`                                                                                                                                          | The King Fahd Complex, and the [Tafsir Center for Quranic Studies](https://tafsir.net)             | The Complex's: **open**; the Center's: CC BY 4.0          |
| Hadith and dhikr with their English: `src/content/encouragement.ts`, `src/content/encouragement/`                                                                                                        | [HadeethEnc](https://hadeethenc.com)                                                               | **Open**                                                  |
| The English of Sahih al-Bukhari 4997: `src/content/hadith.ts`                                                                                                                                            | Muhammad Muhsin Khan (Darussalam)                                                                  | **Open**                                                  |
| The English meaning of 25:32: `src/quran/quotes.ts`                                                                                                                                                      | Saheeh International                                                                               | **Open**                                                  |
| `assets/fonts/cormorant-garamond/`, `assets/fonts/noto-naskh-honorifics/`, `site/naskh-*.woff2`                                                                                                          | Their authors, named in each `OFL.txt` (`site/naskh-LICENSE.txt`)                                  | SIL OFL 1.1                                               |
| `scripts/fixtures/skia-paragraph/`                                                                                                                                                                       | React Native Skia                                                                                  | MIT, in its folder                                        |

The Thmanyah fonts, the Qur'an fonts and the Qur'an content database are not in the repository.
[docs/development.md](docs/development.md) says how each computer gets its own copy.

## Packages inside the app

The npm packages in the app keep their own licences: nearly all MIT, the rest ISC, BSD, Apache-2.0,
MPL-2.0 (used unchanged) and others as permissive. Every name, version and licence is in
`src/content/licences.json`, and in the app under Settings.
