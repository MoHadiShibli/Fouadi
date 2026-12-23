// The Qur'an content database on the device. It ships inside the app as an asset
// and SQLite needs a real file, so it is copied into the database folder once, and
// again whenever an update ships different content (the manifest's version changes).

import { importDatabaseFromAssetAsync, openDatabaseAsync } from 'expo-sqlite';

import manifest from '@/content/contentManifest.json';

import { openContentStore, type ContentStore } from './content/contentStore';
import { StorageError } from './sql';

const DATABASE_NAME = 'quran-content.db';

/** The copy already on the device, if it is the content this build ships. */
async function openCurrent(): Promise<ContentStore | null> {
  const database = await openDatabaseAsync(DATABASE_NAME);
  try {
    const store = await openContentStore(database);
    if (store.meta.contentVersion === manifest.contentVersion) return store;
  } catch {
    // Not copied yet, or left by another build: replaced below.
  }
  await database.closeAsync();
  return null;
}

export async function openDeviceContent(): Promise<ContentStore> {
  const current = await openCurrent();
  if (current) return current;

  await importDatabaseFromAssetAsync(DATABASE_NAME, {
    assetId: require('../../assets/quran/content.db'),
    forceOverwrite: true,
  });
  const store = await openContentStore(await openDatabaseAsync(DATABASE_NAME));
  if (store.meta.contentVersion !== manifest.contentVersion) {
    throw new StorageError('corrupt', 'content: the bundled database is not the manifest’s');
  }
  return store;
}
