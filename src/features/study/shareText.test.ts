import { describe, expect, it } from 'vitest';

import { shareText } from './shareText';

const ayah = {
  text: 'ٱلَّذِينَ يُؤۡمِنُونَ بِٱلۡغَيۡبِ',
  reference: 'البقرة، آية ٣',
};
const meaning = { text: 'Who believe in the unseen', credit: 'Saheeh International' };

describe('shareText', () => {
  it('shares the ayah in its brackets with its reference', () => {
    expect(shareText('ayah', ayah, meaning)).toBe(
      '﴿ٱلَّذِينَ يُؤۡمِنُونَ بِٱلۡغَيۡبِ﴾ [البقرة، آية ٣]',
    );
  });

  it('shares the meaning with its reference and who it is from', () => {
    expect(shareText('meaning', ayah, meaning)).toBe(
      'Who believe in the unseen\n[البقرة، آية ٣] — Saheeh International',
    );
  });

  it('shares both, the ayah first', () => {
    expect(shareText('both', ayah, meaning)).toBe(
      '﴿ٱلَّذِينَ يُؤۡمِنُونَ بِٱلۡغَيۡبِ﴾ [البقرة، آية ٣]\n\nWho believe in the unseen\n— Saheeh International',
    );
  });

  it('falls back to the ayah when there is no meaning', () => {
    expect(shareText('both', ayah, null)).toBe(shareText('ayah', ayah, null));
    expect(shareText('meaning', ayah, null)).toBe(shareText('ayah', ayah, null));
  });
});
