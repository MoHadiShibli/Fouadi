import { describe, expect, it } from 'vitest';

import { piecesDone, piecesForMemorization } from './ringPieces';

describe('piecesForMemorization', () => {
  it('shares the ring by the two amounts, at least one piece each', () => {
    // Half a page of memorization against five pages of review: one piece of ten.
    expect(piecesForMemorization(0.5, 5, 10)).toBe(1);
    expect(piecesForMemorization(1, 1, 12)).toBe(6);
    expect(piecesForMemorization(9, 1, 10)).toBe(9);
    expect(piecesForMemorization(0.01, 20, 12)).toBe(1);
  });

  it('gives memorization nothing on a day it has none', () => {
    expect(piecesForMemorization(0, 5, 10)).toBe(0);
  });
});

describe('piecesDone', () => {
  it('sets the pieces in proportion to the wird done', () => {
    expect(piecesDone(2 / 3, 10)).toBe(7);
    expect(piecesDone(2 / 3, 12)).toBe(8);
    expect(piecesDone(0.5, 12)).toBe(6);
  });

  it('shows the first piece as soon as anything is done', () => {
    expect(piecesDone(0.01, 10)).toBe(1);
    expect(piecesDone(0.04, 12)).toBe(1);
  });

  it('fills the ring only when the wird is done', () => {
    expect(piecesDone(0.99, 10)).toBe(9);
    expect(piecesDone(1, 10)).toBe(10);
    expect(piecesDone(1.5, 12)).toBe(12);
  });

  it('sets nothing for nothing done, or a share it cannot read', () => {
    expect(piecesDone(0, 10)).toBe(0);
    expect(piecesDone(-0.5, 10)).toBe(0);
    expect(piecesDone(Number.NaN, 12)).toBe(0);
  });
});
