import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { Numerals } from '@/storage/preferences';

import { ar } from './ar';
import { en } from './en';
import { formatNumber, type NumberStyle } from './format';
import { getStoredLanguage, type Language } from './language';
import { installPluralRules } from './pluralRules';

// Hermes lacks Intl.PluralRules; i18next needs it for Arabic plural forms.
installPluralRules();

export const resources = {
  ar: { translation: ar },
  en: { translation: en },
} as const;

let numerals: Numerals = 'arab';

/** The learner's digit preference for {{count, num}} interpolation. */
export function setNumerals(value: Numerals): void {
  numerals = value;
}

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: getStoredLanguage(),
  fallbackLng: 'ar',
  initAsync: false,
  interpolation: { escapeValue: false },
});

// {{value, num}}: digits in the learner's style (Eastern Arabic by default in Arabic).
i18n.services.formatter?.add('num', (value: unknown, lng: string | undefined) =>
  formatNumber(Number(value), { language: (lng === 'en' ? 'en' : 'ar') as Language, numerals }),
);

/** The interface language. Fixed per launch: changing it reloads the app. */
export function appLanguage(): Language {
  return i18n.language === 'en' ? 'en' : 'ar';
}

/** The app language with the learner's digit preference. */
export function appNumberStyle(): NumberStyle {
  return { language: appLanguage(), numerals };
}

/** A number as the interface shows it: the app language and the learner's digits. */
/** A number in the app's digits; whole unless `fractionDigits` allows more (a speed of 0.75). */
export function formatAppNumber(value: number, fractionDigits = 0): string {
  return formatNumber(value, appNumberStyle(), fractionDigits);
}

export default i18n;
