// https://docs.expo.dev/guides/customizing-metro
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The Qur'an content database ships as an asset (assets/quran/content.db).
config.resolver.assetExts.push('db');

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const projectDir = (name) => {
  const prefix = path
    .resolve(__dirname, name)
    .split(/[\\/]/)
    .map(escape)
    .join('[\\\\/]')
    .replace(/^[a-z](?=:)/i, (drive) => `[${drive.toLowerCase()}${drive.toUpperCase()}]`);
  // Metro combines these with Expo's flagless patterns.
  return new RegExp(`^${prefix}[\\\\/].*`);
};

// Native build output and local scratch are never JavaScript sources. A Gradle
// build writes tens of thousands of files there; watching them pins Metro's CPU.
const ignored = [
  projectDir('android'),
  projectDir('ios'),
  projectDir('tmp'),
  // These fonts are native assets, read with asset:///, outside Metro.
  projectDir('assets/mushaf/fonts'),
  /[\\/]node_modules[\\/].+[\\/]android[\\/](build|\.cxx)[\\/].*/,
];

const existing = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  ...ignored,
];

module.exports = config;
