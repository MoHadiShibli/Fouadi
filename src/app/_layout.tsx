import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { I18nManager } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import i18n from '@/i18n';
import { syncReminder } from '@/features/reminders/reminders';
import { RemindersSync } from '@/features/reminders/RemindersSync';
import { FeedbackSync } from '@/features/settings/FeedbackSync';
import { SettingsSync } from '@/features/settings/SettingsSync';
import { StorageGate } from '@/features/startup/StorageGate';
import { WidgetsSync } from '@/features/widgets/WidgetsSync';
import { syncLayoutDirection, type Language } from '@/i18n/language';
import { applyPreferences } from '@/state/preferencesStore';
import { SheetFrame } from '@/ui/SheetFrame';
import { SHEET_ROUTES, SIDE_PAGES, SIDE_ROUTES } from '@/ui/sheets';
import { useTheme } from '@/ui/theme';
import { radius } from '@/ui/tokens';
import { useWindowClass } from '@/ui/windowClass';
import { useReadingSittingClock } from '@/state/readingSitting';

// A screen that fails to draw shows this instead of closing the app.
export { CrashScreen as ErrorBoundary } from '@/features/startup/CrashScreen';

void SplashScreen.preventAutoHideAsync();

// Native layout direction must match the app language before anything renders.
const directionReady = syncLayoutDirection(i18n.language as Language);
// The saved colour scheme and numerals apply before the first frame, too.
applyPreferences();

/** Ends Mushaf sittings for the whole app, so the log sheet can suggest them. */
function ReadingSittingClock() {
  useReadingSittingClock();
  return null;
}

export default function RootLayout() {
  const { scheme, colors } = useTheme();
  const windowClass = useWindowClass();

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.ground);
  }, [colors.ground]);

  useEffect(() => {
    if (directionReady) void SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    void syncReminder();
  }, []);

  if (!directionReady) return null;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.brass,
      background: colors.ground,
      card: colors.surface,
      text: colors.ink,
      border: colors.hairline,
    },
  };

  // A native bottom sheet sized to its content on a phone; on a tablet the page stays under a
  // transparent screen and SheetFrame draws the panel: a dialog, or beside the content on its side.
  const framed = windowClass !== 'compact';
  const sheet = framed
    ? ({
        presentation: 'transparentModal',
        animation: 'fade',
        contentStyle: { backgroundColor: 'transparent' },
      } as const)
    : ({
        presentation: 'formSheet',
        sheetAllowedDetents: 'fitToContents',
        sheetCornerRadius: radius.sheet,
        contentStyle: { backgroundColor: colors.surface },
      } as const);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <StorageGate>
          <RemindersSync />
          <SettingsSync />
          <FeedbackSync />
          <WidgetsSync />
          <ReadingSittingClock />
          <Stack
            screenLayout={
              framed
                ? ({ children, route }) =>
                    SHEET_ROUTES.includes(route.name) ||
                    (windowClass === 'expanded' && SIDE_PAGES.includes(route.name)) ? (
                      <SheetFrame
                        side={
                          windowClass === 'expanded' &&
                          (SIDE_ROUTES.includes(route.name) || SIDE_PAGES.includes(route.name))
                        }
                        closeLabel={i18n.t('mushaf.close')}
                      >
                        {children}
                      </SheetFrame>
                    ) : (
                      children
                    )
                : undefined
            }
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.ground },
              // A pushed page arrives along the reading direction: from the left in Arabic.
              // Android's slides move in fixed physical directions, so the side is chosen here.
              animation: I18nManager.isRTL ? 'ios_from_left' : 'ios_from_right',
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="onboarding"
              options={{ gestureEnabled: false, animation: 'fade' }}
            />
            {SHEET_ROUTES.map((name) => (
              <Stack.Screen key={name} name={name} options={sheet} />
            ))}
            {/* Pushed on a phone and upright; beside the content on a tablet on its side. */}
            {SIDE_PAGES.map((name) => (
              <Stack.Screen
                key={name}
                name={name}
                options={windowClass === 'expanded' ? sheet : undefined}
              />
            ))}
          </Stack>
        </StorageGate>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
