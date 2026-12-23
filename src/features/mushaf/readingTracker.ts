// What the reader read in the Mushaf, so it can offer a reading log (a page counts after 20 s or
// more; consecutive pages merge; after 10 minutes idle, a banner offers a one-tap reading log).
// Pure: every input carries its time, and nothing here runs a timer, saves or logs anything.
// Logging stays the reader's tap.
//
// A sitting is the time from the first page shown until the Mushaf has been out of
// sight (another tab, the app in the background, the screen off) for ten minutes. A
// page left open is never idle: someone may sit with one page for a long time. Each
// visit to a page counts at most ten minutes, so a phone left open does not become
// an hour of reading.

import { mergeSpans, type Span } from '@/quran/ranges';

/** How long a page must be open, over all its visits, to count as read. */
export const COUNTS_AFTER_MS = 20_000;
/** How long the Mushaf is out of sight before the sitting ends. */
export const IDLE_MS = 10 * 60_000;

interface PageTime {
  readonly from: number;
  readonly to: number;
  /** Time open, summed over its closed visits. */
  readonly ms: number;
}

export interface Sitting {
  readonly startedAt: number;
  /** The page on screen now, and since when; null while the Mushaf is out of sight. */
  readonly open: { readonly from: number; readonly to: number; readonly since: number } | null;
  /** When the Mushaf went out of sight; null while it is shown. */
  readonly hiddenAt: number | null;
  readonly pages: readonly PageTime[];
}

/** A finished sitting with something read in it: what the banner offers to log. */
export interface Finished {
  readonly startedAt: number;
  readonly endedAt: number;
  /** The pages read, as merged ayah ordinals in mushaf order. */
  readonly spans: readonly Span[];
  readonly minutes: number;
}

export interface Tracker {
  readonly current: Sitting | null;
  readonly pending: Finished | null;
}

export const EMPTY: Tracker = { current: null, pending: null };

const visit = (since: number, now: number) => Math.min(Math.max(now - since, 0), IDLE_MS);

/** Closes the open visit at `now`, adding its time to its page. */
function close(sitting: Sitting, now: number): Sitting {
  const { open } = sitting;
  if (!open) return sitting;
  const ms = visit(open.since, now);
  const found = sitting.pages.some((page) => page.from === open.from && page.to === open.to);
  const pages = found
    ? sitting.pages.map((page) =>
        page.from === open.from && page.to === open.to ? { ...page, ms: page.ms + ms } : page,
      )
    : [...sitting.pages, { from: open.from, to: open.to, ms }];
  return { ...sitting, open: null, pages };
}

/** The pages read so far in a sitting, counting the open page up to `now`. */
export function readSpans(sitting: Sitting, now: number): Span[] {
  const pages = close(sitting, now).pages;
  return mergeSpans(pages.filter((page) => page.ms >= COUNTS_AFTER_MS));
}

function finish(sitting: Sitting): Finished | null {
  const end = sitting.hiddenAt ?? sitting.startedAt;
  const closed = close(sitting, end);
  const spans = readSpans(closed, end);
  if (spans.length === 0) return null;
  const ms = closed.pages.reduce((sum, page) => sum + page.ms, 0);
  return {
    startedAt: sitting.startedAt,
    endedAt: end,
    spans,
    minutes: Math.max(1, Math.round(ms / 60_000)),
  };
}

const over = (sitting: Sitting, now: number) =>
  sitting.hiddenAt !== null && now - sitting.hiddenAt >= IDLE_MS;

/**
 * Ends the sitting if the Mushaf has been out of sight long enough. A sitting with
 * something read becomes the offer, in place of any offer left unanswered.
 */
export function checked(tracker: Tracker, now: number): Tracker {
  if (!tracker.current || !over(tracker.current, now)) return tracker;
  const done = finish(tracker.current);
  return { current: null, pending: done ?? tracker.pending };
}

/** A page is on screen, the Mushaf in sight. */
export function shown(tracker: Tracker, page: Span, now: number): Tracker {
  const ended = checked(tracker, now);
  const open = { from: page.from, to: page.to, since: now };
  if (!ended.current) {
    return { ...ended, current: { startedAt: now, open, hiddenAt: null, pages: [] } };
  }
  const current = close(ended.current, now);
  return { ...ended, current: { ...current, open, hiddenAt: null } };
}

/** The Mushaf went out of sight. */
export function hidden(tracker: Tracker, now: number): Tracker {
  const { current } = tracker;
  if (!current || current.hiddenAt !== null) return tracker;
  return { ...tracker, current: { ...close(current, now), hiddenAt: now } };
}

/**
 * The tracker as stored, read at launch. A page still open was never closed (the
 * app was killed in sight), so it is taken as left when it was opened: its last
 * visit counts nothing rather than the whole time the app was closed.
 */
export function restored(tracker: Tracker): Tracker {
  const open = tracker.current?.open;
  if (!tracker.current || !open) return tracker;
  return { ...tracker, current: { ...tracker.current, open: null, hiddenAt: open.since } };
}

/** The reader logged the offer, or turned it down. */
export function dismissed(tracker: Tracker): Tracker {
  return { ...tracker, pending: null };
}

/** The part of a logged review the offer is checked against. */
interface Logged {
  readonly mode: string;
  readonly recordedAt: number;
  readonly passages: readonly Span[];
}

/** False once the reader has logged a reading of these pages since the sitting began. */
export function stillOffered(pending: Finished, reviews: readonly Logged[]): boolean {
  return !reviews.some(
    (review) =>
      review.mode === 'reading' &&
      review.recordedAt >= pending.startedAt &&
      review.passages.some((passage) =>
        pending.spans.some((span) => passage.from <= span.to && span.from <= passage.to),
      ),
  );
}

/**
 * The sitting a step of the tracker finished, if it finished one: kept on the device for the
 * reader's statistics, whether or not it is logged. It is never a review and never reaches the
 * history.
 */
export function finishedBy(before: Tracker, after: Tracker): Finished | null {
  return after.pending !== null && after.pending !== before.pending ? after.pending : null;
}

/** The record of sittings with one more, each kept once, in time order. */
export function withSitting(log: readonly Finished[], done: Finished): Finished[] {
  if (log.some((sitting) => sitting.startedAt === done.startedAt)) return [...log];
  return [...log, done].sort((a, b) => a.startedAt - b.startedAt);
}

// Reading back what was stored.

const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isSpan = (value: unknown): value is Span =>
  typeof value === 'object' &&
  value !== null &&
  Number.isInteger((value as Span).from) &&
  Number.isInteger((value as Span).to) &&
  (value as Span).from >= 0 &&
  (value as Span).from <= (value as Span).to;

function sanitizeSitting(value: unknown): Sitting | null {
  if (typeof value !== 'object' || value === null) return null;
  const sitting = value as Record<string, unknown>;
  const open = sitting.open as Record<string, unknown> | null;
  if (!isTime(sitting.startedAt)) return null;
  if (open !== null && !(isSpan(open) && isTime(open.since))) return null;
  if (sitting.hiddenAt !== null && !isTime(sitting.hiddenAt)) return null;
  if (!Array.isArray(sitting.pages)) return null;
  if (!sitting.pages.every((page: unknown) => isSpan(page) && isTime((page as PageTime).ms))) {
    return null;
  }
  return {
    startedAt: sitting.startedAt,
    open:
      open === null
        ? null
        : { from: open.from as number, to: open.to as number, since: open.since as number },
    hiddenAt: sitting.hiddenAt as number | null,
    pages: (sitting.pages as PageTime[]).map(({ from, to, ms }) => ({ from, to, ms })),
  };
}

function sanitizeFinished(value: unknown): Finished | null {
  if (typeof value !== 'object' || value === null) return null;
  const done = value as Record<string, unknown>;
  if (!isTime(done.startedAt) || !isTime(done.endedAt) || !isTime(done.minutes)) return null;
  if (!Array.isArray(done.spans) || done.spans.length === 0 || !done.spans.every(isSpan)) {
    return null;
  }
  return {
    startedAt: done.startedAt,
    endedAt: done.endedAt,
    spans: (done.spans as Span[]).map(({ from, to }) => ({ from, to })),
    minutes: done.minutes,
  };
}

/** A stored tracker, or an empty one when what was stored is not one. */
export function sanitizeTracker(value: unknown): Tracker {
  if (typeof value !== 'object' || value === null) return EMPTY;
  const stored = value as Record<string, unknown>;
  const current = stored.current === null ? null : sanitizeSitting(stored.current);
  const pending = stored.pending === null ? null : sanitizeFinished(stored.pending);
  if ((stored.current !== null && !current) || (stored.pending !== null && !pending)) return EMPTY;
  return { current, pending };
}

/** The stored record of sittings, keeping the well-formed ones. */
export function sanitizeSittings(value: unknown): Finished[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    const done = sanitizeFinished(item);
    return done ? [done] : [];
  });
}
