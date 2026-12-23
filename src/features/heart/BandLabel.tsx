import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/ui/Text';
import { space } from '@/ui/tokens';

import type { RegionVisual } from './materials';
import { MaterialSwatch } from './MaterialSwatch';

/** A strength band as a word with its heart material, as in the design's review rows. */
export function BandLabel({ visual }: { visual: RegionVisual }) {
  const { t } = useTranslation();
  return (
    <View style={styles.label}>
      <MaterialSwatch visual={visual} width={12} height={12} />
      <Text variant="caption" tone="ink2">
        {t(`bands.${visual}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
