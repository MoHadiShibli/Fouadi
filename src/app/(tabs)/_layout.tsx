import { Redirect, router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { openLog } from '@/features/logging/openLog';
import { useMushafPrefetch } from '@/features/mushaf/prefetch';
import { needsOnboarding } from '@/features/onboarding/firstRun';
import { useReviews } from '@/features/reviews/useReviews';
import { useAppStore } from '@/state/deviceStore';
import { usePreferences } from '@/state/preferencesStore';
import { Button } from '@/ui/Button';
import { RailItem, TabBar } from '@/ui/TabBar';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';
import { useWindowClass } from '@/ui/windowClass';

/** The wide rail's head: the wordmark, and the log button with today's passages, as Home's. */
function RailHead() {
  const { t } = useTranslation();
  const { view } = useReviews();
  return (
    <View style={styles.head}>
      <Text variant="title" tone="brass" style={styles.wordmark}>
        {t('app.name')}
      </Text>
      <Button label={t('log.open')} onPress={() => openLog(view.logPassages)} />
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { onboarded } = usePreferences();
  const eventCount = useAppStore((state) => state.events.length);
  // A phone's bottom bar; a rail on the reading side from a tablet's width, wider on its side
  // with the wordmark, the log button and Settings (docs/decisions.md#tablets). 'left' is the start
  // side: the right in Arabic.
  const windowClass = useWindowClass();
  const rail = windowClass !== 'compact';
  const wide = windowClass === 'expanded';

  const onboarding = needsOnboarding(onboarded, eventCount);
  useMushafPrefetch(!onboarding);

  if (onboarding) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      tabBar={(props) => (
        <TabBar
          {...props}
          rail={rail}
          wide={wide}
          top={wide ? <RailHead /> : undefined}
          foot={
            wide ? (
              <RailItem
                icon="settings"
                label={t('settings.title')}
                chosen={false}
                wide
                role="button"
                onPress={() => router.push('/settings')}
              />
            ) : undefined
          }
        />
      )}
      // Tabs cross-fade: a sideways shift would move against the reading direction in Arabic.
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.ground },
        animation: 'fade',
        tabBarPosition: rail ? 'left' : 'bottom',
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="mushaf" options={{ title: t('tabs.mushaf') }} />
      <Tabs.Screen name="heart" options={{ title: t('tabs.heart') }} />
      <Tabs.Screen name="progress" options={{ title: t('tabs.progress') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.lg, paddingBottom: space.lg },
  wordmark: { textAlign: 'center' },
});
