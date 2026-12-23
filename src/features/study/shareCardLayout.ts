// The arithmetic of the ayah's picture cards (docs/decisions.md#mushaf): the ayah with its numbered
// rosette, which lines go on which card, and the width that justifies the ayah without a loose
// line. Pure; shareCard.ts measures and draws.

const DIGITS = '٠١٢٣٤٥٦٧٨٩';

/**
 * The ayah closed by its number, which the KFGQPC Hafs face draws as a rosette: always Arabic-Indic
 * digits (the face draws no other), joined by a no-break space so the number never wraps alone.
 */
export function ayahWithNumber(text: string, ayah: number): string {
  return `${text} ${String(ayah).replace(/\d/g, (d) => DIGITS[Number(d)]!)}`;
}

/** A paragraph as its line heights, and the space before it when it follows another on a card. */
export interface Block {
  readonly lines: readonly number[];
  readonly gapBefore: number;
}

/** Lines `from` up to (not including) `to` of block `block`. */
export interface Slice {
  readonly block: number;
  readonly from: number;
  readonly to: number;
}

/**
 * The blocks' lines in order, as cards of at most `room` each: a card ends between lines, a gap is
 * dropped at the top of a card, and a line taller than a card gets one to itself.
 */
export function paginate(blocks: readonly Block[], room: number): Slice[][] {
  const cards: Slice[][] = [];
  let card: Slice[] = [];
  let used = 0;
  blocks.forEach((block, index) => {
    block.lines.forEach((height, line) => {
      const gap = line === 0 && card.length > 0 ? block.gapBefore : 0;
      if (card.length > 0 && used + gap + height > room) {
        cards.push(card);
        card = [];
        used = 0;
      }
      used += (card.length > 0 && line === 0 ? block.gapBefore : 0) + height;
      const last = card[card.length - 1];
      if (last && last.block === index) card[card.length - 1] = { ...last, to: line + 1 };
      else card.push({ block: index, from: line, to: line + 1 });
    });
  });
  if (card.length > 0) cards.push(card);
  return cards;
}

/**
 * The text width, from `full` down to 88% of it, at which justified lines stretch least: among the
 * widths that keep `lines` lines, the one whose loosest line (the last aside, which is not
 * stretched) leaves the smallest share of the width empty. `lineWidths` measures the lines set at
 * a width, unjustified.
 */
export function balancedWidth(
  full: number,
  lineWidths: (width: number) => readonly number[],
  lines: number,
): number {
  let best = full;
  let bestSlack = Infinity;
  for (let width = full; width >= full * 0.88; width -= 6) {
    const measured = lineWidths(width);
    if (measured.length !== lines) continue;
    const slack = Math.max(...measured.slice(0, -1).map((line) => (width - line) / width));
    if (slack < bestSlack) {
      bestSlack = slack;
      best = width;
    }
  }
  return best;
}
