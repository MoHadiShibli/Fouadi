// The continuous text flows across the Mushaf's pages. Each surah is laid out once as one
// paragraph; a page's part of the flow is a run of that paragraph's lines, so parts meet line to
// line, with no gap and no short line where a page ended. Pure: which lines a page takes, and which
// words a part sets.

/**
 * The lines of a surah that page `page`'s part draws, first to last (indices into `lineStarts`):
 * each line goes to the page its first word's ayah begins on, so every line is drawn once, and
 * in order. Null when no line of the surah goes to this page.
 */
export function linesOfPage(
  lineStarts: readonly number[],
  units: readonly { readonly ordinal: number }[],
  pageOf: (ordinal: number) => number | undefined,
  page: number,
): { first: number; last: number } | null {
  let first = -1;
  let last = -1;
  lineStarts.forEach((start, line) => {
    const unit = units[start];
    if (unit && pageOf(unit.ordinal) === page) {
      if (first < 0) first = line;
      last = line;
    }
  });
  return first < 0 ? null : { first, last };
}

/**
 * The words a part sets for lines `first` to `last` of a surah (`from` up to `to`, unit indices),
 * and the next line's too (up to `through`): set with one line more and that line cut off, the
 * part's own lines break and justify exactly as in the whole surah, the last of them included.
 * `keep` is how many lines to draw; none to cut when the part ends the surah.
 */
export function partUnits(
  lineStarts: readonly number[],
  unitCount: number,
  first: number,
  last: number,
): { from: number; to: number; through: number; keep: number | undefined } {
  const startOf = (line: number) => lineStarts[line] ?? unitCount;
  const to = startOf(last + 1);
  const ends = to >= unitCount;
  return {
    from: startOf(first),
    to,
    through: ends ? unitCount : startOf(last + 2),
    keep: ends ? undefined : last - first + 1,
  };
}
