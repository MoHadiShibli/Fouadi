// Turns quran.com's words (each with its page and line in one mushaf) into that
// mushaf's lines. The source places words only, so the lines a surah's header and
// basmala occupy are worked out from the empty lines before its first word. Pure.

import { packUnits, type LineUnit } from '../../src/quran/mushaf/units';

/** [position, type, page, line, text, …] as fetch-sources.mjs stores a word. */
export type SourceWord = readonly [
  position: number,
  type: string,
  page: number,
  line: number,
  text: string,
  ...rest: string[],
];

export interface SourceVerse {
  readonly key: string;
  readonly words: readonly SourceWord[];
}

export type LineKind = 'text' | 'surah' | 'basmala';

export interface LayoutLine {
  readonly page: number;
  readonly line: number;
  readonly kind: LineKind;
  /** The surah a header or basmala line belongs to; null on a text line. */
  readonly surah: number | null;
  /** A text line's first unit: its ayah's ordinal and its position in the ayah. */
  readonly ordinal: number | null;
  readonly position: number | null;
  /** A text line's units, packed (src/quran/mushaf/units.ts). */
  readonly units: string | null;
}

export interface Layout {
  readonly pages: number;
  /** Header, basmala and text lines in reading order. Blank lines have no row. */
  readonly lines: LayoutLine[];
  /** Where each ayah opens, by ordinal. */
  readonly starts: { page: number; line: number }[];
  /** What was repaired or could not be placed, for the build log. */
  readonly notes: string[];
}

interface Unit extends LineUnit {
  readonly ordinal: number;
  readonly surah: number;
  readonly ayah: number;
  readonly position: number;
  readonly page: number;
  line: number;
}

/** Lines a surah's opening takes: its name, then the basmala (none for 1 and 9). */
const headerLines = (surah: number): number => (surah === 1 || surah === 9 ? 1 : 2);

function flatten(verses: readonly SourceVerse[], linesPerPage: number, notes: string[]): Unit[] {
  const units: Unit[] = [];
  let page = 1;
  let line = 1;
  for (const [ordinal, verse] of verses.entries()) {
    const [surah, ayah] = verse.key.split(':').map(Number) as [number, number];
    if (verse.words.length < 2) throw new Error(`${verse.key} has no words`);
    for (const [index, word] of verse.words.entries()) {
      const [position, type, wordPage, wordLine, text] = word;
      const end = index === verse.words.length - 1;
      if (position !== index + 1) throw new Error(`${verse.key} skips a word position`);
      if (wordLine < 1 || wordLine > linesPerPage) throw new Error(`${verse.key} is off the page`);
      if (wordPage < page || (wordPage === page && wordLine < line)) {
        throw new Error(`${verse.key} runs backwards`);
      }
      if (type !== (end ? 'end' : 'word')) {
        if (!end || type !== 'word') throw new Error(`${verse.key} has a ${type} at ${position}`);
        notes.push(`${verse.key}: the end marker arrives labelled as a word`);
      }
      page = wordPage;
      line = wordLine;
      units.push({ ordinal, surah, ayah, position, page, line, text, end });
    }
  }
  return units;
}

class Pages {
  private readonly used = new Map<number, Set<number>>();

  constructor(
    units: readonly Unit[],
    private readonly linesPerPage: number,
  ) {
    for (const unit of units) this.mark(unit.page, unit.line);
  }

  mark(page: number, line: number): void {
    let lines = this.used.get(page);
    if (!lines) this.used.set(page, (lines = new Set()));
    lines.add(line);
  }

  rebuild(page: number, units: readonly Unit[]): void {
    this.used.set(page, new Set(units.filter((unit) => unit.page === page).map((u) => u.line)));
  }

  private free(page: number, line: number): boolean {
    return !(this.used.get(page)?.has(line) ?? false);
  }

  /** Empty lines at the foot of a page. */
  foot(page: number): number {
    let count = 0;
    while (count < this.linesPerPage && this.free(page, this.linesPerPage - count)) count += 1;
    return count;
  }

  /**
   * The empty lines straight before a line, nearest last: up the page, and on to
   * the foot of the page before when they reach the top.
   */
  before(page: number, line: number): { page: number; line: number }[] {
    const slots: { page: number; line: number }[] = [];
    let current = line - 1;
    while (current >= 1 && this.free(page, current)) {
      slots.unshift({ page, line: current });
      current -= 1;
    }
    if (current === 0 && page > 1) {
      const previous = this.foot(page - 1);
      for (let index = 0; index < previous; index += 1) {
        slots.unshift({ page: page - 1, line: this.linesPerPage - index });
      }
    }
    return slots;
  }
}

export function buildLayout(verses: readonly SourceVerse[], linesPerPage: number): Layout {
  const notes: string[] = [];
  const units = flatten(verses, linesPerPage, notes);
  const pages = new Pages(units, linesPerPage);
  const opens = units.flatMap((unit, index) =>
    unit.ayah === 1 && unit.position === 1 ? [index] : [],
  );

  // A surah the source starts too high, with exactly the lines its header is
  // missing left empty at the foot of the page: move it down into place. (More
  // empty lines than that are the end of the mushaf, not a misplaced header.)
  for (const index of opens) {
    const first = units[index]!;
    const previous = units[index - 1];
    const shared =
      previous !== undefined && previous.page === first.page && previous.line === first.line;
    const wanted = headerLines(first.surah);
    const have = shared ? 0 : Math.min(wanted, pages.before(first.page, first.line).length);
    const shift = wanted - have + (shared ? 1 : 0);
    if (shift === 0 || pages.foot(first.page) !== shift) continue;
    for (let next = index; next < units.length && units[next]!.page === first.page; next += 1) {
      units[next]!.line += shift;
    }
    pages.rebuild(first.page, units);
    notes.push(
      `surah ${first.surah}: moved down ${shift} on page ${first.page} to make room for its header`,
    );
  }

  const headers: LayoutLine[] = [];
  for (const index of opens) {
    const first = units[index]!;
    const wanted = headerLines(first.surah);
    const slots = pages.before(first.page, first.line).slice(-wanted);
    if (slots.length < wanted) {
      notes.push(
        `surah ${first.surah}: ${slots.length} of ${wanted} header lines on page ${first.page}`,
      );
    }
    for (const [place, slot] of slots.entries()) {
      // With one line for a surah that needs two, the header takes it.
      const kind: LineKind = place === 0 || slots.length < wanted ? 'surah' : 'basmala';
      headers.push({
        ...slot,
        kind,
        surah: first.surah,
        ordinal: null,
        position: null,
        units: null,
      });
    }
  }

  const text: LayoutLine[] = [];
  const starts: { page: number; line: number }[] = [];
  let open: Unit[] = [];
  const close = () => {
    const first = open[0];
    if (!first) return;
    text.push({
      page: first.page,
      line: first.line,
      kind: 'text',
      surah: null,
      ordinal: first.ordinal,
      position: first.position,
      units: packUnits(open),
    });
    open = [];
  };
  for (const unit of units) {
    const first = open[0];
    if (first && (first.page !== unit.page || first.line !== unit.line)) close();
    if (unit.position === 1) starts[unit.ordinal] = { page: unit.page, line: unit.line };
    open.push(unit);
  }
  close();

  const lines = [...headers, ...text].sort((a, b) => a.page - b.page || a.line - b.line);
  return { pages: units.at(-1)?.page ?? 0, lines, starts, notes };
}
