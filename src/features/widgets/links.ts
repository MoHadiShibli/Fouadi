// Where a home-screen widget's taps go: links the app opens (fouadi:///…), read by its routes.

import { encodePassages } from '@/features/logging/passages';
import type { Span } from '@/quran/ranges';
import { SURAH_COUNT } from '@/quran/reference';

/** Home. */
export const HOME_URI = 'fouadi:///';
// The heart widget's taps open the Heart tab, the heart whole, with the surah's panel over it when
// a surah was tapped. The tab reads them (heartLinkOf): a link to the panel's own route would put
// Home under it when the app starts from the link.

/** The Heart tab, from the heart widget. */
export const HEART_URI = 'fouadi:///heart?widget=1';

/** The Heart tab with a surah's panel open over the heart, from the heart widget. */
export const surahUri = (surahId: number) => `fouadi:///heart?widget=1&surah=${surahId}`;

/**
 * The app path a link of the app's own opens (`fouadi:///heart?widget=1` → `/heart?widget=1`), or
 * null for Home or another app's link: for when the app must follow a link itself (WidgetsSync).
 */
export function appPathOf(url: string): string | null {
  // A path never starts with a second slash: `//host` would read as another host.
  const match = /^fouadi:\/\/\/([^/].*)$/.exec(url);
  return match ? `/${match[1]}` : null;
}

/**
 * What the heart widget's link asks of the Heart tab, from the tab's parameters: nothing when it
 * was opened otherwise; else the surah tapped, if it is one.
 */
export function heartLinkOf(params: {
  readonly widget?: string;
  readonly surah?: string;
}): { readonly surahId: number | null } | null {
  if (params.widget === undefined) return null;
  const surahId = Number(params.surah);
  return {
    surahId:
      params.surah && Number.isInteger(surahId) && surahId >= 1 && surahId <= SURAH_COUNT
        ? surahId
        : null,
  };
}

/** The log, opened with these passages ready, as openLog does (features/logging/openLog). */
export function logUri(passages: readonly Span[]): string {
  return passages.length > 0
    ? `fouadi:///log?passages=${encodeURIComponent(encodePassages(passages))}`
    : 'fouadi:///log';
}
