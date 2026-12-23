// Keeps the home-screen widgets in step with the app: redrawn when history or a preference changes
// (a log saved, the look or the crown changed) and when the app goes to the background. And follows
// a widget's link the router missed: the router asks for the opening link with a time limit, and on
// a slow start (the app's code still loaded but its screen closed, or a cold start) it got nothing
// and opened Home.

import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { useAppStore } from '@/state/deviceStore';
import { usePreferences } from '@/state/preferencesStore';

import { appPathOf } from './links';
import { refreshWidgets } from './widgets';

export function WidgetsSync() {
  const events = useAppStore((state) => state.events);
  const status = useAppStore((state) => state.status);
  const preferences = usePreferences();
  useEffect(() => {
    if (Platform.OS === 'android' && status === 'ready') refreshWidgets();
  }, [events, preferences, status]);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') refreshWidgets();
    });
    return () => subscription.remove();
  }, []);
  // Where the router opened the app: Home when it missed the link.
  const opened = useRef(usePathname());
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void Linking.getInitialURL().then((url) => {
      const path = url ? appPathOf(url) : null;
      if (path && opened.current === '/') router.navigate(path as never);
    });
  }, []);
  return null;
}
