// A print's name, and its line on the choice card, with their digits in the numerals the learner
// chose. Swapped digit for digit rather than formatted: a year takes no thousands separator.

import i18n, { appNumberStyle } from '@/i18n';
import { localizeDigits } from '@/i18n/format';
import type { MushafSlug } from '@/quran/mushaf/mushafs';

export const printName = (slug: MushafSlug): string =>
  localizeDigits(i18n.t(`mushaf.names.${slug}`), appNumberStyle());

export const printAbout = (slug: MushafSlug): string =>
  localizeDigits(i18n.t(`mushaf.about.${slug}`), appNumberStyle());
