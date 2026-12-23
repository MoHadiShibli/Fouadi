// Text views fit their lines by their letters' advances, as React Native measures them.
//
// Why: Android 15 changed how a text view fits its lines for apps that target it (35 and up): by
// its glyphs' ink (useBoundsForWidth) rather than their advances. React Native 0.88 measures text
// by advances, then the text view lays the text out again in that width; an Arabic label whose
// letters reach past their advance no longer fits, and its last word drops onto a line the measured
// box has no room for, drawn over what follows («كيف يُقرأ المنحنى؟» over «آخر المراجعات» on the
// surah sheet). Every React Native text view is built with the theme's text view style, so a style
// that turns the new fitting off makes measuring and drawing agree again, as on Android 14. Letters
// that reach past their box still draw whole: the app's Text keeps overflow visible
// (src/ui/Text.tsx).

const { AndroidConfig, withAndroidStyles } = require('expo/config-plugins');

const STYLE = 'FouadiTextView';

module.exports = function withTextBounds(config) {
  return withAndroidStyles(config, (config) => {
    let xml = AndroidConfig.Styles.assignStylesValue(config.modResults, {
      add: true,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
      name: 'android:textViewStyle',
      value: `@style/${STYLE}`,
    });
    // AppCompat's own text view style (the theme's until now: no hyphenation, high-quality line
    // breaks), with only this changed. The attribute is new in API 35; older versions ignore it,
    // as they fit by advances already. An earlier copy goes first: Expo finds a style by its name
    // and parent, so one with another parent would stay beside it, and a resource twice fails.
    xml.resources.style = (xml.resources.style ?? []).filter((style) => style.$.name !== STYLE);
    xml = AndroidConfig.Styles.assignStylesValue(xml, {
      add: true,
      parent: { name: STYLE, parent: 'Widget.AppCompat.TextView' },
      name: 'android:useBoundsForWidth',
      value: 'false',
      targetApi: '35',
    });
    config.modResults = xml;
    return config;
  });
};
