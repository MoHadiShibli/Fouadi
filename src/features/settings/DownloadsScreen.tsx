// Settings → «التنزيلات»: everything the app can download, each kind a row to its own page with how
// much of it is on this device; then the Mushaf's prints downloaded beside the 1441 (which ships in
// the app), each with its size and a way to remove it. The recitations show how much room they take
// together.

import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { formatAppNumber } from '@/i18n';
import { mushafBySlug, PRINTS } from '@/quran/mushaf/mushafs';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { removePrint, useInstalledPrints } from '@/state/prints';
import { useRecitation } from '@/state/recitation';
import { useInstalledTafsirs } from '@/state/tafsirs';
import { useInstalled } from '@/state/translations';
import { PRINT_MEGABYTES, type DownloadedPrint } from '@/storage/printsDevice';
import { allRecitationsBytes } from '@/storage/recitationsDevice';
import { Reveal } from '@/ui/Blocks';
import { Header } from '@/ui/Header';
import { Group, ListRow } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { printName } from '@/features/mushaf/printName';

export function DownloadsScreen() {
  const { t } = useTranslation();
  const translations = useInstalled().length;
  const tafsirs = useInstalledTafsirs().length;
  const prints = useInstalledPrints();
  // Reciters with any surah on the device, and the room they take together.
  const installed = useRecitation((state) => state.installed);
  const held = Object.keys(installed).filter((key) => (installed[key]?.length ?? 0) > 0);
  // Measured natively at each render, so it follows what is installed.
  const recitationsBytes = allRecitationsBytes();
  const { mushaf: chosen } = usePreferences();
  const update = useUpdatePreferences();
  const count = (n: number) => (n === 0 ? t('downloads.none') : formatAppNumber(n));
  const confirmRemove = (print: DownloadedPrint, title: string) =>
    Alert.alert(t('translations.removeTitle', { title }), undefined, [
      { text: t('translations.cancel'), style: 'cancel' },
      {
        text: t('translations.remove'),
        style: 'destructive',
        onPress: () => {
          // The print being read goes back to the one in the app, rather than downloading again.
          if (mushafBySlug(chosen).font === print) update({ mushaf: 'madinah-1441' });
          removePrint(print);
        },
      },
    ]);
  return (
    <Screen header={<Header title={t('downloads.title')} backLabel={t('history.back')} />}>
      <Reveal index={0}>
        <Group>
          <ListRow
            title={t('settings.translations')}
            value={count(translations)}
            chevron
            onPress={() => router.push('/settings/translations')}
          />
          <ListRow
            title={t('tafsirs.title')}
            value={count(tafsirs)}
            chevron
            onPress={() => router.push('/settings/tafsirs')}
          />
          <ListRow
            title={t('downloads.prints')}
            value={count(prints.length)}
            chevron
            onPress={() => router.push('/settings/mushaf')}
          />
          <ListRow
            title={t('downloads.recitations')}
            subtitle={
              recitationsBytes > 0
                ? t('tafsirs.megabytes', { size: formatAppNumber(recitationsBytes / 1e6) })
                : undefined
            }
            value={count(held.length)}
            chevron
            onPress={() => router.push('/settings/recitations')}
          />
        </Group>
      </Reveal>
      {prints.length > 0 && (
        <Reveal index={1}>
          <Group label={t('downloads.prints')}>
            {PRINTS.filter((print) => (prints as readonly string[]).includes(print.font)).map(
              (print) => {
                const title = printName(print.slug);
                return (
                  <ListRow
                    key={print.slug}
                    title={title}
                    subtitle={t('tafsirs.megabytes', {
                      size: formatAppNumber(PRINT_MEGABYTES[print.font as DownloadedPrint]),
                    })}
                    end={
                      <Tap
                        accessibilityRole="button"
                        hitSlop={8}
                        onPress={() => confirmRemove(print.font as DownloadedPrint, title)}
                      >
                        <Text variant="label" tone="ink3">
                          {t('translations.remove')}
                        </Text>
                      </Tap>
                    }
                  />
                );
              },
            )}
          </Group>
        </Reveal>
      )}
    </Screen>
  );
}
