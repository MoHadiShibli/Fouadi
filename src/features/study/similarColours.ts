// الحفظ الميسر colours runs of a similar ayah by name (CSS colour names): black for
// what is plain, the rest for what is alike or differs. Each named colour gets a
// shade that reads on the app's paper and on its walnut. Pure.

import type { Scheme } from '@/ui/tokens';

const SHADES: Readonly<Record<string, readonly [light: string, dark: string]>> = {
  red: ['#C0392B', '#F08070'],
  salmon: ['#D2694F', '#F2A08A'],
  darkorange: ['#C46A12', '#F0A55A'],
  gold: ['#A07800', '#E6C25A'],
  mediumblue: ['#2F55C8', '#8FAEF5'],
  seagreen: ['#2E7D55', '#74C99A'],
  lightgreen: ['#3F8F4A', '#93D69C'],
  deeppink: ['#C2185B', '#F48FB1'],
};

/**
 * The colour to set a run in. `ink` and `muted` are the theme's text colours, for
 * black and dimgray; a name the source may add later is set in ink.
 */
export function similarColour(name: string, scheme: Scheme, ink: string, muted: string): string {
  if (name === 'dimgray' || name === 'gray' || name === 'grey') return muted;
  const shades = SHADES[name];
  if (!shades) return ink;
  return scheme === 'dark' ? shades[1] : shades[0];
}
