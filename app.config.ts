/// <reference types="node" />
import { existsSync } from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';

import { versionCodeOf } from './scripts/release/version.mjs';

// Fonts are embedded at build time. Thmanyah and KFGQPC are git-ignored
// (licence terms) and set up once per machine:
//   Thmanyah (UI, both languages) npm run fonts:setup -- <Thmanyah-Font-Family.zip>
//                                 (without it, an open font: npm run fonts:setup -- --stand-in)
//   KFGQPC (Qur'an text)          npm run fonts:quran
// Cormorant Garamond (English Qur'an meanings) and the honorific symbols' subset of
// Noto Naskh Arabic are SIL OFL 1.1 and committed.
interface FontFile {
  readonly path: string;
  readonly weight: number;
  readonly style?: 'normal' | 'italic';
}

interface FontFamily {
  readonly fontFamily: string;
  readonly fonts: readonly FontFile[];
  readonly setup: string;
}

const thmanyah = (fontFamily: string, file: string): FontFamily => ({
  fontFamily,
  fonts: [
    { path: `./assets/fonts/thmanyah/${file}-Regular.otf`, weight: 400 },
    { path: `./assets/fonts/thmanyah/${file}-Medium.otf`, weight: 500 },
    { path: `./assets/fonts/thmanyah/${file}-Bold.otf`, weight: 700 },
  ],
  setup:
    'npm run fonts:setup -- <path to Thmanyah-Font-Family.zip, or --stand-in for an open font>',
});

const FONT_FAMILIES: readonly FontFamily[] = [
  thmanyah('ThmanyahSerifDisplay', 'thmanyahserifdisplay'),
  thmanyah('ThmanyahSerifText', 'thmanyahseriftext'),
  {
    fontFamily: 'UthmanTaha',
    fonts: [
      { path: './assets/fonts/kfgqpc/uthman-taha-naskh-regular.otf', weight: 400 },
      { path: './assets/fonts/kfgqpc/uthman-taha-naskh-bold.otf', weight: 700 },
    ],
    setup: 'npm run fonts:quran',
  },
  {
    fontFamily: 'QuranHafs',
    fonts: [{ path: './assets/fonts/kfgqpc/kfgqpc-hafs-v18.ttf', weight: 400 }],
    setup: 'npm run fonts:quran',
  },
  {
    // Reserved for English renderings of Qur'an meanings: no other text uses it.
    fontFamily: 'QuranMeaning',
    fonts: [
      {
        path: './assets/fonts/cormorant-garamond/CormorantGaramond-MediumItalic.ttf',
        weight: 500,
        style: 'italic',
      },
    ],
    setup: 'git checkout -- assets/fonts/cormorant-garamond',
  },
  {
    // Honorific symbols in quoted narrations (ﷺ and those of Unicode 14, which no
    // other face here draws): Noto Naskh Arabic's, kept alone by
    // scripts/build-honorifics-font.py.
    fontFamily: 'Honorifics',
    fonts: [
      {
        path: './assets/fonts/noto-naskh-honorifics/NotoNaskhArabicHonorifics-Regular.ttf',
        weight: 400,
      },
    ],
    setup: 'git checkout -- assets/fonts/noto-naskh-honorifics',
  },
];

const allFontPaths = FONT_FAMILIES.flatMap((family) => family.fonts.map((font) => font.path));

const missing = FONT_FAMILIES.filter((family) =>
  family.fonts.some((font) => !existsSync(font.path)),
);
if (missing.length > 0) {
  const steps = [...new Set(missing.map((family) => family.setup))].join('\n  ');
  throw new Error(`Missing fonts. Run:\n  ${steps}`);
}

// The Qur'an content database is built, not committed (docs/content.md).
if (!existsSync('./assets/quran/content.db')) {
  throw new Error(
    'Missing the Qur’an content database. Run:\n  npm run quran:fetch\n  npm run quran:content',
  );
}

// The Mushaf fonts (the 1441 print's ship inside the app): built, not committed.
if (!existsSync('./assets/mushaf/fonts/v4/p604.ttf')) {
  throw new Error(
    'Missing the Mushaf fonts. Run:\n  npm run quran:fetch\n  python -I scripts/content/mushaf_fonts.py',
  );
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Fouadi',
  slug: 'fouadi',
  // package.json's version; Android's version code is worked out from it.
  version: config.version,
  scheme: 'fouadi',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/brand/icon.png',
  // Localized launcher label: فؤادي on Arabic devices, Fouadi elsewhere.
  locales: {
    ar: './assets/locales/ar.json',
  },
  android: {
    package: 'com.mohadishibli.fouadi',
    versionCode: versionCodeOf(config.version ?? ''),
    // The pearl heart on walnut with the door pattern, from scripts/build-app-icon.py (npm run
    // icons).
    adaptiveIcon: {
      foregroundImage: './assets/brand/adaptive-foreground.png',
      backgroundImage: './assets/brand/adaptive-background.png',
      monochromeImage: './assets/brand/adaptive-monochrome.png',
      backgroundColor: '#1E130D',
    },
    predictiveBackGestureEnabled: false,
    // Prayer times need only the town, never the street: coarse location, asked once, kept on the
    // phone.
    blockedPermissions: [
      'android.permission.RECORD_AUDIO',
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      // Brought by libraries and never used: drawing over other apps, the old shared storage
      // (backups go through the share sheet and the file picker), push messages (reminders are
      // local), the Play install referrer, and launcher badges (the app sets none).
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'com.google.android.c2dm.permission.RECEIVE',
      'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
      'android.permission.READ_APP_BADGE',
      'com.android.launcher.permission.READ_SETTINGS',
      'com.android.launcher.permission.WRITE_SETTINGS',
      'com.android.launcher.permission.INSTALL_SHORTCUT',
      'com.android.launcher.permission.UNINSTALL_SHORTCUT',
      'com.sec.android.provider.badge.permission.READ',
      'com.sec.android.provider.badge.permission.WRITE',
      'com.htc.launcher.permission.READ_SETTINGS',
      'com.htc.launcher.permission.UPDATE_SHORTCUT',
      'com.sonyericsson.home.permission.BROADCAST_BADGE',
      'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
      'com.anddoes.launcher.permission.UPDATE_COUNT',
      'com.majeur.launcher.permission.UPDATE_BADGE',
      'com.huawei.android.launcher.permission.CHANGE_BADGE',
      'com.huawei.android.launcher.permission.READ_SETTINGS',
      'com.huawei.android.launcher.permission.WRITE_SETTINGS',
      'com.oppo.launcher.permission.READ_SETTINGS',
      'com.oppo.launcher.permission.WRITE_SETTINGS',
      'me.everything.badger.permission.BADGE_COUNT_READ',
      'me.everything.badger.permission.BADGE_COUNT_WRITE',
    ],
  },
  ios: {
    bundleIdentifier: 'com.mohadishibli.fouadi',
    supportsTablet: false,
    infoPlist: {
      CFBundleAllowMixedLocalizations: true,
      CFBundleDevelopmentRegion: 'ar',
    },
  },
  plugins: [
    // Without the router's own list of every page.
    ['expo-router', { sitemap: false }],
    [
      'expo-splash-screen',
      {
        image: './assets/brand/splash-mark-light.png',
        imageWidth: 132,
        backgroundColor: '#F3ECE0',
        dark: { image: './assets/brand/splash-mark.png', backgroundColor: '#1E130D' },
      },
    ],
    [
      'expo-font',
      {
        android: {
          fonts: FONT_FAMILIES.map(({ fontFamily, fonts }) => ({
            fontFamily,
            fontDefinitions: fonts.map(({ path, weight, style }) => ({ path, weight, style })),
          })),
        },
        ios: { fonts: allFontPaths },
      },
    ],
    // No expo-localization: on every app start it resets I18nManager.forceRTL,
    // which breaks the runtime Arabic/English switch (src/i18n/language.ts).
    'expo-sqlite',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Fouadi uses your town, once, to work out prayer times on your phone. It is never sent anywhere.',
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: false,
      },
    ],
    'expo-sharing',
    // The daily reminder: a white mark on transparent for the status bar, in brass.
    ['expo-notifications', { icon: './assets/brand/notification-icon.png', color: '#7E5A1C' }],
    // Recitations play on with the screen off; the app never records, so no microphone.
    [
      'expo-audio',
      {
        enableBackgroundPlayback: true,
        enableBackgroundRecording: false,
        recordAudioAndroid: false,
        microphonePermission: false,
      },
    ],
    // Long-path-aware ninja for Windows builds; see the plugin for details.
    ['./plugins/withCmakeVersion', { version: '3.31.6' }],
    // The 1441 print's fonts and the faces every print uses, as the app's own assets.
    './plugins/withMushafFonts',
    // Text views fit their lines by advances, as React Native measures them (Android 15 fits by
    // the letters' ink, and Arabic labels lost their last word to a line with no room).
    './plugins/withTextBounds',
    // Phones stay upright, tablets may turn (docs/decisions.md#tablets).
    './plugins/withPhonePortrait',
    './plugins/withWidgetPreviews',
    // Android's backup keeps the event log alone; expo-location's unused services go.
    './plugins/withReleaseManifest',
    // The development app beside the released one, the release key, an APK per processor.
    './plugins/withReleaseBuild',
    // Home-screen widgets: the heart, today's wird and today's reviews, drawn by
    // src/features/widgets and refreshed hourly as well as when the app saves.
    [
      'react-native-android-widget',
      {
        // The widgets' text in the app's faces: the library reads fonts from its own folder only.
        fonts: [
          './assets/fonts/thmanyah/thmanyahserifdisplay-Medium.otf',
          './assets/fonts/thmanyah/thmanyahserifdisplay-Regular.otf',
          './assets/fonts/thmanyah/thmanyahseriftext-Medium.otf',
          './assets/fonts/thmanyah/thmanyahseriftext-Regular.otf',
        ],
        widgets: [
          {
            name: 'Heart',
            previewImage: './assets/widgets/heart_preview.xml',
            label: 'القلب',
            description: 'قلبك بسوره وزينته',
            minWidth: '180dp',
            minHeight: '200dp',
            targetCellWidth: 4,
            targetCellHeight: 4,
            resizeMode: 'horizontal|vertical',
            updatePeriodMillis: 3_600_000,
          },
          {
            name: 'Wird',
            previewImage: './assets/widgets/wird_preview.xml',
            label: 'ورد اليوم',
            description: 'وردك اليوم وما بقي منه',
            minWidth: '250dp',
            // Home's hero, compact: each part in two lines, the streak beside «سجّل وِردك»; it
            // grows to fill a bigger box (src/features/widgets/wirdFit.ts).
            minHeight: '140dp',
            targetCellWidth: 4,
            targetCellHeight: 2,
            resizeMode: 'horizontal|vertical',
            updatePeriodMillis: 3_600_000,
          },
          {
            name: 'Reviews',
            previewImage: './assets/widgets/reviews_preview.xml',
            label: 'مراجعة اليوم',
            description: 'مقاطع عليك مراجعتها اليوم',
            minWidth: '250dp',
            minHeight: '180dp',
            targetCellWidth: 4,
            targetCellHeight: 3,
            resizeMode: 'horizontal|vertical',
            updatePeriodMillis: 3_600_000,
          },
        ],
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
