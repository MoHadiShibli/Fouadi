// The learner's choice while they make it, shared by the screen and the sheet
// that sets part of a surah. Nothing is written to history until they confirm.

import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { juzSpan } from '@/quran/divisions';
import { surahSpan, type Span } from '@/quran/ranges';

import { clearSurah, setSurahRange, startFrom, toggleSpan, type Mask } from './selection';

interface DeclareState {
  readonly mask: Mask;
  /** Starts a choice from what history already holds. */
  start(memorized: ArrayLike<number>): void;
  toggleSurah(surahId: number): void;
  toggleJuz(juz: number): void;
  setRange(surahId: number, range: Span): void;
  clearSurah(surahId: number): void;
}

export const declareStore = createStore<DeclareState>()((set) => ({
  mask: new Uint8Array(0),
  start: (memorized) => set({ mask: startFrom(memorized) }),
  toggleSurah: (surahId) => set((state) => ({ mask: toggleSpan(state.mask, surahSpan(surahId)) })),
  toggleJuz: (juz) => set((state) => ({ mask: toggleSpan(state.mask, juzSpan(juz)) })),
  setRange: (surahId, range) =>
    set((state) => ({ mask: setSurahRange(state.mask, surahId, range) })),
  clearSurah: (surahId) => set((state) => ({ mask: clearSurah(state.mask, surahId) })),
}));

export function useDeclared(): Mask {
  return useStore(declareStore, (state) => state.mask);
}
