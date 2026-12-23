// Writes the demo history as a backup file, to import through Settings → Backup on a
// fresh install (an import merges and cannot be undone). Its sittings are dated back
// from today, so write it on the day it is used.
//
// Usage: npm run demo:backup [-- path/to/file.json]

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { localTimestamp } from '@/engine/time';
import { createBackup } from '@/storage/backup';

import { demoHistory } from './fixtures/demoHistory';

const out = process.argv[2] ?? 'tmp/demo-backup.json';
const now = new Date();
const backup = createBackup(demoHistory(now.getTime()), localTimestamp(now));

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(backup));
console.log(`${backup.events.length} events written to ${out}`);
