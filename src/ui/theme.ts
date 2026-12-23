import { useColorScheme } from 'react-native';

import {
  stone,
  stoneOrnament,
  wood,
  woodOrnament,
  type Ornament,
  type Palette,
  type Scheme,
  type ThemeName,
} from './tokens';

export interface Theme {
  readonly name: ThemeName;
  readonly scheme: Scheme;
  readonly colors: Palette;
  readonly ornament: Ornament;
}

/**
 * The look in use: Wood when the app is dark, Stone when it is light. The learner's choice
 * sets the app's colour scheme (state/preferencesStore), so system parts (status bar,
 * keyboard, alerts) match the look. Dark when the system gives no answer.
 */
export function useTheme(): Theme {
  return useColorScheme() === 'light'
    ? { name: 'stone', scheme: 'light', colors: stone, ornament: stoneOrnament }
    : { name: 'wood', scheme: 'dark', colors: wood, ornament: woodOrnament };
}
