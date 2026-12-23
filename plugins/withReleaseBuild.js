// Who a build is, and what a release is made of (docs/release.md).
//
// Only a build signed with the release key is com.mohadishibli.fouadi. Every other build, the
// development app and a release build made without the key, is com.mohadishibli.fouadi.dev,
// «فؤادي (تطوير)»: it installs beside the released app and never touches its data. Both come from
// the same android/ folder, so moving between them needs no prebuild.
//
// The key is read from the environment while Gradle runs (scripts/release.ts sets it) and is never
// written to a file: FOUADI_KEYSTORE, the path of a PKCS12 keystore holding the key «fouadi», and
// FOUADI_KEYSTORE_PASSWORD.
//
// `-Pfouadi.perAbi=true` makes one APK for each kind of phone processor instead of one for all.

const { withAndroidManifest, withAppBuildGradle } = require('expo/config-plugins');

const BEGIN = '// @fouadi release-build begin';
const END = '// @fouadi release-build end';

const GRADLE = `${BEGIN}
def fouadiKeystore = System.getenv('FOUADI_KEYSTORE')
def fouadiDevelopment = { buildType ->
    buildType.applicationIdSuffix = '.dev'
    buildType.manifestPlaceholders.appLabel = 'فؤادي (تطوير)'
    buildType.manifestPlaceholders.appScheme = 'fouadi-dev'
}
android {
    defaultConfig {
        manifestPlaceholders.appLabel = '@string/app_name'
        manifestPlaceholders.appScheme = 'fouadi'
    }
    signingConfigs {
        release {
            if (fouadiKeystore) {
                storeFile file(fouadiKeystore)
                storePassword System.getenv('FOUADI_KEYSTORE_PASSWORD')
                keyAlias 'fouadi'
                keyPassword System.getenv('FOUADI_KEYSTORE_PASSWORD')
            }
        }
    }
    buildTypes {
        debug { fouadiDevelopment(it) }
        release {
            if (fouadiKeystore) signingConfig signingConfigs.release
            else fouadiDevelopment(it)
        }
    }
    splits {
        abi {
            enable findProperty('fouadi.perAbi') == 'true'
            reset()
            include 'arm64-v8a', 'armeabi-v7a'
        }
    }
}
${END}
`;

const SCHEME = '${appScheme}';

/** The development app also answers fouadi-dev://, which the released app never takes. */
function addSchemePlaceholder(activity) {
  for (const filter of activity['intent-filter'] ?? []) {
    const schemes = (filter.data ?? []).map((data) => data.$['android:scheme']);
    // `fouadi` stays for both: a widget's link opens the app the widget belongs to.
    if (schemes.includes('fouadi') && !schemes.includes(SCHEME)) {
      filter.data.push({ $: { 'android:scheme': SCHEME } });
    }
  }
}

module.exports = function withReleaseBuild(config) {
  config = withAppBuildGradle(config, (config) => {
    const [before, after] = config.modResults.contents.split(BEGIN);
    const rest = after?.split(END)[1] ?? '';
    config.modResults.contents = `${(before + rest).trimEnd()}\n\n${GRADLE}`;
    return config;
  });
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    const main = application?.activity?.find((item) => item.$['android:name'] === '.MainActivity');
    if (!main) throw new Error('withReleaseBuild: MainActivity not found in the manifest');
    application.$['android:label'] = '${appLabel}';
    addSchemePlaceholder(main);
    return config;
  });
};
