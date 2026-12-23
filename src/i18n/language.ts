import { reloadAppAsync } from 'expo';
import Storage from 'expo-sqlite/kv-store';
import { I18nManager } from 'react-native';

export type Language = 'ar' | 'en';

const LANGUAGE_KEY = 'fouadi.language';

/** Arabic is the default for every new install, whatever the device language. */
export function getStoredLanguage(): Language {
  return Storage.getItemSync(LANGUAGE_KEY) === 'en' ? 'en' : 'ar';
}

export function isRTL(language: Language): boolean {
  return language === 'ar';
}

/**
 * Native layout direction is fixed per app launch, so it must match the app
 * language before the first render. Returns false when a reload was started
 * to apply a new direction; render nothing in that case.
 */
export function syncLayoutDirection(language: Language): boolean {
  const rtl = isRTL(language);
  I18nManager.allowRTL(rtl);
  if (I18nManager.isRTL === rtl) return true;
  I18nManager.forceRTL(rtl);
  void reloadAppAsync('Layout direction changed');
  return false;
}

export function setLanguage(language: Language): void {
  Storage.setItemSync(LANGUAGE_KEY, language);
  syncLayoutDirection(language);
}
