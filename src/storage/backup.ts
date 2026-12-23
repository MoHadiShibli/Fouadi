// Versioned JSON backup of the raw event log. Restoring merges by event id, so
// importing the same backup twice changes nothing. Derived scores are never
// exported: they are recomputed from events by whichever model version reads them.

import {
  isFutureEvent,
  validateEvent,
  type AppEvent,
  type EventLog,
  type FutureEvent,
} from '@/engine/events';
import { MODEL_VERSION } from '@/engine/params';
import type { Timestamp } from '@/engine/time';
import { REFERENCE_BUNDLE_ID } from '@/quran/reference';

import { StorageError } from './sql';

export const BACKUP_FORMAT = 'fouadi-backup';

export interface Backup {
  readonly format: typeof BACKUP_FORMAT;
  readonly version: 1;
  readonly exportedAt: Timestamp;
  readonly referenceBundleId: string;
  readonly modelVersion: string;
  /** The whole log, including anything a newer build wrote. */
  readonly events: readonly (AppEvent | FutureEvent)[];
}

export function createBackup(
  events: readonly (AppEvent | FutureEvent)[],
  exportedAt: Timestamp,
): Backup {
  return {
    format: BACKUP_FORMAT,
    version: 1,
    exportedAt,
    referenceBundleId: REFERENCE_BUNDLE_ID,
    modelVersion: MODEL_VERSION,
    events,
  };
}

/**
 * The largest file read as a backup. An event takes about 420 bytes, so this holds some 240,000:
 * decades of daily logging. Anything larger is another file picked by mistake.
 */
export const BACKUP_MAX_BYTES = 100 * 1024 * 1024;

/** Refuses a file too large to be a backup, before it is read. Throws StorageError('invalid-backup'). */
export function checkBackupSize(bytes: number): void {
  if (bytes > BACKUP_MAX_BYTES) throw new StorageError('invalid-backup', `${bytes} bytes`);
}

/**
 * Parses and validates a backup file's text, keeping apart what a newer build
 * wrote. Throws StorageError('invalid-backup').
 */
export function parseBackup(text: string): EventLog {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new StorageError('invalid-backup', 'not JSON');
  }
  const backup = data as Partial<Backup> | null;
  if (
    !backup ||
    backup.format !== BACKUP_FORMAT ||
    backup.version !== 1 ||
    !Array.isArray(backup.events)
  ) {
    throw new StorageError('invalid-backup', 'unsupported format');
  }
  const log: EventLog = { events: [], future: [] };
  backup.events.forEach((event: unknown, index) => {
    try {
      if (isFutureEvent(event)) log.future.push(event);
      else log.events.push(validateEvent(event));
    } catch (error) {
      throw new StorageError('invalid-backup', `event ${index}: ${String(error)}`);
    }
  });
  return log;
}
