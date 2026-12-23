// The pledge again, from Settings: the first run's second step on a page of its own, with
// the day it was last renewed. Holding «عاهدتُ» renews it (pledgedAt) and returns to Settings.

import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { appNumberStyle } from '@/i18n';
import { formatDate } from '@/i18n/format';
import { usePreferences, useUpdatePreferences } from '@/state/preferencesStore';
import { ActionBar } from '@/ui/Blocks';
import { Header } from '@/ui/Header';
import { Screen } from '@/ui/Screen';
import { layout, space } from '@/ui/tokens';

import { PledgeAction, PledgeBody } from './Pledge';

export function PledgeScreen() {
  const { t } = useTranslation();
  const update = useUpdatePreferences();
  const { pledgedAt, calendar } = usePreferences();
  const last = pledgedAt === null ? null : formatDate(pledgedAt, { ...appNumberStyle(), calendar });
  return (
    <Screen
      fill
      header={
        <Header
          title={t('onboarding.pledgeTitle')}
          subtitle={last ? t('onboarding.pledgedOn', { date: last }) : undefined}
          backLabel={t('history.back')}
        />
      }
      contentStyle={styles.content}
      footer={
        <ActionBar>
          <View style={styles.flex}>
            <PledgeAction
              onPledged={() => {
                update({ pledgedAt: Date.now() });
                router.back();
              }}
            />
          </View>
        </ActionBar>
      }
    >
      <PledgeBody />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: layout.gutter, paddingTop: space.md, gap: space.lg },
  flex: { flex: 1 },
});
