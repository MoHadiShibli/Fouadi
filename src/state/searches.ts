// Searches made in the فهرس, the latest first, kept on the device. A query is kept when it is
// submitted or one of its results is opened, never as it is typed.

import Storage from 'expo-sqlite/kv-store';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

const KEY = 'fouadi.searches.v1';
/** How many searches are kept. */
export const SEARCHES_KEPT = 10;

/** `list` with `query` first, without repeating it, at most `kept` long. */
export function withSearch(list: readonly string[], query: string, kept = SEARCHES_KEPT): string[] {
  const clean = query.trim().replace(/\s+/g, ' ');
  if (clean === '') return [...list];
  return [clean, ...list.filter((item) => item !== clean)].slice(0, kept);
}

function load(): string[] {
  try {
    const value = JSON.parse(Storage.getItemSync(KEY) ?? '[]') as unknown;
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string').slice(0, SEARCHES_KEPT)
      : [];
  } catch {
    return [];
  }
}

const searches = createStore<{ readonly list: readonly string[] }>()(() => ({ list: load() }));

export function useSearches(): readonly string[] {
  return useStore(searches, (state) => state.list);
}

export function rememberSearch(query: string): void {
  const list = withSearch(searches.getState().list, query);
  Storage.setItemSync(KEY, JSON.stringify(list));
  searches.setState({ list });
}

export function clearSearches(): void {
  Storage.removeItemSync(KEY);
  searches.setState({ list: [] });
}
