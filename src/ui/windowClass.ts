// Which layout a window gets, by its width alone (docs/decisions.md#tablets): a phone's single column under
// 600 dp, a tablet upright from 600, a tablet on its side from 1024.

import { useWindowDimensions } from 'react-native';

export type WindowClass = 'compact' | 'medium' | 'expanded';

export const windowClassOf = (width: number): WindowClass =>
  width < 600 ? 'compact' : width < 1024 ? 'medium' : 'expanded';

export function useWindowClass(): WindowClass {
  return windowClassOf(useWindowDimensions().width);
}
