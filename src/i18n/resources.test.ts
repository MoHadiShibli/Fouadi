import { describe, expect, it } from 'vitest';

import { ar } from './ar';
import { en } from './en';

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.set(path, value);
    else for (const [k, v] of leaves(value, path)) out.set(k, v);
  }
  return out;
}

// {{name}} or {{name, format}}
const placeholders = (text: string) =>
  [...text.matchAll(/\{\{\s*(\w+)\s*(?:,[^}]*)?\}\}/g)].map((m) => m[1]).sort();

// Plural forms may legitimately differ ("آيتان" needs no number; "2 ayat" does).
const PLURAL_FORM = /_(zero|one|two|few|many|other)$/;

describe('translation resources', () => {
  const arabic = leaves(ar);
  const english = leaves(en);

  it('have the same keys in Arabic and English', () => {
    expect([...english.keys()].sort()).toEqual([...arabic.keys()].sort());
  });

  it('use the same interpolation placeholders in both languages', () => {
    for (const [key, text] of arabic) {
      if (PLURAL_FORM.test(key)) continue;
      expect(placeholders(english.get(key) ?? ''), key).toEqual(placeholders(text));
    }
  });

  it('give every Arabic plural key all six CLDR forms', () => {
    const bases = new Set(
      [...arabic.keys()].filter((k) => PLURAL_FORM.test(k)).map((k) => k.replace(PLURAL_FORM, '')),
    );
    for (const base of bases) {
      for (const form of ['zero', 'one', 'two', 'few', 'many', 'other']) {
        expect(arabic.has(`${base}_${form}`), `${base}_${form}`).toBe(true);
      }
    }
  });

  it('have no empty strings', () => {
    for (const [key, text] of [...arabic, ...english]) {
      expect(text.trim(), key).not.toBe('');
    }
  });
});
