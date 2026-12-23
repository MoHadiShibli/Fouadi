import { describe, expect, it } from 'vitest';

import { colourParts } from './colourParts';

const ZWJ = '‍';

describe('colourParts', () => {
  it('leaves a word without rules whole', () => {
    expect(colourParts('قَالَ', [])).toEqual([{ text: 'قَالَ', coloured: false }]);
  });

  it('starts a rule on the letter after the vowel mark it opens on, joined across the edge', () => {
    // يُنفِقُونَ: the madd's span opens on the damma of the qaf and covers the waw.
    const word = 'يُنفِقُونَ';
    expect(colourParts(word, [[6, 8, 'madda_permissible']])).toEqual([
      { text: `يُنفِقُ${ZWJ}`, coloured: false },
      // The waw joins only to the qaf before it: no joiner after it.
      { text: `${ZWJ}و`, coloured: true },
      { text: 'نَ', coloured: false },
    ]);
  });

  it('colours the letter a rule made only of marks sits on', () => {
    // هَٰذِهِۦ: the small alif, and the kasra with the small yaa.
    const word = 'هَٰذِهِۦ';
    expect(
      colourParts(word, [
        [2, 3],
        [6, 8],
      ]),
    ).toEqual([
      { text: `هَٰ${ZWJ}`, coloured: true },
      { text: `${ZWJ}ذِ`, coloured: false },
      { text: 'هِۦ', coloured: true },
    ]);
  });

  it('merges rules that touch into one coloured part', () => {
    // ٱلشَّٰهِدِينَ: hamzat al-wasl, then the sun lam.
    const word = 'ٱلشَّٰهِدِينَ';
    expect(
      colourParts(word, [
        [0, 1],
        [1, 2],
      ]),
    ).toEqual([
      { text: `ٱل${ZWJ}`, coloured: true },
      { text: `${ZWJ}${word.slice(2)}`, coloured: false },
    ]);
  });
});
