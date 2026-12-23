// The Mushaf's pages drawn one at a time, the one that matters most first. Drawn together, the open
// page and the pages beside it shared the time and all three appeared late (about 0.56 s each on
// a Galaxy S24, against 0.16 s alone). Ranks: the open page 0, the next page 1, the page behind 2, two
// ahead 3. A page let go of before its turn is never drawn; one let go of while drawing finishes,
// for the pages kept.

interface Job {
  readonly key: string;
  rank: number;
  readonly order: number;
  readonly draw: () => Promise<unknown>;
  started: boolean;
  /** How many still want it. */
  wanted: number;
  readonly result: Promise<unknown>;
  readonly resolve: (value: unknown) => void;
  readonly reject: (reason: unknown) => void;
}

const jobs = new Map<string, Job>();
let drawing = false;
let asked = 0;
let pumping = false;

class Cancelled extends Error {}

/** Whether a drawing failed only because no one wanted it any more. */
export function isCancelled(error: unknown): boolean {
  return error instanceof Cancelled;
}

function pump(): void {
  if (drawing) return;
  let next: Job | null = null;
  for (const job of jobs.values()) {
    if (
      !job.started &&
      (!next || job.rank < next.rank || (job.rank === next.rank && job.order < next.order))
    )
      next = job;
  }
  if (!next) return;
  const job = next;
  job.started = true;
  drawing = true;
  job
    .draw()
    .then(job.resolve, job.reject)
    .finally(() => {
      jobs.delete(job.key);
      drawing = false;
      pump();
    });
}

/** The next turn starts once every page mounting together has been asked for. */
function pumpSoon(): void {
  if (pumping) return;
  pumping = true;
  setTimeout(() => {
    pumping = false;
    pump();
  }, 0);
}

/**
 * Draws `key` in its turn by `rank` (lowest first), or shares the drawing already asked for under
 * it, now at `rank`. `release` lets it go.
 */
export function inTurn<T>(
  key: string,
  rank: number,
  draw: () => Promise<T>,
): { readonly result: Promise<T>; readonly release: () => void } {
  let job = jobs.get(key);
  if (job) {
    job.rank = rank;
    job.wanted += 1;
  } else {
    let resolve: (value: unknown) => void = () => undefined;
    let reject: (reason: unknown) => void = () => undefined;
    const result = new Promise<unknown>((yes, no) => {
      resolve = yes;
      reject = no;
    });
    job = { key, rank, order: asked++, draw, started: false, wanted: 1, result, resolve, reject };
    jobs.set(key, job);
  }
  const held = job;
  pumpSoon();
  let released = false;
  return {
    result: held.result as Promise<T>,
    release: () => {
      if (released) return;
      released = true;
      held.wanted -= 1;
      if (held.wanted === 0 && !held.started && jobs.get(held.key) === held) {
        jobs.delete(held.key);
        held.reject(new Cancelled(`${held.key} no longer wanted`));
      }
    },
  };
}
