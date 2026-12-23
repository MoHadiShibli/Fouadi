// Where the Mushaf is open, as live state: an ayah rather than a page, so the place
// holds when the learner changes mushaf. The Mushaf reports each page it settles
// on; another screen opens the Mushaf at an ayah, or at a page of one mushaf, by
// asking here.

import { router } from 'expo-router';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { recentAfter } from '@/features/mushaf/place';
import {
  loadMushafPlace,
  loadMushafRecent,
  saveMushafPlace,
  saveMushafRecent,
} from '@/storage/device';

/** How many places the فهرس offers to go back to. */
const RECENT = 5;

/** A page of one mushaf, for a request the ayah alone would not reach exactly. */
export interface PageOf {
  readonly mushaf: number;
  readonly page: number;
}

/** Words a text search found in an ayah, by their place in it (1 first), to light on the page. */
export interface FoundWords {
  readonly ordinal: number;
  readonly positions: readonly number[];
}

interface MushafPlaceState {
  /** The ayah the Mushaf is open at. */
  readonly ordinal: number;
  /** The page asked for with the last request, if one was. */
  readonly page: PageOf | null;
  /** An ayah to light once the Mushaf is there (a search result), if any. */
  readonly lit: number | null;
  /** Words to light once the Mushaf is there (a text search's result), if any. */
  readonly found: FoundWords | null;
  /** Counts the times another screen asked the Mushaf to open somewhere. */
  readonly request: number;
  /** Places left by jumping elsewhere, latest first. */
  readonly recent: readonly number[];
  /** The Mushaf settled on a page: remembers it. */
  read(ordinal: number): void;
  /** Asks the Mushaf to open at an ayah, or at a page of one mushaf, lighting `lit` or `found`. */
  open(ordinal: number, page?: PageOf, lit?: number, found?: FoundWords): void;
  /** Turns the Mushaf to an ayah being recited, leaving the places gone back to as they are. */
  follow(ordinal: number): void;
}

export const mushafPlace = createStore<MushafPlaceState>()((set, get) => ({
  ordinal: loadMushafPlace(),
  page: null,
  lit: null,
  found: null,
  request: 0,
  recent: loadMushafRecent(),
  read(ordinal) {
    if (ordinal === get().ordinal && get().page === null) return;
    saveMushafPlace(ordinal);
    set({ ordinal, page: null });
  },
  open(ordinal, page, lit, found) {
    const recent = recentAfter(get().recent, get().ordinal, ordinal, RECENT);
    saveMushafPlace(ordinal);
    saveMushafRecent(recent);
    set({
      ordinal,
      page: page ?? null,
      lit: lit ?? null,
      found: found ?? null,
      request: get().request + 1,
      recent,
    });
  },
  follow(ordinal) {
    saveMushafPlace(ordinal);
    set({ ordinal, page: null, lit: null, found: null, request: get().request + 1 });
  },
}));

export function useMushafRequest(): number {
  return useStore(mushafPlace, (state) => state.request);
}

export function useMushafOrdinal(): number {
  return useStore(mushafPlace, (state) => state.ordinal);
}

export function useMushafRecent(): readonly number[] {
  return useStore(mushafPlace, (state) => state.recent);
}

/** Opens the Mushaf tab at an ayah. */
export function openMushafAt(ordinal: number): void {
  mushafPlace.getState().open(ordinal);
  router.navigate('/mushaf');
}
