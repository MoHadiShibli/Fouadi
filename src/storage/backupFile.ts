// Backups as files the learner keeps: the whole event log written as one JSON
// file and offered to the system share sheet (email it, save it to Drive, copy it
// to a computer), and read back from whatever file they choose. Reading merges
// by event id, so restoring the same file twice changes nothing.

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { AppEvent, EventLog, FutureEvent } from '@/engine/events';
import { localTimestamp } from '@/engine/time';

import { checkBackupSize, createBackup, parseBackup } from './backup';

/** Writes the events to a backup file and opens the share sheet on it. */
export async function exportBackup(events: readonly (AppEvent | FutureEvent)[]): Promise<void> {
  const stamp = localTimestamp();
  const file = new File(Paths.cache, `fouadi-backup-${stamp.slice(0, 10)}.json`);
  file.create({ overwrite: true });
  file.write(JSON.stringify(createBackup(events, stamp)));
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
  });
}

/**
 * Lets the learner pick a backup file and returns the events it holds, or null
 * if they cancel. Throws StorageError('invalid-backup') for any other file.
 */
export async function pickBackup(): Promise<EventLog | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  if (picked.canceled) return null;
  checkBackupSize(picked.result.size);
  return parseBackup(await picked.result.text());
}
