import { describe, expect, it } from 'vitest';

import { inTurn, isCancelled } from './drawQueue';

/** A drawing that finishes when told to, noting when it starts. */
function gate(log: string[], name: string) {
  let finish: (value: string) => void = () => undefined;
  const draw = () => {
    log.push(`start ${name}`);
    return new Promise<string>((resolve) => {
      finish = resolve;
    });
  };
  return { draw, finish: () => finish(name) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('the Mushaf drawing queue', () => {
  it('draws one page at a time, the lowest rank first', async () => {
    const log: string[] = [];
    const behind = gate(log, 'behind');
    const open = gate(log, 'open');
    const next = gate(log, 'next');
    // Asked for in the order the pages mount, not the order they matter.
    inTurn('behind', 2, behind.draw);
    inTurn('next', 1, next.draw);
    const shown = inTurn('open', 0, open.draw);
    await settle();
    expect(log).toEqual(['start open']);
    open.finish();
    await expect(shown.result).resolves.toBe('open');
    await settle();
    expect(log).toEqual(['start open', 'start next']);
    next.finish();
    await settle();
    expect(log).toEqual(['start open', 'start next', 'start behind']);
    behind.finish();
  });

  it('shares a drawing asked for twice', async () => {
    const log: string[] = [];
    const page = gate(log, 'page');
    const first = inTurn('page', 1, page.draw);
    const second = inTurn('page', 0, page.draw);
    await settle();
    page.finish();
    await expect(first.result).resolves.toBe('page');
    await expect(second.result).resolves.toBe('page');
    expect(log).toEqual(['start page']);
  });

  it('never draws a page let go of before its turn', async () => {
    const log: string[] = [];
    const open = gate(log, 'open');
    const far = gate(log, 'far');
    inTurn('open', 0, open.draw);
    const gone = inTurn('far', 3, far.draw);
    await settle();
    gone.release();
    await expect(gone.result).rejects.toSatisfy(isCancelled);
    open.finish();
    await settle();
    expect(log).toEqual(['start open']);
  });

  it('finishes a page let go of while it draws, for the pages kept', async () => {
    const log: string[] = [];
    const page = gate(log, 'page');
    const asked = inTurn('page', 0, page.draw);
    await settle();
    asked.release();
    page.finish();
    await expect(asked.result).resolves.toBe('page');
  });

  it('keeps a page still wanted by another', async () => {
    const log: string[] = [];
    const open = gate(log, 'open');
    const page = gate(log, 'page');
    inTurn('open', 0, open.draw);
    const one = inTurn('page', 1, page.draw);
    const other = inTurn('page', 1, page.draw);
    await settle();
    one.release();
    open.finish();
    await settle();
    page.finish();
    await expect(other.result).resolves.toBe('page');
  });
});
