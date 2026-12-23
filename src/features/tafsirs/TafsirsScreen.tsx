// Settings → «التفاسير»: those written under the ayat, ticked and in the order chosen, moved with
// arrows; those downloaded, with their updates and removal; and those to download from Itqan's
// library, the Arabic ones by name and al-Mukhtasar's other languages folded together, each with
// its size and a ring filling while it comes. Each download is credited with its publisher, version
// and licence.

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import {
  TAFSIR_DOWNLOADS,
  TAFSIR_LANGUAGES,
  tafsirDownloadOf,
  type TafsirDownload,
} from '@/content/tafsirs';
import { BUNDLED_TAFSIRS, TAFSIR_PREFIX, shownTafsirs } from '@/features/study/books';
import { DownloadRing, Order } from '@/features/translations/TranslationsScreen';
import { appLanguage, formatAppNumber } from '@/i18n';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import {
  downloadOne,
  removeOne,
  useInstalledTafsirs,
  useTafsirShare,
  useTafsirsBusy,
} from '@/state/tafsirs';
import { bookOf, useAvailableBooks } from '@/state/translations';
import { fetchTafsirVersions } from '@/storage/tafsirsDevice';
import { Reveal } from '@/ui/Blocks';
import { Checkbox } from '@/ui/Checkbox';
import { haptic } from '@/ui/haptics';
import { Header } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { notice } from '@/ui/notice';
import { Screen } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';

/** Whether `latest` is a later version than `current` within the same major version. */
function isUpdate(latest: string, current: string): boolean {
  const [a, b] = [latest, current].map((version) => version.split('.').map(Number));
  if (!a || !b || a[0] !== b[0]) return false;
  for (let index = 1; index < 3; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
}

export function TafsirsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = appLanguage();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const installed = useInstalledTafsirs();
  const busy = useTafsirsBusy();
  const available = useAvailableBooks();
  const [versions, setVersions] = useState<Map<string, string> | null>(null);
  const [unfolded, setUnfolded] = useState(false);

  // The newest versions, for updates; without a connection the list simply offers none.
  useEffect(() => {
    let live = true;
    fetchTafsirVersions().then(
      (found) => live && setVersions(found),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  const shown = shownTafsirs(preferences.tafsirs, available);
  const toggle = (id: string) => {
    haptic.tick();
    update({
      tafsirs: shown.includes(id) ? shown.filter((item) => item !== id) : [...shown, id],
    });
  };
  const move = (id: string, by: -1 | 1) => {
    const from = shown.indexOf(id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= shown.length) return;
    const next = [...shown];
    [next[from], next[to]] = [next[to]!, next[from]!];
    haptic.tick();
    update({ tafsirs: next });
  };

  // Every tafsir that can show: those ticked in their order, then the rest.
  const downloads = installed.map((item) => `${TAFSIR_PREFIX}${item.key}`);
  const choices = [
    ...shown,
    ...[...BUNDLED_TAFSIRS, ...downloads].filter((id) => !shown.includes(id)),
  ];
  const onDevice = new Set(installed.map((item) => item.key));
  const toDownload = TAFSIR_DOWNLOADS.filter((entry) => !onDevice.has(entry.key));
  const arabic = toDownload.filter((entry) => entry.language === null);
  const others = toDownload.filter((entry) => entry.language !== null);

  const get = (entry: TafsirDownload) => {
    downloadOne(entry).catch(() => notice(t('tafsirs.failed'), t('translations.failedHint')));
  };
  const confirmRemove = (key: string, title: string) =>
    Alert.alert(t('translations.removeTitle', { title }), undefined, [
      { text: t('translations.cancel'), style: 'cancel' },
      {
        text: t('translations.remove'),
        style: 'destructive',
        onPress: () => {
          update({ tafsirs: shown.filter((item) => item !== `${TAFSIR_PREFIX}${key}`) });
          void removeOne(key);
        },
      },
    ]);
  const size = (entry: TafsirDownload) =>
    t('tafsirs.megabytes', { size: formatAppNumber(entry.megabytes) });
  const subtitleOf = (id: string) => {
    if (!id.startsWith(TAFSIR_PREFIX)) return t('translations.bundled');
    return tafsirDownloadOf(id.slice(TAFSIR_PREFIX.length))?.publisher[language];
  };
  const downloadEnd = (entry: TafsirDownload, title: string) =>
    busy.includes(entry.key) ? (
      <Downloading id={entry.key} title={title} />
    ) : (
      <Tap accessibilityRole="button" hitSlop={8} onPress={() => get(entry)}>
        <Text variant="label" tone="brass">
          {t('translations.download')}
        </Text>
      </Tap>
    );

  return (
    <Screen header={<Header title={t('tafsirs.title')} backLabel={t('history.back')} />}>
      <Reveal index={0}>
        <Group label={t('translations.shown')}>
          {choices.map((id) => {
            const title = bookOf(id, t).title;
            const place = shown.indexOf(id);
            return (
              <ListRow
                key={id}
                title={title}
                subtitle={subtitleOf(id)}
                icon={<Checkbox state={place >= 0 ? 'all' : 'none'} />}
                checked={place >= 0}
                end={
                  place >= 0 && shown.length > 1 ? (
                    <Order
                      title={title}
                      first={place === 0}
                      last={place === shown.length - 1}
                      onMove={(by) => move(id, by)}
                    />
                  ) : undefined
                }
                onPress={() => toggle(id)}
              />
            );
          })}
        </Group>
      </Reveal>

      {installed.length > 0 && (
        <Reveal index={1}>
          <Group label={t('translations.downloaded')} style={styles.gap}>
            {installed.map((item) => {
              const entry = tafsirDownloadOf(item.key);
              const title = bookOf(`${TAFSIR_PREFIX}${item.key}`, t).title;
              const latest = entry && versions?.get(`${entry.slug}:${entry.language ?? 'ar'}`);
              const stale = entry && latest !== undefined && isUpdate(latest, item.version);
              return (
                <ListRow
                  key={item.key}
                  title={title}
                  subtitle={t('translations.version', { version: item.version })}
                  end={
                    <View style={styles.ends}>
                      {busy.includes(item.key) ? (
                        <Downloading id={item.key} title={title} />
                      ) : (
                        stale && (
                          <Tap accessibilityRole="button" hitSlop={8} onPress={() => get(entry)}>
                            <Text variant="label" tone="brass">
                              {t('translations.update')}
                            </Text>
                          </Tap>
                        )
                      )}
                      <Tap
                        accessibilityRole="button"
                        hitSlop={8}
                        onPress={() => confirmRemove(item.key, title)}
                      >
                        <Text variant="label" tone="ink3">
                          {t('translations.remove')}
                        </Text>
                      </Tap>
                    </View>
                  }
                />
              );
            })}
          </Group>
        </Reveal>
      )}

      {toDownload.length > 0 && (
        <Reveal index={2}>
          <Group label={t('tafsirs.available')} style={styles.gap}>
            {arabic.map((entry) => (
              <ListRow
                key={entry.key}
                title={entry.name[language]}
                subtitle={[entry.publisher[language], size(entry)].join(t('log.listSeparator'))}
                end={downloadEnd(entry, entry.name[language])}
              />
            ))}
            {others.length > 0 && (
              <ListRow
                title={t('tafsirs.otherLanguages')}
                value={formatAppNumber(others.length)}
                end={<Icon name={unfolded ? 'up' : 'down'} color={colors.ink3} size={20} />}
                accessibilityLabel={t(unfolded ? 'translations.fold' : 'translations.open', {
                  language: t('tafsirs.otherLanguages'),
                })}
                onPress={() => setUnfolded((open) => !open)}
              />
            )}
            {unfolded &&
              others.map((entry) => {
                const tongue = TAFSIR_LANGUAGES[entry.language ?? '']?.[language] ?? '';
                return (
                  <ListRow
                    key={entry.key}
                    title={tongue}
                    subtitle={size(entry)}
                    icon={<View style={styles.indent} />}
                    end={downloadEnd(entry, `${entry.name[language]} (${tongue})`)}
                  />
                );
              })}
          </Group>
        </Reveal>
      )}
      <Text variant="caption" tone="ink3" style={styles.credit}>
        {t('tafsirs.credit')}
      </Text>
    </Screen>
  );
}

function Downloading({ id, title }: { id: string; title: string }) {
  const { t } = useTranslation();
  return (
    <DownloadRing share={useTafsirShare(id)} label={t('translations.downloading', { title })} />
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: space.xl },
  ends: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  indent: { width: space.md },
  credit: { paddingHorizontal: layout.gutter, paddingVertical: space.xl },
});
