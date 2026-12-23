import { describe, expect, it } from 'vitest';

import { buildLayout, type SourceVerse, type SourceWord } from './layout';

/** An ayah whose units sit on the given lines: `spread` is [page, line, count] runs. */
function verse(key: string, spread: [number, number, number][], endType = 'end'): SourceVerse {
  const words: SourceWord[] = [];
  const total = spread.reduce((sum, [, , count]) => sum + count, 0);
  for (const [page, line, count] of spread) {
    for (let index = 0; index < count; index += 1) {
      const position = words.length + 1;
      const last = position === total;
      words.push([position, last ? endType : 'word', page, line, `${key}/${position}`]);
    }
  }
  return { key, words };
}

const kinds = (layout: ReturnType<typeof buildLayout>, page: number) =>
  layout.lines.filter((line) => line.page === page).map((line) => `${line.line}:${line.kind}`);

describe('building a mushaf layout from quran.com words', () => {
  it('packs each line’s units and records where the line opens', () => {
    const layout = buildLayout(
      [
        verse('1:1', [[1, 4, 3]]),
        verse('1:2', [
          [1, 4, 1],
          [1, 5, 2],
        ]),
      ],
      5,
    );
    const text = layout.lines.filter((line) => line.kind === 'text');
    expect(text).toEqual([
      {
        page: 1,
        line: 4,
        kind: 'text',
        surah: null,
        ordinal: 0,
        position: 1,
        units: '1:1/1\t1:1/2\t1:1/3\n1:2/1',
      },
      {
        page: 1,
        line: 5,
        kind: 'text',
        surah: null,
        ordinal: 1,
        position: 2,
        units: '1:2/2\t1:2/3\n',
      },
    ]);
    expect(layout.pages).toBe(1);
    expect(layout.starts).toEqual([
      { page: 1, line: 4 },
      { page: 1, line: 4 },
    ]);
  });

  it('gives al-Fatihah a header only, and leaves the page’s top padding blank', () => {
    const layout = buildLayout([verse('1:1', [[1, 4, 2]]), verse('1:2', [[1, 5, 2]])], 5);
    expect(kinds(layout, 1)).toEqual(['3:surah', '4:text', '5:text']);
    expect(layout.lines[0]).toMatchObject({ kind: 'surah', surah: 1, units: null, ordinal: null });
  });

  it('gives other surahs a header and a basmala line, at-Tawbah a header only', () => {
    const layout = buildLayout(
      [
        verse('8:75', [[1, 1, 2]]),
        verse('9:1', [[1, 3, 2]]),
        verse('9:2', [[1, 4, 2]]),
        verse('10:1', [[2, 3, 2]]),
      ],
      5,
    );
    expect(kinds(layout, 1)).toEqual(['1:text', '2:surah', '3:text', '4:text']);
    expect(kinds(layout, 2)).toEqual(['1:surah', '2:basmala', '3:text']);
    expect(layout.lines.find((line) => line.kind === 'basmala')).toMatchObject({ surah: 10 });
  });

  it('finds a header left at the foot of the page before', () => {
    const layout = buildLayout([verse('3:200', [[1, 4, 2]]), verse('4:1', [[2, 2, 2]])], 5);
    expect(kinds(layout, 1)).toEqual(['4:text', '5:surah']);
    expect(kinds(layout, 2)).toEqual(['1:basmala', '2:text']);
  });

  it('moves a surah down when the source left its header lines at the foot of the page', () => {
    // As on page 404 of the 15-line IndoPak layout: the new surah follows straight
    // on, and the two lines its header needs are empty at the bottom instead.
    const layout = buildLayout(
      [
        verse('29:69', [[1, 1, 2]]),
        verse('30:1', [[1, 2, 2]]),
        verse('30:2', [[1, 3, 2]]),
        verse('30:3', [[2, 1, 2]]),
      ],
      5,
    );
    expect(kinds(layout, 1)).toEqual(['1:text', '2:surah', '3:basmala', '4:text', '5:text']);
    expect(layout.starts[1]).toEqual({ page: 1, line: 4 });
    expect(layout.starts[3]).toEqual({ page: 2, line: 1 });
    expect(layout.notes.join(' ')).toMatch(/surah 30/);
  });

  it('splits a line the source shares between two surahs', () => {
    // As on page 261 of the same layout: the last words of one surah and the first
    // ayah of the next arrive on one line, with three empty lines below.
    const layout = buildLayout(
      [
        verse('14:52', [
          [1, 1, 2],
          [1, 2, 2],
        ]),
        verse('15:1', [[1, 2, 3]]),
      ],
      5,
    );
    expect(kinds(layout, 1)).toEqual(['1:text', '2:text', '3:surah', '4:basmala', '5:text']);
    expect(layout.lines.find((line) => line.line === 2)).toMatchObject({
      units: '14:52/3\t14:52/4\n',
    });
    expect(layout.lines.find((line) => line.line === 5)).toMatchObject({ ordinal: 1, position: 1 });
  });

  it('settles for a header alone when the print gives a surah one line', () => {
    const layout = buildLayout(
      [
        verse('2:286', [[1, 1, 2]]),
        verse('3:1', [[1, 3, 2]]),
        verse('3:2', [
          [1, 4, 2],
          [1, 5, 1],
        ]),
      ],
      5,
    );
    expect(kinds(layout, 1)).toEqual(['1:text', '2:surah', '3:text', '4:text', '5:text']);
  });

  it('moves a surah down one when exactly its missing line is empty at the foot', () => {
    // As on page 364 of the 16-line IndoPak layout.
    const layout = buildLayout(
      [verse('29:69', [[1, 1, 2]]), verse('30:1', [[1, 3, 2]]), verse('30:2', [[1, 4, 2]])],
      5,
    );
    expect(kinds(layout, 1)).toEqual(['1:text', '2:surah', '3:basmala', '4:text', '5:text']);
  });

  it('leaves a surah alone when the foot holds more empty lines than it is missing', () => {
    // The last page: its empty lines are the end of the mushaf, not a misplaced header.
    const layout = buildLayout([verse('113:5', [[1, 1, 2]]), verse('114:1', [[1, 3, 2]])], 6);
    expect(kinds(layout, 1)).toEqual(['1:text', '2:surah', '3:text']);
  });

  it('treats an ayah’s last unit as its end marker even when the source mislabels it', () => {
    const layout = buildLayout(
      [verse('2:181', [[1, 1, 3]], 'word'), verse('2:182', [[1, 1, 2]])],
      5,
    );
    expect(layout.lines.at(-1)).toMatchObject({
      units: '2:181/1\t2:181/2\t2:181/3\n2:182/1\t2:182/2\n',
    });
    expect(layout.notes.join(' ')).toMatch(/2:181/);
  });

  it('refuses words that go backwards or skip positions', () => {
    expect(() => buildLayout([verse('2:1', [[1, 2, 2]]), verse('2:2', [[1, 1, 2]])], 5)).toThrow();
    expect(() =>
      buildLayout(
        [
          {
            key: '2:1',
            words: [
              [2, 'word', 1, 1, 'x'],
              [3, 'end', 1, 1, 'y'],
            ],
          },
        ],
        5,
      ),
    ).toThrow();
    expect(() => buildLayout([verse('2:1', [[1, 6, 2]])], 5)).toThrow();
  });
});
