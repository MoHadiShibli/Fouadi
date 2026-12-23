// The wird ring is cut into inlaid pieces, as many as the look's pattern has points (Wood ten,
// Stone twelve). A piece is set or not, never half set.

/**
 * With new memorization and review apart, one ring still: the pieces new memorization takes of
 * `count`, in proportion to the two amounts (in one unit), at least one each; none on a day without
 * memorization.
 */
export function piecesForMemorization(memorize: number, review: number, count: number): number {
  if (!(memorize > 0)) return 0;
  const share = memorize / (memorize + Math.max(0, review));
  return Math.min(count - 1, Math.max(1, Math.round(share * count)));
}

/** How many of `count` pieces are set when `share` of the wird is done. */
export function piecesDone(share: number, count: number): number {
  if (!(share > 0)) return 0;
  if (share >= 1) return count;
  // Any progress shows a piece; the ring is whole only when the wird is.
  return Math.min(count - 1, Math.max(1, Math.round(share * count)));
}
