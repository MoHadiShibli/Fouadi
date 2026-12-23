# Development

Setting up a machine (Windows, with an Android phone) and the daily loop. The rules for changing
the code are in [AGENTS.md](../AGENTS.md).

## Setup

1. **Node** 22.13 or later, and **JDK 17** (`JAVA_HOME` must point to JDK 17).
2. **Android SDK** through Android Studio: set `ANDROID_HOME` and add `platform-tools` to `PATH`.
   Also install **CMake 3.31.6** (Android Studio → SDK Manager → SDK Tools → show package details,
   or `sdkmanager "cmake;3.31.6"`). The app pins it because the default CMake's ninja fails on
   Windows paths longer than 260 characters.
3. **Fonts.**
   - Download the Thmanyah package from https://thmanyah.com, then run
     `npm run fonts:setup -- path\to\Thmanyah-Font-Family.zip`. Its licence forbids
     redistributing the font files, so they are never committed.
   - Without that package, `npm run fonts:setup -- --stand-in` downloads an open font under the same
     names (IBM Plex Sans Arabic, SIL OFL 1.1). The app builds and runs in another face; a release
     refuses to.
   - `npm run fonts:quran` downloads the King Fahd Complex's Qur'an fonts from pinned sources and
     checks their hashes.
   - Cormorant Garamond and the Noto Naskh Arabic honorifics subset (both SIL OFL 1.1) are already
     in the repository.
4. **`npm install`.** Its `postinstall` step patches two packages
   (`scripts/patch-skia-paragraph.cjs`, `scripts/patch-screens-sheet-drag.cjs`); `npm run check`
   verifies the patches first.
5. **Qur'an content.** These need Python 3 with fontTools and brotli.
   - `npm run quran:fetch` downloads the sources, about 490 MB, into the git-ignored
     `tmp/sources/`.
   - `python -I scripts/content/mushaf_fonts.py` prepares the Mushaf fonts in
     `assets/mushaf/fonts/`. Only the 1441 print's 604 page fonts ship inside the app (about
     160 MB); the 1405 and 1421 prints are downloaded when a reader chooses them.
   - `python -I scripts/content/hafs_glyph_parts.py`,
     `python -I scripts/content/indopak_glyph_layers.py` and
     `python -I scripts/content/mushaf_guide.py` build the glyph parts and the Mushaf guide's
     quoted explanations.
   - `npm run quran:content` builds `assets/quran/content.db` (about 45 MB). The app does not build
     without it.

   Every source is pinned by SHA-256 in `scripts/content/sources.lock.json`.
   [content.md](content.md) lists the sources, their terms, and what to do when one changes
   upstream.

6. **Phone.** Turn on Developer options → USB debugging, connect it by USB, and allow the computer.

On Windows, run every command from the project's folder with an **upper-case** drive letter
(`D:\...`). Started from `d:\...`, Vitest loads itself twice and every suite fails with "Cannot read
properties of undefined (reading 'config')". In Git Bash, `cd "D:/path/to/the/project"` first.

## Daily loop

```bash
npm run android   # first time, or after a native change: builds, installs and opens the dev app
npm run usb       # route the phone's Metro connection over USB
npm start         # dev server; edits appear on the phone at once (press j for DevTools)
```

The dev app is an app of its own, «فؤادي (تطوير)» (`com.mohadishibli.fouadi.dev`), beside the
released one and with a history of its own. Open it on the phone: pressing `a` in Metro looks for
the released app.

`npm run check` runs the typecheck, lint and tests, and `npm run format` lays out the code; run both
before calling any change done. `npm run android:release` installs a release build of the dev app,
for checking real performance. The full list of commands, and how to verify on the phone, is in
[AGENTS.md](../AGENTS.md). How a version goes out is in [release.md](release.md).
