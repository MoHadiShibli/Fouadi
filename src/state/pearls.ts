// The surahs whose pearl is valid now (src/engine/pearl.ts), folded from history.
// Whether the pearl shows also needs the surah held whole at 90 or more, which the
// heart's rows decide.

import { useMemo } from 'react';

import { pearlsOf } from '@/engine/pearl';

import { useAppStore } from './deviceStore';

export function usePearlSurahs(now: number): ReadonlySet<number> {
  const events = useAppStore((state) => state.events);
  return useMemo(() => new Set(pearlsOf(events, now).keys()), [events, now]);
}
