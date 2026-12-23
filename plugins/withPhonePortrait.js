// Phones stay upright; tablets may turn (docs/decisions.md#tablets).
//
// Why: `orientation: 'portrait'` in app.config locks every Android device in the manifest. This
// takes the lock out of the manifest and puts it back in MainActivity for a screen narrower than a
// tablet's (smallest width under 600 dp), before the first frame, so a phone never flashes
// sideways and a tablet turns freely. iOS keeps the config's portrait (it does not support iPad).

const { withAndroidManifest, withMainActivity } = require('expo/config-plugins');

const MARKER = '// @fouadi phone-portrait';

module.exports = function withPhonePortrait(config) {
  config = withAndroidManifest(config, (config) => {
    const activities = config.modResults.manifest.application?.[0]?.activity ?? [];
    const main = activities.find((activity) => activity.$['android:name'] === '.MainActivity');
    if (!main) throw new Error('withPhonePortrait: MainActivity not found in the manifest');
    delete main.$['android:screenOrientation'];
    return config;
  });
  return withMainActivity(config, (config) => {
    const source = config.modResults.contents;
    if (source.includes(MARKER)) return config;
    if (!/^import android\.os\.Bundle$/m.test(source) || !source.includes('super.onCreate(null)')) {
      throw new Error('withPhonePortrait: MainActivity is not shaped as expected');
    }
    config.modResults.contents = source
      .replace(
        /^import android\.os\.Bundle$/m,
        'import android.content.pm.ActivityInfo\nimport android.os.Bundle',
      )
      .replace(
        'super.onCreate(null)',
        `${MARKER}\n    if (resources.configuration.smallestScreenWidthDp < 600) {\n      requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT\n    }\n    super.onCreate(null)`,
      );
    return config;
  });
};
