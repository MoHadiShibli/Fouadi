// Settings → Downloads → «التلاوات», and where a first recitation leads (recitations are downloaded
// only). The main reciters come first (content/reciters), then the rest of Itqan's recitations in
// Hafs from ʿAsim, named in the app's language. A tap chooses the reciter; ▶ plays a sample of the
// voice first. What each has on the device shows under its name; the download button opens the
// reciter's own page, with its surahs, their sizes, downloading ahead and removing. A surah not
// downloaded ahead downloads when it is first played (state/recitation).

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { MAIN_RECITERS } from '@/content/reciters';
import { sourceKey, type Recitation, type ReciterSource } from '@/features/recitation/catalogue';
import { appLanguage, formatAppNumber } from '@/i18n';
import { chooseReciter, playSample, useRecitation } from '@/state/recitation';
import { fetchRecitations, recitationBytes } from '@/storage/recitationsDevice';
import { Reveal } from '@/ui/Blocks';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

const ALL_SURAHS = 114;
/** Itqan's recitations already among the main reciters. */
const MAIN_ITQAN = new Set(
  MAIN_RECITERS.flatMap(({ source }) => (source.kind === 'itqan' ? [source.id] : [])),
);

export function RecitersScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  const chosen = useRecitation((state) => state.reciter);
  const installed = useRecitation((state) => state.installed);
  const [list, setList] = useState<Recitation[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetchRecitations(language)
      .then((recitations) => live && setList(recitations))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [language]);

  const held = (surahs: number) => t('recitation.held', { count: surahs, total: ALL_SURAHS });

  const row = (name: string, source: ReciterSource, detail?: string) => {
    const key = sourceKey(source);
    const surahs = installed[key]?.length ?? 0;
    return (
      <ListRow
        key={key}
        title={name}
        subtitle={
          surahs > 0
            ? [
                t('recitation.onDevice', { count: surahs }),
                t('tafsirs.megabytes', {
                  size: formatAppNumber(recitationBytes(source) / 1e6, 1),
                }),
              ].join(t('log.listSeparator'))
            : detail
        }
        onPress={() => chooseReciter(name, source)}
        icon={
          <Tap
            accessibilityRole="button"
            accessibilityLabel={`${t('recitation.sample')}، ${name}`}
            hitSlop={8}
            onPress={() => void playSample(source)}
            style={styles.button}
          >
            <Icon name="play" color={colors.brass} size={14} />
          </Tap>
        }
        end={
          <View style={styles.end}>
            {chosen?.key === key && <Icon name="check" color={colors.brass} size={22} />}
            <Tap
              accessibilityRole="button"
              accessibilityLabel={t('recitation.openReciter', { name })}
              hitSlop={8}
              onPress={() => router.push({ pathname: '/settings/reciter', params: { key, name } })}
              style={styles.button}
            >
              <Icon name="download" color={surahs > 0 ? colors.brass : colors.ink3} size={20} />
            </Tap>
          </View>
        }
      />
    );
  };

  return (
    <Screen header={<Header title={t('recitation.reciters')} backLabel={t('history.back')} />}>
      <Reveal index={0}>
        {/* One list; Itqan's join it once its catalogue has come. */}
        <Group note={t('recitation.credit')}>
          {MAIN_RECITERS.map(({ name, source }) => row(name[language], source))}
          {(list ?? [])
            .filter((recitation) => !MAIN_ITQAN.has(recitation.id))
            .map((recitation) =>
              row(
                recitation.reciter,
                { kind: 'itqan', id: recitation.id },
                recitation.surahs < ALL_SURAHS ? held(recitation.surahs) : recitation.publisher,
              ),
            )}
        </Group>
        {list === null && !failed && (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.brass} />
          </View>
        )}
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: space.lg, alignItems: 'center' },
  end: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  button: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
