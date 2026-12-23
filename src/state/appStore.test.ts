import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { ReviewLogged } from '@/engine/events';
import { at, content, later, review } from '@/engine/fixtures';
import { openEventStore } from '@/storage/eventStore';
import { NodeSqliteDatabase } from '@/storage/nodeSqlite';

import { createAppStore } from './appStore';
import { createReviewEvent } from './reviewEvent';

const FATIHAH = { start: '1:1', end: '1:7' } as const;

function deferred() {
  let complete!: () => void;
  const promise = new Promise<void>((resolve) => {
    complete = resolve;
  });
  return { promise, resolve: () => complete() };
}

describe('app store', () => {
  it('loads history and derives state from it', async () => {
    const database = new NodeSqliteDatabase();
    const seed = await openEventStore(database);
    await seed.append([review({ day: 0, range: FATIHAH })]);

    const store = createAppStore(() => openEventStore(database));
    expect(store.getState().status).toBe('loading');
    await store.getState().load();
    expect(store.getState().status).toBe('ready');
    expect(store.getState().replay.reviews).toHaveLength(1);
  });

  it('keeps the events of a newer build out of replay and ready for backup', async () => {
    const database = new NodeSqliteDatabase();
    const seed = await openEventStore(database);
    const newer = later(1);
    await seed.append([review({ day: 0, range: FATIHAH }), newer]);

    const store = createAppStore(() => openEventStore(database));
    await store.getState().load();
    expect(store.getState().status).toBe('ready');
    expect(store.getState().events).toHaveLength(1);
    expect(store.getState().future).toEqual([newer]);

    // A restored backup may bring more of them.
    const another = later(2);
    await store.getState().append([], [newer, another]);
    expect(store.getState().future).toEqual([newer, another]);
    expect((await seed.load()).future).toEqual([newer, another]);
  });

  it('updates derived state after a successful append only', async () => {
    const store = createAppStore(() => openEventStore(new NodeSqliteDatabase()));
    await store.getState().load();
    const event = review({ day: 0, range: FATIHAH });
    await store.getState().append([event]);
    expect(store.getState().replay.memorized[0]).toBe(1);

    const before = store.getState().replay;
    await store.getState().append([event]); // duplicate: nothing changes
    expect(store.getState().replay).toBe(before);

    await expect(
      store.getState().append([{ ...event, mistakes: [{ surah: 1, count: 5 }] }]),
    ).rejects.toThrow();
    expect(store.getState().events).toHaveLength(1);
  });

  it('reports a storage failure and can retry', async () => {
    let attempts = 0;
    const store = createAppStore(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('disk unavailable');
      return openEventStore(new NodeSqliteDatabase());
    });
    await store.getState().load();
    expect(store.getState().status).toBe('error');
    await store.getState().load();
    expect(store.getState().status).toBe('ready');
  });

  it('restores a saved review and identical replay after closing and reopening SQLite', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'fouadi-app-store-'));
    const path = join(directory, 'history.db');
    try {
      const database = new NodeSqliteDatabase(path);
      const store = createAppStore(() => openEventStore(database));
      try {
        await store.getState().load();
        await store.getState().append([review({ day: 0, range: FATIHAH })]);
        const event = createReviewEvent(
          {
            id: 'saved-on-device',
            recordedAt: at(3),
            recitedAt: at(3),
            ...content(FATIHAH, 1),
            mode: 'assessment',
          },
          store.getState().replay,
        );
        await store.getState().append([event]);
        expect(event.prediction!.bySurah[0]!.strength).toBeCloseTo(47.5);
      } finally {
        database.close();
      }

      const reopenedDatabase = new NodeSqliteDatabase(path);
      try {
        const restored = createAppStore(() => openEventStore(reopenedDatabase));
        await restored.getState().load();
        expect(restored.getState().status).toBe('ready');
        expect(restored.getState().events).toEqual(store.getState().events);
        expect(restored.getState().replay).toEqual(store.getState().replay);
      } finally {
        reopenedDatabase.close();
      }
    } finally {
      rmSync(path, { force: true });
      rmdirSync(directory);
    }
  });

  it('preserves history after a failed save and retries the same event exactly once', async () => {
    const database = new NodeSqliteDatabase();
    try {
      const persisted = await openEventStore(database);
      const store = createAppStore(async () => persisted);
      await store.getState().load();
      const existing = review({ day: 0, range: FATIHAH });
      await store.getState().append([existing]);
      const event = createReviewEvent(
        {
          id: 'retry-same-review',
          recordedAt: at(3),
          recitedAt: at(3),
          ...content(FATIHAH),
          mode: 'assessment',
        },
        store.getState().replay,
      );
      const before = store.getState();
      database.failOnInsert = 2;
      await expect(store.getState().append([event])).rejects.toThrow('injected write failure');
      expect(store.getState().events).toBe(before.events);
      expect(store.getState().replay).toBe(before.replay);
      expect(store.getState().status).toBe('ready');
      expect((await persisted.load()).events).toEqual([existing]);

      database.failOnInsert = Infinity;
      await store.getState().append([event]);
      await store.getState().append([event]);
      expect(store.getState().events).toEqual([existing, event]);
      expect(store.getState().replay.reviews).toHaveLength(2);
      expect((await persisted.load()).events).toEqual([existing, event]);
    } finally {
      database.close();
    }
  });

  it('refuses to append while history is uninitialized or failed to load', async () => {
    let opens = 0;
    const store = createAppStore(async () => {
      opens += 1;
      throw new Error('history unavailable');
    });
    const event = review({ day: 0, range: FATIHAH });
    await expect(store.getState().append([event])).rejects.toThrow('History must load');
    expect(opens).toBe(0);

    await store.getState().load();
    expect(store.getState().status).toBe('error');
    await expect(store.getState().append([event])).rejects.toThrow('History must load');
    expect(opens).toBe(1);
    expect(store.getState().events).toEqual([]);
    expect(store.getState().replay.reviews).toEqual([]);
  });

  it('coalesces initial loads and appends only after loaded history is available', async () => {
    const database = new NodeSqliteDatabase();
    try {
      const persisted = await openEventStore(database);
      const existing = review({ day: 0, range: FATIHAH });
      const added = review({ day: 3, range: FATIHAH });
      await persisted.append([existing]);
      const entered = deferred();
      const release = deferred();
      let loads = 0;
      const store = createAppStore(async () => ({
        ...persisted,
        async load() {
          loads += 1;
          entered.resolve();
          await release.promise;
          return persisted.load();
        },
      }));
      const firstLoad = store.getState().load();
      const secondLoad = store.getState().load();
      const save = store.getState().append([added]);
      const thirdLoad = store.getState().load();
      expect(secondLoad).toBe(firstLoad);
      expect(thirdLoad).toBe(firstLoad);
      await entered.promise;
      expect(loads).toBe(1);
      expect(store.getState().status).toBe('loading');

      release.resolve();
      await Promise.all([firstLoad, secondLoad, thirdLoad, save]);
      expect(store.getState().status).toBe('ready');
      expect(store.getState().events).toEqual([existing, added]);
      expect(store.getState().replay.reviews).toHaveLength(2);
      expect((await persisted.load()).events).toEqual([existing, added]);
    } finally {
      database.close();
    }
  });

  it('serializes a refresh between pending saves without losing events', async () => {
    const database = new NodeSqliteDatabase();
    try {
      const persisted = await openEventStore(database);
      const existing = review({ day: 0, range: FATIHAH });
      const first = review({ day: 3, range: FATIHAH });
      const second = review({ day: 6, range: FATIHAH });
      await persisted.append([existing]);
      const entered = deferred();
      const release = deferred();
      let loads = 0;
      const store = createAppStore(async () => ({
        async load() {
          loads += 1;
          return persisted.load();
        },
        async append(events) {
          entered.resolve();
          await release.promise;
          return persisted.append(events);
        },
      }));
      await store.getState().load();
      const firstSave = store.getState().append([first]);
      await entered.promise;
      const refresh = store.getState().load();
      const secondSave = store.getState().append([second]);
      expect(loads).toBe(1);

      release.resolve();
      await Promise.all([firstSave, refresh, secondSave]);
      expect(loads).toBe(2);
      expect(store.getState().status).toBe('ready');
      expect(store.getState().events).toEqual([existing, first, second]);
      expect(store.getState().replay.reviews).toHaveLength(3);
      expect((await persisted.load()).events).toEqual([existing, first, second]);
    } finally {
      database.close();
    }
  });
  it('builds queued assessment predictions after earlier saves and retries the same snapshot', async () => {
    const database = new NodeSqliteDatabase();
    try {
      const persisted = await openEventStore(database);
      const entered = deferred();
      const release = deferred();
      const snapshots: ReviewLogged[] = [];
      const store = createAppStore(async () => ({
        ...persisted,
        async append(events) {
          entered.resolve();
          await release.promise;
          return persisted.append(events);
        },
      }));
      await store.getState().load();
      const firstSave = store.getState().append((history) => {
        const event = createReviewEvent(
          {
            id: 'queued-first',
            recordedAt: at(0),
            recitedAt: at(0),
            ...content(FATIHAH),
            mode: 'assessment',
          },
          history,
        );
        snapshots.push(event);
        return [event];
      });
      await entered.promise;
      const secondSave = store.getState().append((history) => {
        const event = createReviewEvent(
          {
            id: 'queued-second',
            recordedAt: at(3),
            recitedAt: at(3),
            ...content(FATIHAH),
            mode: 'assessment',
          },
          history,
        );
        snapshots.push(event);
        return [event];
      });
      expect(snapshots).toHaveLength(1);

      release.resolve();
      await Promise.all([firstSave, secondSave]);
      expect(snapshots[0]!.prediction!.bySurah[0]!.strength).toBeNull();
      expect(snapshots[1]!.prediction!.bySurah[0]!.strength).toBeCloseTo(47.5);
      await store.getState().append([snapshots[1]!]);
      expect(store.getState().events).toEqual(snapshots);
      expect(store.getState().replay.reviews).toHaveLength(2);
      expect((await persisted.load()).events).toEqual(snapshots);
    } finally {
      database.close();
    }
  });
});
