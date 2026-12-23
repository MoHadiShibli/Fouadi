// The heart as a table: every surah as a row with how
// much of it is held and how strong it is, searchable and sortable. The heart is
// a shape you recognise; this is the list you can scan, and the accessible way in. The percentage
// is coverage; the word beside it is strength. The search and the order float at the bottom, at the
// thumb, and the list runs from the top.

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Pressable,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { appLanguage } from '@/i18n';
import { openSurah } from '@/features/surah/openSurah';
import { surahName } from '@/quran/names';
import { surahSpan } from '@/quran/ranges';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { SearchField } from '@/ui/SearchField';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

import { CoverageBar } from './CoverageBar';
import { searchSurahRows, sortSurahRows, type SurahRow } from './heartData';
import { SortButton, SortChoices } from './SortControl';

export function SurahList({
  rows,
  onScroll,
}: {
  rows: readonly SurahRow[];
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  // Kept between visits: the mushaf's order until the learner chooses another.
  const sort = usePreferences().surahSort;
  const update = useUpdatePreferences();
  const searching = query.trim() !== '';
  const [ordering, setOrdering] = useState(false);

  // A search narrows the list; the chosen order arranges whatever is left.
  const shown = useMemo(
    () => sortSurahRows(searchSurahRows(rows, query), sort),
    [rows, query, sort],
  );

  const header = searching ? (
    <Text variant="caption" tone="ink3" style={styles.results}>
      {[t('heart.results', { count: shown.length }), t(`heart.sortedBy.${sort}`)].join(
        t('log.listSeparator'),
      )}
    </Text>
  ) : undefined;

  return (
    <View style={styles.view}>
      <FlatList
        onScroll={onScroll}
        scrollEventThrottle={16}
        data={shown}
        keyExtractor={(row) => String(row.surahId)}
        renderItem={({ item }) => <Row row={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <>
            <Text variant="body" tone="ink3" style={styles.empty}>
              {t('heart.noResults')}
            </Text>
            <Text variant="caption" tone="ink3" style={styles.hint}>
              {t('heart.searchHint')}
            </Text>
          </>
        }
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        contentContainerStyle={styles.list}
      />
      {/* A tap anywhere else puts the orders away. */}
      {ordering && (
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={() => setOrdering(false)}
        />
      )}
      <View style={styles.dock} pointerEvents="box-none">
        {ordering && (
          <SortChoices
            value={sort}
            onChange={(surahSort) => {
              update({ surahSort });
              setOrdering(false);
            }}
          />
        )}
        <View style={[styles.floating, { backgroundColor: colors.surface }]}>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={t('heart.search')}
            clearLabel={t('heart.clearSearch')}
            end={
              <SortButton value={sort} open={ordering} onPress={() => setOrdering((was) => !was)} />
            }
          />
        </View>
      </View>
    </View>
  );
}

function Row({ row }: { row: SurahRow }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const name = surahName(row.surahId, appLanguage());
  const ayat = t('units.ayat', { count: row.ayahs });
  const band = t(`bands.${row.visual}`);
  const percent = t('heart.percent', { value: Math.round(row.coverage * 100) });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('heart.rowLabel', { name, ayat, band, percent })}
      onPress={() => openSurah(row.surahId)}
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.hairline },
        pressed && { backgroundColor: colors.control },
      ]}
    >
      <View style={styles.line}>
        <Text variant="surah">{name}</Text>
        <Text variant="caption" tone="ink3">
          {ayat}
        </Text>
        {/* It changes with history, so it fills its share rather than shrink-wrap. */}
        <Text variant="caption" tone="ink2" style={styles.band}>
          {band}
        </Text>
      </View>
      {/* The percent belongs to the bar: it sits at the bar's end, not beside the band's word. */}
      <View style={styles.barLine}>
        <View style={styles.bar}>
          <CoverageBar span={surahSpan(row.surahId)} visual={row.visual} />
        </View>
        <Text variant="caption" tone="ink3" style={styles.percent}>
          {percent}
        </Text>
      </View>
    </Pressable>
  );
}

/** Room under the list's last row for the floating search: its height and margins. */
const DOCK_ROOM = 46 + 2 * space.md + space.xl;

const styles = StyleSheet.create({
  view: { flex: 1 },
  list: { paddingBottom: DOCK_ROOM },
  results: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.sm },
  dock: {
    position: 'absolute',
    start: space.lg,
    end: space.lg,
    bottom: space.md,
    gap: space.sm,
  },
  // Lifted off the list beneath it.
  floating: {
    borderRadius: radius.chip,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  row: {
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  band: { flex: 1, textAlign: 'right' },
  barLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bar: { flex: 1 },
  percent: { width: 40, textAlign: 'right' },
  empty: { paddingHorizontal: space.xl, paddingTop: space.xl },
  hint: { paddingHorizontal: space.xl, paddingTop: space.xs },
});
