import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: () => null,
    setItemSync: () => undefined,
    removeItemSync: () => undefined,
  },
}));

const { withSearch } = await import('./searches');

describe('withSearch', () => {
  it('puts the latest search first, without repeating it', () => {
    expect(withSearch(['الكهف', 'ص ٥٠'], 'ص ٥٠')).toEqual(['ص ٥٠', 'الكهف']);
    expect(withSearch(['الكهف'], '  الرحمن  ')).toEqual(['الرحمن', 'الكهف']);
  });

  it('keeps the newest ten, and nothing for an empty search', () => {
    const many = Array.from({ length: 10 }, (_, i) => `q${i}`);
    expect(withSearch(many, 'new')).toEqual(['new', ...many.slice(0, 9)]);
    expect(withSearch(['الكهف'], '   ')).toEqual(['الكهف']);
  });

  it('treats runs of spaces as one, so a search is kept once', () => {
    expect(withSearch(['يا أيها'], 'يا   أيها')).toEqual(['يا أيها']);
  });
});
