import { useStore } from 'zustand';

import { openDeviceEventStore } from '@/storage/device';

import { createAppStore, type AppState } from './appStore';

/** One event log and replay for this app session. Loaded by StorageGate. */
export const appStore = createAppStore(openDeviceEventStore);

export function useAppStore<T>(selector: (state: AppState) => T): T {
  return useStore(appStore, selector);
}
