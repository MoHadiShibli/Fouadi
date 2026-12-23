// Choosing some of a surah's ayat: opened by pressing and holding a surah on the declare heart. Two
// ayah wheels, "from" and "to"; the
// range is set when the learner says so, and only then. Held ayat of the surah
// that fall outside it are let go, so the surah ends up exactly as shown.

import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { appLanguage } from '@/i18n';
import { surahName } from '@/quran/names';
import { ayahOfOrdinal, getSurah, SURAH_COUNT } from '@/quran/reference';
import { SheetLines } from '@/ui/Ornament';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';
import { numberLabels, Wheel } from '@/ui/Wheel';
import { SheetGrabber } from '@/ui/SheetFrame';

import { declareStore, useDeclared } from './declareStore';
import { heldHull } from './selection';

export function AyahRangeSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mask = useDeclared();
  const surahId = Number(id);
  const valid = Number.isInteger(surahId) && surahId >= 1 && surahId <= SURAH_COUNT;
  // The sheet only opens from the declare screen, which has made the choice.
  if (!valid || mask.length === 0) return null;
  return <RangeEditor surahId={surahId} />;
}

function RangeEditor({ surahId }: { surahId: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const language = appLanguage();
  const mask = useDeclared();
  const surah = getSurah(surahId);

  /** What is held now, if anything: the sheet opens on it. Otherwise the first ayah. */
  const hull = useMemo(() => heldHull(mask, surahId), [mask, surahId]);
  const [range, setRange] = useState(() =>
    hull === null
      ? { from: 1, to: 1 }
      : { from: ayahOfOrdinal(hull.from), to: ayahOfOrdinal(hull.to) },
  );
  const labels = useMemo(() => numberLabels(surah.ayahCount), [surah.ayahCount]);
  const count = range.to - range.from + 1;

  const set = () => {
    declareStore.getState().setRange(surahId, {
      from: surah.firstOrdinal + range.from - 1,
      to: surah.firstOrdinal + range.to - 1,
    });
    router.back();
  };
  const clear = () => {
    declareStore.getState().clearSurah(surahId);
    router.back();
  };

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
      <SheetLines />
      <SheetGrabber />

      <View style={styles.header}>
        <Text variant="sheetTitle">
          {t('declare.rangeTitle', { surah: surahName(surahId, language) })}
        </Text>
        {/* The count changes as the wheels turn, so it fills the row's width. */}
        <Text variant="caption" tone="ink3" style={styles.count}>
          {t('units.ayat', { count })}
        </Text>
      </View>

      <View style={styles.headings}>
        <Text variant="caption" tone="ink3" style={styles.heading}>
          {t('declare.from')}
        </Text>
        <Text variant="caption" tone="ink3" style={styles.heading}>
          {t('declare.to')}
        </Text>
      </View>
      <View style={styles.wheels}>
        <View style={styles.wheel}>
          <Wheel
            labels={labels}
            value={range.from}
            onChange={(from) => setRange((current) => ({ from, to: Math.max(current.to, from) }))}
            accessibilityLabel={t('declare.from')}
          />
        </View>
        <View style={styles.wheel}>
          <Wheel
            labels={labels}
            value={range.to}
            onChange={(to) => setRange((current) => ({ from: Math.min(current.from, to), to }))}
            accessibilityLabel={t('declare.to')}
          />
        </View>
      </View>

      <View style={styles.shortcuts}>
        <Pressable
          accessibilityRole="button"
          hitSlop={{ top: 6, bottom: 6 }}
          onPress={() => setRange({ from: 1, to: surah.ayahCount })}
          style={({ pressed }) => [
            styles.chip,
            { borderColor: `${colors.ink3}55` },
            pressed && styles.pressed,
          ]}
        >
          <Text variant="caption" tone="ink2">
            {t('declare.whole')}
          </Text>
        </Pressable>
      </View>

      <Button label={t('declare.set')} onPress={set} style={styles.action} />
      {hull !== null && (
        <Button variant="quiet" label={t('declare.clear')} onPress={clear} style={styles.quiet} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: space.sm, paddingHorizontal: space.xl, gap: space.sm },
  header: { paddingTop: space.md, paddingBottom: space.sm },
  count: { textAlign: 'left' },
  headings: { flexDirection: 'row', gap: space.sm },
  heading: { flex: 1, textAlign: 'center' },
  wheels: { flexDirection: 'row', gap: space.sm },
  wheel: { flex: 1 },
  shortcuts: { flexDirection: 'row', paddingTop: space.xs },
  chip: {
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: space.md,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  action: { marginTop: space.sm },
  quiet: { alignSelf: 'center' },
});
