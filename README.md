<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/widgets/heart-dark.webp">
  <img src="assets/widgets/heart-light.webp" width="400" alt="سور القرآن في قلب واحد، كل سورة بلون قوة حفظها">
</picture>

# فؤادي

﴿كَذَٰلِكَ لِنُثَبِّتَ بِهِ فُؤَادَكَ﴾

الفرقان، آية ٣٢

[العربية](#العربية) | [English](#english)

</div>

<div dir="rtl">

## العربية

فؤادي لمتابعة حفظ القرآن ومراجعته على أندرويد، بالعربية والإنجليزية.

- **سجّل حفظك ومراجعتك:** اختر الآيات وعدد الأخطاء، فتظهر لك قوة حفظ كل سورة، وما حان موعد مراجعته.
- **القلب:** سور القرآن كلها في قلب واحد، تتلوّن كل سورة فيه بحسب قوة حفظها.
- **المصحف:** طبعة المدينة ١٤٤١ بألوان التجويد، ومعها التفسير والمتشابهات، وطبعات أخرى وترجمات وتلاوات تُنزَّل متى أردتها.
- **الوِرد والأهداف:** مقدار يومي للحفظ والمراجعة، وتذكير به، وأدوات للشاشة الرئيسية.
- فؤادي مجاني، ويعمل دون إنترنت.

### التنزيل

الإصدار التجريبي الأول قريب في [صفحة الإصدارات](https://github.com/MoHadiShibli/Fouadi/releases). نزّل ملف `arm64-v8a`، فإن لم يعمل فملف `universal`. ويحتاج إلى أندرويد ٧ أو أحدث.

### سجلّك

كل ما تسجّله محفوظ على جهازك، وقد ينسخه أندرويد احتياطيًا إلى حسابك على Google. وما تنزّله يأتيك من مصادره مباشرة.

### ملاحظاتك

إن وجدت خطأً أو خطرت لك فكرة، فاكتب ذلك في [صفحة الملاحظات](https://github.com/MoHadiShibli/Fouadi/issues/new/choose). وإن أردت المشاركة في البرمجة، فابدأ من [دليل المشاركة](CONTRIBUTING.md).

### الرخصة والمصادر

الكود المصدري متاح لكل غرض غير تجاري، برخصة [PolyForm Noncommercial 1.0.0](LICENSE.md). وما أعدّه آخرون باقٍ على رخصته، وهذه [مصادره](docs/content.md).

</div>

## English

فؤادي (Fouadi, "my heart") is for keeping up what you memorize of the Qur'an, on Android, in Arabic and
English.

- **Log what you recite:** choose the ayat and the number of mistakes, and see how strong each surah is
  and what is due for review.
- **The heart:** every surah of the Qur'an in one heart, each coloured by how strong it is.
- **The Mushaf:** the Madinah 1441 print with tajweed colours, tafsir and similar ayat; more prints,
  translations and recitations to download when you want them.
- **Wird and goals:** a daily amount to memorize and review, a reminder of it, and home-screen widgets.
- It is free and works offline.

### Download

The first test release is coming to the
[releases page](https://github.com/MoHadiShibli/Fouadi/releases). Get the `arm64-v8a` file or, if it does
not work, the `universal` one. It needs Android 7 or later.

### Your log

Everything you log is saved on your phone, and Android may back it up to your Google account. What you
download comes straight from its sources. There is no account to make, and فؤادي itself sends nothing
about you.

### Feedback

Found a mistake, or have an idea? [Open an issue](https://github.com/MoHadiShibli/Fouadi/issues/new/choose),
in Arabic or English. To help with the code, start with [CONTRIBUTING.md](CONTRIBUTING.md).

### Building it

```bash
npm install
npm run check   # types, lint and tests: no phone or Android tools needed
```

Running the app also takes the Android tools, the fonts and the Qur'an content, which are fetched and
built once on each computer: [docs/development.md](docs/development.md) goes through it step by step. It
is made with Expo, React Native and TypeScript.

- [docs/architecture.md](docs/architecture.md): how the parts fit together
- [docs/engine.md](docs/engine.md): how strength is worked out, and when a passage is due
- [docs/decisions.md](docs/decisions.md): what has been decided about the app
- [AGENTS.md](AGENTS.md): the rules for the code

### Licence and sources

The source code is available for any noncommercial purpose, under the
[PolyForm Noncommercial License 1.0.0](LICENSE.md). What others made keeps its own terms:
[NOTICE.md](NOTICE.md) says what is in this repository, and [docs/content.md](docs/content.md) lists every
source.
