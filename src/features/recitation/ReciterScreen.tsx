// One reciter's downloads: what of them is on the device and how much room it takes; every surah
// downloaded ahead for listening offline, with its size shown first and a way to stop; or surah by
// surah, downloaded and removed. Choosing a reciter and hearing a sample stay on the list (buttons
// for them here added nothing). Sizes not yet downloaded are judged before downloading
// (storage/recitationsDevice).

import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, FlatList, StyleSheet, View } from 'react-native';

import { MAIN_RECITERS } from '@/content/reciters';
import { sourceKey, sourceOfKey } from '@/features/recitation/catalogue';
import { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import { SURAH_COUNT } from '@/quran/reference';
import {
  cancelDownloading,
  downloadAhead,
  removeRecitation,
  removeSurah,
  useRecitation,
} from '@/state/recitation';
import { estimatedSurahBytes, recitationBytes, surahBytes } from '@/storage/recitationsDevice';
import { EmptyState } from '@/ui/Blocks';
import { Button } from '@/ui/Button';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { FadingList, Screen } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

const SURAHS = Array.from({ length: SURAH_COUNT }, (_, i) => i + 1);

export function ReciterScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  const { key = '', name } = useLocalSearchParams<{ key?: string; name?: string }>();
  const source = sourceOfKey(key);
  const main = MAIN_RECITERS.find((reciter) => sourceKey(reciter.source) === key);
  const title = main ? main.name[language] : (name ?? '');
  const installedList = useRecitation((state) => state.installed[key]);
  const ahead = useRecitation((state) => (state.ahead?.key === key ? state.ahead : null));
  const failure = useRecitation((state) => state.failure);
  const installed = useMemo(() => new Set(installedList ?? []), [installedList]);

  const [estimates, setEstimates] = useState<ReadonlyMap<number, number>>(new Map());
  useEffect(() => {
    if (!source) return;
    let live = true;
    void Promise.all(SURAHS.map((s) => estimatedSurahBytes(source, s))).then((sizes) => {
      if (live) setEstimates(new Map(sizes.map((bytes, i) => [i + 1, bytes])));
    });
    return () => {
      live = false;
    };
    // The source is read from its key, which is what changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const sizes = useMemo(
    () => new Map([...installed].map((s) => [s, source ? surahBytes(source, s) : 0])),
    [installed, source],
  );

  const megabytes = (bytes: number) =>
    t('tafsirs.megabytes', { size: formatAppNumber(bytes / 1e6, bytes < 10e6 ? 1 : 0) });
  if (!source) {
    return (
      <Screen header={<Header title={title} backLabel={t('history.back')} />} fill>
        <EmptyState
          art={<Icon name="download" color={colors.ink3} size={40} />}
          title={t('recitation.catalogueFailed')}
        />
      </Screen>
    );
  }
  // Whole surahs and the single ayat a passage or a sample left, so all of it can be removed.
  const onDevice = recitationBytes(source);
  const missing = SURAHS.filter((s) => !installed.has(s));
  const toDownload = missing.reduce((sum, s) => sum + (estimates.get(s) ?? 0), 0);
  const confirm = (question: string, action: () => void) =>
    Alert.alert(question, undefined, [
      { text: t('translations.cancel'), style: 'cancel' },
      { text: t('translations.remove'), style: 'destructive', onPress: action },
    ]);

  const head = (
    <View style={styles.head}>
      <Text variant="caption" tone="ink3">
        {[
          installed.size > 0
            ? t('recitation.onDevice', { count: installed.size })
            : onDevice > 0
              ? t('recitation.ayatOnDevice')
              : t('recitation.notDownloaded'),
          onDevice > 0 ? megabytes(onDevice) : null,
        ]
          .filter(Boolean)
          .join(t('log.listSeparator'))}
      </Text>
      {ahead ? (
        <View style={styles.progress}>
          <ActivityIndicator color={colors.brass} />
          <Text variant="label" style={styles.flex}>
            {t('recitation.downloadingSurah', {
              surah: surahName(ahead.surah, language),
              done: formatAppNumber(ahead.done + 1),
              total: formatAppNumber(ahead.total),
            })}
          </Text>
          <Tap accessibilityRole="button" hitSlop={10} onPress={cancelDownloading}>
            <Text variant="label" tone="brass">
              {t('recitation.stopDownload')}
            </Text>
          </Tap>
        </View>
      ) : (
        missing.length > 0 && (
          <Button
            label={t('recitation.downloadAll', { size: megabytes(toDownload) })}
            onPress={() => void downloadAhead(source, missing)}
          />
        )
      )}
      {failure && (
        <Text variant="caption" tone="ink2">
          {t(`recitation.failed.${failure}`)}
        </Text>
      )}
      {onDevice > 0 && !ahead && (
        <Button
          variant="quiet"
          label={t('recitation.removeAll')}
          onPress={() =>
            confirm(t('translations.removeTitle', { title }), () => removeRecitation(source))
          }
        />
      )}
    </View>
  );

  return (
    <Screen scroll={false} header={<Header title={title} backLabel={t('history.back')} />}>
      <FadingList>
        {(onScroll) => (
          <FlatList
            onScroll={onScroll}
            scrollEventThrottle={16}
            data={SURAHS}
            keyExtractor={String}
            ListHeaderComponent={head}
            contentContainerStyle={styles.list}
            renderItem={({ item: surah }) => {
              const name = surahName(surah, language);
              const has = installed.has(surah);
              const busy = ahead?.surah === surah;
              const size = has ? (sizes.get(surah) ?? 0) : (estimates.get(surah) ?? 0);
              return (
                <View style={[styles.row, { borderColor: colors.hairline }]}>
                  <View style={styles.flex}>
                    <Text variant="row">{name}</Text>
                    {size > 0 && (
                      <Text variant="caption" tone="ink3">
                        {has
                          ? megabytes(size)
                          : t('recitation.aboutSize', { size: megabytes(size) })}
                      </Text>
                    )}
                  </View>
                  {busy ? (
                    <ActivityIndicator color={colors.brass} />
                  ) : (
                    <Tap
                      accessibilityRole="button"
                      accessibilityLabel={
                        has
                          ? t('recitation.removeSurahTitle', { surah: name })
                          : t('recitation.downloadSurah', { surah: name })
                      }
                      hitSlop={8}
                      disabled={ahead !== null}
                      onPress={() =>
                        has
                          ? confirm(t('recitation.removeSurahTitle', { surah: name }), () =>
                              removeSurah(source, surah),
                            )
                          : void downloadAhead(source, [surah])
                      }
                      style={styles.end}
                    >
                      <Icon
                        name={has ? 'check' : 'download'}
                        color={has ? colors.brass : colors.ink3}
                        size={22}
                      />
                    </Tap>
                  )}
                </View>
              );
            }}
          />
        )}
      </FadingList>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { gap: space.md, paddingHorizontal: layout.gutter, paddingBottom: space.lg },
  progress: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  list: { paddingBottom: space.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: layout.gutter,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  end: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
