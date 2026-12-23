# Architecture

How the parts of فؤادي fit together. The rules for changing them are in [AGENTS.md](../AGENTS.md),
and why the app behaves as it does is in [decisions.md](decisions.md).

There is no server and no account. Everything runs on the phone, and the network is used only to
download what the learner asks for and to send the feedback they write.

```mermaid
flowchart TD
  screens["Screens<br/>src/app, src/features, src/ui"]
  state["Live state<br/>src/state"]
  engine["Memory engine<br/>src/engine"]
  quran["Qur'an reference<br/>src/quran"]
  storage["Storage<br/>src/storage"]
  log[("Event log<br/>fouadi.db")]
  content[("Qur'an content<br/>quran-content.db, read only")]
  files[("Downloads<br/>prints, tafsirs, translations, recitations")]

  screens --> state
  screens --> engine
  screens --> quran
  state --> engine
  state --> storage
  engine --> quran
  storage --> log
  storage --> content
  storage --> files
```

`src/engine/` and `src/quran/` are plain TypeScript: ESLint stops them from importing React, Expo or
storage, and time is always passed in. So they run the same on the phone, in a widget with the app
closed, and in Node under the tests.

## The event log

The log is the only record of what the learner did. A review, memorization from before the app, a
sitting in the Mushaf, a goal, a bookmark, an attempt at a surah's test and a change of settings are
each an event (`src/engine/events.ts`). Events are only ever added: an edit or a deletion is an event
of its own.

- **Saving.** A screen builds events and hands them to `appStore.append` (`src/state/appStore.ts`).
  Saves wait in one queue. Each is checked, replayed together with the history, written in one
  transaction, and only then shown.
- **Reading.** Coverage, strength and what is due are never stored. `replay`
  (`src/engine/replay.ts`) works them out from the log, in memory, when the app starts and after
  each save. A new version of the model therefore re-reads the whole history, and nothing needs
  migrating. [engine.md](engine.md) describes the model.
- **Backup.** A backup is the log as one JSON file (`src/storage/backup.ts`). Restoring merges by
  event ID, so the same file twice changes nothing.
- **Older and newer builds.** A build keeps events it does not know, exports them, and never replays
  them. A new kind of event takes a new `type` or version, never a new field in a known one.

Display settings are apart, in key-value storage (`src/storage/preferences.ts`). The ones that follow
the learner, such as the daily wird, are also written to the log (`src/state/settingsSnapshot.ts`).

## The Qur'an content

`npm run quran:content` builds one SQLite database from sources pinned by SHA-256: where every word
sits in each print, tajweed spans, tafsir, word meanings, the reasons for revelation, similar ayat.
The app ships with it, copies it out of the package once, and only reads it
(`src/storage/content/`). The build and the app share its schema
(`src/storage/content/schema.ts`), and the app replaces its copy when `contentManifest.json` says
the shipped one is new. [content.md](content.md) lists the sources.

The engine never reads this database. Its word counts and pages come from small files in
`src/quran/data/`, so a new print or a corrected word changes no one's history.

## Screens

- `src/app/` holds the routes, each a few lines that render a screen from `src/features/`.
- A feature keeps its sums apart from its drawing: files such as `heartData.ts` or `reviewsView.ts`
  turn history into what a screen shows, without React, and carry the tests.
- `src/ui/` holds the theme's roles, the shared blocks and motion. `src/i18n/` holds the words, with
  the same keys in Arabic and English.
- `StorageGate` keeps every screen back until the log is loaded, and `CrashScreen` replaces a screen
  that fails to draw.

**The Mushaf** (`src/features/mushaf/`) draws each page with Skia into one picture: `renderPage.ts`
reads the page from the content database, `pageFonts.ts` loads its font, and `targets.ts` notes where
each word and ayah landed. Touch, hiding and the screen reader all work from those boxes.
`drawQueue.ts` draws one page at a time, the open one first.

**The heart** (`src/features/heart/`) is recorded once into a picture (`scene.ts`), and the camera
only moves that picture. It is recorded again when a strength, the look or the language changes.

**The widgets** (`src/features/widgets/`) are drawn by a task Android runs with the app closed. They
use the same sums as the screens.

**Recitation** (`src/state/recitation.ts`) plays one file per ayah, already on the phone.

## What goes over the network

| What                             | From                    | When                                                  |
| -------------------------------- | ----------------------- | ----------------------------------------------------- |
| The Madinah 1405 and 1421 prints | quran.com's font server | the learner chooses one                               |
| Translations, and their list     | quranenc.com            | the translations page is opened, or one is downloaded |
| Tafsirs, and their versions      | Itqan (cms.itqan.dev)   | the tafsirs page is opened, or one is downloaded      |
| Recitations, and their list      | everyayah.com and Itqan | the reciters page is opened, or a passage is played   |

These requests carry nothing about the learner. One thing goes the other way: feedback, when the
learner writes it and presses send (`src/state/feedback.ts`), with Fouadi's version, the phone's model
and their email if they give it. It stays on the phone until the inbox has it
([release.md](release.md#the-feedback-inbox-once)).

## The Android project

`android/` is generated by `expo prebuild` and never edited by hand. What Expo's own settings do not
cover is in `plugins/`:

| Plugin                   | What it does                                                      |
| ------------------------ | ----------------------------------------------------------------- |
| `withReleaseBuild.js`    | the released app and the development app from one folder; signing |
| `withReleaseManifest.js` | what Android's own backup takes, and which services are declared  |
| `withMushafFonts.js`     | the 1441 print's page fonts, inside the package                   |
| `withPhonePortrait.js`   | phones upright, tablets free to turn                              |
| `withTextBounds.js`      | text that fits its lines on Android 15 and later                  |
| `withWidgetPreviews.js`  | the pictures in Android's widget list                             |
| `withCmakeVersion.js`    | a CMake that can build on Windows                                 |

`modules/share-images` is the one native module of our own: it hands several pictures to Android's
share sheet at once. Two packages are patched after `npm install`
(`scripts/patch-skia-paragraph.cjs`, `scripts/patch-screens-sheet-drag.cjs`), and `npm run check`
fails if a patch is missing.

[release.md](release.md) says how a version is built, signed and checked.

## Tests

Tests sit beside the code as `*.test.ts` and run in Node with Vitest, storage included, against Node's
own SQLite. The ones that read the content database are skipped where it has not been built, as on
GitHub. What only a phone can show, such as drawing, gestures, sound and widgets, is checked by
hand ([AGENTS.md](../AGENTS.md#verifying-on-the-phone)).
