// What the Android manifest keeps of what the libraries bring, and what Android's own backup takes.
//
// Backup: Android backs an app up to the learner's Google account (and copies it to a new phone)
// unless it opts out, up to 25 MB, and skips the whole backup when an app has more. Left to itself
// it took everything: the Qur'an content database (about 45 MB) and every download, so nothing was
// backed up. These rules keep only the event log (`fouadi.db` in expo-sqlite's folder, with its
// write-ahead log), which holds everything the learner wrote; the rest comes back by itself.
//
// Services: expo-location declares two location foreground services even with its foreground
// service turned off (app.config), and Play asks for a declaration for every foreground service
// type an app declares. The app reads the town once, in front, so both go. Media playback stays.

const fs = require('node:fs');
const path = require('node:path');

const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const KEPT = ['SQLite/fouadi.db', 'SQLite/fouadi.db-wal'];
const includes = (indent) =>
  KEPT.map((file) => `${indent}<include domain="file" path="${file}"/>`).join('\n');

// Android 11 and earlier.
const FULL_BACKUP = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
${includes('  ')}
</full-backup-content>
`;

// Android 12 and later: the cloud backup and a transfer to a new phone.
const DATA_EXTRACTION = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
${includes('    ')}
  </cloud-backup>
  <device-transfer>
${includes('    ')}
  </device-transfer>
</data-extraction-rules>
`;

const REMOVED_SERVICES = [
  'expo.modules.location.services.LocationTaskService',
  'expo.modules.location.next.locationForegroundService.LocationForegroundService',
];

module.exports = function withReleaseManifest(config) {
  config = withDangerousMod(config, [
    'android',
    (config) => {
      const folder = path.join(config.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(path.join(folder, 'backup_rules.xml'), FULL_BACKUP);
      fs.writeFileSync(path.join(folder, 'data_extraction_rules.xml'), DATA_EXTRACTION);
      return config;
    },
  ]);
  return withAndroidManifest(config, (config) => {
    const { manifest } = config.modResults;
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    const application = manifest.application?.[0];
    if (!application) throw new Error('withReleaseManifest: no application in the manifest');
    application.$['android:allowBackup'] = 'true';
    application.$['android:fullBackupContent'] = '@xml/backup_rules';
    application.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
    const services = (application.service ??= []);
    for (const name of REMOVED_SERVICES) {
      if (!services.some((service) => service.$['android:name'] === name)) {
        services.push({ $: { 'android:name': name, 'tools:node': 'remove' } });
      }
    }
    return config;
  });
};
