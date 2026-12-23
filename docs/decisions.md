# Decisions

The standing product decisions behind فؤادي, each in its current form, with the date it was
decided. Where another document says otherwise, this list wins.

Elsewhere: engineering rules in [AGENTS.md](../AGENTS.md), how the parts fit in
[architecture.md](architecture.md), the memory engine in [engine.md](engine.md), outside sources and
their terms in [content.md](content.md), Arabic style in [copy/ar-style.md](copy/ar-style.md), and
pattern rules in [patterns.md](patterns.md).

## Principles

- The learner logs; the app decides what to review and when. Nobody sets review times, and
  memorization never graduates: every passage keeps coming back, only order and frequency change.
  The daily amount and the review cycle are settings with defaults, never rules (17 Oct 2026).
- Arabic first, English second. Native Android first, iOS later. No web app (17 Oct 2026; the web
  app parked 17 Nov 2026).
- Everything works offline and no account is ever required. Analytics stay on the device, for the
  learner's statistics and the engine's local calibration (19 Oct 2026). Crash reports, when they
  come, are sent only with the learner's consent (28 Nov 2026).
- No ads, no tracking, no AI at runtime (28 Nov 2026).
- Never sold, no paid features: sources licensed for non-commercial use may be used, credited and
  unchanged (18 Nov 2026).
- Logging takes the fewest inputs; anything optional is folded away and skippable (19 Oct 2026).
- Religious text is quoted from named sources, never written (31 Oct 2026; the rule is in
  AGENTS.md).
- No lab screens in the app (17 Nov 2026).

## Logging

- One sitting is one log, with one or more passages; each passage has its own recitation count,
  1 by default (18 Oct 2026).
- Mistakes are one total per surah, counting every correction, prompt or struggle, tajweed
  included. No first-attempt count and no difficulty rating (19 Oct 2026).
- A log is timed now by default; a log made later picks a day (up to a year back) and an hour. The
  length is optional (19 Oct 2026). Who the learner recited with is not recorded (19 Oct 2026).
- Edits and deletions are new events: the log only grows (19 Oct 2026).
- The log sheet's switch reads «غيبًا / نظرًا», and its button names what is logged: «سجّل حفظك»,
  «سجّل مراجعتك», «سجّل وِردك» for both, «سجّل قراءتك» (20 Nov 2026).
- Logging stays manual: the Mushaf never saves a log on its own (31 Oct 2026). Its sittings count
  by themselves as reading, listed read-only in History as «في المصحف» (20 Nov 2026).

## Engine

- Strength is an index built from logged reviews, never a calibrated probability. Coverage
  (memorized) and strength (estimate) stay separate, and unknown is not zero (17 Oct 2026; details
  in [engine.md](engine.md)).
- Reading «نظرًا» has no effect on memory (engine v5, 20 Nov 2026). It fills neither the wird nor
  the streak; it counts toward the khatma, the hasanat estimate and reading goals.
- The pearl is a medal. Passing a surah's understanding test earns it, valid until the next
  Ramadan begins; it shows only while the whole surah is held at an index of 90 or more. Without
  it, green (90 and above) is the top band (31 Oct 2026).
- The understanding test is drawn from real sources only. Its length follows the surah (5 questions
  for the shortest, 20 for al-Baqarah); it passes at four in five, with one mistake always allowed;
  retakes are unlimited, with fresh questions (31 Oct and 16 Nov 2026).

## Structure

- Four tabs: «حفظك», «المصحف», «القلب», «تقدّمك». Settings opens from every tab's header
  (17 Nov 2026).
- Home leads with the wird and today's review. The little heart stays, after the review list. The
  reading card is gone everywhere (17 Nov 2026).
- «مقاطع عليك مراجعتها» is one page with two views: passages to review, and old memorization not
  yet reviewed (17 Nov 2026).
- «تقدّمك» holds the overview, the activity and History; goals are reached from its overview, and
  Home shows the goals at its foot (18 and 20 Nov 2026).
- The wird plan, Mushaf settings and Appearance are pages of their own under Settings. The Goals
  and Account rows left Settings (17 Nov 2026).
- Ticking memorization is for memorization from before the app only, and is named so (17 Nov 2026).

## Wird

- One daily amount, shared by new memorization and review. Optionally each gets its own amount,
  and then a weekday may have amounts of its own. No free days and no pauses: every day has at
  least review (17 Nov 2026).
- Units: ayat, pages, hizb (10 pages) and juz (20 pages), up to 10 juz (31 Oct 2026).
- What is recited from memory today fills the wird, each ayah once; when the parts are apart, ayat
  held before today fill review and the rest new memorization (18 Nov 2026).
- The streak counts every day with a recitation from memory, whatever its size; reading «نظرًا»
  keeps no streak (17 and 20 Nov 2026). Its count sits beside its dots in Home's header
  (18 Nov 2026).
- The log button reads «سجّل وِردك», full width and pinned on Home (17 Nov 2026).
- History and the year of days measure past days against the wird as it is set now (17 Nov 2026).

## Looks

- Two looks: Wood, «موزاييك», the dark one, and Stone, «رخام», the light one, or Automatic, which
  follows the phone. There is no separate dark and light switch (17 Nov 2026).
- Screens ask the theme for roles, never colours. The metal accent marks the one main button,
  links and lines; the selected state takes the main button's colour (17 Nov 2026).
- A switch for every on or off choice; segments for short choices, at the end of their row
  (17 Nov 2026).
- Each look shows its pattern very large in the page's top-right corner, fading away, and as faint
  lines in the hero, with no frames and no section marks. Wood: the cabinet door rebuilt by rule,
  pearl only in the star, the petals and the bowtie hexagons. Stone: the twelve-fold field.
  Patterns follow [patterns.md](patterns.md) (17 Nov 2026).
- Content fades as it scrolls under the header, and every scroll fades at its top (17 and 19 Nov
  2026).
- Thmanyah for the interface; the Qur'an in the King Fahd Complex's faces (17 Oct 2026).

## Motion

- Calm and weighty, never bouncing: lines draw themselves, pieces settle on soft springs, numbers
  count up, pearl catches the light once. No confetti, nothing loops (17 Nov 2026).
- Motion never makes the learner wait, can always be interrupted, follows the phone's reduce-motion
  setting, and goes through `ui/motion` (17 Nov 2026).

## Lite

- The app must run on old devices. Lite mode is a plain switch on the Appearance screen, which the
  app never brings up by itself. It keeps every feature and the essential moves, turns off the rest
  (arrivals in order, counting, sheen, glow, the theme fade), flattens gradients and shadows, and
  draws the heart once (17 Nov 2026).

## Heart

- The current 114-region heart is the app's only heart; it is not redrawn, and styles are drawn to
  fit it (17 Nov 2026). Its source has no licence yet ([content.md](content.md)).
- Pearl surahs are nacre, as on a Damascene cabinet door: each its own cream colouring and grain
  (25 Nov 2026).
- «زينة القلب» on the Appearance screen: «بلا زينة», or a crown of flowers behind the heart that
  grows with what is memorized: jasmine, rose, anemone, almond, bougainvillea, or the five together
  (25 Nov 2026). A new flower must look clearly different from the others.
- The light behind the heart grows stronger the more is memorized (17 Nov 2026). No legend and no
  chips on the Heart tab (17 Nov 2026).
- The app icon is the heart in pearl on walnut, with the door pattern's lines (25 Nov 2026).

## Screens

- **Home:** the hero (the wird's ring of two parts, the streak), today's review, the link to
  «مقاطع عليك مراجعتها», the little heart, goals, and encouragement last; «سجّل وِردك» pinned. A new
  learner sees the heart's outline, the welcome lines and two buttons (17 and 20 Nov 2026).
- **Log sheet:** passages and mistakes first; method, time and length under them; the save button
  always in view; a «حفظ جديد» tag on new memorization (17 and 18 Nov 2026).
- **Surah sheet:** one header (name, strength and band, status, when due, last review); the curve
  with three range chips; up to five last reviews; tiles for the Mushaf, about the surah and the
  understanding test; one main button (17 Nov 2026).
- **About the surah:** the name in the Mushaf's header frame, the facts in one block, the aim in
  full, names and revelation folded to three lines, each with its source (17 Nov 2026).
- **Mushaf:** the bar holds the place, search (it opens the fihris), hide, display and play. The
  display panel holds the similar-ayat marks, tajweed colours with their guide, and a link to Mushaf
  settings. Page edges show in pages view (17 to 19 Nov 2026).
- **Mushaf settings:** two ways of reading, the pages (choose a print) or the text (choose a
  script). Translation, tafsir and transliteration are switches under the text, each with its own
  size once on; with all off the text flows as one. The preview stays pinned under the choice
  (18 Nov 2026).
- **Mushaf guide («دليل المصحف»):** a full page that explains the tajweed colours and the Mushaf's
  marks in quotes from their sources (18 Nov 2026).
- **Fihris:** search (a surah, 2:255, a page or a word), recent places, «السور», «الأجزاء» (each juz
  named by its opening words and opening to its two hizbs) and «العلامات» (17 to 19 Nov 2026).
- **Word and ayah cards:** one sheet: next word on the left, swipes, close; the root and its count
  for every word; English as a choice (18 and 19 Nov 2026).
- **Progress:** the overview (tiles, «أيامك» over the last four months, goals, memorized by strength
  and over time); the activity, each panel with its own period and unit on chips by its title,
  remembered; History by month, with each day's wird and the date pinned (18 to 26 Nov 2026). No
  notes under the overview's panels; a row gets a second line only when its title cannot stand
  alone (26 Nov 2026).
- **Goals:** a kind, a range, two dates or a length, a unit of its own, and one live line saying
  what it asks per day (18 and 20 Nov 2026).
- **First run:** six steps, each with one short line under its title (22 Dec 2026); step 6 is the
  old-memorization screen. The welcome heart is drawn and its pearls laid by how much of the heart
  each surah covers (17 to 26 Nov 2026).
- **Renew intention:** the hadith in an ornamented frame, three lines said in the first person, and a
  thumbprint held to commit (17 Nov 2026).
- **Empty screens** all alike: art, a title and a line, low in the page, with the buttons at the
  foot (19 Nov 2026).
- **Panels** close only when dragged from their bar and title row (26 Nov 2026).
- **«متى وكم تجلس»** uses prayer times from the learner's town, once allowed: coarse location, kept
  on the phone (19 Nov 2026).

## Wording

- [copy/ar-style.md](copy/ar-style.md) is the standard. A wording change is proposed as
  a before-and-after table before it is applied (17 Nov 2026).
- Applied on 27 Nov 2026: «مقاطع» for passages, «لم يُراجَع بعدُ», «أعد المحاولة», «قوة الحفظ»,
  «أخطاء», «اختر ما تحفظه». Buttons are imperatives. No «·» beside digits. A place in the Qur'an is
  never a bare number: «البقرة، آية ٥», «البقرة، الآيات ١٤٢–٢٥٢».
- The dated prints are «المدينة 1441», «المدينة 1405» and «المدينة 1421» (27 Nov 2026).
- Numbers, the prints' years and the fihris hint follow the numerals setting (26 Nov 2026).

## Tablets

- Layouts key on the window's width alone. Under 600 dp is a phone, and every layout stays as it
  was. From 600 dp, a tablet upright: a rail on the reading side, panels as dialogs, Progress in
  two columns. From 1024 dp, a tablet on its side: a wider rail with the wordmark, «سجّل وِردك» and
  Settings; panels beside the content; two facing pages in the Mushaf, the odd one on the right;
  Progress in three columns (17 and 27 Nov 2026).
- Tablets may turn; phones stay upright (17 Nov 2026). Computers (keys and a mouse) and iPad are
  not built (27 Nov 2026).

## Mushaf

- The Mushaf came in on 31 Oct 2026, in the spirit of الحفظ الميسر, with similar ayat and
  memorization aids.
- Prints: Madinah 1441 with tajweed colours, 1405 and 1421; the text in
  Uthmani or IndoPak script. Madinah Hafs is not offered as a print (18 Nov 2026).
- A page number belongs to the chosen print; the daily amount in pages keeps the Madinah 1405
  pagination (13 Nov 2026).
- Tajweed colours follow the 1441 print's own colouring everywhere. Prints with no colour source of
  their own (1405, 1421) stay in ink, with their switch off (18 Nov 2026).
- Hiding leaves hidden words out of the drawing; ayah numbers can hide too; reveals go by word,
  line, ayah and page (26 Nov 2026).
- A page pinches up to five times and springs back; the text pinches to its size (26 Nov 2026).
- An ayah shares as text or as a picture, for social media posts (28 Nov 2026). The share panel
  has «نص | صورة» above «الآية | المعنى | كلاهما»; with «صورة» its preview shows the picture,
  «مشاركة» sends it and «نسخ» is not offered. The picture is a 1080×1350 card in the look in use,
  with no frame: the hero's soft light and the look's faint lines; the ayah in KFGQPC Hafs with
  its numbered rosette, as large as fits, justified from four lines up with balanced breaks and
  the last line centred; the reference under it between short brass rules; the chosen meaning and
  its source if asked for; the heart mark and «فؤادي» small at the foot; no tajweed colours.
  What cannot fit at a readable size continues on further cards («١/٢»، «٢/٢»), split between
  lines, sent together.
- The ayah and word cards show four lines, and the rest by scrolling, so the page stays in view
  (22 Dec 2026).
- A screen reader finds each ayah on a page: it says the ayah's place, then its words in their
  everyday spelling, and opens its card (22 Dec 2026).

## Downloads

- Only the 1441 print ships inside the app, so a new learner starts on it (22 Dec 2026). The 1405 and
  1421 prints download when chosen, as quran.com serves them, unchanged (18 Nov 2026).
- Recitations and word audio are downloads only, and nothing downloads unasked: a play downloads
  its own passage, whole surahs come from the reciter's page (18 and 19 Nov 2026).
- Reciters: one list, from EveryAyah (one file per ayah) and then Itqan's that serve ayah files,
  each with a sample. Bandar Baleela and Ahmad Talib are left out, since their only source has
  wrong timings (19 Nov 2026).
- Audio: a play button on the Mushaf's bar; one sheet for the passage, the repeats (each ayah ×N,
  then the passage ×M, with Incremental as its own switch), the reciter and the speed; no pause
  after a repetition; the page follows the recitation, with a switch to stop it (19 Nov 2026).
- Tafsirs are chosen like translations: al-Muyassar and al-Mukhtasar come with the app, Itqan's
  per-ayah tafsirs download. Translations download from QuranEnc (18 and 19 Nov 2026).
- Word audio waits for the Quran Foundation's permission (19 Nov 2026).
- Downloads gather under Settings → «التنزيلات» (18 Nov 2026).

## Widgets

- Three home-screen widgets: the heart, today's wird and today's reviews (26 Nov 2026).
- The heart widget is a plain picture filling the widget, sharp at any size. A tap on a surah opens
  the Heart tab with that surah's panel; any other tap opens the Heart tab. Widgets get only taps
  and vertical swipes (27 Nov 2026).
- The wird widget is compact at 4×2 and grows to fill a bigger box (27 Nov 2026).

## Release

- The first release is a public test on GitHub, before Google Play. Features that need a server
  (accounts, sync, crash reports) stay hidden until there is one (28 Nov 2026).
- The code is under the PolyForm Noncommercial licence 1.0.0: anyone may read, use, change and share
  it, never sell it. Fonts, texts, recitations and artwork made by others keep their own terms
  ([content.md](content.md)) (22 Dec 2026).
- Development builds are an app of their own, «فؤادي (تطوير)» (`com.mohadishibli.fouadi.dev`), beside
  the released one. One key signs every release, on GitHub and later on Google Play, so each updates
  the other; the maintainer alone holds it (28 Nov 2026; [release.md](release.md)).
- The app ID `com.mohadishibli.fouadi` stays. The app's name is فؤادي; "Fouadi" is a
  transliteration (28 Nov 2026).
- Backups, and later sync, carry these settings with the history: the wird plan and daily portion,
  the review cycle, the pledge, numerals, the calendar, the daily reminder, encouragements per day,
  the streak guard and the heart's crown. The look, sizes, the Mushaf print and its views, the
  chosen translations and tafsirs, vibration and Lite mode stay on the device (28 Nov 2026).
  Restoring a backup that has a reminder on asks for the notification permission; refused, the
  reminders show as off (22 Dec 2026).
- The crash screen reads «تعذّر عرض هذه الصفحة» / «سجلّك محفوظ. أعد المحاولة، أو انسخ التفاصيل
  لإرسالها.» with «أعد المحاولة» and «انسخ التفاصيل»; the details are the app and Android versions
  and the error, never the learner's history (28 Nov 2026).
- Feedback needs no account and no mail app: Settings → «أرسل ملاحظاتك» opens a page with one kind to
  tap (a problem, a content mistake, an idea), the note, and an email for whoever wants a reply. Only
  the note is needed. Fouadi's version and the phone's model go with it, and the page says so. Sent
  with no connection, it waits on the phone and goes by itself (23 Dec 2026).
- What describes فؤادي names no platform, since iOS comes later; Android is named only where the
  reader needs it, as in the download's requirements (23 Dec 2026).
