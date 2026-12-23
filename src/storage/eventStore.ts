import {
  isFutureEvent,
  validateEvent,
  type AppEvent,
  type EventLog,
  type FutureEvent,
} from '@/engine/events';

import { migrate } from './migrations';
import { StorageError, canonicalJson, type SqlDatabase } from './sql';

export interface EventStore {
  /**
   * Every stored event: validated if this build replays it, kept as it is if a
   * newer build wrote it. Throws StorageError('corrupt') rather than dropping data.
   */
  load(): Promise<EventLog>;
  /**
   * Appends events atomically. Re-appending an identical event is a no-op, so
   * retries and repeated imports are safe; the same id with different content
   * is a conflict and nothing is written. Returns the events actually added.
   */
  append(events: readonly (AppEvent | FutureEvent)[]): Promise<EventLog>;
}

/** Sorts one untrusted event into the log. */
function sort(value: unknown, log: EventLog): AppEvent | FutureEvent {
  if (isFutureEvent(value)) {
    log.future.push(value);
    return value;
  }
  const event = validateEvent(value);
  log.events.push(event);
  return event;
}

export async function openEventStore(database: SqlDatabase): Promise<EventStore> {
  await migrate(database);

  // One operation at a time: a load never observes half of an append.
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(work: () => Promise<T>): Promise<T> => {
    const result = queue.then(work);
    queue = result.catch(() => undefined);
    return result;
  };

  return {
    load: () =>
      serial(async () => {
        const rows = await database.getAllAsync<{ id: string; payload: string }>(
          'SELECT id, payload FROM events ORDER BY rowid',
        );
        const log: EventLog = { events: [], future: [] };
        for (const row of rows) {
          try {
            sort(JSON.parse(row.payload), log);
          } catch (error) {
            throw new StorageError('corrupt', `${row.id}: ${String(error)}`);
          }
        }
        return log;
      }),

    append: (events) =>
      serial(async () => {
        const checked: EventLog = { events: [], future: [] };
        const batch = events.map((entry) => {
          const event = sort(JSON.parse(JSON.stringify(entry)), checked);
          return { event, payload: canonicalJson(event) };
        });
        const seen = new Map<string, string>();
        for (const { event, payload } of batch) {
          const previous = seen.get(event.id);
          if (previous !== undefined && previous !== payload) {
            throw new StorageError('conflict', event.id);
          }
          seen.set(event.id, payload);
        }

        const added = new Set<AppEvent | FutureEvent>();
        await database.withExclusiveTransactionAsync(async (transaction) => {
          for (const { event, payload } of batch) {
            const [existing] = await transaction.getAllAsync<{ payload: string }>(
              'SELECT payload FROM events WHERE id = ?',
              event.id,
            );
            if (existing) {
              if (existing.payload !== payload) throw new StorageError('conflict', event.id);
              continue;
            }
            await transaction.runAsync(
              'INSERT INTO events (id, type, recorded_at, payload) VALUES (?, ?, ?, ?)',
              event.id,
              event.type,
              event.recordedAt,
              payload,
            );
            added.add(event);
          }
        });
        return {
          events: checked.events.filter((event) => added.has(event)),
          future: checked.future.filter((event) => added.has(event)),
        };
      }),
  };
}
