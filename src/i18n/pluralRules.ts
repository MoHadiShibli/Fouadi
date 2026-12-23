// Hermes (React Native 0.88) ships without Intl.PluralRules, which i18next needs
// to choose Arabic plural forms (zero, one, two, few, many, other). This installs
// a small CLDR-equivalent implementation for the app's languages (Arabic,
// English) when the runtime has none. Other languages fall back to English rules.

type Category = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
type Type = 'cardinal' | 'ordinal';

interface Rules {
  readonly categories: Record<Type, readonly Category[]>;
  select(n: number, type: Type): Category;
}

const isInt = Number.isInteger;

const RULES: Record<'ar' | 'en', Rules> = {
  ar: {
    categories: {
      cardinal: ['zero', 'one', 'two', 'few', 'many', 'other'],
      ordinal: ['other'],
    },
    select(n, type) {
      if (type === 'ordinal') return 'other';
      if (n === 0) return 'zero';
      if (n === 1) return 'one';
      if (n === 2) return 'two';
      const mod100 = n % 100;
      if (isInt(n) && mod100 >= 3 && mod100 <= 10) return 'few';
      if (isInt(n) && mod100 >= 11 && mod100 <= 99) return 'many';
      return 'other';
    },
  },
  en: {
    categories: {
      cardinal: ['one', 'other'],
      ordinal: ['one', 'two', 'few', 'other'],
    },
    select(n, type) {
      if (type === 'cardinal') return n === 1 ? 'one' : 'other';
      if (!isInt(n)) return 'other';
      const mod10 = n % 10;
      const mod100 = n % 100;
      if (mod10 === 1 && mod100 !== 11) return 'one';
      if (mod10 === 2 && mod100 !== 12) return 'two';
      if (mod10 === 3 && mod100 !== 13) return 'few';
      return 'other';
    },
  },
};

function languageOf(locales: unknown): 'ar' | 'en' {
  const first = Array.isArray(locales) ? locales[0] : locales;
  const language = typeof first === 'string' ? first.toLowerCase().split(/[-_]/)[0] : 'en';
  return language === 'ar' ? 'ar' : 'en';
}

export class PluralRulesPolyfill {
  private readonly language: 'ar' | 'en';
  private readonly type: Type;

  constructor(locales?: string | readonly string[], options?: { type?: Type }) {
    this.language = languageOf(locales);
    this.type = options?.type === 'ordinal' ? 'ordinal' : 'cardinal';
  }

  select(value: number): Category {
    return RULES[this.language].select(Math.abs(Number(value)), this.type);
  }

  resolvedOptions() {
    return {
      locale: this.language,
      type: this.type,
      pluralCategories: [...RULES[this.language].categories[this.type]],
      minimumIntegerDigits: 1,
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    };
  }

  static supportedLocalesOf(locales: string | readonly string[]): string[] {
    const list = typeof locales === 'string' ? [locales] : [...locales];
    return list.filter((locale) => /^(ar|en)\b/i.test(locale));
  }
}

/** Installs the polyfill only where the runtime lacks Intl.PluralRules. */
export function installPluralRules(): void {
  const intl = globalThis.Intl as unknown as Record<string, unknown>;
  if (typeof intl.PluralRules !== 'function') {
    intl.PluralRules = PluralRulesPolyfill;
  }
}
