// The prints downloaded beside the 1441, as live state: which are on the device, which are coming
// and how far (state/tafsirs.ts does the same for tafsirs).

import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { mushafBySlug, type MushafInfo, type MushafSlug } from '@/quran/mushaf/mushafs';
import {
  deletePrint,
  downloadPrint,
  isDownloadedPrint,
  loadInstalledPrints,
  type DownloadedPrint,
} from '@/storage/printsDevice';

/** The print that ships in the app, drawn in place of one not yet downloaded. */
const SHIPPED: MushafSlug = 'madinah-1441';

interface PrintsState {
  readonly installed: readonly DownloadedPrint[];
  /** How far each print being downloaded has come, 0 to 1. */
  readonly shares: Readonly<Partial<Record<DownloadedPrint, number>>>;
}

const prints = createStore<PrintsState>()(() => ({ installed: loadInstalledPrints(), shares: {} }));

export function useInstalledPrints(): readonly DownloadedPrint[] {
  return useStore(prints, (state) => state.installed);
}

/** How far a print's download has come, or null when none is running. */
export function usePrintShare(print: DownloadedPrint): number | null {
  return useStore(prints, (state) => state.shares[print] ?? null);
}

/** Starts a print's download unless it is running; resolves when it ends. */
export async function downloadPrintNow(print: DownloadedPrint): Promise<void> {
  if (prints.getState().shares[print] !== undefined) return;
  prints.setState((state) => ({ shares: { ...state.shares, [print]: 0 } }));
  try {
    const installed = await downloadPrint(print, (share) =>
      prints.setState((state) => ({ shares: { ...state.shares, [print]: share } })),
    );
    prints.setState({ installed });
  } finally {
    prints.setState((state) => {
      const { [print]: _done, ...shares } = state.shares;
      return { shares };
    });
  }
}

export function removePrint(print: DownloadedPrint): void {
  prints.setState({ installed: deletePrint(print) });
}

/**
 * The print to draw for the one chosen: itself once its fonts are on the device, else the 1441
 * print that ships, with the chosen print's fonts named as `missing`.
 */
export function useDrawnMushaf(slug: MushafSlug): {
  mushaf: MushafInfo;
  missing: DownloadedPrint | null;
} {
  const installed = useInstalledPrints();
  const chosen = mushafBySlug(slug);
  const missing =
    isDownloadedPrint(chosen.font) && !installed.includes(chosen.font) ? chosen.font : null;
  return { mushaf: missing ? mushafBySlug(SHIPPED) : chosen, missing };
}
