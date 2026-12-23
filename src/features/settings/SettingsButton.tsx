// The gear at the end of a tab's header that opens Settings. On a tablet on its side the rail holds
// Settings (docs/decisions.md#tablets), so the gear is left out there.

import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/ui/Header';
import { Icon } from '@/ui/icons';
import { useTheme } from '@/ui/theme';
import { useWindowClass } from '@/ui/windowClass';

export function SettingsButton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const expanded = useWindowClass() === 'expanded';
  if (expanded) return null;
  return (
    <HeaderButton label={t('settings.title')} onPress={() => router.push('/settings')}>
      <Icon name="settings" color={colors.brass} size={27} />
    </HeaderButton>
  );
}
