// «مقاطع عليك مراجعتها» (docs/decisions.md#structure, §7): one page, two views: the passages waiting
// beyond today's review, most urgent first, and memorization from before the app not yet
// reviewed. Each view says how much it holds; a tap opens the log sheet on that passage.

import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';

import { openLog } from '@/features/logging/openLog';
import { useEdgeFade } from '@/ui/EdgeFade';
import { Header } from '@/ui/Header';
import { Segmented } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, radius, space } from '@/ui/tokens';

import { ReviewRow } from './ReviewRow';
import { useReviews } from './useReviews';

export const DUE_VIEWS = ['alsoDue', 'unassessed'] as const;
export type DueView = (typeof DUE_VIEWS)[number];

export function DueScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { view: asked } = useLocalSearchParams<{ view?: string }>();
  const { view } = useReviews();
  const [shown, setShown] = useState<DueView>(asked === 'unassessed' ? 'unassessed' : 'alsoDue');
  const items = view[shown];
  const edge = useEdgeFade(colors.surface, radius.card);

  return (
    <View style={[styles.screen, { backgroundColor: colors.ground }]}>
      <Header title={t('reviews.dueTitle')} backLabel={t('history.back')} />
      <View style={styles.views}>
        <Segmented<DueView>
          value={shown}
          onChange={setShown}
          options={DUE_VIEWS.map((key) => ({ key, label: t(`reviews.${key}`) }))}
        />
        <Text variant="caption" tone="ink3">
          {t('units.passages', { count: items.length })}
        </Text>
      </View>
      <View
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
      >
        <FlatList
          key={shown}
          onScroll={edge.onScroll}
          scrollEventThrottle={16}
          data={items}
          keyExtractor={(candidate) => `${candidate.span.from}-${candidate.span.to}`}
          renderItem={({ item }) => (
            <ReviewRow candidate={item} onPress={() => openLog([item.span])} />
          )}
          initialNumToRender={14}
          ItemSeparatorComponent={() => (
            <View style={[styles.divider, { backgroundColor: colors.hairline }]} />
          )}
          contentContainerStyle={{ paddingBottom: space.sm }}
        />
        {edge.fade}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  views: { paddingHorizontal: layout.gutter, paddingBottom: space.md, gap: space.sm },
  card: {
    flexShrink: 1,
    overflow: 'hidden',
    marginHorizontal: layout.gutter,
    marginBottom: space.xl,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  divider: { height: StyleSheet.hairlineWidth, marginStart: space.lg },
});
