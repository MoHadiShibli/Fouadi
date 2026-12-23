import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { appStore, useAppStore } from '@/state/deviceStore';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

/** History must be available before a screen can save a new recitation. */
export function StorageGate({ children }: { readonly children: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const status = useAppStore((state) => state.status);

  useEffect(() => {
    void appStore.getState().load();
  }, []);

  if (status === 'ready') return children;

  return (
    <View style={[styles.screen, { backgroundColor: colors.ground }]}>
      {status === 'loading' ? (
        <>
          <ActivityIndicator color={colors.brass} />
          <Text style={styles.text}>{t('storage.loading')}</Text>
        </>
      ) : (
        <>
          <Text style={styles.text}>{t('storage.loadError')}</Text>
          <Button label={t('storage.retry')} onPress={() => void appStore.getState().load()} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: space.xxl, gap: space.lg },
  text: { textAlign: 'center' },
});
