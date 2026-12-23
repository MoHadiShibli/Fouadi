// The sheet a tapped encouragement notification opens: the entry whole, as the Home
// card shows it but never folded, since the notification may have carried only its
// title. An unknown id (an entry since removed) closes the sheet.

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ENCOURAGEMENT } from '@/content/encouragement';
import { SheetLines } from '@/ui/Ornament';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';
import { useEdgeFade } from '@/ui/EdgeFade';
import { SheetGrabber, useSheetMaxHeight } from '@/ui/SheetFrame';

import { EncouragementEntryCard } from './EncouragementCard';

export function EncouragementSheet() {
  const { colors } = useTheme();
  const edge = useEdgeFade(colors.surface);
  const insets = useSafeAreaInsets();
  const sheetMaxHeight = useSheetMaxHeight();
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = ENCOURAGEMENT.find((candidate) => candidate.id === id);

  useEffect(() => {
    if (!entry && router.canGoBack()) router.back();
  }, [entry]);

  if (!entry) return null;
  return (
    <View>
      <ScrollView
        onScroll={edge.onScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        style={{ maxHeight: sheetMaxHeight }}
        contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}
      >
        <SheetLines />
        <SheetGrabber />
        <View style={styles.padded}>
          <EncouragementEntryCard entry={entry} whole />
        </View>
      </ScrollView>
      {edge.fade}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: space.sm, gap: space.lg },
  padded: { paddingHorizontal: layout.gutter },
});
