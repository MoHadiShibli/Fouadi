// Pins the CMake version for the app module's native build.
//
// Why: on Windows, the app's C++ codegen build produces object paths longer than
// 260 characters. The ninja bundled with the SDK's default CMake (3.22.1) is not
// long-path aware and fails ("Filename longer than 260 characters"); newer SDK
// CMake packages ship a ninja that is. The Android Gradle plugin downloads the
// pinned version automatically.

const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// @fouadi cmake-version';

module.exports = function withCmakeVersion(config, { version }) {
  return withAppBuildGradle(config, (config) => {
    const gradle = config.modResults.contents;
    if (gradle.includes(MARKER)) return config;
    if (!/^android \{$/m.test(gradle)) {
      throw new Error('withCmakeVersion: android { } block not found in app/build.gradle');
    }
    config.modResults.contents = gradle.replace(
      /^android \{$/m,
      `android {\n    ${MARKER}\n    externalNativeBuild {\n        cmake {\n            version "${version}"\n        }\n    }\n`,
    );
    return config;
  });
};
