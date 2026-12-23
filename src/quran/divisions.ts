// Page, juz, hizb and rub' (quarter of the hizb) boundaries. Pages are edition-specific
// navigation metadata (the source's 604-page numbering), never part of an ayah's identity.

import divisionsData from './data/divisions.json';
import pagesData from './data/pages.json';
import quartersData from './data/quarters.json';
import type { Span } from './ranges';
import { AYAH_COUNT, REFERENCE_BUNDLE_ID, parseKey, wordsBetween, wordsOf } from './reference';

export const PAGE_COUNT = 604;
export const JUZ_COUNT = 30;
export const HIZB_COUNT = 60;
export const RUB_COUNT = 240;

if (
  pagesData.referenceBundleId !== REFERENCE_BUNDLE_ID ||
  divisionsData.referenceBundleId !== REFERENCE_BUNDLE_ID ||
  pagesData.pages.length !== PAGE_COUNT ||
  divisionsData.juz.length !== JUZ_COUNT ||
  divisionsData.hizb.length !== HIZB_COUNT ||
  quartersData.referenceBundleId !== REFERENCE_BUNDLE_ID ||
  quartersData.rub.length !== RUB_COUNT ||
  // Every fourth quarter opens a hizb.
  divisionsData.hizb.some((start, hizb) => quartersData.rub[hizb * 4] !== start)
) {
  throw new Error('Page/division metadata does not match the Qur’an reference');
}

const pageSpans: Span[] = pagesData.pages.map(([start, end]) => ({
  from: parseKey(start!),
  to: parseKey(end!),
}));

/** 1-based page number for each ordinal. */
const pageOf = new Uint16Array(AYAH_COUNT);
for (const [index, span] of pageSpans.entries()) {
  pageOf.fill(index + 1, span.from, span.to + 1);
}

function divisionSpans(starts: readonly string[]): Span[] {
  const ordinals = starts.map((key) => parseKey(key));
  return ordinals.map((from, index) => ({
    from,
    to: (ordinals[index + 1] ?? AYAH_COUNT) - 1,
  }));
}

const juzSpans = divisionSpans(divisionsData.juz);
const hizbSpans = divisionSpans(divisionsData.hizb);
const rubSpans = divisionSpans(quartersData.rub);

function pick(spans: readonly Span[], number: number, label: string): Span {
  const span = spans[number - 1];
  if (!span || !Number.isInteger(number)) throw new RangeError(`Unknown ${label}: ${number}`);
  return span;
}

export function pageSpan(page: number): Span {
  return pick(pageSpans, page, 'page');
}

export function juzSpan(juz: number): Span {
  return pick(juzSpans, juz, 'juz');
}

export function hizbSpan(hizb: number): Span {
  return pick(hizbSpans, hizb, 'hizb');
}

export function rubSpan(rub: number): Span {
  return pick(rubSpans, rub, "rub'");
}

export function pageOfOrdinal(ordinal: number): number {
  const page = pageOf[ordinal];
  if (!page) throw new RangeError(`Ayah ordinal out of range: ${ordinal}`);
  return page;
}

export function juzOfOrdinal(ordinal: number): number {
  const index = juzSpans.findIndex((span) => ordinal >= span.from && ordinal <= span.to);
  if (index < 0) throw new RangeError(`Ayah ordinal out of range: ${ordinal}`);
  return index + 1;
}

export function hizbOfOrdinal(ordinal: number): number {
  const index = hizbSpans.findIndex((span) => ordinal >= span.from && ordinal <= span.to);
  if (index < 0) throw new RangeError(`Ayah ordinal out of range: ${ordinal}`);
  return index + 1;
}

export function rubOfOrdinal(ordinal: number): number {
  const index = rubSpans.findIndex((span) => ordinal >= span.from && ordinal <= span.to);
  if (index < 0) throw new RangeError(`Ayah ordinal out of range: ${ordinal}`);
  return index + 1;
}

/** Reference words on a page; used to express review volume in pages. */
export function pageWords(page: number): number {
  const span = pageSpan(page);
  return wordsBetween(span.from, span.to);
}

/** A span's size in pages: each ayah counts as its share of its page's words. */
export function spanPages(span: Span): number {
  let pages = 0;
  for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
    pages += wordsOf(ordinal) / pageWords(pageOfOrdinal(ordinal));
  }
  return pages;
}
