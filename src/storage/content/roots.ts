// A word's roots with how often each occurs in the Qur'an. Most words have one, its count a number;
// a word of two (وَمِمَّا: مِن and ما) keeps its counts as text in the database, «مِن: 3226، ما:
// 2591», which read as a number gave "NaN times" on the word card. Pure.

/** A root and how often it occurs in the Qur'an. */
export interface RootCount {
  readonly root: string;
  readonly count: number;
}

/** The roots of a word from its `root` and `root_count` columns; nothing it cannot read. */
export function rootsOf(root: string | null, count: unknown): RootCount[] {
  if (typeof count === 'number') return root && Number.isFinite(count) ? [{ root, count }] : [];
  if (typeof count !== 'string') return [];
  return count.split(/[،,]/).flatMap((part) => {
    const match = /^\s*(.+?)\s*:\s*(\d+)\s*$/.exec(part);
    return match ? [{ root: match[1]!, count: Number(match[2]) }] : [];
  });
}
