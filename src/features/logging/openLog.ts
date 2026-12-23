import { router } from 'expo-router';

import type { Span } from '@/quran/ranges';

import { encodePassages } from './passages';

/** How a sitting the sheet opens with was done, and when, when it is already known. */
export interface LogPrefill {
  readonly method?: 'memory' | 'reading';
  /** When the sitting began (ms). */
  readonly at?: number;
  readonly minutes?: number;
}

/** Opens the log sheet, with these passages ready, or empty to start at the beginning. */
export function openLog(passages: readonly Span[], prefill: LogPrefill = {}): void {
  const params: Record<string, string> = {};
  if (passages.length > 0) params.passages = encodePassages(passages);
  if (prefill.method) params.method = prefill.method;
  if (prefill.at !== undefined) params.at = String(prefill.at);
  if (prefill.minutes !== undefined) params.minutes = String(prefill.minutes);
  if (Object.keys(params).length > 0) {
    router.push({ pathname: '/log', params });
  } else {
    router.push('/log');
  }
}
