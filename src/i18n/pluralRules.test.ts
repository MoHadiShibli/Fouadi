import { describe, expect, it } from 'vitest';

import { PluralRulesPolyfill } from './pluralRules';

// Node ships full ICU, so its Intl.PluralRules is the reference.
const samples = [
  ...Array.from({ length: 251 }, (_, n) => n),
  1001,
  1002,
  1003,
  1011,
  1100,
  0.5,
  1.5,
  2.5,
  3.5,
  11.5,
];

describe('PluralRules polyfill', () => {
  for (const locale of ['ar', 'en']) {
    for (const type of ['cardinal', 'ordinal'] as const) {
      it(`matches ICU for ${locale} ${type}`, () => {
        const reference = new Intl.PluralRules(locale, { type });
        const polyfill = new PluralRulesPolyfill(locale, { type });
        for (const n of samples) {
          expect(polyfill.select(n), `${locale} ${type} ${n}`).toBe(reference.select(n));
        }
        expect([...polyfill.resolvedOptions().pluralCategories].sort()).toEqual(
          [...reference.resolvedOptions().pluralCategories].sort(),
        );
      });
    }
  }

  it('reads the language from regional tags and falls back to English', () => {
    expect(new PluralRulesPolyfill('ar-SA').select(3)).toBe('few');
    expect(new PluralRulesPolyfill(['en-GB']).select(1)).toBe('one');
    expect(new PluralRulesPolyfill('fr').resolvedOptions().locale).toBe('en');
  });
});
