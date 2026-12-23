// A tick box for choosing a division, with a third state for "part of it":
// empty, a dash in a brass outline, or a brass fill with a tick. Only draws;
// the row around it is the button.

import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from './theme';

export type CheckState = 'none' | 'part' | 'all';

export function Checkbox({ state }: { state: CheckState }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.box,
        state === 'none' && { borderColor: `${colors.ink3}99` },
        state === 'part' && { borderColor: colors.brass, backgroundColor: `${colors.brass}1F` },
        state === 'all' && { borderColor: colors.brass, backgroundColor: colors.brass },
      ]}
    >
      {state === 'all' && (
        <Svg width={14} height={14} viewBox="0 0 24 24">
          <Path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke={colors.onBrass}
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      )}
      {state === 'part' && <View style={[styles.dash, { backgroundColor: colors.brass }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dash: { width: 10, height: 2.5, borderRadius: 1.5 },
});
