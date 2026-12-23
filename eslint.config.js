// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

const UI_AND_PLATFORM = [
  'react',
  'react/*',
  'react-native',
  'react-native-*',
  '@react-native/*',
  'expo',
  'expo-*',
  '@expo/*',
  '@shopify/*',
  'zustand',
  'i18next',
  'react-i18next',
  '@/app/*',
  '@/features/*',
  '@/state/*',
  '@/storage/*',
  '@/ui/*',
  '@/i18n/*',
];

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  { ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', 'node_modules/*', 'tmp/**'] },
  {
    // The memory engine and Qur'an reference stay pure TypeScript: no React,
    // no platform APIs, no storage. Time is always passed in explicitly.
    files: ['src/engine/**', 'src/quran/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: UI_AND_PLATFORM, message: 'engine/ and quran/ must stay pure TypeScript.' },
          ],
        },
      ],
    },
  },
]);
