// Runtime truth is the persisted event log; all memory state is derived by replay.
import { createStore } from 'zustand/vanilla';

import type { AppEvent, FutureEvent } from '@/engine/events';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay, type Replay } from '@/engine/replay';
import type { EventStore } from '@/storage/eventStore';

export type LoadStatus = 'loading' | 'ready' | 'error';
export type EventBatch =
  readonly AppEvent[] | ((history: Replay, events: readonly AppEvent[]) => readonly AppEvent[]);

export interface AppState {
  readonly status: LoadStatus;
  readonly error: unknown;
  readonly events: readonly AppEvent[];
  /** Events a newer build wrote: kept for backup, never replayed. */
  readonly future: readonly FutureEvent[];
  readonly replay: Replay;
  /** Opens storage and loads history. Safe to retry after an error. */
  load(): Promise<void>;
  /**
   * Persists atomically, then updates derived state. Requires loaded history.
   * A builder runs inside the write queue so predictions include preceding saves.
   * `future` carries what a restored backup holds from a newer build.
   */
  append(events: EventBatch, future?: readonly FutureEvent[]): Promise<void>;
}

export function createAppStore(openStore: () => Promise<EventStore>) {
  let storePromise: Promise<EventStore> | null = null;
  let loading: Promise<void> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(work: () => Promise<T>): Promise<T> => {
    const result = queue.then(work);
    queue = result.catch(() => undefined);
    return result;
  };
  const eventStore = () => {
    storePromise ??= openStore().catch((error: unknown) => {
      storePromise = null;
      throw error;
    });
    return storePromise;
  };

  return createStore<AppState>()((set, get) => ({
    status: 'loading',
    error: null,
    events: [],
    future: [],
    replay: replay([], DEFAULT_MODEL),

    load() {
      loading ??= serial(async () => {
        set({ status: 'loading', error: null });
        try {
          const { events, future } = await (await eventStore()).load();
          set({ status: 'ready', events, future, replay: replay(events, DEFAULT_MODEL) });
        } catch (error) {
          set({ status: 'error', error });
        }
      }).finally(() => {
        loading = null;
      });
      return loading;
    },

    append(newEvents, future = []) {
      return serial(async () => {
        if (get().status !== 'ready') throw new Error('History must load before saving');
        const batch =
          typeof newEvents === 'function' ? newEvents(get().replay, get().events) : newEvents;
        // Check target-dependent edits before any immutable event reaches disk.
        const derived = replay([...get().events, ...batch], DEFAULT_MODEL);
        const added = await (await eventStore()).append([...batch, ...future]);
        if (added.future.length > 0) set({ future: [...get().future, ...added.future] });
        if (added.events.length === 0) return;
        set({ events: [...get().events, ...added.events], replay: derived });
      });
    },
  }));
}
