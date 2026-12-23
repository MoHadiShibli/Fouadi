// A tick or a cross, drawn rather than typed so it never falls back to another
// font: the tick in the strong band's green, the cross in the weak band's red.
// Used where a list says what something does and what it does not.

import Svg, { Path } from 'react-native-svg';

import { bands } from './tokens';

export function Mark({ kind, size = 16 }: { kind: 'yes' | 'no'; size?: number }) {
  const yes = kind === 'yes';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={yes ? 'M5 12.5l4.5 4.5L19 7' : 'M6 6l12 12M18 6L6 18'}
        stroke={yes ? bands.strong : bands.weak}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}
