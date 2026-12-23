// How a passage is named: never a bare number (docs/decisions.md#wording), and «آية», «الآيتان» or
// «الآيات» by how many ayat it holds.

import { describe, expect, it, vi } from 'vitest';

import { ordinalOf } from '@/quran/reference';

import { passageLabel } from './labels';

// The app's Arabic strings with their {{names}} filled in, plural keys by Arabic's plural rules.
vi.mock('@/i18n', async () => {
  const { ar } = await import('@/i18n/ar');
  const lookup = (key: string) =>
    key
      .split('.')
      .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], ar);
  const plural = new Intl.PluralRules('ar');
  const t = (key: string, options?: Record<string, unknown>) => {
    const count = options?.count;
    const template =
      typeof count === 'number' ? lookup(`${key}_${plural.select(count)}`) : lookup(key);
    if (typeof template !== 'string') return key;
    return template.replace(/\{\{(\w+)(?:, num)?\}\}/g, (_, name: string) =>
      String(options?.[name] ?? ''),
    );
  };
  return {
    default: { t },
    appLanguage: () => 'ar',
    formatAppNumber: (value: number) => String(value),
  };
});

const span = (surah: number, from: number, toSurah: number, to: number) => ({
  from: ordinalOf(surah, from),
  to: ordinalOf(toSurah, to),
});

describe('a passage in words', () => {
  it('names a whole surah by its name alone', () => {
    expect(passageLabel(span(1, 1, 1, 7))).toBe('الفاتحة');
  });

  it('says آية, الآيتان or الآيات by how many ayat', () => {
    expect(passageLabel(span(2, 5, 2, 5))).toBe('البقرة، آية 5');
    expect(passageLabel(span(2, 5, 2, 6))).toBe('البقرة، الآيتان 5–6');
    expect(passageLabel(span(2, 5, 2, 7))).toBe('البقرة، الآيات 5–7');
    expect(passageLabel(span(2, 224, 2, 286))).toBe('البقرة، الآيات 224–286');
  });

  it('runs from point to point across surahs', () => {
    expect(passageLabel(span(1, 7, 2, 3))).toBe('من الفاتحة، آية 7 إلى البقرة، آية 3');
  });
});
