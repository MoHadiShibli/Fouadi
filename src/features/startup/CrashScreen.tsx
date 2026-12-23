// Shown instead of a screen that failed to draw, so the app does not close (the root layout's
// error boundary): the learner's history is untouched. «أعد المحاولة» draws it again; «انسخ
// التفاصيل» copies the versions and the error for a tester to send (crashDetails).
// It may stand in for the root layout itself, so it uses no provider: the theme follows the
// system scheme, and the words come from i18n directly.

import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import i18n from '@/i18n';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

import { crashDetails } from './crashDetails';

export function CrashScreen({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const { colors } = useTheme();
  const [copied, setCopied] = useState(false);

  const copy = () => {
    const details = crashDetails(error, {
      app: Constants.expoConfig?.version ?? '?',
      android: Platform.Version,
    });
    void Clipboard.setStringAsync(details).then(() => setCopied(true));
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.ground }]}>
      <Text variant="title" style={styles.text} accessibilityRole="header">
        {i18n.t('crash.title')}
      </Text>
      <Text style={styles.text}>{i18n.t('crash.body')}</Text>
      <Button label={i18n.t('storage.retry')} onPress={() => void retry()} />
      <Button
        variant="secondary"
        label={i18n.t(copied ? 'crash.copied' : 'crash.copy')}
        onPress={copy}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: space.xxl, gap: space.lg },
  text: { textAlign: 'center' },
});
