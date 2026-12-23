// The reader's town, for prayer times: asked once, when the reader asks for it, as coarse location
// only, rounded to a tenth of a degree (about ten kilometres) and kept on the device; it is never
// sent anywhere.

import * as Location from 'expo-location';
import { Linking } from 'react-native';
import Storage from 'expo-sqlite/kv-store';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import type { Place } from '@/features/insights/prayers';

const KEY = 'fouadi.place.v1';

const round = (degrees: number) => Math.round(degrees * 10) / 10;

function load(): Place | null {
  try {
    const value = JSON.parse(Storage.getItemSync(KEY) ?? 'null') as Partial<Place> | null;
    return value && typeof value.latitude === 'number' && typeof value.longitude === 'number'
      ? { latitude: value.latitude, longitude: value.longitude }
      : null;
  } catch {
    return null;
  }
}

const store = createStore<{ readonly place: Place | null }>()(() => ({ place: load() }));

export function usePlace(): Place | null {
  return useStore(store, (state) => state.place);
}

/**
 * Asks for the town, once the reader has asked for prayer times. False when it is refused or
 * cannot be found; nothing is kept then. Once the phone no longer shows the question (refused
 * twice), the app's settings open instead, where it can still be allowed.
 */
export async function askPlace(): Promise<boolean> {
  try {
    const now = await Location.getForegroundPermissionsAsync();
    if (!now.granted && !now.canAskAgain) {
      await Linking.openSettings();
      return false;
    }
    const { granted } = now.granted ? now : await Location.requestForegroundPermissionsAsync();
    if (!granted) return false;
    const position =
      (await Location.getLastKnownPositionAsync()) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    const place = {
      latitude: round(position.coords.latitude),
      longitude: round(position.coords.longitude),
    };
    Storage.setItemSync(KEY, JSON.stringify(place));
    store.setState({ place });
    return true;
  } catch {
    return false;
  }
}
