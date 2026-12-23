// Lite mode (docs/decisions.md#lite): every feature stays, fewer effects. A view reads only this
// flag, so changing any other setting does not redraw it.

import { useStore } from 'zustand';

import { preferencesStore } from '@/state/preferencesStore';

export function useLite(): boolean {
  return useStore(preferencesStore, (state) => state.preferences.lite);
}
