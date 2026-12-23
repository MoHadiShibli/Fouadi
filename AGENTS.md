# Working on فؤادي (Fouadi)

Arabic-first Qur'an memorization tracker: the learner logs what they recited and how many
correction episodes it took; a versioned memory engine estimates strength per ayah, schedules
reviews and colours a 114-region heart. Native Android first (iOS later), Expo + React Native +
TypeScript. No web target.

Read first: [docs/architecture.md](docs/architecture.md) for how the parts fit together,
[docs/decisions.md](docs/decisions.md) for every standing product decision (where another document
differs, it wins), [docs/engine.md](docs/engine.md) for the memory engine, and
[docs/content.md](docs/content.md) for every outside source and its terms. Setup and the daily loop:
[docs/development.md](docs/development.md). How a version goes out:
[docs/release.md](docs/release.md). How to propose a change: [CONTRIBUTING.md](CONTRIBUTING.md).

## Expo changes every SDK — check the docs, not memory

This project is on Expo SDK 58 (React Native 0.88). Before using an Expo/React Native API,
fetch the versioned docs `https://docs.expo.dev/versions/v58.0.0/` (index: https://docs.expo.dev/llms.txt).
Add packages with `npx expo install <pkg>` so versions match the SDK.
`overrides` in `package.json` keeps `react-dom`, which other packages bring along, at React's version:
apart, a clean install fails.

## Structure (feature-first)

- `src/app/` — Expo Router routes only. Each file is thin and renders a screen from `features/`.
- `src/engine/` — pure TypeScript memory model, replay and scheduler. Time is always a parameter.
- `src/quran/` — pure TypeScript Qur'an reference (surahs, ayah word counts, juz/hizb/pages), and
  `quran/mushaf/` (the mushafs the app knows, and how a line's words are packed).
- `src/storage/` — SQLite event store, migrations, preferences, backup; `storage/content/` reads the
  Qur'an content database (mushaf layouts, tafsir, meanings, asbab al-nuzul, similar ayat).
- `src/content/` — quoted religious text, the credits behind the «المصادر» page, and the manifest of
  the content database. `scripts/content/` builds that database from pinned sources.
- `src/state/` — app store wiring storage to engine selectors.
- `src/features/<feature>/` — screens, components and hooks per feature.
- `src/ui/` — design tokens and shared primitives. `src/i18n/` — strings, plurals, numerals, dates.
- Tests are colocated as `*.test.ts` and run in Node with Vitest.

ESLint blocks React/Expo/storage imports inside `engine/` and `quran/`.

## Rules

- **Comments say why,** in as few words as it takes. They never say who asked for something, when, or
  what was said about it: that belongs in an issue.
- Every user-facing string lives in `src/i18n/ar.ts` and `en.ts` (same keys). Arabic is the default and
  the source, written by [docs/copy/ar-style.md](docs/copy/ar-style.md).
- Layout direction is native: `I18nManager` + reload on language change (`src/i18n/language.ts`).
  Never set `direction` per screen: use start/end layout props. The exception is a drawing with
  things placed over it by position: the heart's map (`features/heart/HeartMap.tsx`), the Mushaf's
  pages and text (their canvases and the marks over them), the print cards and previews, and the
  sample curve on «about the index». Each is laid out left to right so the drawing and what sits on
  it are never mirrored (React Native mirrors a canvas, and swaps `left` and `right`, in RTL).
  Quoted Arabic prose (tafsir, meanings, asbab, notes) goes through `ui/Arabic`, which sets it right
  to left and in the Arabic type scale in both interfaces.
  Do not add `expo-localization`: its native module resets `forceRTL` on every app start, which
  traps the app in a reload loop.
- Routes with sub-routes are a file plus a folder (`settings.tsx` and `settings/cycle.tsx`), never
  `settings/index.tsx`: the generated typed routes call that `/settings/index`, so
  `router.push('/settings')` would not typecheck. The typed routes regenerate while Metro runs; if
  `tsc` does not know a new route yet, touch the route file.
- One mistake = one episode: a correction, a prompt or a struggle, counted in one total per surah
  (no separate first-attempt count). Logging stays manual: the app never records the learner's voice,
  and the Mushaf never saves a log on its own.
- Store raw events with stable IDs, reference-bundle and input versions; derive scores by replay.
  Coverage (memorized) and strength (estimate) are separate; unknown is not zero; decay never
  erases coverage. Present strength as an index from logged reviews, never a calibrated probability.
- **A new event shape takes a new `type`, `v` or `inputVersion`,** never a new field inside a known
  one. A build keeps events it does not know untouched (`isFutureEvent` in `engine/events.ts`:
  stored, exported and imported, never replayed), so an older build still opens a newer history.
- **Religious text is quoted, never written.** Ayat, hadith, athar, tafsir and the like come from
  a named source, word for word, and live in `src/content/` (or the content database), never in the
  translation files and never drafted by a model. A hadith or athar carries its collection and
  number, its grading, and where and when it was checked. Every source is listed in
  [docs/content.md](docs/content.md) and credited in the app (`src/content/sources.ts`).
- **A page number belongs to a mushaf.** The content database carries several mushaf layouts
  (`src/quran/mushaf/mushafs.ts`), and their pages differ: IndoPak has 610 or 548, and even the
  Madinah prints open 25 pages on different ayat. Anything shown in the Mushaf uses the chosen
  mushaf's pages from the database. The engine, the daily portion in pages and `quran/divisions.ts`
  keep the Madinah 1405 pagination of `src/quran/data/pages.json`; never mix the two.
- **Mushaf words are for display.** The content database's word units come from the layouts' source
  and never feed the engine, which keeps its own reference word counts.
- **Requests to outside services say nothing about the project or its author:** a generic client
  name, no project name, no email (`scripts/content/fetch-sources.mjs`).
- **Honorifics.** Whoever is quoted is named with theirs: «قال رسول الله ﷺ» / "The Prophet ﷺ said"
  before any saying of the Prophet, رضي الله عنه/عنها after a Companion, رحمه الله after a later
  scholar. `src/content/honorifics.test.ts` fails on a mention of the Prophet without ﷺ.
- Thmanyah fonts are licensed for embedding only: never commit, upload or host the font files
  (`assets/fonts/thmanyah/` is git-ignored; `npm run fonts:setup` extracts them locally). Without
  them, `npm run fonts:setup -- --stand-in` puts an open font in their place.
- **Two apps from one folder** (`plugins/withReleaseBuild.js`). Only a build signed with the release
  key is `com.mohadishibli.fouadi`; every other build is «فؤادي (تطوير)»,
  `com.mohadishibli.fouadi.dev`, beside it with its own data. The key is read from the environment
  while Gradle runs, and never written to a file.
- **The version lives in `package.json` alone.** `app.config.ts` takes it from there and works out
  Android's version code (`scripts/release/version.mjs`).
- Android native projects are generated (`android/` is git-ignored). Configure native behaviour
  in `app.config.ts` and config plugins, never by editing `android/` by hand.
- **Text views fit their lines by advances** (`plugins/withTextBounds.js`). Since Android 15, a text
  view in an app targeting API 35 or later fits its lines by its glyphs' ink (`useBoundsForWidth`),
  while React Native measures text by advances. Arabic letters that reach past their advance then
  pushed a label's last word onto a line its measured box had no room for, drawn over what followed
  («كيف يُقرأ المنحنى؟» over «آخر المراجعات»). The app theme's text view style turns
  the ink fitting off. Text that wraps on the phone where its box has one line points here first.
- **Dynamic text** keeps a stable width. On React Native 0.88 Android, a `Text` whose frame
  shrink-wraps its content and whose content then changes can draw at its previous, narrower
  width, so its last word wraps onto a hidden line (seen with "١٧ آية" → "كامل السورة").
  Text that can change fills its space instead: `flex: 1` in a row, stretch in a column, placed
  with `textAlign` (`'right'` means end in both languages: React Native swaps it in Arabic).
  Static labels may shrink-wrap. In testing, remounting the `Text` (a new `key`) and a
  `textBreakStrategy` change did not help; a stable width did. This was seen before the ink
  fitting above was found and is probably the same cause; keep the rule until a case is retried.
- **No middle dot beside Arabic digits.** `·` looks like the Arabic zero `٠`, so "١ · ص" reads
  as "١٠ ص". Join phrases with `log.listSeparator` (`،` in Arabic) instead.
- **Large text.** `ui/Text` follows the system font size up to 1.5x (`maxFontSizeMultiplier`); text
  set to fit a fixed size does not follow it at all (`allowFontScaling={false}`): the wheels' rows, the
  heart's region names. Test a screen with `adb shell settings put system font_scale 2.0` (and put it
  back to 1.0). A label that shrinks (`adjustsFontSizeToFit`) has no side padding of its own: Android
  fits it to its whole box, padding included, and its last word falls on the line that is cut. The
  room goes on its parent.
- **Touch feedback** goes through `ui/haptics.ts` (`haptic.tick()`, `.light()`, `.success()`...), never
  `expo-haptics` directly: it honours the Vibration setting and never throws.
- **Native changes need a rebuild.** A new config plugin or native module (the notifications plugin was
  one) changes `android/`, which is generated: `npx expo prebuild --platform android --no-clean` then
  `npm run android -- --no-bundler`, with JAVA_HOME and ANDROID_HOME set. JavaScript changes never need it.
  SDK 58 recreates native folders by default; use `--no-clean` for font/config updates to retain the build cache.
- **Worklets are defined before their callers.** The worklets plugin compiles a `'worklet'`
  function into a constant, which is not hoisted, so a worklet calling another declared further
  down the file crashes on a cold start with "undefined is not a function" (Fast Refresh hides it).
  In files like `features/heart/camera.ts`, keep each helper above the worklets that use it.
- **Screens are built from the shared blocks:** `ui/Screen` (frame), `ui/Header` (one header for
  tab roots and pushed pages), `ui/List` (`Group` cards of `ListRow`s), `ui/Blocks` (`Section`,
  `Callout`, `ActionBar`, `EmptyState`, `Reveal`), and motion only through `ui/motion`.
- **Tablets** (docs/decisions.md#tablets) key on window width alone (`ui/windowClass`): under 600 dp a
  phone, from 600 a tablet upright, from 1024 on its side. A phone keeps every layout as it was, so
  check a change at phone size first. The tab bar becomes a rail (`ui/TabBar`); panels go through
  `ui/SheetFrame` (a dialog, or beside the content), and a route sheet reads its room from
  `useSheetMaxHeight` / `useSheetWidth`, never the window; content keeps to `layout.maxWidth` unless
  a page asks for `Screen`'s `wide`, and headers and the action bar follow `useContentWidth`. Tablets
  may turn; phones are locked upright in MainActivity (`plugins/withPhonePortrait.js`). Try a
  tablet on the emulator with `adb shell wm size 2560x1600` and `adb shell wm density 320`, then
  `wm size reset` and `wm density reset`; a density change restarts the activity, so a dev-only
  "linking in multiple places" toast follows it.
- **The Mushaf's pages are drawn in turn** (`features/mushaf/drawQueue.ts`): one at a time, the open
  page first, then the next, the one behind, and two ahead; drawn together they shared the time and
  all appeared late. `prefetch.ts` builds the Mushaf tab hidden about 2.5 s after the tabs appear
  (`router.prefetch`), so its content database, its page slots (the pager wraps each of the 604 in a
  view of its own: about 0.2 s to build) and the open page are ready before it is opened; it waits
  while a chosen print still has to download. Reading is noted only while the Mushaf is in front, so
  the hidden one records none. Measure in a release build: the development build is several times
  slower, and the release build prints no `console.log`.
- **Home-screen widgets** (`features/widgets`, react-native-android-widget) are drawn by the library
  into a picture with tap areas over it; nothing moves, a widget hears only taps and the scrolling
  of a `ListWidget`, and Android never passes it a pinch or a free drag,
  so the heart widget is a plain picture. A tap opens a link (`features/widgets/links.ts`). The
  heart widget is the heart fitted by what is drawn of it (`heartPicture` `contentBox`), painted at
  the screen's density at any size up to a whole page (`heartLayout` `heartPxPerDp`: the library
  saves the picture to a file for the launcher, so Android's limit on pictures sent with a widget
  does not bind it), each surah a tap area cut from its name's box in `assets/heart/labels.json`.
  Its taps open the Heart tab: `fouadi:///heart?widget=1` (the heart, whole) and `&surah={id}` (that
  surah's panel over it), read by `HeartScreen` through `heartLinkOf`; a link to the panel's own
  route would put Home under it when the app starts from it. On a slow start the router misses the
  opening link (it asks for it with a time limit) and opens Home; `WidgetsSync` then follows any
  `fouadi:///` link it missed (`appPathOf`). Test widget taps from a fully closed app and from one
  swiped away (its code still loaded), in a release build. The compact wird widget fits by `wirdFit`
  (4×2, growing to fill a bigger box). The library calls widget components as plain functions, so
  they hold no hooks and `panels.tsx` keeps `'use no memo'` (the React Compiler's cache made the
  widgets blank boxes; `panels.test.ts` guards it). Widget text finds a font only among the plugin's
  `fonts` in app.config (copied to `assets/fonts`), not `res/font`. The widget list's pictures are
  `assets/widgets/<name>-light|dark.webp`, placed by `plugins/withWidgetPreviews.js`; redraw them
  when a widget's look changes.
- Drags inside the native form sheet: Android's sheet takes every downward drag for
  swipe-to-dismiss, so a `ScrollView` inside it cannot scroll down. Controls that scroll inside
  sheets use gesture-handler gestures, which claim the drag first (see `ui/Wheel.tsx`).

## Commands

```bash
npm run fonts:setup -- <Thmanyah zip>  # once per machine
npm run android        # build + install the dev app on the USB-connected phone
npm run usb            # adb reverse tcp:8081, so the phone reaches Metro over USB
npm start              # Metro dev server (Fast Refresh); press j for React Native DevTools
npm run check          # typecheck + lint + tests
npm run android:release  # release-variant build of the dev app, for real performance checks
npm run format         # lay out every file as Prettier does (format:check only checks)
npm run release        # the signed files of a version, in dist/ (docs/release.md); uploads nothing
npm run quran:fetch    # once per machine: download the content sources into tmp/sources/ (about 480 MB)
python -I scripts/content/mushaf_fonts.py    # after fetching: the Mushaf fonts; the 1441 print's ship inside the app (plugins/withMushafFonts.js)
python -I scripts/content/hafs_glyph_parts.py    # source-outline parts for the Hafs text font's mixed-colour ligatures
python -I scripts/content/indopak_glyph_layers.py  # source-outline parts for the IndoPak text font's mixed-colour ligatures
python -I scripts/content/mushaf_guide.py  # the Mushaf guide's quoted explanations (src/content/mushafGuide.json)
npm run quran:content  # build assets/quran/content.db from them (the app will not start without it)
npm run quran:check-tajweed -- --paragraphs  # check sourced rule ownership on every shaped ayah
node scripts/build-heart-seams.mjs  # after assets/heart/geometry.json changes: the seams' field (assets/heart/seams.png)
```

The content database is git-ignored and built from sources pinned by SHA-256
(`scripts/content/sources.lock.json`); [docs/content.md](docs/content.md) says what to do when a
source has changed upstream. After `quran:content` changes the database, the app replaces its copy
on the next start.

On Windows, run them from the project's folder with an upper-case drive letter: started from `d:\...`,
Vitest loads itself twice and every suite fails with "Cannot read properties of undefined (reading
'config')".

## Verifying on the phone

Behaviour claims need the device, not only tests. Useful from the shell:
`adb exec-out screencap -p > tmp/screen.png` (screenshot), `adb shell input tap X Y`,
`adb logcat -s ReactNativeJS:V ReactNative:V AndroidRuntime:E` (logs and crashes).
There are no lab screens in the app. For screens
that need data, `npm run demo:backup` writes a demo history (`scripts/fixtures/demoHistory.ts`) to
`tmp/demo-backup.json`, to import through Settings → Backup. Import it into a fresh install only:
an import merges and cannot be undone.
In Windows PowerShell, `>` corrupts binary output: use `adb shell screencap -p /sdcard/s.png`
then `adb pull /sdcard/s.png`. Off the cable, the development app can load
from Metro at the PC's address on the same Wi‑Fi (the launcher lists it), but adb needs the cable.
Run `npm run check` before calling a task done, and state what was and was not verified on device.
