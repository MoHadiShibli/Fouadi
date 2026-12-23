// A message with one button, in the interface's language: React Native's own says «OK» in Arabic too.

import { Alert } from 'react-native';

import i18n from '@/i18n';

export function notice(title: string, message: string): void {
  Alert.alert(title, message, [{ text: i18n.t('app.ok') }]);
}
