# Arabic copy: style guide and glossary

The standard every string in `src/i18n/ar.ts` must meet. English (`en.ts`) follows the same meaning, in
plain natural English; Arabic is the source, not a translation of English.

## Voice

- **Short, warm, plain فصحى**, the register of a good Qur'an circle teacher or a well-made Arabic app.
  Not academic, not marketing, not a literal rendering of English sentence patterns.
- **Say the thing once.** No explaining what the app is _not_ («ليس… بل…», «لا… ولا…»). One honest
  statement about the strength index lives in the «عن قوة الحفظ» screen; nowhere else repeats it.
- **A description is one short line on what a thing is for.** It never lists the options the learner is
  about to see, nor repeats what the control beside it says; when the title is enough, there is none.
  «ابدأ بهدف صغير تداوم عليه.», not a list of every kind of goal.
- **No English heading patterns** ("What it does, and what it does not", "Your X"). Arabic headings are
  short noun phrases: «الوِرد اليومي»، «سجلّ المراجعات».
- **Prefer the Qur'anic-learning vocabulary people already use**: حفظ، مراجعة، تثبيت، وِرد، تعاهُد، إتقان.
  Example of the target tone: «سجّل حفظك»، «واسعَ لتثبيته في قلبك».
- Religious phrasing must be precise and modest. No praise of the learner («أتقنتها تمامًا») and no
  judgement; describe the record.

## Addressing the learner: neutral where natural

- **Buttons and actions: verbal nouns** — «تسجيل مراجعة»، «حفظ التعديل»، «حذف المراجعة»، «متابعة»، «تخطٍّ»،
  «إلغاء»، «تصدير»، «استيراد». «سجّل حفظك» is acceptable as a _heading/slogan_, where the
  imperative reads as invitation, not as a button.
- **Messages: avoid gendered verbs where the sentence stays natural** — nouns, passive, or the record as
  subject: «لا مراجعات بعدُ اليوم» rather than «لم تراجع اليوم»؛ «آخر مراجعة: أمس، بخطأين». If a sentence
  becomes stiff without a verb, use the masculine generic; never use slash forms (راجعتَ/ـتِ).
- The app does not speak about itself as «التطبيق» or «نحن» except where unavoidable; prefer the
  subject matter as subject.

## Glossary (one term per concept)

| Concept                                | Use                                                                              | Do not use                                          |
| -------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------- |
| a logged sitting                       | مراجعة (pl. مراجعات)                                                             | جلسة (except for its length: «مدة المراجعة»)، تسميع |
| reading a passage again in one sitting | مرة (مرات) — «كم مرة قرأته؟»                                                     | مرات التسميع                                        |
| a correction / prompt / stumble        | خطأ (أخطاء)                                                                      | مواضع التوقّف، تعثّر، تلقين                         |
| the daily amount                       | الوِرد (always with kasra on first use per screen)                               | حجم الورد، هذا القدر                                |
| a from–to stretch the learner logs     | مقطع (مقاطع)                                                                     | موضع (reserved: none)                               |
| passages the schedule lists            | مقطع (مقاطع)                                                                     | موضع                                                |
| memorized (coverage)                   | محفوظ / محفوظة                                                                   | محدّد، علّم                                         |
| choosing what is memorized             | «اختيار ما تحفظه»؛ a surah or juz is «محفوظ / محفوظ بعضه / غير محفوظ»            | تحديد، علّم                                         |
| strength estimate                      | قوة الحفظ (the number: «قوة الحفظ ٨٢»)                                           | المقياس، الدرجة، المؤشّر، التقييم                   |
| never assessed                         | لم تُراجَع بعدُ (for a surah/passage: «لم تُراجَع في التطبيق بعدُ» where needed) | لم يُقيَّم، ليبدأ التقييم                           |
| the history list                       | سجلّ المراجعات (always with المراجعات)                                           | سجل alone (clashes with the verb سجّل)              |
| review cycle                           | دورة المراجعة                                                                    | —                                                   |
| due                                    | حان موعد مراجعته / مستحقة المراجعة                                               | —                                                   |
| retry                                  | إعادة المحاولة                                                                   | حاول مجددًا                                         |
| juz / hizb                             | جزء (أجزاء)، حزب (أحزاب)                                                         | —                                                   |
| zone names                             | السبع الطوال، المئون، المثاني، طوال المفصّل، أوساط المفصّل، قصار المفصّل         | —                                                   |

Strength bands (nouns/adjectives agreeing with «الحفظ» or «السورة» consistently — pick one and keep it):
متقَن، قوي، ثابت، يحتاج مراجعة، ضعيف، لم يُراجَع بعدُ، غير محفوظ.

## Qur'an references: never a bare number

- Single ayah: **«الفرقان، آية ٣٢»**. In running text: «سورة الفرقان، الآية ٣٢».
- Range in one surah: **«البقرة، الآيات ١–٢٠»** (dual: «الآيتان ١–٢»).
- One end of a passage (log sheet buttons): **«البقرة، آية ٢٢٤»**.
- Crossing surahs: **«من البقرة، آية ١٤٢ إلى البقرة، آية ٢٥٢»** (short form where space is tight:
  «البقرة ١٤٢ – ٢٥٢» is NOT allowed; drop the second surah name only when it is the same surah:
  «البقرة، الآيات ١٤٢–٢٥٢»).
- Whole surah: just the name, «سورة الملك» where a label needs it, else «الملك».
- Pages: «صفحة ٥»، «الصفحات ٥–٧».

## Numbers (العدد والمعدود)

- 1: «آية واحدة»؛ 2: «آيتان»؛ 3–10: «٣ آيات»؛ 11–99: «١١ آيةً» (tamyiz singular, accusative where the
  grammar wants it; the app writes «١١ آية» without tanwin as is common in UI); 100–102 and every
  hundred: «١٠٠ آية» (singular genitive, **not** «١٠٠ آيةً» / «يومًا»).
- Plural keys exist for `_zero _one _two _few _many _other`; `_other` covers 100–102 and fractions.
- **Zero forms are for standalone labels only** («لا مراجعات بعدُ»). Never interpolate a plural value
  into another sentence when the count can be 0 — give the sentence its own zero wording.
- Digits follow the learner's numeral setting everywhere except inside Qur'an text.

## Punctuation

- Arabic comma «،» and semicolon «؛»; never «·» next to Arabic digits (it reads as zero).
- Quotation marks «…»; ornate brackets ﴿﴾ only for Qur'an text (added in code); hadith in «…».
- En dash for ranges without spaces: «١–٢٠».

## Hadith, athar and honorifics

- A saying of the Prophet always opens with who said it: **«قال رسول الله ﷺ:»** (English: "The
  Prophet ﷺ said:"), then the text in «…», then its source: «رواه مسلم (٧٩١)». A hadith qudsi opens
  «قال رسول الله ﷺ فيما يرويه عن ربّه:».
- Wherever the Prophet is mentioned, ﷺ follows. A Companion takes رضي الله عنه / عنها / عنهما, a
  later scholar رحمه الله, at the first mention in a passage.
- The wording of a hadith or athar is never touched: not shortened without «…», not re-pointed,
  not paraphrased in Arabic. The English beside it is labelled as its meaning.
- A source line names the collection and number, and the grading when the collection is not one of
  the two Sahihs: «رواه الترمذي (٢٩١٠) وصحّحه الألباني».
- All of this text lives in `src/content/`, never in the translation files (see AGENTS.md).

## Before → after examples

| Before                                                                                           | After                                                  |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| قلبك مع القرآن                                                                                   | (welcome title) سجّل حفظك                              |
| سجّل مراجعاتك، فيتلوّن القلب بحسب قوة حفظك لكل سورة. ليس مصحفًا ولا تسميعًا، بل سجلّ تكتبه بيدك. | سجّل ما تراجعه كل يوم، وتابع ثباته في قلبك سورةً سورة. |
| الفرقان: ٣٢                                                                                      | الفرقان، آية ٣٢                                        |
| حفظ حديث، حان وقت متابعته                                                                        | حفظته حديثًا، وحان موعد مراجعته (or noun form)         |
| علّم سورة البقرة                                                                                 | البقرة محفوظة / اختيار البقرة                          |
| اليوم، الآن                                                                                      | الآن                                                   |
