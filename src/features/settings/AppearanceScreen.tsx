// المظهر (docs/decisions.md#looks): the theme, Mosaic or Marble or as the phone says, what the
// heart wears (a crown of Damascene and Levantine flowers, or none), picked from big cards to swipe
// through (CrownPicker), and Lite mode for old or slow phones.

import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { Reveal } from '@/ui/Blocks';
import { Header } from '@/ui/Header';
import { Group, ListRow } from '@/ui/List';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { layout, space } from '@/ui/tokens';
import { Switch } from '@/ui/Switch';

import { CrownPicker } from './CrownPicker';
import { LookPreviews } from './LookPreviews';

export function AppearanceScreen() {
  const { t } = useTranslation();
  const { theme, lite } = usePreferences();
  const update = useUpdatePreferences();
  return (
    <Screen header={<Header title={t('settings.appearance')} backLabel={t('history.back')} />}>
      <Reveal index={0}>
        <Group>
          <ListRow
            title={t('settings.theme')}
            below={<LookPreviews value={theme} onChange={(next) => update({ theme: next })} />}
          />
        </Group>
      </Reveal>
      <Reveal index={1} style={styles.after}>
        <Text variant="label" tone="ink3" accessibilityRole="header" style={styles.label}>
          {t('settings.heartStyle')}
        </Text>
        <CrownPicker />
      </Reveal>
      <Reveal index={2}>
        <Group style={styles.after}>
          <ListRow
            title={t('settings.lite')}
            subtitle={t('settings.liteHint')}
            end={
              <Switch
                value={lite}
                onChange={(next) => update({ lite: next })}
                label={t('settings.lite')}
              />
            }
          />
        </Group>
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  after: { marginTop: space.lg },
  label: { paddingHorizontal: layout.gutter + space.xs, paddingBottom: space.sm },
});
