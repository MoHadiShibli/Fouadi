// The Qur'an content database, opened once and shared by every screen that reads it.

import { useEffect, useState } from 'react';

import type { ContentStore } from '@/storage/content/contentStore';
import { openDeviceContent } from '@/storage/contentDevice';

let opening: Promise<ContentStore> | null = null;

/** Opens the database on first use. A failed open is tried again on the next call. */
export function openContent(): Promise<ContentStore> {
  opening ??= openDeviceContent().catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

export type ContentState =
  | { readonly status: 'opening' }
  | { readonly status: 'ready'; readonly store: ContentStore }
  | { readonly status: 'failed' };

export function useContent(): ContentState {
  const [state, setState] = useState<ContentState>({ status: 'opening' });
  useEffect(() => {
    let live = true;
    openContent().then(
      (store) => {
        if (live) setState({ status: 'ready', store });
      },
      () => {
        if (live) setState({ status: 'failed' });
      },
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}
