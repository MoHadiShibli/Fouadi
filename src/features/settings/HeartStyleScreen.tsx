// «زينة القلب» on a page of its own, reached from the Heart tab's flower button or by holding the
// crown: the same cards as in المظهر (CrownPicker). Tapping the crown worn again closes it.

import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Reveal } from '@/ui/Blocks';
import { Header } from '@/ui/Header';
import { Screen } from '@/ui/Screen';

import { CrownPicker } from './CrownPicker';

export function HeartStyleScreen() {
  const { t } = useTranslation();
  return (
    <Screen fill header={<Header title={t('settings.heartStyle')} backLabel={t('history.back')} />}>
      <Reveal index={0} style={styles.fill}>
        <CrownPicker fill onDone={() => router.back()} />
      </Reveal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
