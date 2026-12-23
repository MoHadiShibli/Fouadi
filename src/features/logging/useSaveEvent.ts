import { uuid } from 'expo';
import { useEffect, useRef, useState } from 'react';

import type { AppEvent } from '@/engine/events';
import { localTimestamp, type Timestamp } from '@/engine/time';
import { appStore } from '@/state/deviceStore';
import { haptic } from '@/ui/haptics';

/** What a new event is stamped with: stable across retries of the same save. */
export interface Stamp {
  readonly id: string;
  readonly recordedAt: Timestamp;
}

/**
 * Saves one event (or a few that belong together) from the sheet they were made
 * in, safely: a second tap is ignored, and a retry of an unchanged save keeps
 * the very same events, so a failed write never leaves two reviews behind.
 */
export function useSaveEvent(onSaved: () => void) {
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(true);
  const attempt = useRef<{ key: string; stamp: Stamp; events: AppEvent[] | null } | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /**
   * `key` names what is being saved: the same key retries the same events. `build`
   * runs once the earlier saves have finished, so it sees all history before it.
   */
  async function save(
    key: string,
    build: (stamp: Stamp, events: readonly AppEvent[]) => AppEvent | readonly AppEvent[],
  ) {
    // A ref blocks a second tap before React has rendered the disabled button.
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setSaveError(false);
    let saved = false;
    try {
      const state = appStore.getState();
      if (state.status !== 'ready') throw new Error('History is unavailable');
      if (attempt.current?.key !== key) {
        attempt.current = {
          key,
          stamp: { id: uuid.v4(), recordedAt: localTimestamp() },
          events: null,
        };
      }
      const pending = attempt.current;
      await state.append((_history, events) => {
        pending.events ??= [build(pending.stamp, events)].flat();
        return pending.events;
      });
      saved = true;
      haptic.success();
      if (mounted.current) onSaved();
    } catch {
      if (mounted.current) setSaveError(true);
    } finally {
      // Stay disabled while the successful sheet dismissal is animating.
      if (!saved) {
        busy.current = false;
        if (mounted.current) setSaving(false);
      }
    }
  }

  return { save, saving, saveError };
}
