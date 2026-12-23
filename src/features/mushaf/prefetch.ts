// The Mushaf made ready in the background once the app has settled: its screen is built hidden,
// with the content database, its 604 page slots and the open page drawn at its real size, so
// opening the tab shows the page at once (it was blank for about 0.4 s, and its slots alone took
// 0.2 s to build). Hidden, it records no reading: reading is noted only while the Mushaf is the
// screen in front. Not while a chosen print still has to download: that waits for the Mushaf's own
// first opening, as ever.

import { router } from 'expo-router';
import { useEffect } from 'react';

import { usePreferences } from '@/state/preferencesStore';
import { useDrawnMushaf } from '@/state/prints';

/** How long after the tabs appear the Mushaf is built: past Home's own first moments. */
const SETTLED_MS = 2500;

export function useMushafPrefetch(enabled: boolean): void {
  const { mushaf: slug } = usePreferences();
  const { missing } = useDrawnMushaf(slug);
  const ready = enabled && missing === null;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => router.prefetch('/mushaf'), SETTLED_MS);
    return () => clearTimeout(timer);
  }, [ready]);
}
