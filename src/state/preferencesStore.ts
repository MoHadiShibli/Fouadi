// The learner's preferences as live state: read from device storage once, saved
// on every change, and applied where they act outside React (the system colour
// scheme and the numeral style). They never change learning history.

import { Appearance } from 'react-native';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { setNumerals } from '@/i18n';
import { loadPreferences, savePreferences } from '@/storage/device';
import { sanitizePreferences, type Preferences, type ThemeChoice } from '@/storage/preferences';

const SCHEMES = { system: 'unspecified', wood: 'dark', stone: 'light' } as const satisfies Record<
  ThemeChoice,
  'unspecified' | 'dark' | 'light'
>;

interface PreferencesState {
  readonly preferences: Preferences;
  /** Merges changes, keeps them valid, saves them and applies them. */
  update(changes: Partial<Preferences>): void;
}

function apply(preferences: Preferences): void {
  setNumerals(preferences.numerals);
  // Wood is the dark look, Stone the light one; 'unspecified' hands the choice back to the system.
  Appearance.setColorScheme(SCHEMES[preferences.theme]);
}

export const preferencesStore = createStore<PreferencesState>()((set, get) => ({
  preferences: loadPreferences(),
  update(changes) {
    const next = sanitizePreferences({ ...get().preferences, ...changes });
    savePreferences(next);
    apply(next);
    set({ preferences: next });
  },
}));

/** Applies the saved preferences; call once, before anything renders. */
export function applyPreferences(): void {
  apply(preferencesStore.getState().preferences);
}

export function usePreferences(): Preferences {
  return useStore(preferencesStore, (state) => state.preferences);
}

export function useUpdatePreferences(): PreferencesState['update'] {
  return useStore(preferencesStore, (state) => state.update);
}
