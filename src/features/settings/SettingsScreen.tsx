// Settings (docs/decisions.md#screens): the wird and review; the Mushaf (one row to its own page);
// appearance; memorization from before the app; your data; about Fouadi. Each row says its
// current value rather than making you open it; on and off is a switch, a short choice sits
// at the end of its row.

import { reloadAppAsync } from 'expo';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { appLanguage, formatAppNumber } from '@/i18n';
import { setLanguage } from '@/i18n/language';
import { appStore, useAppStore } from '@/state/deviceStore';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { useInstalledPrints } from '@/state/prints';
import { useRecitation } from '@/state/recitation';
import { useInstalledTafsirs } from '@/state/tafsirs';
import { useInstalled } from '@/state/translations';
import { exportBackup, pickBackup } from '@/storage/backupFile';
import type { CalendarPreference, Numerals } from '@/storage/preferences';
import { StorageError } from '@/storage/sql';
import { portionLabel } from '@/features/reviews/labels';
import { Reveal } from '@/ui/Blocks';
import { Button } from '@/ui/Button';
import { haptic } from '@/ui/haptics';
import { Header } from '@/ui/Header';
import { Icon, type IconName } from '@/ui/icons';
import { Group, ListRow } from '@/ui/List';
import { notice } from '@/ui/notice';
import { Screen } from '@/ui/Screen';
import { Segmented } from '@/ui/Segmented';
import { Switch } from '@/ui/Switch';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { layout, space } from '@/ui/tokens';
import { printName } from '@/features/mushaf/printName';

import { feedbackMail, SUPPORT_ADDRESS } from './feedbackMail';

// Isolated left to right: inside Arabic, «1.0.0-beta.1» would read «beta.1-1.0.0».
const VERSION = `\u2066${Constants.expoConfig?.version ?? ''}\u2069`;

export function SettingsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // Every row leads with its own icon.
  const icon = (name: IconName) => <Icon name={name} color={colors.brass} size={22} />;
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const language = appLanguage();
  const newer = useAppStore((state) => state.future.length);
  // Everything downloaded: translations, tafsirs, prints, and reciters with any surah.
  const reciters = useRecitation(
    (state) => Object.values(state.installed).filter((surahs) => surahs.length > 0).length,
  );
  const downloaded =
    useInstalled().length + useInstalledTafsirs().length + useInstalledPrints().length + reciters;

  const exportNow = async () => {
    try {
      const { events, future } = appStore.getState();
      await exportBackup([...events, ...future]);
    } catch {
      notice(t('settings.backup'), t('settings.exportFailed'));
    }
  };

  const importNow = async () => {
    try {
      const backup = await pickBackup();
      if (backup === null) return;
      const count = () => appStore.getState().events.length + appStore.getState().future.length;
      const before = count();
      await appStore.getState().append(backup.events, backup.future);
      const added = count() - before;
      notice(
        t('settings.backup'),
        added === 0 ? t('settings.importNothing') : t('settings.importAdded'),
      );
    } catch (error) {
      const invalid = error instanceof StorageError && error.code === 'invalid-backup';
      notice(
        t('settings.backup'),
        invalid ? t('settings.importInvalid') : t('settings.importFailed'),
      );
    }
  };

  const sendFeedback = async () => {
    const versions = [t('settings.version', { version: VERSION })];
    if (Platform.OS === 'android') {
      const { Model, Release } = Platform.constants;
      versions.push(
        t('settings.feedbackDevice', { model: `\u2066${Model}\u2069`, android: Release }),
      );
    }
    try {
      await Linking.openURL(feedbackMail(t('settings.feedbackSubject'), versions));
    } catch {
      notice(
        t('settings.feedbackFailed'),
        t('settings.feedbackAddress', { address: SUPPORT_ADDRESS }),
      );
    }
  };

  return (
    <Screen header={<Header title={t('settings.title')} backLabel={t('history.back')} />}>
      <Reveal index={0}>
        <Group label={t('settings.routineGroup')}>
          <ListRow
            icon={icon('wirdPlan')}
            title={t('settings.wirdPlan')}
            value={
              preferences.wird.apart
                ? t('settings.wirdTwoAmounts')
                : portionLabel(preferences.portion.amount, preferences.portion.unit)
            }
            chevron
            onPress={() => router.push('/settings/wird')}
          />
          <ListRow
            icon={icon('cycle')}
            title={t('settings.cycle')}
            value={t('settings.cycleValue', { count: preferences.reviewCycleDays })}
            chevron
            onPress={() => router.push('/settings/cycle')}
          />
          <ListRow
            icon={icon('bell')}
            title={t('reminders.title')}
            chevron
            onPress={() => router.push('/settings/reminders')}
          />
        </Group>
      </Reveal>

      <Reveal index={1}>
        <Group label={t('settings.mushafGroup')} style={styles.gap}>
          <ListRow
            icon={icon('rahl')}
            title={t('settings.mushafSettings')}
            value={printName(preferences.mushaf)}
            chevron
            onPress={() => router.push('/settings/reading')}
          />
          <ListRow
            icon={icon('download')}
            title={t('downloads.title')}
            value={downloaded === 0 ? t('downloads.none') : formatAppNumber(downloaded)}
            chevron
            onPress={() => router.push('/settings/downloads')}
          />
        </Group>
      </Reveal>

      <Reveal index={2}>
        <Group label={t('settings.displayGroup')} style={styles.gap}>
          <ListRow
            icon={icon('appearance')}
            title={t('settings.appearance')}
            value={t(`settings.themes.${preferences.theme}`)}
            chevron
            onPress={() => router.push('/settings/appearance')}
          />
          <ListRow
            icon={icon('calendar')}
            title={t('settings.calendar')}
            end={
              <Segmented<CalendarPreference>
                compact
                value={preferences.calendar}
                onChange={(calendar) => update({ calendar })}
                options={[
                  { key: 'hijri', label: t('settings.calendarHijri') },
                  { key: 'gregorian', label: t('settings.calendarGregorian') },
                ]}
              />
            }
          />
          {language === 'ar' && (
            <ListRow
              icon={icon('numerals')}
              title={t('settings.numerals')}
              end={
                <Segmented<Numerals>
                  compact
                  value={preferences.numerals}
                  onChange={(numerals) => {
                    update({ numerals });
                    // Digits are drawn all over the app; a restart redraws them all.
                    void reloadAppAsync('Numerals changed');
                  }}
                  options={[
                    { key: 'arab', label: t('settings.numeralsArab') },
                    { key: 'latn', label: t('settings.numeralsLatn') },
                  ]}
                />
              }
            />
          )}
          <ListRow
            icon={icon('globe')}
            title={t('settings.language')}
            end={
              <Segmented<'ar' | 'en'>
                compact
                value={language}
                onChange={setLanguage}
                options={[
                  { key: 'ar', label: t('settings.languageAr') },
                  { key: 'en', label: t('settings.languageEn') },
                ]}
              />
            }
          />
          <ListRow
            icon={icon('vibration')}
            title={t('settings.haptics')}
            end={
              <Switch
                value={preferences.haptics}
                onChange={(haptics) => update({ haptics })}
                label={t('settings.haptics')}
              />
            }
          />
        </Group>
      </Reveal>

      <Reveal index={3}>
        <Group label={t('settings.memorizedGroup')} style={styles.gap}>
          <ListRow
            icon={icon('heart')}
            title={t('settings.declare')}
            chevron
            onPress={() => router.push('/declare')}
          />
        </Group>
      </Reveal>

      <Reveal index={4}>
        <Group
          label={t('settings.dataGroup')}
          note={newer > 0 ? t('settings.newerEntries') : undefined}
          style={styles.gap}
        >
          <ListRow
            icon={icon('shield')}
            title={t('settings.backup')}
            below={
              <View style={styles.actions}>
                <Button
                  variant="secondary"
                  label={t('settings.export')}
                  onPress={() => void exportNow()}
                  style={styles.flex}
                />
                <Button
                  variant="secondary"
                  label={t('settings.import')}
                  onPress={() => void importNow()}
                  style={styles.flex}
                />
              </View>
            }
          />
        </Group>
      </Reveal>

      <Reveal index={5}>
        <Group label={t('settings.aboutGroup')} style={styles.gap}>
          <ListRow
            icon={icon('covenant')}
            title={t('settings.renewPledge')}
            chevron
            onPress={() => router.push('/pledge')}
            // Held ten seconds, the welcome replays from its start.
            onLongPress={() => {
              haptic.tick();
              router.push('/onboarding');
            }}
            delayLongPress={10_000}
          />
          <ListRow
            icon={icon('gauge')}
            title={t('settings.aboutMetric')}
            chevron
            onPress={() => router.push('/about-metric')}
          />
          <ListRow
            icon={icon('sources')}
            title={t('settings.sources')}
            chevron
            onPress={() => router.push('/settings/sources')}
          />
          <ListRow
            icon={icon('mail')}
            title={t('settings.feedback')}
            end={<Icon name="external" color={colors.ink3} size={18} />}
            onPress={() => void sendFeedback()}
          />
        </Group>
        <Text variant="caption" tone="ink3" style={styles.version}>
          {t('settings.version', { version: VERSION })}
        </Text>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { paddingTop: layout.section },
  actions: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  version: { textAlign: 'center', paddingTop: space.xxl },
});
