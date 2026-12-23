// A mushaf line is stored as one string: its word units in reading order. A unit is
// what the mushaf draws for one word (a page-font glyph code, or the word's text),
// or the marker that ends an ayah. A tab follows a unit inside an ayah and a newline
// follows an end marker, so the string also says where each ayah closes. Pure.

export interface LineUnit {
  readonly text: string;
  /** The ayah's end marker (its number). */
  readonly end: boolean;
}

export interface PlacedUnit extends LineUnit {
  /** The ayah's ordinal (0 = 1:1). */
  readonly ordinal: number;
  /** 1-based place in the ayah; the end marker is the last. */
  readonly position: number;
}

export function packUnits(units: readonly LineUnit[]): string {
  let packed = '';
  for (const [index, unit] of units.entries()) {
    if (unit.text === '' || /[\t\n]/.test(unit.text)) {
      throw new Error('A unit must have text, without tabs or newlines');
    }
    packed += unit.text;
    if (unit.end) packed += '\n';
    else if (index < units.length - 1) packed += '\t';
  }
  return packed;
}

export function unpackUnits(packed: string): LineUnit[] {
  const units: LineUnit[] = [];
  let start = 0;
  for (let index = 0; index < packed.length; index += 1) {
    const char = packed[index];
    if (char === '\t' || char === '\n') {
      units.push({ text: packed.slice(start, index), end: char === '\n' });
      start = index + 1;
    }
  }
  if (start < packed.length) units.push({ text: packed.slice(start), end: false });
  return units;
}

/** Each unit's ayah and position, given those of the line's first unit. */
export function placeUnits(packed: string, ordinal: number, position: number): PlacedUnit[] {
  let currentOrdinal = ordinal;
  let currentPosition = position;
  return unpackUnits(packed).map((unit) => {
    const placed = { ...unit, ordinal: currentOrdinal, position: currentPosition };
    if (unit.end) {
      currentOrdinal += 1;
      currentPosition = 1;
    } else {
      currentPosition += 1;
    }
    return placed;
  });
}
