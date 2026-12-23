// The tafsirs downloaded from Itqan's asset library, as live state: what is on the device, what is
// coming and how far it has come (state/translations.ts does the same for translations).

import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import type { TafsirDownload } from '@/content/tafsirs';
import {
  deleteTafsir,
  downloadTafsir,
  loadInstalledTafsirs,
  type InstalledTafsir,
} from '@/storage/tafsirsDevice';

interface TafsirsState {
  readonly installed: readonly InstalledTafsir[];
  /** Keys being downloaded right now. */
  readonly busy: readonly string[];
  /** How far each download has come, 0 to 1. */
  readonly shares: Readonly<Record<string, number>>;
}

const tafsirs = createStore<TafsirsState>()(() => ({
  installed: loadInstalledTafsirs(),
  busy: [],
  shares: {},
}));

export function useInstalledTafsirs(): readonly InstalledTafsir[] {
  return useStore(tafsirs, (state) => state.installed);
}

export function useTafsirsBusy(): readonly string[] {
  return useStore(tafsirs, (state) => state.busy);
}

/** How far a download has come, or null before it has started to arrive. */
export function useTafsirShare(key: string): number | null {
  return useStore(tafsirs, (state) => state.shares[key] ?? null);
}

/** A downloaded tafsir's record, for its direction. */
export function installedTafsirOf(key: string): InstalledTafsir | null {
  return tafsirs.getState().installed.find((item) => item.key === key) ?? null;
}

export async function downloadOne(entry: TafsirDownload): Promise<void> {
  tafsirs.setState((state) => ({ busy: [...state.busy, entry.key] }));
  try {
    const installed = await downloadTafsir(entry, (share) =>
      tafsirs.setState((state) => ({ shares: { ...state.shares, [entry.key]: share } })),
    );
    tafsirs.setState({ installed });
  } finally {
    tafsirs.setState((state) => {
      const { [entry.key]: _done, ...shares } = state.shares;
      return { busy: state.busy.filter((key) => key !== entry.key), shares };
    });
  }
}

export async function removeOne(key: string): Promise<void> {
  const installed = await deleteTafsir(key);
  tafsirs.setState({ installed });
}
