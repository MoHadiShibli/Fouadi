// Ships the Mushaf's fonts inside the Android app: copies assets/mushaf/fonts/ (built by
// scripts/content/mushaf_fonts.py) into the app's native assets, where the app reads each page's
// font as `asset:///mushaf/fonts/...` with expo-file-system, straight from the package, without
// copying it out. Only the 1441 print's 604 page fonts go in (about 160 MB) with the IndoPak face,
// ornaments and headers; the 1405 and 1421 prints are downloaded when chosen, which keeps about 242
// MB out.
//
// Why native assets and not Metro: the 1441 print's fonts are recoloured in memory
// (src/quran/mushaf/fontPalette.ts), so the app needs their bytes; a Metro asset in a
// release build is a resource only Skia or a copy to the cache can read.

const { cpSync, existsSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

module.exports = function withMushafFonts(config, { source = 'assets/mushaf/fonts' } = {}) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const root = config.modRequest.projectRoot;
      const from = join(root, source);
      if (!existsSync(from)) {
        throw new Error(
          `withMushafFonts: ${source} is missing. Run: python -I scripts/content/mushaf_fonts.py`,
        );
      }
      const to = join(config.modRequest.platformProjectRoot, 'app/src/main/assets/mushaf/fonts');
      mkdirSync(to, { recursive: true });
      // Only the 1441 print's page fonts ship; the 1405 and 1421 prints are downloaded when chosen
      // (src/storage/printsDevice.ts).
      cpSync(from, to, {
        recursive: true,
        filter: (path) => !/^[\\/]?(v1|v2)([\\/]|$)/.test(path.slice(from.length)),
      });
      return config;
    },
  ]);
};
