import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { content, coverage, edit, later, review } from '@/engine/fixtures';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';

import { BACKUP_MAX_BYTES, checkBackupSize, createBackup, parseBackup } from './backup';
import { openEventStore } from './eventStore';
import { MIGRATIONS } from './migrations';
import { NodeSqliteDatabase } from './nodeSqlite';
import { StorageError } from './sql';

const FATIHAH = { start: '1:1', end: '1:7' } as const;
const directories: string[] = [];

function tempDatabasePath(): string {
  const directory = mkdtempSync(join(tmpdir(), 'fouadi-'));
  directories.push(directory);
  return join(directory, 'test.db');
}

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe('event store', () => {
  it('persists events across reopening the database', async () => {
    const path = tempDatabasePath();
    const first = new NodeSqliteDatabase(path);
    const store = await openEventStore(first);
    const events = [
      review({ day: 0, range: FATIHAH }),
      coverage('added', 0, { start: '2:1', end: '2:5' }),
    ];
    expect((await store.append(events)).events).toHaveLength(2);
    first.close();

    const second = new NodeSqliteDatabase(path);
    const reopened = await openEventStore(second);
    expect((await reopened.load()).events).toEqual(events);
    second.close();
  });

  it('makes retries idempotent', async () => {
    const store = await openEventStore(new NodeSqliteDatabase());
    const event = review({ day: 0, range: FATIHAH });
    await store.append([event]);
    expect((await store.append([event])).events).toHaveLength(0);
    expect((await store.load()).events).toHaveLength(1);
  });

  it('rejects a conflicting event with an existing id and writes nothing', async () => {
    const store = await openEventStore(new NodeSqliteDatabase());
    const event = review({ day: 0, range: FATIHAH });
    await store.append([event]);
    const conflicting = { ...event, mistakes: [{ surah: 1, count: 3 }] };
    const fresh = review({ day: 1, range: FATIHAH });
    await expect(store.append([fresh, conflicting])).rejects.toMatchObject({ code: 'conflict' });
    expect((await store.load()).events).toEqual([event]);
  });

  it('rolls back the whole batch when a write fails', async () => {
    const database = new NodeSqliteDatabase();
    const store = await openEventStore(database);
    database.failOnInsert = 2;
    await expect(
      store.append([review({ day: 0, range: FATIHAH }), review({ day: 1, range: FATIHAH })]),
    ).rejects.toThrow('injected write failure');
    expect((await store.load()).events).toHaveLength(0);
  });

  it('rejects invalid events before touching the database', async () => {
    const store = await openEventStore(new NodeSqliteDatabase());
    const invalid = {
      ...review({ day: 0, range: FATIHAH }),
      passages: [{ start: '1:7', end: '1:1' }],
    } as const;
    await expect(store.append([invalid])).rejects.toThrow();
    expect((await store.load()).events).toHaveLength(0);
  });

  it('surfaces corrupt rows instead of silently dropping them', async () => {
    const database = new NodeSqliteDatabase();
    const store = await openEventStore(database);
    await store.append([review({ day: 0, range: FATIHAH })]);
    database.connection.exec(`UPDATE events SET payload = '{"broken":true}'`);
    await expect(store.load()).rejects.toBeInstanceOf(StorageError);
  });

  it('keeps what a newer build wrote, apart from what it replays', async () => {
    const path = tempDatabasePath();
    const first = new NodeSqliteDatabase(path);
    const store = await openEventStore(first);
    const known = review({ day: 0, range: FATIHAH });
    const newer = later(1, { goal: { pages: 20 } });
    expect(await store.append([known, newer])).toEqual({ events: [known], future: [newer] });
    expect((await store.append([newer])).future).toHaveLength(0);
    await expect(store.append([{ ...newer, goal: { pages: 30 } }])).rejects.toMatchObject({
      code: 'conflict',
    });
    first.close();

    const second = new NodeSqliteDatabase(path);
    const reopened = await openEventStore(second);
    expect(await reopened.load()).toEqual({ events: [known], future: [newer] });
    second.close();
  });

  it('loads a history that a newer build has written into', async () => {
    const database = new NodeSqliteDatabase();
    const store = await openEventStore(database);
    const known = review({ day: 0, range: FATIHAH });
    await store.append([known]);
    // As after installing an older build over a newer one's data.
    const reading = { ...known, id: 'read-1', inputVersion: 'recital-v9' };
    database.connection
      .prepare('INSERT INTO events (id, type, recorded_at, payload) VALUES (?, ?, ?, ?)')
      .run(reading.id, reading.type, reading.recordedAt, JSON.stringify(reading));
    expect(await store.load()).toEqual({ events: [known], future: [reading] });
  });

  it('refuses a database written by a newer schema', async () => {
    const database = new NodeSqliteDatabase();
    database.connection.exec(`PRAGMA user_version = ${MIGRATIONS.length + 1}`);
    await expect(openEventStore(database)).rejects.toMatchObject({ code: 'newer-schema' });
  });

  it('migrates a fresh database once', async () => {
    const database = new NodeSqliteDatabase();
    await openEventStore(database);
    await openEventStore(database);
    const [row] = database.connection.prepare('PRAGMA user_version').all() as {
      user_version: number;
    }[];
    expect(row?.user_version).toBe(MIGRATIONS.length);
  });
});

describe('backup', () => {
  it('round-trips through export and import to identical scores', async () => {
    const source = await openEventStore(new NodeSqliteDatabase());
    const logged = review({ day: 0, range: { start: '67:1', end: '67:30' }, mistakes: 2 });
    await source.append([
      logged,
      edit(logged.id, 1, content({ start: '67:1', end: '67:30' }, 1)),
      review({ day: 3, range: FATIHAH }),
    ]);
    const { events } = await source.load();

    const text = JSON.stringify(createBackup(events, '2026-01-05T10:00:00.000+03:00'));
    const target = await openEventStore(new NodeSqliteDatabase());
    await target.append(parseBackup(text).events);
    await target.append(parseBackup(text).events); // importing twice changes nothing

    const { events: restored } = await target.load();
    expect(restored).toEqual(events);
    expect(replay(restored, DEFAULT_MODEL)).toEqual(replay(events, DEFAULT_MODEL));
  });

  it('carries the events of a newer build through export and import untouched', () => {
    const known = review({ day: 0, range: FATIHAH });
    const newer = later(1, { nested: { b: 1, a: [2, 3] } });
    const text = JSON.stringify(createBackup([known, newer], '2026-01-05T10:00:00.000+03:00'));
    expect(parseBackup(text)).toEqual({ events: [known], future: [newer] });
  });

  it('rejects files that are not Fouadi backups', () => {
    for (const text of [
      'not json',
      '{}',
      JSON.stringify({ format: 'fouadi-backup', version: 2, events: [] }),
      JSON.stringify({ format: 'fouadi-backup', version: 1, events: [{ type: 'later.kind' }] }),
    ]) {
      expect(() => parseBackup(text)).toThrow(StorageError);
    }
    const tampered = createBackup(
      [{ ...review({ day: 0, range: FATIHAH }), mistakes: [{ surah: 1, count: -1 }] }],
      '2026-01-05T10:00:00.000Z',
    );
    expect(() => parseBackup(JSON.stringify(tampered))).toThrow(StorageError);
  });

  it('refuses a file too large to be a backup before reading it', () => {
    expect(() => checkBackupSize(BACKUP_MAX_BYTES)).not.toThrow();
    expect(() => checkBackupSize(BACKUP_MAX_BYTES + 1)).toThrow(StorageError);
  });
});
