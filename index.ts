// The app's entry. The home-screen widgets' task is registered beside the app, so the system can
// draw a widget while the app is closed (src/features/widgets).
import 'expo-router/entry';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { widgetTaskHandler } from './src/features/widgets/widgets';

if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);
