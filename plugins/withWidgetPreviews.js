// The pictures Android shows for each widget in its widget list: each widget drawn from sample
// history by the widget library itself, in the light look (Stone) and the dark one (Wood); the
// system picks the one for its own mode.
//
// Why: the widget library copies a widget's `previewImage` into res/drawable, where Android takes a
// picture for 160 dpi and scales it up about three times on a phone (blurred and heavy). So the
// library is handed a small <bitmap> drawable (assets/widgets/<name>_preview.xml) naming
// widget_<name>_art, and this puts the pictures in the folders Android never scales:
// drawable-nodpi for the light look, drawable-night-nodpi for the dark.

const fs = require('fs');
const path = require('path');

const { withDangerousMod } = require('expo/config-plugins');

const NAMES = ['heart', 'wird', 'reviews'];
const LOOKS = [
  ['light', 'drawable-nodpi'],
  ['dark', 'drawable-night-nodpi'],
];

module.exports = function withWidgetPreviews(config) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const res = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res');
      const art = path.join(mod.modRequest.projectRoot, 'assets/widgets');
      for (const [look, folder] of LOOKS) {
        fs.mkdirSync(path.join(res, folder), { recursive: true });
        for (const name of NAMES) {
          fs.copyFileSync(
            path.join(art, `${name}-${look}.webp`),
            path.join(res, folder, `widget_${name}_art.webp`),
          );
        }
      }
      return mod;
    },
  ]);
};
