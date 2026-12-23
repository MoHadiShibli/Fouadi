import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { SESSION_INPUT_VERSION, validateEvent, type SessionReviewContent } from '@/engine/events';
import { at, content, edit, review } from '@/engine/fixtures';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { createAppStore } from '@/state/appStore';
import { createSessionReviewEvent } from '@/state/reviewEvent';

import { createBackup, parseBackup } from './backup';
import { openEventStore } from './eventStore';
import { NodeSqliteDatabase } from './nodeSqlite';

const FATIHAH = { start: '1:1', end: '1:7' } as const;
const SESSION_CONTENT: SessionReviewContent = {
  passages: [
    { ...FATIHAH, recitations: 3 },
    { start: '2:1', end: '2:5', recitations: 1 },
  ],
  mistakes: [
    { surah: 1, count: 2 },
    { surah: 2, count: 0 },
  ],
};
const paths: { file: string; directory: string }[] = [];

function databasePath() {
  const directory = mkdtempSync(join(tmpdir(), 'fouadi-session-'));
  const file = join(directory, 'history.db');
  paths.push({ file, directory });
  return file;
}

afterEach(() => {
  for (const { file, directory } of paths.splice(0)) {
    rmSync(file, { force: true });
    rmdirSync(directory);
  }
});

describe('session persistence', () => {
  it('exports and restores mixed-version history with counts and identical derived state', async () => {
    const sourceDatabase = new NodeSqliteDatabase();
    const targetDatabase = new NodeSqliteDatabase();
    try {
      const source = await openEventStore(sourceDatabase);
      const target = await openEventStore(targetDatabase);
      const oldAssessment = review({ id: 'legacy-assessment', day: 0, range: FATIHAH });
      const logged = createSessionReviewEvent(
        {
          id: 'new-session',
          recitedAt: at(3),
          recordedAt: at(3),
          ...SESSION_CONTENT,
        },
        [oldAssessment],
      );
      const changed = edit(logged.id, 4, {
        passages: SESSION_CONTENT.passages.map((passage) => ({
          ...passage,
          recitations: passage.recitations + 1,
        })),
        mistakes: SESSION_CONTENT.mistakes,
      });
      const oldPractice = review({
        id: 'legacy-practice',
        day: 5,
        range: FATIHAH,
        mode: 'practice',
      });
      await source.append([oldAssessment, logged, changed, oldPractice]);
      const { events } = await source.load();
      const exported = JSON.stringify(createBackup(events, at(6)));
      const parsed = parseBackup(exported).events;
      await target.append(parsed);
      expect((await target.append(parseBackup(exported).events)).events).toEqual([]);
      const { events: restored } = await target.load();
      expect(restored).toEqual(events);
      const restoredSession = restored.find((event) => event.id === logged.id);
      expect(restoredSession).toMatchObject({
        inputVersion: SESSION_INPUT_VERSION,
        passages: [
          { ...FATIHAH, recitations: 3 },
          { start: '2:1', end: '2:5', recitations: 1 },
        ],
      });
      expect(restoredSession).not.toHaveProperty('mode');
      expect(replay(restored, DEFAULT_MODEL)).toEqual(replay(events, DEFAULT_MODEL));
      expect(replay(restored, DEFAULT_MODEL).reviews[1]!.recitations).toEqual([4, 2]);
    } finally {
      sourceDatabase.close();
      targetDatabase.close();
    }
  });

  it('restores per-passage counts and session predictions after closing and reopening SQLite', async () => {
    const path = databasePath();
    const first = new NodeSqliteDatabase(path);
    const app = createAppStore(() => openEventStore(first));
    try {
      await app.getState().load();
      await app.getState().append([review({ id: 'older', day: 0, range: FATIHAH })]);
      await app
        .getState()
        .append((_history, events) => [
          createSessionReviewEvent(
            { id: 'persisted-session', recitedAt: at(3), recordedAt: at(3), ...SESSION_CONTENT },
            events,
          ),
        ]);
      const logged = app.getState().events[1]!;
      expect(logged).toMatchObject({
        inputVersion: SESSION_INPUT_VERSION,
        prediction: {
          bySurah: [
            { surah: 1, strength: 47.5 },
            { surah: 2, strength: null },
          ],
        },
      });
    } finally {
      first.close();
    }
    const second = new NodeSqliteDatabase(path);
    try {
      const reopened = createAppStore(() => openEventStore(second));
      await reopened.getState().load();
      expect(reopened.getState().status).toBe('ready');
      expect(reopened.getState().events).toEqual(app.getState().events);
      expect(reopened.getState().replay).toEqual(app.getState().replay);
      expect(reopened.getState().replay.reviews[1]!.recitations).toEqual([3, 1]);
    } finally {
      second.close();
    }
  });

  it('rejects target-incompatible edits before any part of their batch reaches disk', async () => {
    const database = new NodeSqliteDatabase();
    try {
      const persisted = await openEventStore(database);
      const legacy = review({ id: 'legacy-target', day: 0, range: FATIHAH });
      const target = createSessionReviewEvent(
        { id: 'session-target', recitedAt: at(1), recordedAt: at(1), ...SESSION_CONTENT },
        [legacy],
      );
      await persisted.append([legacy, target]);
      let appendCalls = 0;
      const app = createAppStore(async () => ({
        ...persisted,
        append(events) {
          appendCalls += 1;
          return persisted.append(events);
        },
      }));
      await app.getState().load();
      const stateBefore = app.getState();
      const validAddition = createSessionReviewEvent(
        { id: 'valid-addition', recitedAt: at(3), recordedAt: at(3), ...SESSION_CONTENT },
        stateBefore.events,
      );
      const incompatible = [
        edit(target.id, 3, content(FATIHAH, 2)),
        edit(target.id, 3, { mode: 'practice' }),
        edit(legacy.id, 3, SESSION_CONTENT),
      ];
      for (const change of incompatible) {
        expect(validateEvent(change)).toBe(change);
        await expect(app.getState().append([validAddition, change])).rejects.toThrow();
        expect(appendCalls).toBe(0);
        expect(app.getState().events).toBe(stateBefore.events);
        expect(app.getState().replay).toBe(stateBefore.replay);
        expect((await persisted.load()).events).toEqual([legacy, target]);
      }
      await app.getState().append([validAddition]);
      expect(appendCalls).toBe(1);
      expect((await persisted.load()).events).toEqual([legacy, target, validAddition]);
    } finally {
      database.close();
    }
  });
});
